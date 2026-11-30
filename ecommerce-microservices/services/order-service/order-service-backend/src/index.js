require('dotenv').config();
for (const k of ['JWT_SECRET', 'INTERNAL_TOKEN'])
  if (!process.env[k]) { console.error(`${k} belum diset. Salin .env.example ke .env.`); process.exit(1); }
const express = require('express');
const helmet = require('helmet');

const app = express();
app.set('trust proxy', 1); // di belakang gateway
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.get('/health', (req, res) => res.json({ ok: true, service: 'order-service' }));
app.use('/api/orders', require('./routes/orders'));
app.use((req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? 'Permintaan tidak valid.' : 'Terjadi kesalahan server.' });
});

const port = process.env.PORT || 3000;
if (require.main === module) app.listen(port, () => console.log(`order-service-backend berjalan di port ${port}`));
module.exports = app;
