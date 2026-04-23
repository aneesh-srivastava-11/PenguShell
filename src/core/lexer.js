// A simple lexer to split respecting double quotes, single quotes, and escapes
function tokenize(input) {
  const tokens = [];
  let currentToken = '';
  let inDoubleQuotes = false;
  let inSingleQuotes = false;
  let escapeNext = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (escapeNext) {
      currentToken += char;
      escapeNext = false;
      continue;
    }

    if (char === '\\' && !inSingleQuotes) {
      escapeNext = true;
      continue;
    }

    if (char === "'" && !inDoubleQuotes) {
      inSingleQuotes = !inSingleQuotes;
      continue;
    }

    if (char === '"' && !inSingleQuotes) {
      inDoubleQuotes = !inDoubleQuotes;
      continue;
    }

    if (char === ' ' || char === '\t') {
      if (inSingleQuotes || inDoubleQuotes) {
        currentToken += char;
      } else if (currentToken.length > 0) {
        tokens.push(currentToken);
        currentToken = '';
      }
      continue;
    }

    if (char === '|' && !inSingleQuotes && !inDoubleQuotes) {
      if (currentToken.length > 0) tokens.push(currentToken);
      tokens.push('|');
      currentToken = '';
      continue;
    }

    // append char
    currentToken += char;
  }

  if (currentToken.length > 0) {
    tokens.push(currentToken);
  }

  return tokens;
}

module.exports = { tokenize };
