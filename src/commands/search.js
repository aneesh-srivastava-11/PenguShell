const fs = require('fs');
const readline = require('readline');
const { chalk } = require('../utils/colors');

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  grep: {
    name: 'grep',
    async execute({ args, flags, stdin, stdout }) {
      if (args.length === 0) {
        throw new Error('grep: missing pattern');
      }

      let pattern = args[0];
      const files = args.slice(1);
      
      const isRegex = !flags.F;
      if (!isRegex) {
        pattern = escapeRegExp(pattern);
      }

      let regex;
      try {
        const regexOpts = flags.i ? 'gi' : 'g';
        regex = new RegExp(pattern, regexOpts);
      } catch (err) {
        throw new Error(`grep: invalid regular expression: ${err.message}`);
      }
      
      const useColor = flags.color === 'always' || flags.color === 'auto' || (flags.color !== 'never' && chalk.level > 0);

      const highlight = (line) => {
        return line.replace(regex, match => chalk.red.bold(match));
      };

      const processStream = async (inputStream, prefix = '') => {
        const rl = readline.createInterface({
          input: inputStream,
          crlfDelay: Infinity
        });

        let lineCounter = 1;
        let matchCount = 0;

        for await (const line of rl) {
          regex.lastIndex = 0;
          const matched = regex.test(line);
          const shouldExclude = !!flags.v;
          
          if (matched !== shouldExclude) {
            matchCount++;
            if (!flags.c) {
              let outLine = flags.n ? `${chalk.yellow(lineCounter)}: ` : '';
              outLine += useColor ? highlight(line) : line;
              stdout.write(`${prefix}${outLine}\n`);
            }
          }
          lineCounter++;
        }

        if (flags.c) {
          stdout.write(`${prefix}${matchCount}\n`);
        }
        
        return matchCount > 0;
      };

      let exitWithSuccess = false;

      if (files.length === 0) {
        exitWithSuccess = await processStream(stdin);
      } else {
        const showPrefix = files.length > 1;
        for (const file of files) {
          if (!fs.existsSync(file)) {
            stdout.write(`grep: ${file}: No such file or directory\n`);
            continue;
          }
          if (fs.statSync(file).isDirectory()) {
            stdout.write(`grep: ${file}: Is a directory\n`);
            continue;
          }
          const stream = fs.createReadStream(file);
          const pref = showPrefix ? `${chalk.blueBright(file)}: ` : '';
          const hasMatches = await processStream(stream, pref);
          if (hasMatches) {
            exitWithSuccess = true;
          }
        }
      }

      process.exitCode = exitWithSuccess ? 0 : 1;
    }
  }
};
