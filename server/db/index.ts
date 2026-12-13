import { getServerConfig } from '../config/env.ts';
import { PrismaPostgresStore } from './prismaStore.ts';
import { SqlitePreviewStore } from './sqliteStore.ts';
import type { RafiqRepository } from './types.ts';

let activeRepo: RafiqRepository | null = null;

export async function initRepository(customSqlitePath?: string): Promise<RafiqRepository> {
  if (activeRepo) return activeRepo;

  const { databaseUrl } = getServerConfig();
  if (databaseUrl && !customSqlitePath) {
    try {
      const pgStore = new PrismaPostgresStore();
      await pgStore.init();
      activeRepo = pgStore;
      console.info('[Rafiq AI] Connected to PostgreSQL database via Prisma.');
      return pgStore;
    } catch (error) {
      console.error('[Rafiq AI] PostgreSQL connection failed, falling back to local SQLite preview DB:', error instanceof Error ? error.message : 'unknown');
    }
  }

  const sqlite = new SqlitePreviewStore(customSqlitePath);
  await sqlite.init();
  activeRepo = sqlite;
  console.info('[Rafiq AI] Using local SQLite database (.data/rafiq.db). Set DATABASE_URL & DIRECT_URL for Supabase Free PostgreSQL.');
  return sqlite;
}

export function getRepository(): RafiqRepository {
  if (!activeRepo) {
    throw new Error('Repository not initialized yet.');
  }
  return activeRepo;
}

export function resetRepositoryForTests(repo: RafiqRepository | null): void {
  activeRepo = repo;
}
