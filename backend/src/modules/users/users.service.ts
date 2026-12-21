import { Injectable } from '@nestjs/common';
import { UserEntity } from './entities/user.entity';
import { PostgresStateStore } from '../../database/postgres-state.store';

@Injectable()
export class UsersService {
  constructor(private readonly state?: PostgresStateStore) {}
  private users: UserEntity[] = [
    {
      id: 'usr_01',
      name: 'Nafis Iqbal',
      email: 'member3.swap@bracu.ac.bd',
      university: 'BRAC University',
      isStudentVerified: true,
      swapCreditBalance: 150,
      reputationScore: 4.9,
      createdAt: new Date(),
    },
  ];

  async getProfile(email: string): Promise<UserEntity | null> {
    const users = this.state ? await this.state.load('users', this.users) : this.users;
    return users.find((user) => user.email.toLowerCase() === email.toLowerCase()) || null;
  }
}
