const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ─── Helpers ────────────────────────────────────────────────────────────────

const signToken = (user) =>
  jwt.sign(
    { userId: user.id, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

const extractToken = (req) => {
  const authHeader = req.headers['authorization'];
  return authHeader?.split(' ')[1] ?? null;
};

const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

// ─── POST /auth/register ─────────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Semua field wajib diisi' });
  }

  try {
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'Email sudah terdaftar' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email.toLowerCase(), hashedPassword]
    );

    const user = rows[0];
    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ─── POST /auth/login ────────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, password FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    const user = rows[0];
    const isValid = user && (await bcrypt.compare(password, user.password));

    if (!isValid) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    res.json({
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ─── GET /auth/profile ───────────────────────────────────────────────────────

router.get('/profile', async (req, res) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: 'Token tidak ditemukan' });

  try {
    const decoded = verifyToken(token);

    const { rows } = await pool.query(
      `SELECT id, name, email, nim, divisi, periode_mulai, periode_selesai
       FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(403).json({ message: 'Token tidak valid' });
  }
});

// ─── PUT /auth/profile ───────────────────────────────────────────────────────

router.put('/profile', async (req, res) => {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: 'Token tidak ditemukan' });

  try {
    const decoded = verifyToken(token);
    const { nim, divisi, periode_mulai, periode_selesai } = req.body;

    const { rows } = await pool.query(
      `UPDATE users
       SET nim = $1, divisi = $2, periode_mulai = $3, periode_selesai = $4
       WHERE id = $5
       RETURNING id, name, email, nim, divisi, periode_mulai, periode_selesai`,
      [nim, divisi, periode_mulai, periode_selesai, decoded.userId]
    );

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;