import { spawn } from 'child_process';

const BACKEND_PORT = '8787';
const children = [
  spawn('./backend', [], { stdio: 'inherit', env: { ...process.env, PORT: BACKEND_PORT } }),
  spawn(process.execPath, ['server.js'], { stdio: 'inherit', env: process.env }),
];

const stop = (code) => {
  process.exitCode ||= code;
  children.forEach((child) => child.kill('SIGTERM'));
};

children.forEach((child) => {
  child.on('error', (error) => { console.error(error.message); stop(1); });
  child.on('exit', (code) => stop(code ?? 1));
});
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
