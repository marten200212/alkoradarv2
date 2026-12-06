'use strict';
const { execFileSync } = require('node:child_process');
const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.js', '*.cjs'],
  { encoding: 'utf8' }
)
  .split('\0')
  .filter(Boolean);
for (const file of files) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
