const { tokenize } = require('./lexer');

function parsePipeline(input) {
  const tokens = tokenize(input);
  if (tokens.length === 0) return [];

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

    // Always keep track of the raw arguments for fallback commands
    currentCmd.rawArgs.push(token);

    // Flag parsing (-la, --file=test.txt, --long)
    if (token.startsWith('--')) {
      const parts = token.slice(2).split('=');
      const flagName = parts[0];
      const flagValue = parts.length > 1 ? parts.slice(1).join('=') : true;
      currentCmd.flags[flagName] = flagValue;
    } else if (token.startsWith('-') && token !== '-' && token !== '--') {
      // Split clustered short flags (-la -> -l, -a)
      const flags = token.slice(1);
      for (const f of flags) {
        currentCmd.flags[f] = true;
      }
    } else {
      // Positional argument
      currentCmd.args.push(token);
    }
  }

  if (currentCmd) {
    pipeline.push(currentCmd);
  }

  return pipeline;
}

module.exports = { parsePipeline };
