import { createUser, findUserByEmail } from '../models/userModel.js';
import { sendOtp } from '../services/otpService.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Name, valid email and password (minimum 8 characters) are required.'
      });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    // Password hashing is implemented with Node's built-in scrypt.
    const { randomBytes, scryptSync } = await import('node:crypto');
    const salt = randomBytes(16).toString('hex');
    const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
    const userId = await createUser({ name, email, passwordHash });

    res.status(201).json({ success: true, message: 'Account created.', userId });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const [salt, storedHash] = user.password_hash.split(':');
    const { scryptSync, timingSafeEqual } = await import('node:crypto');
    const suppliedHash = scryptSync(password, salt, 64);
    const storedBuffer = Buffer.from(storedHash, 'hex');

    if (storedBuffer.length !== suppliedHash.length ||
        !timingSafeEqual(storedBuffer, suppliedHash)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    res.json({
      success: true,
      message: 'Login successful.',
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (error) {
    next(error);
  }
};

export const requestOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number is required.' });
    }

    await sendOtp({ phone, purpose: 'login' });
    res.json({ success: true, message: 'OTP request accepted by provider.' });
  } catch (error) {
    res.status(502).json({ success: false, message: error.message });
  }
};
