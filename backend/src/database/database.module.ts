import { Global, Module } from '@nestjs/common';
import { PostgresStateStore } from './postgres-state.store';

@Global()
@Module({ providers: [PostgresStateStore], exports: [PostgresStateStore] })
export class DatabaseModule {}
