const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  brightGreen: '\x1b[92m',
  bgBlack: '\x1b[40m',
  blue: '\x1b[34m',
  brightBlue: '\x1b[94m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m'
};

function hackerGreen(text) {
  return `${colors.brightGreen}${colors.bgBlack}${text}${colors.reset}`;
}

function colorizePath(pathStr) {
  // Paths in blue
  return `${colors.brightBlue}${pathStr}${colors.reset}`;
}

function errorMsg(text) {
  return `${colors.red}${text}${colors.reset}`;
}

module.exports = {
  colors,
  hackerGreen,
  colorizePath,
  errorMsg
};
