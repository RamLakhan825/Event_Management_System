const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Organization = require('../models/Organization');
const upload = require('../middleware/upload');
const auth = require('../middleware/auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const makeToken = (org) => jwt.sign({ id: org._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// POST /api/auth/register  (multipart/form-data so a logo can be uploaded)
router.post('/register', upload.single('logo'), async (req, res, next) => {
  try {
    const { name, email, phone, password, description } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone and password are required' });
    }
    if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Invalid email' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    if (await Organization.findOne({ email: email.toLowerCase() })) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const org = await Organization.create({
      name,
      email,
      phone,
      description,
      password: await bcrypt.hash(password, 10),
      logo: req.file ? `/uploads/${req.file.filename}` : undefined,
    });

    res.status(201).json({ token: makeToken(org), organization: org });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const org = await Organization.findOne({ email: String(email).toLowerCase() });
    // same message for "no such user" and "wrong password" so attackers learn nothing
    if (!org || !(await bcrypt.compare(password, org.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!org.isActive) return res.status(403).json({ message: 'Account is deactivated' });

    res.json({ token: makeToken(org), organization: org });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me  (protected)
router.get('/me', auth, (req, res) => res.json({ organization: req.org }));

// Logout happens on the client by deleting the token. This endpoint is just for completeness.
router.post('/logout', (req, res) => res.json({ message: 'Logged out' }));

module.exports = router;