const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const jwt     = require('jsonwebtoken');

// ─── Middleware ──────────────────────────────────────────────────────────────

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Token tidak ditemukan' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(403).json({ message: 'Token tidak valid' });
  }
}

// ─── GET /izin ───────────────────────────────────────────────────────────────

router.get('/', verifyToken, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM izin WHERE user_id = $1 ORDER BY tanggal DESC',
      [req.user.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ─── POST /izin ──────────────────────────────────────────────────────────────

router.post('/', verifyToken, async (req, res) => {
  const { jenis, tanggal, keterangan } = req.body;

  if (!jenis || !tanggal) {
    return res.status(400).json({ message: 'Jenis dan tanggal wajib diisi' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO izin (user_id, jenis, tanggal, keterangan)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.userId, jenis, tanggal, keterangan ?? null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;