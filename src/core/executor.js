const { getCommand } = require('../registry/commandRegistry');
const { PassThrough } = require('stream');
const { spawn } = require('child_process');

function runSystemFallback(parsedParams, stdin, stdout, stderr, isSingleCommand) {
  return new Promise((resolve, reject) => {
    // For single commands without pipe, use inherit to allow interactive TTY
    const stdioOpt = isSingleCommand
      ? [process.stdin, process.stdout, process.stderr]
      : ['pipe', 'pipe', process.stderr];

    let targetCmd = parsedParams.command;
    let targetArgs = parsedParams.rawArgs;

    if (process.platform === 'win32') {
      targetArgs = ['/c', targetCmd, ...targetArgs];
      targetCmd = process.env.comspec || 'cmd.exe';
    }

    const child = spawn(targetCmd, targetArgs, {
      stdio: stdioOpt
    });

    if (!isSingleCommand) {
      // Piping Mode
      if (stdin !== process.stdin && stdin) {
        stdin.pipe(child.stdin);
      }

      child.stdout.on('data', (data) => {
        stdout.write(data);
      });

      child.stderr.on('data', (data) => {
        stderr.write(data);
      });
    }

    child.on('close', (code) => {
      // we usually don't reject on non-zero, just resolve and let shell continue
      resolve(code);
    });

    child.on('error', (err) => {
      stderr.write(`pengushell: command not found: ${parsedParams.command}\n`);
      resolve(1); // resolve rather than reject to avoid killing the shell REPL
    });
  });
}

async function executePipeline(pipeline, processStdin, processStdout) {
  if (!pipeline || pipeline.length === 0) return;

  // Single command execution
  if (pipeline.length === 1) {
    const parsedParams = pipeline[0];
    const cmd = getCommand(parsedParams.command);

    if (!cmd) {
      await runSystemFallback(parsedParams, processStdin, processStdout, processStdout, true);
      return;
    }

    try {
      await cmd.execute({
        args: parsedParams.args,
        rawArgs: parsedParams.rawArgs,
        flags: parsedParams.flags,
        stdin: processStdin,
        stdout: processStdout,
        stderr: processStdout
      });
    } catch (e) {
      throw e;
    }
    return;
  }

  // Pipeline execution
  let currentStdin = processStdin;
  for (let i = 0; i < pipeline.length; i++) {
    const parsedParams = pipeline[i];
    const cmd = getCommand(parsedParams.command);
    const isLast = i === pipeline.length - 1;
    const currentStdout = isLast ? processStdout : new PassThrough();

    if (!cmd) {
      await runSystemFallback(parsedParams, currentStdin, currentStdout, processStdout, false);
    } else {
      try {
        await cmd.execute({
          args: parsedParams.args,
          rawArgs: parsedParams.rawArgs,
          flags: parsedParams.flags,
          stdin: currentStdin,
          stdout: currentStdout,
          stderr: processStdout
        });
      } catch (e) {
        throw e;
      }
    }

    currentStdin = currentStdout;
  }
}

module.exports = { executePipeline };
