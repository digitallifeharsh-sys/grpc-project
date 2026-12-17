import { Router } from 'express';
import { getRateLimitData } from '../controllers/rateLimitController.js';

const router = Router();
router.get('/dashboard', getRateLimitData);
router.get('/rate-limits', getRateLimitData);

export default router;
