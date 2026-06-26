require('dotenv').config();

const express  = require('express');
const cors     = require('cors');
const path     = require('path');

const authRoutes       = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const izinRoutes       = require('./routes/izin');

// ─── App Setup ───────────────────────────────────────────────────────────────

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Routes ──────────────────────────────────────────────────────────────────

app.get('/', (_req, res) => res.send('Backend jalan 🚀'));

app.use('/auth',       authRoutes);
app.use('/attendance', attendanceRoutes);
app.use('/izin',       izinRoutes);

// ─── Start Server ─────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));