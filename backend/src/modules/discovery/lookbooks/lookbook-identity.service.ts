import { Injectable, UnauthorizedException } from '@nestjs/common';
import { getJwtSecret, verifyAccessToken } from '../../auth/token.util';

// Member 2 data ownership is based on the signed access token. The raw-email header is
// accepted only when the explicitly local-only demo mode is enabled.
export const USER_HEADER = 'x-rewear-user';

export const DEMO_WARNING = 'Signed-in data is scoped to the verified account.';
const DISABLED_MESSAGE =
  'Demonstration login is switched off on the server. For a local demo only, set M2_DEMO_IDENTITY=true on the backend.';

@Injectable()
export class LookbookIdentityService {
  private readonly enabled = (process.env.M2_DEMO_IDENTITY || '').trim().toLowerCase() === 'true';

  private tokenUser(header?: string): string | null {
    const raw = this.decodeHeader(header);
    const token = raw.replace(/^Bearer\s+/i, '');
    const secret = getJwtSecret();
    if (!secret || token === raw) return null;
    const claims = verifyAccessToken(token, secret);
    return claims?.email?.trim().toLowerCase() || null;
  }

  describe(header?: string) {
    const verified = this.tokenUser(header);
    if (verified) return { mode: 'authenticated' as const, userId: verified, secure: true, message: DEMO_WARNING };
    if (!this.enabled) return { mode: 'disabled' as const, userId: null, secure: false, message: DISABLED_MESSAGE };
    return { mode: 'demo' as const, userId: this.tryUser(header), secure: false, message: DEMO_WARNING };
  }

  /** Verified token email, or a demo header only when local demo mode is enabled. */
  resolveUser(header: string | undefined): string {
    const verified = this.tokenUser(header);
    if (verified) return verified;
    if (/^Bearer\s+/i.test(this.decodeHeader(header))) {
      throw new UnauthorizedException('Your session is invalid or expired. Please log in again.');
    }
    if (!this.enabled) throw new UnauthorizedException(DISABLED_MESSAGE);
    const user = this.tryUser(header);
    if (!user) throw new UnauthorizedException('Sign in to use this feature.');
    return user;
  }

  /** Normalised email from the header (lower-case, at most 254 visible characters), or null. */
  private tryUser(header: string | undefined): string | null {
    const user = this.decodeHeader(header).toLowerCase();
    return /^[^\s\p{C}]{1,254}$/u.test(user) ? user : null;
  }

  private decodeHeader(header: string | undefined): string {
    let user = '';
    try {
      user = decodeURIComponent(header || '').trim();
    } catch {
      // Malformed encoding: treated as not signed in.
    }
    return user;
  }
}
