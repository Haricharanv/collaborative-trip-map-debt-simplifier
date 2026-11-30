import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDB();
  const { server } = createApp();
  server.listen(PORT, () => {
    console.log(`Collaborative Trip Map & Debt Simplifier API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start API server:', err);
  process.exit(1);
});
