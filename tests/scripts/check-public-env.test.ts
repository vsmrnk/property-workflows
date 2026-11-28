// WS11 (C): дія з postmortem docs/incidents/2026-11-28-staging-invalid-api-key.md — хибний публічний ключ Supabase
// ламає збірку, а не стає живим деплоєм. Ключі нижче — вигадані рядки потрібного формату, не справжні.
import { describe, expect, it } from "vitest";
import { checkPublicEnv, classifyKeyProbe, keyProblems, urlProblems } from "../../scripts/lib/public-env.mjs";
import { runScript, repoRoot } from "./run-script";

const URL_OK = "https://abcdefghijklmnopqrst.supabase.co";
const KEY_OK = "sb_publishable_FAKEfakeFAKEfake";
const vercel = { VERCEL: "1", VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging" };

/** fetch, що повертає задану відповідь і запам'ятовує запит. */
function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const impl = async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, headers: init.headers });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  return { calls, impl };
}

describe("keyProblems / urlProblems: формат змінних", () => {
  it("приймає publishable key і адресу https://<ref>.supabase.co", () => {
    expect(keyProblems(KEY_OK)).toEqual([]);
    expect(urlProblems(URL_OK, true)).toEqual([]);
  });

  it("ловить секретний, legacy, чужий ключ, пробіли й порожнє значення", () => {
    expect(keyProblems("sb_secret_FAKEfake")[0]).toMatch(/СЕКРЕТНИЙ/);
    expect(keyProblems("eyJhbGciOiJIUzI1NiJ9.fake.fake")[0]).toMatch(/legacy/);
    expect(keyProblems("pk_live_fake")[0]).toMatch(/sb_publishable_/);
    expect(keyProblems(`${KEY_OK}\n`)[0]).toMatch(/на початку чи в кінці/);
    expect(keyProblems("sb_publishable_FAKE fake")[0]).toMatch(/усередині/);
    expect(keyProblems(undefined)).toEqual(["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задано"]);
  });

  it("на Vercel вимагає https://<ref>.supabase.co, локально дозволяє локальний стек", () => {
    expect(urlProblems("http://127.0.0.1:54321", true)).toHaveLength(1);
    expect(urlProblems("http://127.0.0.1:54321", false)).toEqual([]);
    expect(urlProblems("not a url", false)).toHaveLength(1);
  });

  it("ніколи не друкує значення ключа", () => {
    const secret = "sb_secret_DO_NOT_PRINT_ME";
    expect(keyProblems(secret).join(" ")).not.toContain(secret);
    expect(keyProblems(" sb_publishable_DO_NOT_PRINT ").join(" ")).not.toContain("DO_NOT_PRINT");
  });
});

describe("classifyKeyProbe: те саме правило, що classifyDbProbe у /api/health", () => {
  it("хибний ключ (як на дрілі 28.11: 401 «Invalid API key») — rejected", () => {
    expect(classifyKeyProbe({ status: 401, body: JSON.stringify({ message: "Invalid API key" }) })).toBe("rejected");
  });

  it("anon без прав на profiles (42501) чи 200 — ключ прийнято", () => {
    const denied = { code: "42501", message: "permission denied for table profiles", hint: null };
    expect(classifyKeyProbe({ status: 401, body: JSON.stringify(denied) })).toBe("accepted");
    expect(classifyKeyProbe({ status: 200, body: "[]" })).toBe("accepted");
  });

  it("пауза (540) і збій Supabase (5xx) — не вирок ключу", () => {
    expect(classifyKeyProbe({ status: 540, body: "" })).toBe("paused");
    expect(classifyKeyProbe({ status: 503, body: "upstream" })).toBe("unknown");
  });
});

describe("checkPublicEnv: перевірка перед next build", () => {
  it("поза Vercel без змінних (CI job app) — пропускає без мережі", async () => {
    const { calls, impl } = fakeFetch(200, []);
    const result = await checkPublicEnv({ env: {}, fetchImpl: impl });
    expect(result.errors).toEqual([]);
    expect(result.summary).toMatch(/пропущено/);
    expect(calls).toHaveLength(0);
  });

  it("на Vercel питає Supabase тим самим запитом, що /api/health, з ключем лише в заголовку apikey", async () => {
    const { calls, impl } = fakeFetch(401, { code: "42501", message: "permission denied for table profiles" });
    const result = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY_OK },
      fetchImpl: impl,
    });
    expect(result.errors).toEqual([]);
    expect(result.summary).toMatch(/приймає публічний ключ/);
    expect(calls).toEqual([{ url: `${URL_OK}/rest/v1/profiles?select=id&limit=1`, headers: { apikey: KEY_OK } }]);
  });

  it("сценарій дрілу 28.11: ключ правильного формату, але Supabase його не приймає — збірка падає", async () => {
    const { impl } = fakeFetch(401, { message: "Invalid API key", hint: "Double check your Supabase API key." });
    const result = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_broken" },
      fetchImpl: impl,
    });
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatch(/не приймає NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \(HTTP 401\)/);
    expect(result.errors[0]).toContain("abcdefghijklmnopqrst");
    expect(result.errors[0]).toContain("гілка staging");
    expect(result.errors[0]).not.toContain("sb_publishable_broken");
  });

  it("на Vercel без ключа чи із секретним ключем — збірка падає ще до мережі", async () => {
    const { calls, impl } = fakeFetch(200, []);
    const missing = await checkPublicEnv({ env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK }, fetchImpl: impl });
    expect(missing.errors).toEqual(["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задано"]);
    const secret = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_FAKE" },
      fetchImpl: impl,
    });
    expect(secret.errors[0]).toMatch(/СЕКРЕТНИЙ/);
    expect(calls).toHaveLength(0);
  });

  it("Preview гілки PR без ключа (ключ задано лише для staging) — попередження, збірка не падає", async () => {
    const { calls, impl } = fakeFetch(200, []);
    const prPreview = { ...vercel, VERCEL_GIT_COMMIT_REF: "task/incident-2026-11-28" };
    const result = await checkPublicEnv({ env: { ...prPreview, NEXT_PUBLIC_SUPABASE_URL: URL_OK }, fetchImpl: impl });
    expect(result.errors).toEqual([]);
    expect(result.warnings[0]).toMatch(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задано для Vercel preview, гілка task\//);
    expect(calls).toHaveLength(0);
    const secret = await checkPublicEnv({
      env: { ...prPreview, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_FAKE" },
      fetchImpl: impl,
    });
    expect(secret.errors[0]).toMatch(/СЕКРЕТНИЙ/);
  });

  it("Production без ключа — збірка падає", async () => {
    const { impl } = fakeFetch(200, []);
    const result = await checkPublicEnv({
      env: { VERCEL: "1", VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main", NEXT_PUBLIC_SUPABASE_URL: URL_OK },
      fetchImpl: impl,
    });
    expect(result.errors).toEqual(["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY не задано"]);
  });

  it("Supabase недоступний — попередження, збірка не падає (ключ перевірить smoke)", async () => {
    const result = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY_OK },
      fetchImpl: async () => {
        throw new TypeError("fetch failed");
      },
      timeoutMs: 50,
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings[0]).toMatch(/не відповів/);
  });

  it("тіло відповіді обірвалось — попередження, а не виняток", async () => {
    const result = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY_OK },
      fetchImpl: async () =>
        ({
          status: 200,
          text: async () => {
            throw new TypeError("terminated");
          },
        }) as unknown as Response,
      timeoutMs: 50,
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings[0]).toMatch(/не відповів/);
    expect(result.summary).not.toMatch(/приймає/);
  });

  it("HTTP 503 — попередження, і summary не підтверджує ключ", async () => {
    const { impl } = fakeFetch(503, "upstream");
    const result = await checkPublicEnv({
      env: { ...vercel, NEXT_PUBLIC_SUPABASE_URL: URL_OK, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY_OK },
      fetchImpl: impl,
    });
    expect(result.errors).toEqual([]);
    expect(result.warnings[0]).toMatch(/HTTP 503/);
    expect(result.summary).toMatch(/ключ не перевірено мережею/);
    expect(result.summary).not.toMatch(/приймає/);
  });
});

describe("scripts/check-public-env.mjs: код виходу", () => {
  it("без змінних і не на Vercel — 0 (job app у CI збирає без справжніх значень)", () => {
    const { code, out } = runScript("check-public-env.mjs", repoRoot, {
      VERCEL: "",
      CHECK_PUBLIC_ENV_PROBE: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    });
    expect(code).toBe(0);
    expect(out).toMatch(/пропущено/);
  });

  it("секретний ключ — 1 і без значення у виводі", () => {
    const { code, out } = runScript("check-public-env.mjs", repoRoot, {
      VERCEL: "",
      CHECK_PUBLIC_ENV_PROBE: "",
      NEXT_PUBLIC_SUPABASE_URL: URL_OK,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_DO_NOT_PRINT_ME",
    });
    expect(code).toBe(1);
    expect(out).toMatch(/СЕКРЕТНИЙ/);
    expect(out).not.toContain("DO_NOT_PRINT_ME");
  });
});
