// src/lib/rateLimit.ts

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const loginAttempts = new Map<string, RateLimitEntry>();

// General-purpose in-memory buckets used by the password reset endpoints.
// These complement the database-backed per-email cooldown, which stays
// consistent across serverless invocations.
const requestBuckets = new Map<string, RateLimitEntry>();

export function checkLoginRateLimit(
  ip: string,
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000 // 15 minutes
): { allowed: boolean; remaining: number; resetInMinutes: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now > entry.resetTime) {
    loginAttempts.set(ip, { count: 1, resetTime: now + windowMs });
    return {
      allowed: true,
      remaining: maxAttempts - 1,
      resetInMinutes: Math.ceil(windowMs / 60000),
    };
  }

  if (entry.count >= maxAttempts) {
    const resetInMinutes = Math.ceil((entry.resetTime - now) / 60000);
    return { allowed: false, remaining: 0, resetInMinutes };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: maxAttempts - entry.count,
    resetInMinutes: Math.ceil((entry.resetTime - now) / 60000),
  };
}

export function resetLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

/**
 * Fixed-window rate limiter keyed by any identifier (for example
 * `forgot-password:ip:<address>`). Returns the time left before the window
 * resets so routes can send a helpful `Retry-After` header.
 */
export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = requestBuckets.get(key);

  if (!entry || now > entry.resetTime) {
    requestBuckets.set(key, { count: 1, resetTime: now + windowMs });
    return {
      allowed: true,
      remaining: maxAttempts - 1,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetTime - now) / 1000)),
    };
  }

  entry.count += 1;
  return {
    allowed: true,
    remaining: maxAttempts - entry.count,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetTime - now) / 1000)),
  };
}

export function resetRateLimit(key: string): void {
  requestBuckets.delete(key);
}
