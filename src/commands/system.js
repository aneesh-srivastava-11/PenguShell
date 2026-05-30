const os = require('os');
const path = require('path');
const { toLinuxStyle, toWinStyle } = require('../utils/pathNormalizer');

module.exports = {
  pwd: {
    name: 'pwd',
    execute({ stdout }) {
      stdout.write(toLinuxStyle(process.cwd()) + '\n');
    }
  },
  
  cd: {
    name: 'cd',
    execute({ args }) {
      let target = args[0];
      try {
        if (!target) {
          target = os.homedir();
        } else if (target === '~') {
          target = os.homedir();
        } else if (target.startsWith('~/') || target.startsWith('~\\')) {
          target = path.join(os.homedir(), target.slice(2));
        } else {
          target = toWinStyle(target);
        }
        process.chdir(target);
      } catch (err) {
        throw new Error(`cd: ${target || ''}: No such file or directory`);
      }
    }
  },

  clear: {
    name: 'clear',
    execute() {
      process.stdout.write('\x1bc');
    }
  },

  echo: {
    name: 'echo',
    execute({ args, flags, stdout }) {
      const output = args.join(' ');
      if (flags.n) {
        stdout.write(output);
      } else {
        stdout.write(output + '\n');
      }
    }
  },

  whoami: {
    name: 'whoami',
    execute({ stdout }) {
      stdout.write(os.userInfo().username + '\n');
    }
  },

  hostname: {
    name: 'hostname',
    execute({ stdout }) {
      stdout.write(os.hostname() + '\n');
    }
  }
};
