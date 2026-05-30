const assert = require('assert');
const { tokenize } = require('../src/core/lexer');
const { parsePipeline } = require('../src/core/parser');
const { loadConfig, saveConfig } = require('../src/config/defaults');
const { getCommand } = require('../src/registry/commandRegistry');
const { PassThrough } = require('stream');

console.log('🧪 Starting PenguShell Test Suite...\n');

// 1. Lexer Tests
try {
  console.log('Testing Lexer Tokenization...');
  const tokens1 = tokenize('echo "hello world" | grep hello');
  assert.deepStrictEqual(tokens1, ['echo', 'hello world', '|', 'grep', 'hello']);

  const tokens2 = tokenize('ls -la');
  assert.deepStrictEqual(tokens2, ['ls', '-la']);
  
  const tokens3 = tokenize('echo "hello \\" world"');
  assert.deepStrictEqual(tokens3, ['echo', 'hello " world']);

  console.log('✅ Lexer tests passed!');
} catch (err) {
  console.error('❌ Lexer tests failed!', err);
  process.exit(1);
}

// 2. Parser Tests
try {
  console.log('Testing Parser pipeline creation...');
  const pipeline = parsePipeline('cat file.txt | grep -i "hello"');
  assert.strictEqual(pipeline.length, 2);
  assert.strictEqual(pipeline[0].command, 'cat');
  assert.deepStrictEqual(pipeline[0].args, ['file.txt']);
  assert.strictEqual(pipeline[1].command, 'grep');
  assert.deepStrictEqual(pipeline[1].args, ['hello']);
  assert.strictEqual(pipeline[1].flags.i, true);
  console.log('✅ Parser tests passed!');
} catch (err) {
  console.error('❌ Parser tests failed!', err);
  process.exit(1);
}

// 3. Globbing Expansion Tests
try {
  console.log('Testing Glob/Wildcard Expansion...');
  const pipeline = parsePipeline('ls *.json');
  assert.strictEqual(pipeline.length, 1);
  
  // Should match package.json and package-lock.json in the current working directory
  const args = pipeline[0].args;
  assert.ok(args.includes('package.json'));
  assert.ok(args.includes('package-lock.json'));
  console.log('✅ Globbing tests passed!');
} catch (err) {
  console.error('❌ Globbing tests failed!', err);
  process.exit(1);
}

// 4. Config Tests
try {
  console.log('Testing Configuration loading and validation...');
  const config = loadConfig();
  assert.ok(config.hasOwnProperty('useColors'));
  assert.ok(config.hasOwnProperty('hackerGreenMode'));
  
  const originalVal = config.useColors;
  saveConfig({ ...config, useColors: !originalVal });
  const updated = loadConfig();
  assert.strictEqual(updated.useColors, !originalVal);
  
  saveConfig({ ...config, useColors: originalVal });
  console.log('✅ Configuration tests passed!');
} catch (err) {
  console.error('❌ Configuration tests failed!', err);
  process.exit(1);
}

// 5. Command execution validation
try {
  console.log('Testing Built-in commands output...');
  
  const echoCmd = getCommand('echo');
  let outputData = '';
  const mockStdout = new PassThrough();
  mockStdout.on('data', chunk => {
    outputData += chunk.toString();
  });
  
  echoCmd.execute({
    args: ['hello', 'pengu'],
    flags: {},
    stdout: mockStdout
  });
  
  assert.strictEqual(outputData, 'hello pengu\n');
  console.log('✅ Echo command test passed!');
} catch (err) {
  console.error('❌ Command execution tests failed!', err);
  process.exit(1);
}

console.log('\n🎉 All tests passed successfully!');
process.exit(0);
