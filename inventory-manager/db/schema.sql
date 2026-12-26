CREATE TABLE IF NOT EXISTS items (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100)  NOT NULL,
  sku        VARCHAR(40)   NOT NULL UNIQUE,
  category   VARCHAR(50)   NOT NULL,
  quantity   INTEGER       NOT NULL CHECK (quantity >= 0),
  price      NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  created_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS items_category_idx ON items (category);
