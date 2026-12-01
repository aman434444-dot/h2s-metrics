# H2S Growth Metrics – Weekly Review

Stack: Next.js 16 · PostgreSQL · Drizzle ORM · Liquid-glass dark UI

## Setup
```bash
npx create-next-app@latest h2s-metrics --typescript --tailwind --app --src-dir=false
cd h2s-metrics
npm i drizzle-orm pg dotenv
npm i -D drizzle-kit @types/pg tsx
```
Is zip ki files ko project mein copy karo (app/, components/, db/, drizzle.config.ts), phir:
```bash
cp .env.example .env     # DATABASE_URL apna daalo
npx drizzle-kit push     # tables banao
npx tsx db/seed.ts       # 18 metrics daalo
npm run dev
```
