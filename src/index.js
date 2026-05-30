const { loadConfig, saveConfig, configFile } = require('./config/defaults');
const { startRepl } = require('./core/repl');
const { parsePipeline } = require('./core/parser');
const { executePipeline } = require('./core/executor');
const { chalk, errorMsg, hackerGreen } = require('./utils/colors');
const prompts = require('prompts');

function printHelp() {
  console.log(hackerGreen('PenguShell - Windows PowerShell Compatibility Layer'));
  console.log('\nUsage:');
  console.log('  pengushell                    Start interactive shell (REPL)');
  console.log('  pengushell <command> [args]   Execute command directly and exit');
  console.log('  pengushell config [action]    Manage configuration');
  console.log('\nConfig Actions:');
  console.log('  interactive                   Start interactive config manager (default)');
  console.log('  list / show                   Display current configuration settings');
  console.log('  path                          Print the path of the config file');
  console.log('  set <key> <value>             Update a specific configuration value');
  console.log('\nOptions:');
  console.log('  -h, --help                    Show this help message');
  console.log('  -v, --version                 Show version info');
  console.log('\nBuilt-in Commands:');
  console.log('  ls, pwd, cd, clear, echo, whoami, hostname, cat, mkdir, rm, cp, mv, touch, grep, nano');
}

async function interactiveConfig() {
  const current = loadConfig();
  const response = await prompts([
    {
      type: 'toggle',
      name: 'useColors',
      message: 'Enable colorized output?',
      initial: current.useColors,
      active: 'yes',
      inactive: 'no'
    },
    {
      type: 'toggle',
      name: 'hackerGreenMode',
      message: 'Enable hacker green terminal styling?',
      initial: current.hackerGreenMode,
      active: 'yes',
      inactive: 'no'
    }
  ]);
  
  if (response.useColors !== undefined && response.hackerGreenMode !== undefined) {
    const updated = {
      ...current,
      useColors: response.useColors,
      hackerGreenMode: response.hackerGreenMode
    };
    saveConfig(updated);
    console.log(chalk.green('✔ Configuration saved successfully!'));
  } else {
    console.log(chalk.yellow('Configuration changes cancelled.'));
  }
}

async function main() {
  const args = process.argv.slice(2);

  // 1. Version Check
  if (args.includes('-v') || args.includes('--version')) {
    console.log(`PenguShell v${require('../package.json').version}`);
    process.exit(0);
  }

  // 2. Help Check
  if (args.includes('-h') || args.includes('--help')) {
    printHelp();
    process.exit(0);
  }

  // 3. Config Subcommands
  if (args[0] === 'config') {
    const configAction = args[1];
    if (!configAction || configAction === 'interactive') {
      await interactiveConfig();
    } else if (configAction === 'list' || configAction === 'show') {
      const current = loadConfig();
      console.log(chalk.cyan(`Config file: ${configFile}`));
      console.log(JSON.stringify(current, null, 2));
    } else if (configAction === 'path') {
      console.log(configFile);
    } else if (configAction === 'set') {
      const key = args[2];
      const val = args[3];
      if (!key || val === undefined) {
        console.error(errorMsg('Usage: pengushell config set <key> <value>'));
        process.exit(1);
      }
      const current = loadConfig();
      let typedVal = val;
      if (val === 'true') typedVal = true;
      if (val === 'false') typedVal = false;
      
      current[key] = typedVal;
      if (saveConfig(current)) {
        console.log(chalk.green(`✔ Saved ${key} = ${typedVal}`));
      } else {
        console.error(errorMsg('Failed to save config.'));
        process.exit(1);
      }
    } else {
      console.error(errorMsg(`Unknown config command: ${configAction}`));
      console.log('Available config actions: interactive, list, path, set');
      process.exit(1);
    }
    process.exit(0);
  }

  // 4. Start REPL Mode
  if (args.length === 0) {
    startRepl();
    return;
  }

  // 5. Direct Execution Mode (e.g. pengushell ls -la)
  let cmdString;
  if (args.length === 1) {
    cmdString = args[0];
  } else {
    cmdString = args.map(arg => {
      if (arg.includes(' ') || arg.includes('|') || arg.includes('>') || arg.includes('<')) {
        return `"${arg.replace(/"/g, '\\"')}"`;
      }
      return arg;
    }).join(' ');
  }

  try {
    const pipeline = parsePipeline(cmdString);
    await executePipeline(pipeline, process.stdin, process.stdout);
    process.exit(process.exitCode !== undefined ? process.exitCode : 0);
  } catch (err) {
    console.error(errorMsg(`pengushell: ${err.message}`));
    process.exit(1);
  }
}

module.exports = { main };
