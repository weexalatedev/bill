import app from './app.js';
import { clerkEnabled, env, r2Enabled } from './env.js';
import { isDbConnected } from './db.js';

app.listen(env.port, () => {
  console.log(`EnerOS API listening on http://localhost:${env.port}`);
  console.log(`  database: D1 ${isDbConnected() ? 'ready' : 'unavailable'}`);
  console.log(`  auth mode: ${clerkEnabled ? 'Clerk' : 'dev (demo credentials)'}`);
  console.log(`  storage:   ${r2Enabled ? 'Cloudflare R2' : 'disabled'}`);
  if (!clerkEnabled) {
    console.log(`  demo login: ${env.demo.email} / ${env.demo.password}`);
  }
});
