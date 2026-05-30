const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { toLinuxStyle, toWinStyle } = require('../utils/pathNormalizer');
const { colorizePath, chalk } = require('../utils/colors');

function resolvePath(targetPath) {
  if (!targetPath) return process.cwd();
  return path.resolve(toWinStyle(targetPath));
}

function getUnixPermissions(stat) {
  const isDir = stat.isDirectory();
  let perms = isDir ? 'd' : '-';
  
  const mode = stat.mode;
  perms += (mode & 0o400) ? 'r' : '-';
  perms += (mode & 0o200) ? 'w' : '-';
  perms += (mode & 0o100) ? 'x' : '-';
  perms += (mode & 0o040) ? 'r' : '-';
  perms += (mode & 0o020) ? 'w' : '-';
  perms += (mode & 0o010) ? 'x' : '-';
  perms += (mode & 0o004) ? 'r' : '-';
  perms += (mode & 0o002) ? 'w' : '-';
  perms += (mode & 0o001) ? 'x' : '-';
  
  return perms;
}

module.exports = {
  ls: {
    name: 'ls',
    execute({ args, flags, stdout }) {
      const targets = args.length > 0 ? args : ['.'];
      const results = [];

      for (const arg of targets) {
        const target = resolvePath(arg);
        if (!fs.existsSync(target)) {
          throw new Error(`ls: cannot access '${arg}': No such file or directory`);
        }

        const stat = fs.statSync(target);
        if (!stat.isDirectory()) {
          if (flags.l) {
            const size = stat.size.toString().padStart(8);
            const perms = getUnixPermissions(stat);
            const nameColored = chalk.green(path.basename(target));
            results.push(`${perms} 1 user group ${size} ${stat.mtime.toLocaleString()} ${nameColored}`);
          } else {
            results.push(chalk.green(path.basename(target)));
          }
          continue;
        }

        let entries = fs.readdirSync(target);
        if (!flags.a) {
          entries = entries.filter(e => !e.startsWith('.'));
        }

        const header = targets.length > 1 ? `${arg}:\n` : '';
        const listOutput = [];

        if (flags.l) {
          for (const e of entries) {
            const p = path.join(target, e);
            let s;
            try {
              s = fs.statSync(p);
            } catch (err) {
              continue;
            }
            const isDir = s.isDirectory();
            const size = s.size.toString().padStart(8);
            const perms = getUnixPermissions(s); 
            const nameColored = isDir ? colorizePath(e) : chalk.green(e);
            listOutput.push(`${perms} 1 user group ${size} ${s.mtime.toLocaleString()} ${nameColored}`);
          }
        } else {
          const coloredEntries = entries.map(e => {
            const p = path.join(target, e);
            let isDir = false;
            try {
              isDir = fs.statSync(p).isDirectory();
            } catch (err) {}
            return isDir ? colorizePath(e) : chalk.green(e);
          });
          listOutput.push(coloredEntries.join('  '));
        }

        results.push(header + listOutput.join('\n'));
      }

      stdout.write(results.join('\n\n') + '\n');
    }
  },

  cat: {
    name: 'cat',
    execute({ args, flags, stdin, stdout }) {
      if (args.length === 0) {
        return new Promise((resolve) => {
          const rl = readline.createInterface({
            input: stdin,
            crlfDelay: Infinity
          });
          let lineIdx = 1;
          rl.on('line', (line) => {
            if (flags.n) {
              stdout.write(`  ${lineIdx++}  ${line}\n`);
            } else {
              stdout.write(line + '\n');
            }
          });
          rl.on('close', () => {
            resolve();
          });
        });
      }

      for (const f of args) {
        const target = resolvePath(f);
        if (!fs.existsSync(target)) {
          throw new Error(`cat: ${f}: No such file or directory`);
        }
        if (fs.statSync(target).isDirectory()) {
          throw new Error(`cat: ${f}: Is a directory`);
        }
        
        const content = fs.readFileSync(target, 'utf8');
        if (flags.n) {
          const lines = content.split(/\r?\n/);
          lines.forEach((l, idx) => stdout.write(`  ${idx + 1}  ${l}\n`));
        } else {
          stdout.write(content + '\n');
        }
      }
    }
  },

  mkdir: {
    name: 'mkdir',
    execute({ args, flags }) {
      if (args.length === 0) throw new Error(`mkdir: missing operand`);
      for (const target of args) {
        const fullPath = resolvePath(target);
        try {
          fs.mkdirSync(fullPath, { recursive: !!flags.p });
        } catch (err) {
          if (err.code === 'EEXIST' && flags.p) {
            continue;
          }
          throw new Error(`mkdir: cannot create directory '${target}': ${err.message}`);
        }
      }
    }
  },

  rm: {
    name: 'rm',
    execute({ args, flags }) {
      if (args.length === 0) throw new Error(`rm: missing operand`);
      for (const target of args) {
        const fullPath = resolvePath(target);
        if (!fs.existsSync(fullPath)) {
          if (flags.f) continue;
          throw new Error(`rm: cannot remove '${target}': No such file or directory`);
        }
        const st = fs.statSync(fullPath);
        if (st.isDirectory()) {
          if (!flags.r && !flags.R) {
            throw new Error(`rm: cannot remove '${target}': Is a directory`);
          }
          fs.rmSync(fullPath, { recursive: true, force: !!flags.f });
        } else {
          fs.rmSync(fullPath, { force: !!flags.f });
        }
      }
    }
  },

  touch: {
    name: 'touch',
    execute({ args }) {
      if (args.length === 0) throw new Error(`touch: missing file operand`);
      for (const target of args) {
        const fullPath = resolvePath(target);
        const time = new Date();
        try {
          if (fs.existsSync(fullPath)) {
            fs.utimesSync(fullPath, time, time);
          } else {
            const parentDir = path.dirname(fullPath);
            if (!fs.existsSync(parentDir)) {
              throw new Error(`No such file or directory`);
            }
            fs.closeSync(fs.openSync(fullPath, 'w'));
          }
        } catch (err) {
          throw new Error(`touch: cannot touch '${target}': ${err.message}`);
        }
      }
    }
  },

  cp: {
    name: 'cp',
    execute({ args, flags }) {
      if (args.length < 2) throw new Error(`cp: missing file operand`);
      const dest = resolvePath(args[args.length - 1]);
      const sources = args.slice(0, args.length - 1);
      
      const isDestDir = fs.existsSync(dest) && fs.statSync(dest).isDirectory();
      if (sources.length > 1 && !isDestDir) {
        throw new Error(`cp: target '${args[args.length - 1]}' is not a directory`);
      }

      for (const src of sources) {
        const srcPath = resolvePath(src);
        if (!fs.existsSync(srcPath)) {
          throw new Error(`cp: cannot stat '${src}': No such file or directory`);
        }
        const st = fs.statSync(srcPath);
        const destPath = isDestDir ? path.join(dest, path.basename(srcPath)) : dest;
        if (st.isDirectory()) {
          if (!flags.r && !flags.R) throw new Error(`cp: -r not specified; omitting directory '${src}'`);
          fs.cpSync(srcPath, destPath, { recursive: true });
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    }
  },

  mv: {
    name: 'mv',
    execute({ args }) {
      if (args.length < 2) throw new Error(`mv: missing file operand`);
      const dest = resolvePath(args[args.length - 1]);
      const sources = args.slice(0, args.length - 1);

      const isDestDir = fs.existsSync(dest) && fs.statSync(dest).isDirectory();
      if (sources.length > 1 && !isDestDir) {
        throw new Error(`mv: target '${args[args.length - 1]}' is not a directory`);
      }

      for (const src of sources) {
        const srcPath = resolvePath(src);
        if (!fs.existsSync(srcPath)) {
          throw new Error(`mv: cannot stat '${src}': No such file or directory`);
        }
        const destPath = isDestDir ? path.join(dest, path.basename(srcPath)) : dest;
        try {
          fs.renameSync(srcPath, destPath);
        } catch (err) {
          if (err.code === 'EXDEV') {
            fs.cpSync(srcPath, destPath, { recursive: true });
            fs.rmSync(srcPath, { recursive: true, force: true });
          } else {
            throw new Error(`mv: cannot move '${src}' to '${destPath}': ${err.message}`);
          }
        }
      }
    }
  }
};
