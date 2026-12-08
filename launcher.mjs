// 智能一键启动器：如果 8083 端口已在运行则直接打开网页；否则静默启动本地服务并打开浏览器
import net from 'node:net';
import path from 'node:path';
import { exec, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8083;
const URL = `http://127.0.0.1:${PORT}/`;

function openBrowser() {
  exec(`start "" "${URL}"`);
}

const socket = net.createConnection({ host: '127.0.0.1', port: PORT });

socket.once('connect', () => {
  socket.destroy();
  openBrowser();
});

socket.once('error', () => {
  socket.destroy();
  const child = spawn(process.execPath, [path.join(ROOT, 'serve.mjs')], {
    cwd: ROOT,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
});
