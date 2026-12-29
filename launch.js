const { spawn } = require('child_process');
const path = require('path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const electronBin = path.join(
  __dirname,
  'node_modules',
  'electron',
  'dist',
  process.platform === 'win32' ? 'electron.exe' : 'electron'
);

const child = spawn(electronBin, ['.'], {
  cwd: __dirname,
  env,
  detached: true,
  stdio: 'ignore',
});

child.unref();
