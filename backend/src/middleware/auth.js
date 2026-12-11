const jwt = require('jsonwebtoken');
const Organization = require('../models/Organization');

module.exports = async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Login required' });

    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const org = await Organization.findById(id);
    if (!org || !org.isActive) return res.status(401).json({ message: 'Invalid or inactive account' });

    req.org = org;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};