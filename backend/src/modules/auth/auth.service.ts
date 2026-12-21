import { ConflictException, Injectable, OnModuleInit, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { PostgresStateStore } from '../../database/postgres-state.store';
import { getJwtSecret, signAccessToken } from './token.util';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

type StoredUser = {
  id: string; name: string; email: string; university?: string; isStudentVerified: boolean;
  swapCreditBalance: number; reputationScore: number; passwordHash: string; role: string;
};

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, key) => error ? reject(error) : resolve(key));
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${(await derivePassword(password, salt)).toString('hex')}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, digest] = encoded.split('$');
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/i.test(digest || '')) return false;
  const expected = Buffer.from(digest, 'hex');
  const actual = await derivePassword(password, salt);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

@Injectable()
export class AuthService implements OnModuleInit {
  // The map is only used by isolated unit tests. Nest injects the PostgreSQL store in the app.
  private readonly localUsers = new Map<string, StoredUser>();
  constructor(private readonly state?: PostgresStateStore) {}

  async onModuleInit() {
    if (!this.state || process.env.REWEAR_DEMO_ACCOUNTS?.trim().toLowerCase() !== 'true') return;
    const demoAccounts = [
      { email: 'buyer@bracu.ac.bd', name: 'Mehedi Hasan', role: 'student' },
      { email: 'seller.wardrobe@du.ac.bd', name: 'Zerin Tasnim', role: 'seller' },
    ];
    for (const demo of demoAccounts) {
      if (await this.state.findUserByEmail(demo.email)) continue;
      await this.state.createUser({
        id: `usr_${randomBytes(12).toString('hex')}`,
        email: demo.email,
        name: demo.name,
        isStudentVerified: true,
        swapCreditBalance: 150,
        reputationScore: 0,
        passwordHash: await hashPassword('demo1234'),
        role: demo.role,
      });
    }
  }

  private secret() {
    const secret = getJwtSecret();
    if (!secret) throw new ServiceUnavailableException('Set JWT_SECRET (at least 16 characters) in backend/.env');
    return secret;
  }

  private session(user: Omit<StoredUser, 'passwordHash'>) {
    const email = user.email.toLowerCase();
    const accessToken = signAccessToken({ sub: email, email, name: user.name, role: user.role }, this.secret());
    return {
      success: true,
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email,
        swapCredits: user.swapCreditBalance,
        isStudentVerified: user.isStudentVerified,
        role: user.role,
      },
    };
  }

  async register(registerDto: RegisterDto) {
    const email = registerDto.email.trim().toLowerCase();
    const name = registerDto.name.trim();
    if (!name) throw new ConflictException('Name is required.');
    const isStudent = /\.(edu|ac\.bd)$/i.test(email.split('@')[1] || '');
    const user: StoredUser = {
      id: `usr_${randomBytes(12).toString('hex')}`,
      name,
      email,
      university: undefined,
      isStudentVerified: isStudent,
      swapCreditBalance: 50,
      reputationScore: 0,
      passwordHash: await hashPassword(registerDto.password),
      role: registerDto.role === 'seller' ? 'seller' : 'student',
    };

    if (this.state) {
      try {
        const created = await this.state.createUser(user);
        return { ...this.session({ ...created, passwordHash: undefined }), message: 'Account created successfully.' };
      } catch (error) {
        if (error.code === '23505') throw new ConflictException('An account with this email already exists.');
        throw error;
      }
    }
    if (this.localUsers.has(email)) throw new ConflictException('An account with this email already exists.');
    this.localUsers.set(email, user);
    return { ...this.session(user), message: 'Account created successfully.' };
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const user = this.state ? await this.state.findUserByEmail(email) : this.localUsers.get(email);
    if (!user || !user.passwordHash || !(await verifyPassword(loginDto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email or password is incorrect.');
    }
    const { passwordHash: _passwordHash, ...safeUser } = user;
    return this.session(safeUser);
  }
}
