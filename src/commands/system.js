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
      try {
        let target = args[0];
        if (!target || target === '~') {
          target = os.homedir();
        } else {
          // Parse potential linux-style paths like /c/Users back to Windows format
          target = toWinStyle(target);
        }
        process.chdir(target);
      } catch (err) {
        throw new Error(`cd: ${target}: No such file or directory`);
      }
    }
  },

  clear: {
    name: 'clear',
    execute() {
      // Send standard terminal clear sequence
      process.stdout.write('\x1bc');
    }
  },

  echo: {
    name: 'echo',
    execute({ args, stdout }) {
      stdout.write(args.join(' ') + '\n');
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
