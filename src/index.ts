import { startStdioServer } from './server.js';
import { startRemoteServer } from './remote/server.js';

const start=process.env.MCP_SERVER_URL
  ? startRemoteServer()
  : startStdioServer();

start.catch(error=>{
  console.error(error instanceof Error?error.message:String(error));
  process.exitCode=1;
});
