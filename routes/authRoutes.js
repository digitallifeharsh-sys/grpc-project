import { Router } from 'express';
import { login, register, requestOtp } from '../controllers/authController.js';
import { rateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', rateLimiter('register'), register);
router.post('/login', rateLimiter('login'), login);
router.post('/otp/request', rateLimiter('otp'), requestOtp);

export default router;
