import { startMcpServer } from './server.js';

startMcpServer().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
