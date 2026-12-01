import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { Certificate } from './models/Certificate.js';
import { createApp } from './app.js';

async function startServer() {
  await connectDatabase(env.mongodbUri);
  await Certificate.syncIndexes();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(
      `E-Certificate API listening on port ${env.port} (${env.nodeEnv})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
