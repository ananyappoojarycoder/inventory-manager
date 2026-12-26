const path = require('node:path');
const express = require('express');
const { itemsRouter } = require('./items');

function createApp(pool) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  app.use('/api/items', itemsRouter(pool));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found.' }));

  // Express 5 forwards errors thrown in async handlers to this function.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Check the highlighted fields.', fields: { sku: 'This SKU is already in use.' } });
    }
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON.' });
    if (err.status && err.status < 500) return res.status(err.status).json({ error: 'Invalid request.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
  });

  return app;
}

module.exports = { createApp };
