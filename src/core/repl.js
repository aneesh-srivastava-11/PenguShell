const readline = require('readline');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { hackerGreen, errorMsg, chalk } = require('../utils/colors');
const { toLinuxStyle, toWinStyle } = require('../utils/pathNormalizer');
const { parsePipeline } = require('./parser');
const { executePipeline } = require('./executor');
const { configFile } = require('../config/defaults');

const configDir = path.dirname(configFile);
const historyFile = path.join(configDir, 'history.log');

function getPrompt() {
  const username = os.userInfo().username;
  const hostname = os.hostname();
  const rawCwd = process.cwd();
  const homeDir = os.homedir();
  
  let linuxCwd = toLinuxStyle(rawCwd);
  const linuxHome = toLinuxStyle(homeDir);

  if (linuxCwd.startsWith(linuxHome)) {
    linuxCwd = linuxCwd.replace(linuxHome, '~');
  }

  const promptText = `${username}@${hostname}:${linuxCwd}$ `;
  return hackerGreen(promptText);
}

// Tab completion function
function completer(line) {
  const builtins = [
    'ls', 'cd', 'pwd', 'clear', 'echo', 'whoami', 
    'hostname', 'cat', 'mkdir', 'rm', 'cp', 'mv', 
    'touch', 'grep', 'nano', 'config', 'exit'
  ];
  
  const parts = line.split(/\s+/);
  
  // 1. Autocomplete commands if typing the first word
  if (parts.length <= 1) {
    const hits = builtins.filter(c => c.startsWith(line));
    return [hits.length ? hits : builtins, line];
  }
  
  // 2. Autocomplete files/folders for parameters
  const lastArg = parts[parts.length - 1];
  let dir = '.';
  let prefix = lastArg;
  
  if (lastArg.includes('/') || lastArg.includes('\\')) {
    const normalized = lastArg.replace(/\\/g, '/');
    const slashIndex = normalized.lastIndexOf('/');
    dir = lastArg.substring(0, slashIndex);
    prefix = lastArg.substring(slashIndex + 1);
    if (dir === '') dir = '/';
  }
  
  try {
    const resolvedDir = path.resolve(toWinStyle(dir));
    if (fs.existsSync(resolvedDir) && fs.statSync(resolvedDir).isDirectory()) {
      const entries = fs.readdirSync(resolvedDir);
      const hits = entries
        .filter(f => f.startsWith(prefix))
        .map(f => {
          const joined = path.join(dir, f).replace(/\\/g, '/');
          try {
            if (fs.statSync(path.join(resolvedDir, f)).isDirectory()) {
              return joined + '/'; // Directory trailer
            }
          } catch (e) {}
          return joined;
        });
        
      return [hits, lastArg];
    }
  } catch (e) {
    // Fail silently, returning empty completions
  }
  
  return [[], lastArg];
}

function startRepl() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: getPrompt(),
    completer: completer, // Enable autocomplete
    historySize: 1000
  });

  // Seed history from file
  if (fs.existsSync(historyFile)) {
    try {
      const historyLines = fs.readFileSync(historyFile, 'utf8')
        .split(/\r?\n/)
        .filter(l => l.trim().length > 0)
        .reverse(); // Readline expects newest commands first
      rl.history = historyLines;
    } catch (err) {}
  }

  console.log(hackerGreen('PenguShell v1.0.0 - Windows Compatibility Layer'));
  console.log(hackerGreen('Type "exit" to quit. (Tab-completion and history enabled)'));
  
  rl.prompt();

  rl.on('line', async (line) => {
    line = line.trim();
    if (line === 'exit') {
      rl.close();
      return;
    }

    if (line.length > 0) {
      // Append to persistent history log
      try {
        fs.appendFileSync(historyFile, line + '\n');
      } catch (err) {}

      try {
        rl.pause();
        const pipeline = parsePipeline(line);
        await executePipeline(pipeline, process.stdin, process.stdout);
      } catch (err) {
        console.error(errorMsg(`pengushell: ${err.message}`));
      } finally {
        rl.resume();
      }
    }
    
    rl.setPrompt(getPrompt());
    rl.prompt();
  }).on('close', () => {
    console.log(hackerGreen('exit'));
    process.exit(0);
  });
  
  rl.on('SIGINT', () => {
    rl.write('^C\n');
    rl.setPrompt(getPrompt());
    rl.prompt();
  });
}

module.exports = { startRepl };
