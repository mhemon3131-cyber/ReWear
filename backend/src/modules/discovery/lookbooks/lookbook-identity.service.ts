import { Injectable, UnauthorizedException } from '@nestjs/common';

// Member 2 - Features 8, 9 and 10: who the current shopper is.
//
// ReWear's existing AuthModule issues a fixed mock token and does not identify users, and
// this module deliberately does NOT modify or reinterpret it. Until real authentication
// exists, Member 2's per-user features (lookbooks, wishlist, feed) work only when the
// demonstration login is explicitly enabled on the server:
//
//   M2_DEMO_IDENTITY=true   enable the demonstration login (local demos only)
//
// The browser names the signed-in demo user in the X-ReWear-User header (URI-encoded email),
// and each email gets its own lookbooks, wishlist and feed.
//
// DEMO LOGIN IS NOT SECURE: the header is not proof of who is calling, so anyone who can reach
// the backend can act as any email. Replace it with the JWT subject once real authentication
// exists, and never enable it on a shared deployment.
export const USER_HEADER = 'x-rewear-user';

export const DEMO_WARNING =
  'Demonstration login: each signed-in email has its own lookbooks, but anyone could claim any email. This is not secure.';
const DISABLED_MESSAGE =
  'Demonstration login is switched off on the server. For a local demo only, set M2_DEMO_IDENTITY=true on the backend.';

@Injectable()
export class LookbookIdentityService {
  private readonly enabled = (process.env.M2_DEMO_IDENTITY || '').trim().toLowerCase() === 'true';

  /** Status for the browser: whether the demo login is on, and who (if anyone) is signed in. */
  describe(header?: string) {
    if (!this.enabled) return { mode: 'disabled' as const, userId: null, secure: false, message: DISABLED_MESSAGE };
    return { mode: 'demo' as const, userId: this.tryUser(header), secure: false, message: DEMO_WARNING };
  }

  /** The demonstration login named by the request header, or 401. */
  resolveUser(header: string | undefined): string {
    if (!this.enabled) throw new UnauthorizedException(DISABLED_MESSAGE);
    const user = this.tryUser(header);
    if (!user) throw new UnauthorizedException('Sign in to use this feature.');
    return user;
  }

  /** Normalised email from the header (lower-case, at most 254 visible characters), or null. */
  private tryUser(header: string | undefined): string | null {
    let user = '';
    try {
      user = decodeURIComponent(header || '').trim().toLowerCase();
    } catch {
      // Malformed encoding: treated as not signed in.
    }
    return /^[^\s\p{C}]{1,254}$/u.test(user) ? user : null;
  }
}
