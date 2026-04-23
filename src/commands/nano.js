const fs = require('fs');
const readline = require('readline');
const { colors } = require('../utils/colors');
const { toWinStyle } = require('../utils/pathNormalizer');
const path = require('path');

const KEYS = {
  CTRL_X: '\u0018',
  CTRL_O: '\u000f',
  CTRL_C: '\u0003',
  UP: '\u001b[A',
  DOWN: '\u001b[B',
  RIGHT: '\u001b[C',
  LEFT: '\u001b[D',
  BACKSPACE: '\b',
  BACKSPACE2: '\x7f',
  ENTER: '\r',
  DELETE: '\u001b[3~'
};

module.exports = {
  nano: {
    name: 'nano',
    execute({ args, stdin, stdout }) {
      return new Promise((resolve, reject) => {
        let filePath = args[0];
        let fullPath = null;
        let buffer = [''];
        let cursorX = 0;
        let cursorY = 0;
        let isModified = false;
        let promptMode = false;
        let promptMessage = '';
        let promptCallback = null;

        if (filePath) {
           fullPath = path.resolve(toWinStyle(filePath));
           if (fs.existsSync(fullPath)) {
               try {
                  const content = fs.readFileSync(fullPath, 'utf8');
                  buffer = content.split(/\r?\n/);
                  if (buffer.length === 0) buffer = [''];
               } catch (e) {
                   reject(new Error(`nano: ${e.message}`));
                   return;
               }
           }
        }

        const render = () => {
          stdout.write('\x1bc'); // clear screen
          
          // Header
          const header = `  UWU NANO 1.0     ${filePath || 'New Buffer'}     ${isModified ? '*' : ' '}`;
          stdout.write(`${colors.bgBlack}${colors.brightGreen}${header.padEnd(process.stdout.columns)}${colors.reset}\n`);

          // Body
          const availableRows = process.stdout.rows - 4; // header, msg, shortcuts
          for (let i = 0; i < availableRows; i++) {
             if (i < buffer.length) {
                stdout.write(`${buffer[i]}\x1b[K\n`); // \x1b[K clears rest of line
             } else {
                stdout.write(`\x1b[K\n`);
             }
          }

          // Footer info / shortcuts
          if (promptMode) {
              stdout.write(`\x1b[K\n${colors.brightGreen}${promptMessage}${colors.reset}\n`);
          } else {
              stdout.write(`\x1b[K\n`);
              stdout.write(`${colors.bgBlack}${colors.brightGreen}^X Exit   ^O Save   ^C Cancel${colors.reset}\n`);
          }

          // Move cursor to correct position (accounting for header)
          stdout.write(`\x1b[${cursorY + 2};${cursorX + 1}H`);
        };

        const exitNano = () => {
           if (stdin.isTTY) stdin.setRawMode(false);
           stdin.removeListener('data', onData);
           stdout.write('\x1bc'); 
           resolve();
        };

        const saveFile = () => {
            if (!fullPath) {
                promptMode = true;
                promptMessage = 'File Name to Write: ';
                promptCallback = (input) => {
                    if (input) {
                        filePath = input;
                        fullPath = path.resolve(toWinStyle(filePath));
                        fs.writeFileSync(fullPath, buffer.join('\n'));
                        isModified = false;
                    }
                    promptMode = false;
                    render();
                };
            } else {
                fs.writeFileSync(fullPath, buffer.join('\n'));
                isModified = false;
                render();
            }
        };

        if (stdin.isTTY) {
            stdin.setRawMode(true);
        }
        
        let promptInputBuffer = '';

        const onData = (data) => {
            const char = data.toString('utf8');

            if (promptMode) {
                if (char === KEYS.ENTER) {
                    const ans = promptInputBuffer;
                    promptInputBuffer = '';
                    promptCallback(ans.trim());
                } else if (char === KEYS.CTRL_C) {
                    promptMode = false;
                    promptInputBuffer = '';
                    render();
                } else if (char === KEYS.BACKSPACE || char === KEYS.BACKSPACE2) {
                    promptInputBuffer = promptInputBuffer.slice(0, -1);
                    promptMessage = promptMessage.substring(0, promptMessage.lastIndexOf(':') + 2) + promptInputBuffer;
                    render();
                } else {
                    promptInputBuffer += char;
                    promptMessage += char;
                    render();
                }
                return;
            }

            if (char === KEYS.CTRL_C) {
                if (isModified) {
                    promptMode = true;
                    promptMessage = "Save modified buffer? (Y/N): ";
                    promptCallback = (ans) => {
                         if (ans.toLowerCase() === 'y') {
                             saveFile();
                             exitNano();
                         } else {
                             exitNano();
                         }
                    };
                    render();
                } else {
                    exitNano();
                }
            } else if (char === KEYS.CTRL_X) {
                 if (isModified) {
                    promptMode = true;
                    promptMessage = "Save modified buffer? (Y/N): ";
                    promptCallback = (ans) => {
                         if (ans.toLowerCase() === 'y') {
                             saveFile();
                             exitNano();
                         } else {
                             exitNano();
                         }
                    };
                    render();
                 } else {
                     exitNano();
                 }
            } else if (char === KEYS.CTRL_O) {
                saveFile();
            } else if (char === KEYS.UP) {
                if (cursorY > 0) cursorY--;
                cursorX = Math.min(cursorX, buffer[cursorY].length);
            } else if (char === KEYS.DOWN) {
                if (cursorY < buffer.length - 1) cursorY++;
                cursorX = Math.min(cursorX, buffer[cursorY].length);
            } else if (char === KEYS.LEFT) {
                if (cursorX > 0) cursorX--;
                else if (cursorY > 0) {
                    cursorY--;
                    cursorX = buffer[cursorY].length;
                }
            } else if (char === KEYS.RIGHT) {
                if (cursorX < buffer[cursorY].length) cursorX++;
                else if (cursorY < buffer.length - 1) {
                    cursorY++;
                    cursorX = 0;
                }
            } else if (char === KEYS.BACKSPACE || char === KEYS.BACKSPACE2) {
                if (cursorX > 0) {
                    const line = buffer[cursorY];
                    buffer[cursorY] = line.slice(0, cursorX - 1) + line.slice(cursorX);
                    cursorX--;
                    isModified = true;
                } else if (cursorY > 0) {
                    const prevLen = buffer[cursorY - 1].length;
                    buffer[cursorY - 1] += buffer[cursorY];
                    buffer.splice(cursorY, 1);
                    cursorY--;
                    cursorX = prevLen;
                    isModified = true;
                }
            } else if (char === KEYS.ENTER) {
                const line = buffer[cursorY];
                const nextLine = line.slice(cursorX);
                buffer[cursorY] = line.slice(0, cursorX);
                buffer.splice(cursorY + 1, 0, nextLine);
                cursorY++;
                cursorX = 0;
                isModified = true;
            } else {
                // Ignore other escape sequences roughly
                if (char.length > 1 && char.startsWith('\u001b')) return;
                
                const line = buffer[cursorY] || '';
                buffer[cursorY] = line.slice(0, cursorX) + char + line.slice(cursorX);
                cursorX += char.length;
                isModified = true;
            }
            render();
        };

        render();
        stdin.on('data', onData);
      });
    }
  }
};
