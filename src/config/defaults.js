const fs = require('fs');
const path = require('path');
const { z } = require('zod');

const appDataPath = process.env.APPDATA || (process.platform === 'darwin' ? path.join(process.env.HOME, 'Library/Preferences') : path.join(process.env.HOME, '.local/share'));
const configDir = path.join(appDataPath, 'pengushell');
const configFile = path.join(configDir, 'config.json');

// Define validation schema using Zod
const configSchema = z.object({
  useColors: z.boolean().default(true),
  hackerGreenMode: z.boolean().default(true),
  aliases: z.record(z.string()).default({
    "ll": "ls -l",
    "la": "ls -la"
  })
});

const defaultSettings = {
  useColors: true,
  hackerGreenMode: true,
  aliases: {
    "ll": "ls -l",
    "la": "ls -la"
  }
};

function loadConfig() {
  if (!fs.existsSync(configDir)) {
    try {
      fs.mkdirSync(configDir, { recursive: true });
    } catch (err) {
      // Fallback
    }
  }
  if (!fs.existsSync(configFile)) {
    try {
      fs.writeFileSync(configFile, JSON.stringify(defaultSettings, null, 2));
    } catch (err) {
      // Fallback
    }
    return defaultSettings;
  }
  try {
    const data = fs.readFileSync(configFile, 'utf8');
    const parsed = JSON.parse(data);
    return configSchema.parse(parsed);
  } catch (err) {
    return defaultSettings;
  }
}

function saveConfig(settings) {
  try {
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    const validated = configSchema.parse(settings);
    fs.writeFileSync(configFile, JSON.stringify(validated, null, 2));
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = {
  loadConfig,
  saveConfig,
  configFile
};
