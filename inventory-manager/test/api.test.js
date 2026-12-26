const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { createPool, migrate } = require('../src/db');

// Use a throwaway database: these tests empty the items table.
const url = process.env.TEST_DATABASE_URL;

test('items API', { skip: !url && 'set TEST_DATABASE_URL to run' }, async (t) => {
  const pool = createPool(url);
  await migrate(pool);
  await pool.query('TRUNCATE items RESTART IDENTITY');
  const server = createApp(pool).listen(0);
  t.after(async () => { server.close(); await pool.end(); });
  const base = `http://localhost:${server.address().port}/api/items`;
  const call = async (path = '', method = 'GET', body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : body && JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const item = { name: 'USB Cable', sku: 'usb-1', category: 'Electronics', quantity: 3, price: 199.5 };

  await t.test('creates and reads', async () => {
    const created = await call('', 'POST', item);
    assert.equal(created.status, 201);
    assert.equal(created.body.sku, 'USB-1');
    assert.equal((await call(`/${created.body.id}`)).body.price, 199.5);
  });

  await t.test('rejects bad input and duplicates', async () => {
    const bad = await call('', 'POST', { name: '', quantity: -1 });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.fields.name && bad.body.fields.quantity);
    assert.equal((await call('', 'POST', item)).status, 409);
    assert.equal((await call('', 'POST', '{oops')).status, 400);
    assert.equal((await call('/abc')).status, 400);
    assert.equal((await call('/99999')).status, 404);
  });

  await t.test('searches, filters and paginates', async () => {
    for (let i = 1; i <= 12; i++) {
      await call('', 'POST', { name: `Pen ${i}`, sku: `PEN-${i}`, category: 'Stationery', quantity: i === 1 ? 0 : 20, price: 10 });
    }
    const page2 = await call('?category=Stationery&page=2&limit=5');
    assert.equal(page2.body.total, 12);
    assert.equal(page2.body.totalPages, 3);
    assert.equal(page2.body.items.length, 5);
    assert.equal((await call('?q=usb')).body.total, 1);
    assert.equal((await call('?q=%25')).body.total, 0);
    assert.equal((await call('?stock=out')).body.total, 1);
    assert.equal((await call('?stock=low')).body.total, 1);
    assert.equal((await call('?page=999')).body.page, 2);
    assert.equal((await call('?sort=constructor')).status, 200);
  });

  await t.test('updates and deletes', async () => {
    const updated = await call('/1', 'PUT', { ...item, quantity: 50 });
    assert.equal(updated.body.quantity, 50);
    assert.equal((await call('/1', 'DELETE')).status, 204);
    assert.equal((await call('/1', 'DELETE')).status, 404);
    assert.equal((await call('/1', 'PUT', item)).status, 404);
  });
});
