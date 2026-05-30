const { getCommand } = require('../registry/commandRegistry');
const { PassThrough } = require('stream');
const { spawn } = require('child_process');

function runSystemFallback(parsedParams, stdin, stdout, stderr, isSingleCommand) {
  return new Promise((resolve) => {
    const stdioOpt = isSingleCommand
      ? ['inherit', 'inherit', 'inherit']
      : ['pipe', 'pipe', 'inherit'];

    const child = spawn(parsedParams.command, parsedParams.rawArgs, {
      stdio: stdioOpt,
      shell: true
    });

    if (!isSingleCommand) {
      if (stdin !== process.stdin && stdin) {
        stdin.pipe(child.stdin);
      }

      child.stdout.on('data', (data) => {
        stdout.write(data);
      });
    }

    child.on('close', (code) => {
      if (!isSingleCommand && stdout !== process.stdout && typeof stdout.end === 'function') {
        stdout.end();
      }
      resolve(code);
    });

    child.on('error', (err) => {
      stderr.write(`pengushell: command not found: ${parsedParams.command}\n`);
      if (!isSingleCommand && stdout !== process.stdout && typeof stdout.end === 'function') {
        stdout.end();
      }
      resolve(1);
    });
  });
}

async function executePipeline(pipeline, processStdin, processStdout) {
  if (!pipeline || pipeline.length === 0) return;

  if (pipeline.length === 1) {
    const parsedParams = pipeline[0];
    const cmd = getCommand(parsedParams.command);

    if (!cmd) {
      await runSystemFallback(parsedParams, processStdin, processStdout, processStdout, true);
      return;
    }

    await cmd.execute({
      args: parsedParams.args,
      rawArgs: parsedParams.rawArgs,
      flags: parsedParams.flags,
      stdin: processStdin,
      stdout: processStdout,
      stderr: processStdout
    });
    return;
  }

  const streams = [processStdin];
  for (let i = 0; i < pipeline.length - 1; i++) {
    streams.push(new PassThrough());
  }
  streams.push(processStdout);

  const promises = [];
  for (let i = 0; i < pipeline.length; i++) {
    const parsedParams = pipeline[i];
    const cmd = getCommand(parsedParams.command);
    const cmdStdin = streams[i];
    const cmdStdout = streams[i + 1];

    if (!cmd) {
      promises.push(runSystemFallback(parsedParams, cmdStdin, cmdStdout, processStdout, false));
    } else {
      promises.push(
        Promise.resolve()
          .then(() => cmd.execute({
            args: parsedParams.args,
            rawArgs: parsedParams.rawArgs,
            flags: parsedParams.flags,
            stdin: cmdStdin,
            stdout: cmdStdout,
            stderr: processStdout
          }))
          .then(() => {
            if (cmdStdout !== processStdout && typeof cmdStdout.end === 'function') {
              cmdStdout.end();
            }
          })
          .catch((err) => {
            if (cmdStdout !== processStdout && typeof cmdStdout.end === 'function') {
              cmdStdout.end();
            }
            throw err;
          })
      );
    }
  }

  await Promise.all(promises);
}

module.exports = { executePipeline };
