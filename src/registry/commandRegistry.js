const systemCmds = require('../commands/system');
const fsCmds = require('../commands/filesystem');
const searchCmds = require('../commands/search');
const nanoCmd = require('../commands/nano');

const registry = {
  ...systemCmds,
  ...fsCmds,
  ...searchCmds,
  ...nanoCmd
};

function getCommand(name) {
  return registry[name] || null;
}

function registerCommand(name, cmdObj) {
  registry[name] = cmdObj;
}

module.exports = {
  getCommand,
  registerCommand
};
