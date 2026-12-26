const { createApp } = require('./app');
const { createPool, migrate } = require('./db');

async function main() {
  const pool = createPool();
  await migrate(pool);
  const port = process.env.PORT || 3000;
  createApp(pool).listen(port, () => console.log(`Running at http://localhost:${port}`));
}

main().catch((err) => {
  console.error('Startup failed:', err.message || err);
  process.exit(1);
});
