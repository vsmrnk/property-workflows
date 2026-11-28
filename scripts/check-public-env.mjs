#!/usr/bin/env node
// WS11 (C): дія з postmortem docs/incidents/2026-11-28-staging-invalid-api-key.md.
// Запускається перед `next build` (package.json → build): на Vercel перевіряє формат NEXT_PUBLIC_SUPABASE_URL і
// NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY і чи приймає Supabase цей ключ. Хибний ключ → збірка падає → деплой не стає
// живим, staging і прод лишаються на попередньому робочому деплої (на дрілі 28.11 зламаний деплой став живим).
// Поза Vercel без змінних (CI job app, локальна збірка) — пропускає. Примусово з мережею: CHECK_PUBLIC_ENV_PROBE=1.
// Значень змінних не друкує ніколи. Код виходу: 0 — гаразд або пропущено, 1 — змінні хибні.
import { checkPublicEnv } from "./lib/public-env.mjs";

const { errors, warnings, summary } = await checkPublicEnv({ env: process.env, fetchImpl: fetch });
for (const warning of warnings) console.warn(`check-public-env: увага — ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`check-public-env: ПОМИЛКА — ${error}`);
  process.exit(1);
}
console.log(`check-public-env: ${summary}`);
