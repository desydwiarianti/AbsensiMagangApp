const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');

// ─── Konfigurasi Upload Foto ──────────────────────────────────────────────────

// Pastikan folder uploads tersedia
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `absen_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits:     { fileSize: 5 * 1024 * 1024 }, // maks 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Hanya file gambar yang diizinkan'));
  },
});

// ─── POST /attendance — Catat Absensi + Upload Foto ──────────────────────────
router.post('/', authMiddleware, upload.single('photo'), async (req, res) => {
  try {
    const { type, location, latitude, longitude } = req.body;
    const user_id  = req.userId;
    const photo_uri = req.file ? `/uploads/${req.file.filename}` : null;

    const result = await pool.query(
      `INSERT INTO attendances (user_id, type, location, latitude, longitude, photo_uri)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [user_id, type, location, latitude, longitude, photo_uri]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ─── GET /attendance — Ambil Riwayat Absensi User ────────────────────────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    const user_id = req.userId;

    const result = await pool.query(
      `SELECT * FROM attendances WHERE user_id = $1 ORDER BY created_at DESC`,
      [user_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;