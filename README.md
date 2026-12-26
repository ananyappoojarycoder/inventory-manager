# Inventory Manager

A full-stack CRUD app for tracking stock, built with Node.js, Express, PostgreSQL and plain HTML, CSS and JavaScript.

**Live demo:** _add your Render URL here after deploying_

## Features
- Create, read, update and delete items
- Search by name or SKU; filter by category and stock level; sort
- Server-side pagination (10 per page)
- Validation errors shown beside each field, duplicate SKU detection, retry on failed loads
- Loading, saving, deleting and empty states

## Run locally
Needs Node.js 20.6 or newer and PostgreSQL.

```bash
npm install
createdb inventory
cp .env.example .env      # then edit DATABASE_URL
npm run dev               # http://localhost:3000
```

The table is created automatically on startup.

## Tests
Use a separate, empty database, because the tests clear the `items` table.

```bash
createdb inventory_test
TEST_DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/inventory_test npm test
```

## Architecture

```
Browser (public/)  --JSON over HTTP-->  Express API (src/)  --SQL-->  PostgreSQL
```

| File | Responsibility |
|---|---|
| `public/` | Interface, API calls, loading and error states |
| `src/server.js` | Startup: connect, create schema, listen |
| `src/app.js` | Middleware, routes, central error handler |
| `src/items.js` | CRUD, search, filter and pagination queries |
| `src/validate.js` | Input validation |
| `src/db.js` | Connection pool and schema setup |
| `db/schema.sql` | Table definition and constraints |

### API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/items` | List. Query: `q`, `category`, `stock` (`low`, `out`), `sort` (`name`, `quantity`, `price`, `updated`), `order`, `page`, `limit` (max 50) |
| GET | `/api/items/categories` | Category names |
| GET | `/api/items/:id` | One item |
| POST | `/api/items` | Create |
| PUT | `/api/items/:id` | Replace |
| DELETE | `/api/items/:id` | Delete |
| GET | `/health` | Server and database check |

Item body: `{ "name", "sku", "category", "quantity", "price" }`

### Design choices
- Parameterised SQL and an allow-list of sort columns prevent SQL injection.
- The interface inserts data with `textContent`, which prevents stored script injection.
- Database constraints back up the API validation.

### Limitations
- There is no login, so anyone with the URL can change the data. Add authentication before storing real records.

## Deploy (Neon database + Render hosting)
1. Push this folder to a GitHub repository.
2. At [neon.com](https://neon.com), create a free project and copy its connection string.
3. At [render.com](https://render.com), choose **New > Blueprint** and select the repository.
4. When asked for `DATABASE_URL`, paste the Neon connection string.
5. Open the URL Render gives you and add it under **Live demo** above.

A free Render service sleeps after 15 minutes without traffic, so the next visit takes about a minute.
