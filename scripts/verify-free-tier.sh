#!/usr/bin/env bash
set -euo pipefail

echo "1. Running unit and API persistence tests..."
npm test

echo "2. Running TypeScript static check..."
npm run lint

echo "3. Running production Vite bundle build..."
npm run build

echo "4. Generating Prisma Client..."
DATABASE_URL="postgresql://user:pass@localhost:5432/db" DIRECT_URL="postgresql://user:pass@localhost:5432/db" npm run prisma:generate

echo "All automated free-tier checks passed!"
