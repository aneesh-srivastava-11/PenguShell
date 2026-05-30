const chalk = require('chalk');
const { loadConfig } = require('../config/defaults');

const config = loadConfig();
if (!config.useColors) {
  chalk.level = 0;
}

function hackerGreen(text) {
  if (config.hackerGreenMode) {
    return chalk.bgBlack.greenBright(text);
  }
  return chalk.greenBright(text);
}

function colorizePath(pathStr) {
  return chalk.blueBright(pathStr);
}

function errorMsg(text) {
  return chalk.red(text);
}

module.exports = {
  hackerGreen,
  colorizePath,
  errorMsg,
  chalk
};
