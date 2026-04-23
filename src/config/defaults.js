const fs = require('fs');
const path = require('path');
const appDataPath = process.env.APPDATA || (process.platform == 'darwin' ? process.env.HOME + '/Library/Preferences' : process.env.HOME + "/.local/share");
const configDir = path.join(appDataPath, 'pengushell');
const configFile = path.join(configDir, 'config.json');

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
        fs.mkdirSync(configDir, { recursive: true });
    }
    if (!fs.existsSync(configFile)) {
        fs.writeFileSync(configFile, JSON.stringify(defaultSettings, null, 2));
        return defaultSettings;
    }
    try {
        const data = fs.readFileSync(configFile, 'utf8');
        return Object.assign({}, defaultSettings, JSON.parse(data));
    } catch(err) {
        return defaultSettings;
    }
}

module.exports = {
    loadConfig,
    configFile
};
