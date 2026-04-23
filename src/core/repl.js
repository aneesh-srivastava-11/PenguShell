const readline = require('readline');
const os = require('os');
const path = require('path');
const { hackerGreen, colors } = require('../utils/colors');
const { toLinuxStyle } = require('../utils/pathNormalizer');
const { parsePipeline } = require('./parser');
const { executePipeline } = require('./executor');

function getPrompt() {
  const username = os.userInfo().username;
  const hostname = os.hostname();
  const rawCwd = process.cwd();
  const homeDir = os.homedir();
  
  let linuxCwd = toLinuxStyle(rawCwd);
  const linuxHome = toLinuxStyle(homeDir);

  // Replace home directory with ~
  if (linuxCwd.startsWith(linuxHome)) {
    linuxCwd = linuxCwd.replace(linuxHome, '~');
  }

  // bash style: user@host:~/path$
  const promptText = `${username}@${hostname}:${linuxCwd}$ `;
  return hackerGreen(promptText);
}

function startRepl() {
  // We want everything typed to be green if possible, but readline doesn't 
  // let us style user typed input easily without raw mode logic.
  // We can at least color the prompt.
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: getPrompt(),
    historySize: 1000
  });

  // Welcome message
  console.log(hackerGreen('PenguShell v1.0.0 - Windows Compatibility Layer'));
  console.log(hackerGreen('Type "exit" to quit.'));
  
  rl.prompt();

  rl.on('line', async (line) => {
    line = line.trim();
    if (line === 'exit') {
      rl.close();
      return;
    }

    if (line.length > 0) {
      try {
        rl.pause(); // yield stdin
        // 1. Lexing / Parsing into a pipeline
        const pipeline = parsePipeline(line);
        
        // 2. Execution
        await executePipeline(pipeline, process.stdin, process.stdout);
      } catch (err) {
        console.error(colors.red + `pengushell: ${err.message}` + colors.reset);
      } finally {
        rl.resume(); // take back stdin
      }
    }
    
    rl.setPrompt(getPrompt());
    rl.prompt();
  }).on('close', () => {
    console.log(hackerGreen('exit'));
    process.exit(0);
  });
  
  // Handle Ctrl+C (SIGINT) to just clear line instead of exit
  rl.on('SIGINT', () => {
    rl.write('^C\n');
    rl.setPrompt(getPrompt());
    rl.prompt();
  });
}

module.exports = { startRepl };
