// Klien HTTP ke product-service (endpoint internal).
const BASE = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3001';
const TOKEN = process.env.INTERNAL_TOKEN;

async function post(path, body) {
  let r;
  try {
    r = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Token': TOKEN },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw { status: 503, error: 'Layanan produk sedang tidak tersedia. Coba lagi sebentar.' };
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status === 404 || r.status === 409 ? r.status : 502, error: data.error || 'Gagal menghubungi layanan produk.' };
  return data;
}

module.exports = {
  reserveStock: async items => (await post('/internal/stock/reserve', { items })).items,
  releaseStock: items => post('/internal/stock/release', { items }),
};
