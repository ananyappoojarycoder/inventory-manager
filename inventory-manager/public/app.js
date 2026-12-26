const $ = (id) => document.getElementById(id);
const form = $('form');
const state = { page: 1, q: '', category: '', stock: '', sort: 'updated:desc' };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
let editingId = null;
let saving = false;
let controller;

async function api(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('Cannot reach the server. Check your connection.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const error = new Error(data?.error || 'Request failed. Please try again.');
    error.fields = data?.fields;
    throw error;
  }
  return data;
}

function setStatus(message, isError = false) {
  $('status').textContent = message;
  $('status').className = isError ? 'error' : '';
}

function button(label, onClick, className = '') {
  const el = document.createElement('button');
  el.textContent = label;
  el.className = className;
  el.addEventListener('click', onClick);
  return el;
}

function render({ items, page, total, totalPages }) {
  $('rows').replaceChildren(...items.map((item) => {
    const tr = document.createElement('tr');
    const values = [item.name, item.sku, item.category, item.quantity, money.format(item.price)];
    values.forEach((value, i) => {
      const td = tr.insertCell();
      td.textContent = value; // textContent prevents HTML injection
      if (i >= 3) td.className = 'num';
    });
    tr.insertCell().append(
      button('Edit', () => openForm(item)),
      button('Delete', (e) => remove(item, e.target), 'danger')
    );
    return tr;
  }));
  state.page = page;
  $('page-info').textContent = `Page ${page} of ${totalPages} (${total} items)`;
  $('prev').disabled = page <= 1;
  $('next').disabled = page >= totalPages;
}

async function load() {
  controller?.abort(); // ignore slower, older requests
  const current = (controller = new AbortController());
  const [sort, order] = state.sort.split(':');
  const query = new URLSearchParams({ page: state.page, q: state.q, category: state.category, stock: state.stock, sort, order });

  document.querySelector('.table-wrap').classList.add('loading');
  $('retry').hidden = true;
  setStatus('Loading…');
  try {
    const data = await api(`/api/items?${query}`, { signal: current.signal });
    render(data);
    setStatus(data.total ? '' : 'No items found. Add one or change the filters.');
  } catch (err) {
    if (err.name === 'AbortError') return;
    setStatus(err.message, true);
    $('retry').hidden = false;
  }
  if (current === controller) document.querySelector('.table-wrap').classList.remove('loading');
}

async function loadCategories() {
  try {
    const categories = await api('/api/items/categories');
    if (state.category && !categories.includes(state.category)) {
      state.category = '';
      state.page = 1;
    }
    $('category').replaceChildren(new Option('All categories', ''), ...categories.map((c) => new Option(c, c)));
    $('category').value = state.category;
  } catch {
    // The list request reports connection problems.
  }
}

async function refresh() {
  await loadCategories();
  await load();
}

function openForm(item) {
  editingId = item?.id ?? null;
  form.reset();
  clearErrors();
  $('form-title').textContent = item ? 'Edit item' : 'Add item';
  if (item) for (const key of ['name', 'sku', 'category', 'quantity', 'price']) form.elements[key].value = item[key];
  $('dialog').showModal();
}

function clearErrors() {
  form.querySelectorAll('small').forEach((el) => (el.textContent = ''));
  $('form-error').textContent = '';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  const data = Object.fromEntries(new FormData(form));
  for (const key of ['quantity', 'price']) data[key] = data[key] === '' ? null : Number(data[key]);

  saving = true;
  $('save').disabled = $('cancel').disabled = true;
  $('save').textContent = 'Saving…';
  try {
    await api(editingId ? `/api/items/${editingId}` : '/api/items', {
      method: editingId ? 'PUT' : 'POST',
      body: JSON.stringify(data),
    });
    $('dialog').close();
    await refresh();
  } catch (err) {
    $('form-error').textContent = err.message;
    for (const [field, message] of Object.entries(err.fields || {})) {
      form.querySelector(`[data-for="${field}"]`).textContent = message;
    }
  } finally {
    saving = false;
    $('save').disabled = $('cancel').disabled = false;
    $('save').textContent = 'Save';
  }
});

async function remove(item, btn) {
  if (!confirm(`Delete "${item.name}"?`)) return;
  btn.disabled = true;
  btn.textContent = 'Deleting…';
  try {
    await api(`/api/items/${item.id}`, { method: 'DELETE' });
    await refresh();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Delete';
    setStatus(err.message, true);
  }
}

let timer;
$('search').addEventListener('input', (e) => {
  clearTimeout(timer);
  timer = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300);
});
for (const id of ['category', 'stock', 'sort']) {
  $(id).addEventListener('change', (e) => { state[id] = e.target.value; state.page = 1; load(); });
}
$('prev').addEventListener('click', () => { state.page -= 1; load(); });
$('next').addEventListener('click', () => { state.page += 1; load(); });
$('add').addEventListener('click', () => openForm());
$('cancel').addEventListener('click', () => $('dialog').close());
$('dialog').addEventListener('cancel', (e) => { if (saving) e.preventDefault(); });
$('retry').addEventListener('click', refresh);

refresh();
