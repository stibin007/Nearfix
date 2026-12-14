const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['customer', 'provider'];

module.exports = function authRoutes(pool) {
  const router = express.Router();

  function signToken(user) {
    return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });
  }

  function publicUser(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }

  // Blocks the route unless a valid "Authorization: Bearer <token>" header is sent
  async function requireAuth(req, res, next) {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'Server is not configured for login' });
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Not logged in' });
    }
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const result = await pool.query(
        'SELECT id, name, email, role FROM users WHERE id = $1',
        [payload.id]
      );
      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Account no longer exists' });
      }
      req.user = result.rows[0];
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
    }
  }

  // POST /api/auth/register  { name, email, password, role }
  router.post('/register', async (req, res) => {
    try {
      if (!process.env.JWT_SECRET) {
        return res.status(500).json({ error: 'Server is not configured for login' });
      }
      const name = String(req.body.name || '').trim();
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const role = req.body.role || 'customer';

      if (name.length < 2 || name.length > 100) {
        return res.status(400).json({ error: 'Name must be 2 to 100 characters' });
      }
      if (!EMAIL_REGEX.test(email) || email.length > 255) {
        return res.status(400).json({ error: 'Enter a valid email address' });
      }
      if (password.length < 8 || password.length > 72) {
        return res.status(400).json({ error: 'Password must be 8 to 72 characters' });
      }
      if (!ROLES.includes(role)) {
        return res.status(400).json({ error: 'Role must be customer or provider' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, role`,
        [name, email, passwordHash, role]
      );
      const user = result.rows[0];
      res.status(201).json({ token: signToken(user), user: publicUser(user) });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      console.error(err);
      res.status(500).json({ error: 'Could not create account' });
    }
  });

  // POST /api/auth/login  { email, password }
  router.post('/login', async (req, res) => {
    try {
      if (!process.env.JWT_SECRET) {
        return res.status(500).json({ error: 'Server is not configured for login' });
      }
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      const user = result.rows[0];
      const ok = user && (await bcrypt.compare(password, user.password_hash));
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      res.json({ token: signToken(user), user: publicUser(user) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Could not log in' });
    }
  });

  // GET /api/auth/me  (needs the token)
  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  return router;
};