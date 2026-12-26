const express = require('express');
const { validateItem, MAX_INT } = require('./validate');

const LOW_STOCK = 5;
// Allow-list: user input never goes into the SQL text directly.
const SORTABLE = { name: 'name', quantity: 'quantity', price: 'price', updated: 'updated_at' };
const COLUMNS = 'id, name, sku, category, quantity, price::float8 AS price, updated_at';

const text = (v) => (typeof v === 'string' ? v.replaceAll('\0', '').trim().slice(0, 100) : '');
const positiveInt = (v, fallback) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? Math.min(n, MAX_INT) : fallback;
};

function itemsRouter(pool) {
  const router = express.Router();

  router.param('id', (req, res, next, id) => {
    if (!/^\d+$/.test(id) || Number(id) > MAX_INT) {
      return res.status(400).json({ error: 'Invalid item id.' });
    }
    next();
  });

  // List with search, filters, sorting and pagination
  router.get('/', async (req, res) => {
    const where = [];
    const params = [];
    const q = text(req.query.q);
    const category = text(req.query.category);

    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
      where.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length})`);
    }
    if (category) {
      params.push(category);
      where.push(`category = $${params.length}`);
    }
    if (req.query.stock === 'out') where.push('quantity = 0');
    if (req.query.stock === 'low') where.push(`quantity BETWEEN 1 AND ${LOW_STOCK}`);

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sort = Object.hasOwn(SORTABLE, req.query.sort) ? SORTABLE[req.query.sort] : 'updated_at';
    const order = req.query.order === 'asc' ? 'ASC' : 'DESC';
    const limit = Math.min(positiveInt(req.query.limit, 10), 50);

    const count = await pool.query(`SELECT count(*)::int AS total FROM items ${whereSql}`, params);
    const total = count.rows[0].total;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(positiveInt(req.query.page, 1), totalPages);

    const { rows } = await pool.query(
      `SELECT ${COLUMNS} FROM items ${whereSql}
       ORDER BY ${sort} ${order}, id ${order}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    );

    res.json({ items: rows, page, limit, total, totalPages });
  });

  router.get('/categories', async (req, res) => {
    const { rows } = await pool.query('SELECT DISTINCT category FROM items ORDER BY category');
    res.json(rows.map((r) => r.category));
  });

  router.get('/:id', async (req, res) => {
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM items WHERE id = $1`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Item not found.' });
    res.json(rows[0]);
  });

  router.post('/', async (req, res) => {
    const { item, errors, valid } = validateItem(req.body);
    if (!valid) return res.status(400).json({ error: 'Check the highlighted fields.', fields: errors });
    const { rows } = await pool.query(
      `INSERT INTO items (name, sku, category, quantity, price)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
      [item.name, item.sku, item.category, item.quantity, item.price]
    );
    res.status(201).json(rows[0]);
  });

  router.put('/:id', async (req, res) => {
    const { item, errors, valid } = validateItem(req.body);
    if (!valid) return res.status(400).json({ error: 'Check the highlighted fields.', fields: errors });
    const { rows } = await pool.query(
      `UPDATE items SET name=$1, sku=$2, category=$3, quantity=$4, price=$5, updated_at=now()
       WHERE id=$6 RETURNING ${COLUMNS}`,
      [item.name, item.sku, item.category, item.quantity, item.price, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Item not found.' });
    res.json(rows[0]);
  });

  router.delete('/:id', async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM items WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Item not found.' });
    res.status(204).end();
  });

  return router;
}

module.exports = { itemsRouter };
