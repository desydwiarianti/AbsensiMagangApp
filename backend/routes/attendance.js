const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware'); // ← TAMBAH

router.post('/', authMiddleware, async (req, res) => { // ← tambah authMiddleware
  try {
    const { type, location, latitude, longitude, photo_uri } = req.body;
    const user_id = req.userId; // ← dari token, bukan body

    const result = await pool.query(
      `INSERT INTO attendances (user_id, type, location, latitude, longitude, photo_uri)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [user_id, type, location, latitude, longitude, photo_uri ?? null]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/', authMiddleware, async (req, res) => { // ← ganti /:userId jadi / pakai token
  try {
    const user_id = req.userId; // ← dari token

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