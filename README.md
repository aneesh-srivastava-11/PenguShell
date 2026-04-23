# PenguShell

A lightweight compatibility layer for Windows PowerShell that allows users to run typical Linux commands natively.

## Features Let 
✨ Fully natively Node.js - No external Linux binaries or WSL required.
✨ Nano MVP text editor with raw mode handling
✨ Commands Supported:
   - `pwd`, `cd`, `clear`, `echo`, `whoami`, `hostname`
   - `ls` (with `-l`, `-a` flags)
   - `cat` `-n`
   - `mkdir` `-p`, `rm` `-rf`, `cp` `-r`, `mv`, `touch`
   - `grep` `-i`, `-n`, `-v`, `-c` with full stream pipe `|` support.
✨ Green Hacker UI with Windows path conversions under the hood (`/c/Users/...`)

## Usage

```bash
npm install -g .
pengushell
```

## Config
Will be generated at `%APPDATA%/pengushell/config.json` automatically on first run.
