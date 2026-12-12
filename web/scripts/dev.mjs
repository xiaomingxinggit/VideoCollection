import { createServer } from 'vite';
import { createSyncServer } from '../server/sync-server.mjs';

const backend = await createSyncServer();
backend.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? '同步服务端口 4177 已被占用，请关闭旧服务后重试。' : '同步服务启动失败。');
  process.exit(1);
});
await new Promise((resolve) => backend.listen(4177, '127.0.0.1', resolve));
const frontend = await createServer();
try {
  await frontend.listen();
  frontend.printUrls();
  console.log('同步服务 http://127.0.0.1:4177');
} catch (error) {
  backend.close();
  throw error;
}
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await backend.closeCollector();
  await frontend.close();
  backend.close(() => process.exit(0));
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
