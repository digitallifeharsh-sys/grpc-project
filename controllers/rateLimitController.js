import { getRecentRateLimitLogs, getRateLimitSummary } from '../models/rateLimitModel.js';

export const getRateLimitData = async (req, res, next) => {
  try {
    const [summary, logs] = await Promise.all([
      getRateLimitSummary(),
      getRecentRateLimitLogs(50)
    ]);
    res.render('dashboard', { summary, logs });
  } catch (error) {
    next(error);
  }
};
