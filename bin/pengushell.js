#!/usr/bin/env node

const { startRepl } = require('../src/core/repl');

// Handle Ctrl+C globally to prevent exit easily if wanted,
// though readline usually catches it first
process.on('SIGINT', () => {
  // Handled by REPL
});

// Start the interactive shell
startRepl();
