// WS11 (C): дія з postmortem docs/incidents/2026-11-28-staging-invalid-api-key.md — публічні змінні Supabase
// перевіряються під час збірки, а не лише smoke після деплою. Чисті функції + одна перевірка мережею (fetch
// передаємо параметром, щоб тест обходився без мережі). Викликає scripts/check-public-env.mjs.
// Значення ключа ніколи не потрапляє у вивід: лише назва змінної, ref проєкту (не секрет, його показує /api/health)
// і код відповіді.

const KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL";
/** Код SQLSTATE Postgres (напр. 42501 «permission denied»): запит дійшов до бази, отже ключ прийнято. */
const SQLSTATE = /^[0-9A-Z]{5}$/;
/** Гілки Preview, на яких змінні обов'язкові: staging — середовище приймання й дрілу. */
const REQUIRED_PREVIEW_BRANCHES = ["staging"];

/** Що не так з форматом публічного ключа — список причин без значення ключа. */
export function keyProblems(key) {
  if (!key) return [`${KEY_NAME} не задано`];
  const problems = [];
  if (key !== key.trim()) problems.push(`${KEY_NAME} має пробіл або перенос рядка на початку чи в кінці`);
  else if (/\s/.test(key)) problems.push(`${KEY_NAME} має пробіл усередині`);
  const bare = key.trim();
  if (bare.startsWith("sb_secret_")) {
    problems.push(
      `${KEY_NAME} — це СЕКРЕТНИЙ ключ (sb_secret_…): змінна NEXT_PUBLIC_ потрапляє в JS браузера. ` +
        "Перевипустіть цей ключ у Supabase і вставте publishable key",
    );
  } else if (bare.startsWith("eyJ")) {
    problems.push(`${KEY_NAME} — legacy-ключ (JWT); очікуємо publishable key sb_publishable_…`);
  } else if (!bare.startsWith("sb_publishable_")) {
    problems.push(`${KEY_NAME} не схожий на publishable key: має починатися з sb_publishable_`);
  }
  return problems;
}

/** Адреса бази: на Vercel — лише https://<ref>.supabase.co; поза Vercel (локальний стек) — будь-яка коректна URL. */
export function urlProblems(url, onVercel) {
  if (!url) return [`${URL_NAME} не задано`];
  if (url !== url.trim()) return [`${URL_NAME} має пробіл або перенос рядка на початку чи в кінці`];
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return [`${URL_NAME} — не адреса`];
  }
  if (onVercel && !/^[a-z0-9]{20}\.supabase\.co$/.test(parsed.hostname)) {
    return [`${URL_NAME} на Vercel має бути https://<ref>.supabase.co`];
  }
  if (onVercel && parsed.protocol !== "https:") return [`${URL_NAME} на Vercel має бути https://`];
  return [];
}

/** ref проєкту з адреси https://<ref>.supabase.co (як supabaseRefOf у src/lib/health.ts) або null. */
export function refOf(url) {
  try {
    return /^([a-z0-9]{20})\.supabase\.co$/.exec(new URL(url).hostname)?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * Відповідь Supabase на запит публічним ключем → чи прийнято ключ. Те саме правило, що classifyDbProbe у
 * src/lib/health.ts (через нього /api/health віддав reason «invalid-api-key» під час дрілу 28.11):
 * 4xx з повідомленням про API key і без коду Postgres — ключ не прийнято; усе інше — ключ прийнято або це не про ключ.
 */
export function classifyKeyProbe({ status, body }) {
  if (status === 540) return "paused";
  if (status < 400 || status >= 500) return status >= 500 ? "unknown" : "accepted";
  let error = {};
  try {
    error = JSON.parse(body) ?? {};
  } catch {
    // не JSON — дивимось на текст як є
    error = { message: body };
  }
  if (SQLSTATE.test(error.code ?? "")) return "accepted"; // 42501: anon без прав — але ключ прийнято
  return /api key/i.test(error.message ?? "") ? "rejected" : "accepted";
}

/**
 * Перевірка змінних середовища збірки.
 * - Поза Vercel без змінних (CI job app, локальний `npm run build` — Next.js читає .env.local сам, уже після цього
 *   скрипта) — пропускаємо: там немає справжніх значень, а перевіряти треба саме ті, що підуть у деплой.
 * - Preview гілки PR (не staging) без однієї зі змінних — попередження, не зламана збірка PR (див. коментар нижче).
 * - На Vercel (VERCEL=1) або з CHECK_PUBLIC_ENV_PROBE=1: формат + один GET до Supabase (той самий, що в /api/health).
 *   Мережа недоступна чи тайм-аут — попередження, не помилка: збірка не залежить від доступності Supabase.
 */
export async function checkPublicEnv({ env, fetchImpl, timeoutMs = 8_000 }) {
  const onVercel = env.VERCEL === "1";
  const probe = onVercel || env.CHECK_PUBLIC_ENV_PROBE === "1";
  const url = env[URL_NAME];
  const key = env[KEY_NAME];
  const where = onVercel ? `Vercel ${env.VERCEL_ENV ?? "?"}${env.VERCEL_GIT_COMMIT_REF ? `, гілка ${env.VERCEL_GIT_COMMIT_REF}` : ""}` : "локально/CI";

  if (!probe && !url && !key) {
    return { errors: [], warnings: [], summary: `змінних Supabase немає (${where}) — перевірку пропущено` };
  }
  // Preview гілки PR: змінні Supabase у Vercel задано для всіх гілок Preview (база staging). Якщо їх обмежать гілкою
  // staging, збірка PR не падає — попередження, а червоний smoke `deploy` (HTTP 500) покаже, що Preview без бази.
  // Production і staging без змінної — помилка. Хибне значення (формат чи відповідь Supabase) — помилка всюди.
  const optional = onVercel && env.VERCEL_ENV === "preview" && !REQUIRED_PREVIEW_BRANCHES.includes(env.VERCEL_GIT_COMMIT_REF ?? "");
  if (optional && (!url || !key)) {
    const missing = [!url && URL_NAME, !key && KEY_NAME].filter(Boolean).join(", ");
    const present = [...(url ? urlProblems(url, onVercel) : []), ...(key ? keyProblems(key) : [])];
    if (present.length) return { errors: present, warnings: [], summary: "" };
    return {
      errors: [],
      warnings: [`${missing} не задано для ${where} — збірка йде, але цей Preview без бази не працюватиме`],
      summary: `Preview гілки PR без змінних Supabase (${where}) — мережеву перевірку пропущено`,
    };
  }
  const errors = [...urlProblems(url, onVercel), ...keyProblems(key)];
  if (errors.length || !probe) {
    return { errors, warnings: [], summary: errors.length ? "" : `формат змінних Supabase гаразд (${where})` };
  }

  const ref = refOf(url) ?? "локальний стек";
  const target = `${url.replace(/\/+$/, "")}/rest/v1/profiles?select=id&limit=1`;
  let response;
  let body;
  try {
    response = await fetchImpl(target, { headers: { apikey: key }, signal: AbortSignal.timeout(timeoutMs) });
    // Тіло читаємо в тому самому try: обрив передачі чи тайм-аут під час читання — теж мережевий збій, не вирок ключу.
    body = await response.text();
  } catch {
    return {
      errors: [],
      warnings: [`Supabase (${ref}) не відповів за ${timeoutMs / 1000} с — ключ не перевірено мережею, перевірить smoke`],
      summary: `формат змінних Supabase гаразд (${where})`,
    };
  }
  const verdict = classifyKeyProbe({ status: response.status, body });
  if (verdict === "rejected") {
    errors.push(
      `Supabase (${ref}) не приймає ${KEY_NAME} (HTTP ${response.status}): ключ іншого проєкту, відкликаний або з ` +
        `помилкою. Скопіюйте publishable key проєкту ${ref} у Vercel (${where}) і зробіть Redeploy. ` +
        "Див. docs/incidents/2026-11-28-staging-invalid-api-key.md",
    );
    return { errors, warnings: [], summary: "" };
  }
  const warnings =
    verdict === "paused"
      ? [`проєкт Supabase ${ref} на паузі (HTTP 540) — ключ не перевірено; Dashboard → Resume project`]
      : verdict === "unknown"
        ? [`Supabase (${ref}) відповів HTTP ${response.status} — ключ не перевірено мережею, перевірить smoke`]
        : [];
  const summary =
    verdict === "accepted"
      ? `Supabase ${ref} приймає публічний ключ (${where})`
      : `формат змінних Supabase гаразд; ключ не перевірено мережею (${where})`;
  return { errors: [], warnings, summary };
}
