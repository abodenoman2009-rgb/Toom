# Supabase Free PostgreSQL + Prisma Setup

1. Create a free account at [supabase.com](https://supabase.com) (no credit card required) and create a project.
2. Open **Project Settings → Database → Connection string**.
3. Copy **both** PostgreSQL URLs:
   - **Transaction / Session Pooler URL** (`DATABASE_URL`, port `6543` with `?pgbouncer=true`)
   - **Direct Connection URL** (`DIRECT_URL`, port `5432`)
4. Add them to your environment (`.env` locally or hosting dashboard Secrets):
   ```env
   DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"
   ```
5. Generate the Prisma client and run the migration against Supabase:
   ```bash
   npm run prisma:generate
   npx prisma migrate deploy
   ```
6. Start the server (`npm run dev` or `npm start`). Open **Usage & Health** in the app or call `GET /api/health` and confirm `databaseMode: "postgres-prisma"`.

> **Note for Preview Mode**: When `DATABASE_URL` is left empty, Rafiq AI automatically uses a persistent local SQLite database (`.data/rafiq.db`) via Node 22 built-in `node:sqlite` so all 11 tables persist across restarts with zero setup.
