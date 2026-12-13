import { createApp } from './app.js';
import { readConfig } from './config.js';
import { MetadataStore } from './database.js';
import { demoClock } from './domain/serviceEngine.js';

const config = readConfig();
const store = new MetadataStore(config.databasePath);
try { store.migrate(); }
catch (error) { store.close(); throw error; }
const server = createApp(store, { scope: config.scope, clock: demoClock(config.businessDate) },{config:config.ai}).listen(config.port, config.host, () => {
  console.log(`Service Autopilot listening at http://${config.host}:${config.port}`);
});
server.on('error', (error) => { store.close(); console.error(error.message); process.exitCode = 1; });
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close(() => { store.close(); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
