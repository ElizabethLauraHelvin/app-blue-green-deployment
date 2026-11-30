require('dotenv').config();
for (const k of ['JWT_SECRET', 'INTERNAL_TOKEN'])
  if (!process.env[k]) { console.error(`${k} belum diset. Salin .env.example ke .env.`); process.exit(1); }
const express = require('express');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.set('trust proxy', 1); // di belakang gateway
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(express.json({ limit: '100kb' }));
app.get('/health', (req, res) => res.json({ ok: true, service: 'product-service' }));
app.use('/internal', require('./routes/internal'));
app.use('/api/products', require('./routes/products'));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use((req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? 'Permintaan tidak valid.' : 'Terjadi kesalahan server.' });
});

const port = process.env.PORT || 3000;
if (require.main === module) app.listen(port, () => console.log(`product-service-backend berjalan di port ${port}`));
module.exports = app;
