const fs = require('fs');
const readline = require('readline');
const { colorizePath, colors } = require('../utils/colors');

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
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
      
      const isRegex = !!flags.E; // Ext regex flag
      if (!isRegex) {
          // If not explicit regex, we might treat it literally or standard.
          // Standard grep is basic regex. We'll stick to JS regex for now,
          // but if we want literal string, use -F flag.
          if (flags.F) {
            pattern = escapeRegExp(pattern);
          }
      }

      const regexOpts = flags.i ? 'gi' : 'g';
      const regex = new RegExp(pattern, regexOpts);
      
      const highlight = (line) => {
          return line.replace(regex, match => `${colors.red}${match}${colors.reset}`);
      };

      const processStream = async (inputStream, prefix = '') => {
        const rl = readline.createInterface({
          input: inputStream,
          crlfDelay: Infinity
        });

        let lineCounter = 1;
        let matchCount = 0;

        for await (const line of rl) {
          const matched = regex.test(line);
          const shouldExclude = !!flags.v;
          
          if (matched !== shouldExclude) {
             matchCount++;
             if (!flags.c) { // if not just counting
                 let outLine = flags.n ? `${colors.yellow}${lineCounter}${colors.reset}: ` : '';
                 outLine += flags.color || flags.color === 'auto' ? highlight(line) : line;
                 stdout.write(`${prefix}${outLine}\n`);
             }
          }
          regex.lastIndex = 0; // reset regex state because of 'g' flag
          lineCounter++;
        }

        if (flags.c) {
           stdout.write(`${prefix}${matchCount}\n`);
        }
      };

      if (files.length === 0) {
        // Read from stdin (piping)
        if (stdin === process.stdin && stdin.isTTY) {
           // If it's pure interactive and no pipe, grep blocks waiting for input.
           // Works as expected in shell.
        }
        await processStream(stdin);
      } else {
        // Read from files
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
           const pref = showPrefix ? `${colors.brightBlue}${file}${colors.reset}: ` : '';
           await processStream(stream, pref);
        }
      }
    }
  }
};
