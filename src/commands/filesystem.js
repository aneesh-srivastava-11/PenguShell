const fs = require('fs');
const path = require('path');
const { toLinuxStyle, toWinStyle } = require('../utils/pathNormalizer');
const { colorizePath, colors } = require('../utils/colors');

function resolvePath(targetPath) {
  if (!targetPath) return process.cwd();
  return path.resolve(toWinStyle(targetPath));
}

module.exports = {
  ls: {
    name: 'ls',
    execute({ args, flags, stdout }) {
      const target = resolvePath(args[0]);
      
      if (!fs.existsSync(target)) {
        throw new Error(`ls: cannot access '${args[0] || '.'}': No such file or directory`);
      }

      const stat = fs.statSync(target);
      if (!stat.isDirectory()) {
         stdout.write(colorizePath(toLinuxStyle(target)) + '\n');
         return;
      }

      let entries = fs.readdirSync(target);
      if (!flags.a) {
        entries = entries.filter(e => !e.startsWith('.'));
      }

      if (flags.l) {
        for (const e of entries) {
          const p = path.join(target, e);
          const s = fs.statSync(p);
          const isDir = s.isDirectory();
          const typeChar = isDir ? 'd' : '-';
          // Stub format for unix-like `ls -l`
          const size = s.size.toString().padStart(8);
          // Windows doesn't map perfectly to rwx, stubbing basic display
          const perms = `${typeChar}rw-rw-rw-`; 
          const nameColored = isDir ? colorizePath(e) : colors.brightGreen + e + colors.reset;
          stdout.write(`${perms} 1 user group ${size} ${s.mtime.toLocaleString()} ${nameColored}\n`);
        }
      } else {
        const coloredEntries = entries.map(e => {
          const p = path.join(target, e);
          const isDir = fs.statSync(p).isDirectory();
          return isDir ? colorizePath(e) : colors.brightGreen + e + colors.reset;
        });
        stdout.write(coloredEntries.join('  ') + '\n');
      }
    }
  },

  cat: {
    name: 'cat',
    execute({ args, flags, stdout }) {
      if (args.length === 0) {
         throw new Error(`cat: missing file operand`);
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
          const lines = content.split('\n');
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
        fs.mkdirSync(fullPath, { recursive: !!flags.p });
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
          fs.utimesSync(fullPath, time, time);
        } catch (err) {
          fs.closeSync(fs.openSync(fullPath, 'w'));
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
        if (st.isDirectory()) {
            if (!flags.r && !flags.R) throw new Error(`cp: -r not specified; omitting directory '${src}'`);
            fs.cpSync(srcPath, isDestDir ? path.join(dest, path.basename(srcPath)) : dest, { recursive: true });
        } else {
            fs.copyFileSync(srcPath, isDestDir ? path.join(dest, path.basename(srcPath)) : dest);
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
         fs.renameSync(srcPath, isDestDir ? path.join(dest, path.basename(srcPath)) : dest);
      }
    }
  }
};
