import { rateLimit } from 'express-rate-limit';

// Slows down password guessing: only failed logins count towards the limit.
// Counters are kept in memory, so use a shared store if running several instances.
export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        data: null,
        message: 'Too many failed login attempts, please try again later'
    }
});
