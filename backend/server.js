const express = require('express');
const cors = require('cors');
require('dotenv').config();

const attendanceRoutes = require('./routes/attendance');
const authRoutes = require('./routes/auth'); // ← TAMBAH

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Backend jalan 🚀');
});

app.use('/auth', authRoutes);           // ← TAMBAH
app.use('/attendance', attendanceRoutes);

app.listen(process.env.PORT || 3001, () => {
  console.log('Server running on port 3001');
});