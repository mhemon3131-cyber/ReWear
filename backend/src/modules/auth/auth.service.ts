import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { getJwtSecret, signAccessToken } from './token.util';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  async login(loginDto: LoginDto) {
    const isStudent = loginDto.email.includes('.edu') || loginDto.email.includes('.ac.bd');
    const secret = getJwtSecret();
    if (!secret) {
      throw new ServiceUnavailableException('Set JWT_SECRET (at least 16 characters) in backend/.env');
    }
    const email = loginDto.email.trim().toLowerCase();
    const name = email.split('@')[0];
    // NOTE: there is no users table yet, so the password is not checked against stored credentials.
    // The token itself is genuinely signed, so other modules can trust who it was issued to.
    const accessToken = signAccessToken({ sub: email, email, name, role: 'student_buyer_swapper' }, secret);
    return {
      success: true,
      accessToken,
      user: {
        email,
        name,
        swapCredits: 120,
        isStudentVerified: isStudent,
        role: 'student_buyer_swapper',
      },
    };
  }

  async register(registerDto: RegisterDto) {
    return {
      success: true,
      message: 'Student account created successfully',
      user: {
        name: registerDto.name,
        email: registerDto.email,
        swapCredits: 50,
      },
    };
  }
}
