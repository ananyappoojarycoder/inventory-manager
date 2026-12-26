const MAX_INT = 2147483647;

function validateItem(body) {
  const data = body && typeof body === 'object' ? body : {};
  const errors = {};
  const item = {};

  for (const [field, max] of [['name', 100], ['sku', 40], ['category', 50]]) {
    const value = typeof data[field] === 'string' ? data[field].trim() : '';
    if (!value) errors[field] = 'This field is required.';
    else if (value.length > max) errors[field] = `Use ${max} characters or fewer.`;
    else if (value.includes('\0')) errors[field] = 'Remove the invalid character.';
    item[field] = field === 'sku' ? value.toUpperCase() : value;
  }

  const quantity = data.quantity;
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_INT) {
    errors.quantity = 'Enter a whole number, 0 or more.';
  }
  item.quantity = quantity;

  const price = data.price;
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > 99999999.99) {
    errors.price = 'Enter a price between 0 and 99,999,999.99.';
  }
  item.price = price;

  return { item, errors, valid: Object.keys(errors).length === 0 };
}

module.exports = { validateItem, MAX_INT };
