require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');
const path = require('path');

const required = ['JWT_SECRET'];
for (const key of required) if (!process.env[key]) {
  console.error(`${key} belum diset.`); process.exit(1);
}
const db = new Database(process.env.DB_FILE || path.join(__dirname, '..', 'data.db'));
db.pragma('journal_mode = WAL');
const app = express();
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.get('/health', (_req, res) => res.json({ ok: true, service: "notification-service" }));

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Token tidak valid atau sudah kedaluwarsa.' }); }
}

db.exec(`
CREATE TABLE IF NOT EXISTS notifications (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 title TEXT NOT NULL,
 message TEXT NOT NULL,
 type TEXT NOT NULL DEFAULT 'general',
 is_read INTEGER NOT NULL DEFAULT 0,
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
`);
app.post('/internal/notifications', (req,res,next) => {
 if (!process.env.INTERNAL_TOKEN || req.headers['x-internal-token'] !== process.env.INTERNAL_TOKEN)
   return res.status(403).json({error:'Akses internal ditolak.'});
 const { userId, title, message, type='general' } = req.body || {};
 if (!Number.isInteger(userId) || !title || !message)
   return res.status(400).json({error:'userId, title, dan message wajib diisi.'});
 const result=db.prepare('INSERT INTO notifications(user_id,title,message,type) VALUES (?,?,?,?)')
   .run(userId,String(title).slice(0,120),String(message).slice(0,1000),String(type).slice(0,40));
 res.status(201).json(db.prepare('SELECT * FROM notifications WHERE id=?').get(result.lastInsertRowid));
});
app.get('/api/notifications', auth, (req,res)=>{
 res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100').all(req.user.id));
});
app.patch('/api/notifications/:id/read', auth, (req,res)=>{
 const result=db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(req.params.id,req.user.id);
 result.changes ? res.json({ok:true}) : res.status(404).json({error:'Notifikasi tidak ditemukan.'});
});
app.use((_req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'Terjadi kesalahan server.'});});
const port=process.env.PORT||3000;
if(require.main===module) app.listen(port,()=>console.log(`notification-service berjalan di port ${port}`));
module.exports=app;
