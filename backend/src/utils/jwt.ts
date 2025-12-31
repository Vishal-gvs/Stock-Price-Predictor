import jwt from 'jsonwebtoken';

interface TokenPayload {
  userId: string;
  email: string;
}

function parseExpires(value: string | undefined, defaultSeconds: number): number {
  if (!value) return defaultSeconds;
  const match = /^\s*(\d+)\s*([smhd])?\s*$/i.exec(value);
  if (!match) return defaultSeconds;
  const amount = parseInt(match[1], 10);
  const unit = (match[2] || 's').toLowerCase();
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return amount * (multipliers[unit] || 1);
}

export function generateAccessToken(payload: TokenPayload): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }

  const options: jwt.SignOptions = { expiresIn: parseExpires(process.env.JWT_EXPIRES_IN, 900) };
  return jwt.sign(payload, secret, options);
}

export function generateRefreshToken(payload: TokenPayload): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET not configured');
  }

  const options: jwt.SignOptions = { expiresIn: parseExpires(process.env.JWT_REFRESH_EXPIRES_IN, 604800) };
  return jwt.sign(payload, secret, options);
}

export function verifyAccessToken(token: string): TokenPayload {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }

  return jwt.verify(token, secret) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET not configured');
  }

  return jwt.verify(token, secret) as TokenPayload;
}

