import rateLimit from "express-rate-limit";

// ============================================================
// In-memory rate limiters (no Redis dependency)
// ============================================================

// Auth routes: login, signup, password reset
export const authLimiter = rateLimit({
  windowMs: parseInt(process.env.AUTH_LIMITE_WINDOW_MS || "900000", 10),
  max: parseInt(process.env.AUTH_LIMITE_MAX || "20", 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again later." },
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: "Too many requests",
      retryAfter: Math.floor((req as any).rateLimit?.reset / 1000),
    });
  },
});

// Public endpoints (search, home feed, etc.)
export const publicLimiter = rateLimit({
  windowMs: parseInt(process.env.PUBLIC_LIMITE_WINDOW_MS || "60000", 10),
  max: parseInt(process.env.PUBLIC_LIMITE_MAX || "60", 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: "Too many requests",
      retryAfter: Math.floor((req as any).rateLimit?.reset / 1000),
    });
  },
});

// Authenticated user actions (library, profile, playback)
export const userLimiter = rateLimit({
  windowMs: parseInt(process.env.USER_LIMITE_WINDOW_MS || "60000", 10),
  max: parseInt(process.env.USER_LIMITE_MAX || "100", 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: "Too many requests",
      retryAfter: Math.floor((req as any).rateLimit?.reset / 1000),
    });
  },
});

// Auth failure backoff
export const authBackoffLimiter = rateLimit({
  windowMs: 60000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: any, res: any) => {
    res.status(429).json({
      error: "Too many authentication attempts",
      retryAfter: Math.floor((req as any).rateLimit?.reset / 1000),
    });
  },
});

export default {
  authLimiter,
  publicLimiter,
  userLimiter,
  authBackoffLimiter,
};
