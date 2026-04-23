const path = require('path');

// Convert C:\Users\name to /c/Users/name
function toLinuxStyle(winPath) {
  if (!winPath) return '/';
  
  // Normalize slashes
  let linuxPath = winPath.replace(/\\/g, '/');
  
  // Handle drive letter C:/ -> /c/
  const driveMatch = linuxPath.match(/^([a-zA-Z]):\/(.*)$/);
  if (driveMatch) {
    const drive = driveMatch[1].toLowerCase();
    const rest = driveMatch[2];
    linuxPath = `/${drive}/${rest}`;
  } else {
    const driveMatchRoot = linuxPath.match(/^([a-zA-Z]):$/);
    if(driveMatchRoot) {
        linuxPath = `/${driveMatchRoot[1].toLowerCase()}`;
    }
  }
  
  // Remove trailing slash unless it's just root
  if (linuxPath.length > 1 && linuxPath.endsWith('/')) {
    linuxPath = linuxPath.slice(0, -1);
  }
  
  return linuxPath;
}

// Convert /c/Users/name to C:\Users\name
function toWinStyle(linuxPath) {
  if (!linuxPath) return process.cwd();
  
  // Convert /c/ to C:\
  const driveMatch = linuxPath.match(/^\/([a-zA-Z])(?:\/(.*))?$/);
  if (driveMatch) {
    const drive = driveMatch[1].toUpperCase();
    const rest = driveMatch[2] || '';
    return path.normalize(`${drive}:\\${rest}`);
  }
  
  // If it's just / return current drive root (assuming C:\ as default)
  if (linuxPath === '/') {
    const currentDrive = path.parse(process.cwd()).root;
    return currentDrive;
  }
  
  // Otherwise, probably relative, just normalize
  return path.normalize(linuxPath);
}

module.exports = {
  toLinuxStyle,
  toWinStyle
};
