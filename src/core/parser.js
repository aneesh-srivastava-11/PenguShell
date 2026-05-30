const fs = require('fs');
const path = require('path');
const { tokenize } = require('./lexer');
const { loadConfig } = require('../config/defaults');
const { toWinStyle } = require('../utils/pathNormalizer');

function expandGlob(arg, cwd = process.cwd()) {
  if (!arg.includes('*') && !arg.includes('?')) {
    return [arg];
  }
  
  let normalized = arg.replace(/\\/g, '/');
  let isDriveMapped = false;
  
  if (normalized.match(/^\/[a-zA-Z]\//) || normalized.match(/^\/[a-zA-Z]$/)) {
    cwd = toWinStyle(normalized.substring(0, 3));
    normalized = normalized.substring(3);
    isDriveMapped = true;
  }

  const parts = normalized.split('/').filter(p => p !== '');
  let currentDirs = [cwd];
  
  if (path.isAbsolute(arg) && !isDriveMapped) {
    currentDirs = [path.parse(arg).root];
  }

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part === '.' || part === '..') {
      currentDirs = currentDirs.map(d => path.resolve(d, part));
      continue;
    }
    
    if (!part.includes('*') && !part.includes('?')) {
      currentDirs = currentDirs
        .map(d => path.join(d, part))
        .filter(p => fs.existsSync(p));
      continue;
    }
    
    const regexStr = '^' + part
      .replace(/[-\/\\^$+?.()|[\]{}]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.') + '$';
    const regex = new RegExp(regexStr, 'i');
    
    const nextDirs = [];
    for (const dir of currentDirs) {
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
      try {
        const entries = fs.readdirSync(dir);
        for (const entry of entries) {
          if (regex.test(entry)) {
            nextDirs.push(path.join(dir, entry));
          }
        }
      } catch (err) {}
    }
    currentDirs = nextDirs;
  }
  
  if (currentDirs.length === 0) {
    return [arg];
  }
  
  return currentDirs.map(p => {
    if (path.isAbsolute(arg)) return p;
    const rel = path.relative(process.cwd(), p);
    return rel || '.';
  });
}

function expandAliases(tokens, aliases, expanded = new Set()) {
  const result = [];
  let isCommandStart = true;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '|') {
      result.push(token);
      isCommandStart = true;
      continue;
    }

    if (isCommandStart) {
      isCommandStart = false;
      if (aliases[token] && !expanded.has(token)) {
        expanded.add(token);
        const aliasTokens = tokenize(aliases[token]);
        const expandedAlias = expandAliases(aliasTokens, aliases, new Set(expanded));
        result.push(...expandedAlias);
        continue;
      }
    }

    result.push(token);
  }
  return result;
}

function parsePipeline(input) {
  let tokens = tokenize(input);
  if (tokens.length === 0) return [];

  const config = loadConfig();
  if (config && config.aliases) {
    tokens = expandAliases(tokens, config.aliases);
  }

  const pipeline = [];
  let currentCmd = null;

  for (const token of tokens) {
    if (token === '|') {
      if (currentCmd) {
        pipeline.push(currentCmd);
        currentCmd = null;
      }
      continue;
    }

    if (!currentCmd) {
      currentCmd = {
        command: token,
        args: [],
        rawArgs: [],
        flags: {}
      };
      continue;
    }

    if (token.startsWith('--')) {
      currentCmd.rawArgs.push(token);
      const parts = token.slice(2).split('=');
      const flagName = parts[0];
      const flagValue = parts.length > 1 ? parts.slice(1).join('=') : true;
      currentCmd.flags[flagName] = flagValue;
    } else if (token.startsWith('-') && token !== '-' && token !== '--') {
      currentCmd.rawArgs.push(token);
      const flags = token.slice(1);
      for (const f of flags) {
        currentCmd.flags[f] = true;
      }
    } else {
      // Positional argument - expand wildcards
      const expanded = expandGlob(token);
      currentCmd.args.push(...expanded);
      currentCmd.rawArgs.push(...expanded);
    }
  }

  if (currentCmd) {
    pipeline.push(currentCmd);
  }

  return pipeline;
}

module.exports = { parsePipeline };
