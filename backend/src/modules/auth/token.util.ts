import { createHmac, timingSafeEqual } from 'node:crypto';

// Minimal HS256 JSON Web Token helpers (no extra npm package needed).
// The signing secret comes from JWT_SECRET in backend/.env.

export interface AccessTokenClaims {
  sub: string; // stable user id (the lower-cased email until a users table exists)
  email: string;
  name?: string;
  role?: string;
  iat: number;
  exp: number;
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function getJwtSecret(): string | undefined {
  const secret = process.env.JWT_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : undefined;
}

export function signAccessToken(
  claims: Omit<AccessTokenClaims, 'iat' | 'exp'>,
  secret: string,
  ttlSeconds = 60 * 60 * 8,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ ...claims, iat: now, exp: now + ttlSeconds });
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

// Returns the claims when the token is genuine and unexpired, otherwise null.
export function verifyAccessToken(token: string, secret: string): AccessTokenClaims | null {
  try {
    const [header, payload, signature] = token.split('.');
    if (!header || !payload || !signature) return null;
    const parsedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
    if (parsedHeader.alg !== 'HS256') return null;
    const expected = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!claims.sub || !claims.exp || Date.now() >= claims.exp * 1000) return null;
    return claims as AccessTokenClaims;
  } catch {
    return null;
  }
}
