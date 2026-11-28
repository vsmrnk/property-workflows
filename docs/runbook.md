# Runbook: Property Workflows

**Runbook** — інструкція «що робити, коли щось пішло не так», написана заздалегідь, на спокійну голову. Кожен розділ
відповідає на три питання: як зрозуміти, що це саме воно; що зробити першим; як перевірити, що допомогло. Тут лише
**назви** змінних і секретів — значень немає й не буде: репо публічне.

Останнє оновлення: 2026-11-28, після дрілу [2026-11-28-staging-invalid-api-key](incidents/2026-11-28-staging-invalid-api-key.md).
Версія продукту: `main`; перший тег `v1.0.0` ставимо після приймання PM на staging.

## Хто отримує алерт і кого кликати

| Роль | Хто (GitHub-логін, не телефон) | Коли кликати |
|---|---|---|
| Черговий розробник (отримує алерт) | `vsmrnk` — власник репо, Vercel і обох проєктів Supabase | будь-який «ЧЕРВОНИЙ SMOKE» чи «ПОМИЛКА СЕРВЕРА» в чаті |
| PM (project manager — менеджер проєкту; говорить із клієнтом) | `solomchaak` — власник репо вимог | SEV1–SEV2 (SEV — severity, рівень серйозності): одразу; SEV3 — у робочий час |
| Резерв | немає: проєкт одного розробника | — |

- **Канал алерту:** Telegram-чат алертів проєкту; у ньому розробник і PM. Туди пишуть два джерела:
  - `.github/workflows/smoke.yml` — «ЧЕРВОНИЙ SMOKE» із середовищем, гілкою, адресою, комітом і посиланням на прогін
    (секрети GitHub `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`);
  - `src/instrumentation.ts` (`onRequestError`) — «ПОМИЛКА СЕРВЕРА» з маршрутом, digest і рядками стеку (ті самі
    назви — серверні змінні Vercel, Production і Preview).
- **Серйозність** — за [матрицею SEV1–3 PM](https://github.com/solomchaak/property-workflows-spec/blob/main/docs/operations.md#2-матриця-серйозності-sev13).
  Коротко: прод недоступний чи втрата даних — SEV1; частина функцій проду не працює — SEV2; збій лише на staging чи
  preview — SEV3.

## Де що

| Що | Адреса / де шукати |
|---|---|
| Прод | https://property-workflows.vercel.app (гілка `main`, Vercel Production) |
| Staging | https://property-workflows-git-staging-pimpyuwus-projects.vercel.app (гілка `staging`, змінна лише для гілки `APP_ENV=staging`; база — проєкт Supabase staging) |
| Здоров'я | `<адреса>/api/health` → `{"ok":true,"sha":"…","env":"production","db":"ok","reason":"","appEnv":…,"supabaseRef":"…"}`. На staging — `"env":"preview"`, `"appEnv":"staging"`, `"supabaseRef":"alkzfbwlnzvtzaqichlx"`. Збій бази — 503 з `reason`: `paused`, `invalid-api-key`, `status-<код>`, `exception` |
| Прогони smoke | Actions → `smoke`: job `prod` — прод за змінною репо `PROD_URL` (після прод-деплою і щодня за `schedule`), job `deploy` — кожен непродовий деплой (staging і preview PR) за адресою саме цього деплою |
| Vercel | команда `pimpyuwus-projects`, проєкт `property-workflows` → Deployments, Logs, Observability |
| Supabase — прод | проєкт `property-workflows`, ref `rkbvonfswmnfuewhfhae` (ref — ідентифікатор з адреси `https://<ref>.supabase.co`, не секрет; ключі — ніколи) → Logs, Advisors. Змінні — Vercel Production |
| Supabase — staging | окремий проєкт, ref `alkzfbwlnzvtzaqichlx` → Logs, Advisors. Змінні — Vercel Preview: `NEXT_PUBLIC_SUPABASE_URL` і `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` для всіх гілок (staging і preview PR ходять в одну базу staging), `APP_ENV` — лише для гілки `staging`. Міграції — CI, job `db-deploy-staging` перед `db-deploy` |
| AI-парсинг документів | OpenRouter, безкоштовні моделі з `src/lib/ai/models.ts`; ключ `OPENROUTER_API_KEY` — лише змінні Vercel (Production, Preview) |
| Статус-сторінки провайдерів | vercel-status.com · status.supabase.com · githubstatus.com · status.openrouter.ai. Дивимось на компонент і регіон **нашого** проєкту (Supabase → Settings → General → Region; Vercel → деплой → Functions) |
| Доступ PM до staging | спільне посилання Vercel (Share) на деплой гілки `staging`: розробник надсилає його PM особисто. Захист Vercel — Standard Protection: preview і staging закриті входом Vercel, прод відкритий |

## 1. Червоний smoke

**Як зрозуміти:** у Telegram прийшло «ЧЕРВОНИЙ SMOKE».

1. Відкрийте посилання на прогін → крок smoke → рядки `::error::`. Вони підказують причину:

   | Рядок `::error::` містить | Що це найімовірніше | Куди далі |
   |---|---|---|
   | `стіною входу Vercel` / `секрет обходу` | захист Vercel змінено або секрет `VERCEL_AUTOMATION_BYPASS_SECRET` перегенеровано | розділ 4 (ротація) |
   | `Supabase призупинено` | база цього середовища на паузі (`reason: paused`) | розділ 3 |
   | `ключ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у Vercel не приймається` | хибний чи відкликаний ключ у змінних Vercel цього середовища (`reason: invalid-api-key`) | розділ 5 |
   | `показує <sha>, а очікувався <sha>` | деплой не пройшов або був відкат без Promote | розділ 2 |
   | `HTTP 5xx` на `/` чи `/login` | зламаний код або змінна середовища відсутня | крок 3, журнали — розділ 7 |
   | `/api/health`: `HTTP …, db=down (status-0)` чи `(exception)` | `NEXT_PUBLIC_SUPABASE_URL` веде не туди, змінної немає або мережа | розділ 5 |
   | `недоступний` | Vercel чи мережа | крок 2, повтор через 5 хв |

2. **Це ми чи провайдер? (1–2 хв, паралельно зі збором доказів)** Статус-сторінки з «Де що» — для нашого регіону й
   компонента. Відкритий інцидент збігається в часі — посилання в issue інциденту і PM, стежимо за оновленнями. Немає —
   шукаємо в себе. Зелена сторінка не виключає паузи бази, лімітів чи нашого коду.
3. **Прод чи ні?** Рядок «Середовище» в алерті: `preview` (staging, PR) — користувачі не постраждали, SEV3 або нижче,
   виправляємо в робочому порядку. `production` — SEV за матрицею PM і в чат «беру, SEV<N>».
4. **Спершу зупинити шкоду, потім шукати причину.** Прод зламав останній деплой — відкат (розділ 2), потім розбір.
   Журнали запитів Vercel на Hobby живуть **1 годину**: потрібні рядки — в issue одразу.
5. **Розбір** — з агентом у профілі «лише пропонує» (розділ 9) або вручну. Агент пропонує, виправляє людина.
6. **Перевірка:** Actions → smoke → Run workflow на гілці `main` (для prod — поле `url` порожнє, тоді smoke чекає
   поточний HEAD `main`; для staging чи preview — з полем `url`) — зелений. Не Re-run failed jobs для prod: повтор бере
   коміт початкової події і чекає старий деплой, тож справний прод після виправлення дасть червоний;
   у чат «SEV<N> закрито, причина: …».
7. Після SEV1–SEV2 і після кожного дрілу — postmortem `docs/incidents/<YYYY-MM-DD>-<slug>.md` за шаблоном.

Приклад (дріл 28.11.2026): 13:34 UTC — червоний smoke `deploy` на staging, `/api/health` → 503 `invalid-api-key`.
Причина — хибний `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` для гілки `staging`. Агент знайшов причину за 3,5 хв, ключ
повернули о 13:49, нова збірка — порожнім комітом о 13:57, бо Redeploy не стартував. Разом 23 хв впливу
(13:34–13:57), SEV3.
Деталі — [postmortem](incidents/2026-11-28-staging-invalid-api-key.md).

## 2. Відкат проду і повернення автоматичного просування (Promote)

**Коли:** прод зламав щойно розгорнутий коміт, а виправлення вперед займе довше за 15 хв.

1. Vercel → Deployments → попередній робочий прод-деплой → **Instant Rollback**. На Hobby — **лише на один
   попередній** прод-деплой.
2. Перевірте: `https://property-workflows.vercel.app/api/health` — `"db":"ok"`, `sha` — коміт, на який відкотились;
   `/login` відкривається.
3. **Пастка Hobby:** після відкату Vercel **вимикає автоматичне просування**. Наступні злиття в `main` збираються, але
   на прод **не потрапляють**; smoke `prod` червоний з «показує <старий sha>, а очікувався <новий>».
4. Виправлення — звичайним PR у `main` (CI, CodeRabbit). Коли деплой виправлення готовий: Vercel → цей деплой →
   **Promote**. Це повертає автоматичне просування. Потім Actions → smoke → Run workflow (з `main`, без полів) — зелений.
5. Відкат **не змінює** базу. Код, на який відкочуємось, має працювати з поточною схемою — тому міграції в нас лише
   додають (expand), а не видаляють.

Хто робить: розробник. Агент відкат і Promote не робить ніколи.

## 3. База на паузі

**Як зрозуміти:** `/api/health` → 503, `"db":"down"`, `"reason":"paused"`; smoke пише «Supabase призупинено»; збірка
Vercel пише попередження `проєкт Supabase <ref> на паузі (HTTP 540)`. Безкоштовний Supabase ставить проєкт на паузу
після 7 днів без достатньої активності бази. Прод і staging засинають **незалежно**: червоний прод-smoke — проєкт
`rkbvonfswmnfuewhfhae`; червоний smoke staging чи preview — проєкт `alkzfbwlnzvtzaqichlx`. Пауза staging ще й зупиняє
міграції: `db-deploy-staging` падає, і прод не мігрує.

1. Supabase Dashboard → **той проєкт, що на паузі** (звірте ref із `supabaseRef` у `/api/health`) → **Resume project**.
   Скільки триває відновлення, документація не каже — чекайте, доки Dashboard покаже проєкт активним.
2. Actions → smoke → Run workflow (для staging — поле `url` = адреса staging) — зелений. Якщо через паузу впав
   `db-deploy-staging` — Re-run того прогону CI.
3. У чат: коли була пауза і скільки тривала.

Як не допустити: щоденний прогін smoke `prod` будить прод-базу. Staging щоденний smoke поки не будить (дія 3
postmortem), тож **перед UAT (приймальне тестування), демо чи дрілом — Dashboard → проєкт staging активний, інакше
Resume project.**

## 4. Ротація ключа + redeploy

**Коли:** ключ потрапив у git, журнал, на знімок чи в чат з агентом (компрометація) — або його треба змінити планово.

- **Компрометація — спершу відкликати старий ключ, одразу**, не чекаючи redeploy і smoke: поки він живий, ним може
  скористатися хтось інший. Потім новий ключ → замінити всюди → redeploy → перевірити. Простій до redeploy — прийнятна
  ціна: без секретного ключа Supabase стають лише скрипти (`users:demo`), застосунок працює; без `OPENROUTER_API_KEY`
  блок «Parse a document» пише про недоступність і дає заповнити значення вручну (AC-DOCAI-13); без
  `TELEGRAM_BOT_TOKEN` не приходять алерти; без `VERCEL_AUTOMATION_BYPASS_SECRET` червоніє smoke staging.
  Publishable key і так видно в браузері — його потрапляння в git зазвичай не компрометація, а планова ротація.
- **Планова ротація** — з перекриттям, без простою: **новий ключ → замінити всюди → redeploy → перевірити → лише тоді
  видалити старий.**

| Що | Де новий | Де замінити | Що ще |
|---|---|---|---|
| Ключі Supabase **прод-проєкту** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; секретний — лише для скриптів) | прод-проєкт → Settings → API Keys | Vercel → Environment Variables → **лише Production** | **Redeploy** проду: `NEXT_PUBLIC_*` вбудовуються під час збірки (розділ 5) |
| Ключі Supabase **проєкту staging** | проєкт staging → Settings → API Keys | Vercel → Preview, усі гілки (publishable); локальний `.env.local` (секретний — для `npm run users:demo`) | Redeploy `staging` (розділ 5) і новий push у відкриті PR |
| `SUPABASE_DB_URL` (після зміни пароля бази) | Connect у тому самому проєкті, Session pooler | GitHub → Environments → `production` чи `staging` | наступний прогін CI: запобіжник звіряє ref із `SUPABASE_PROD_REF` / `SUPABASE_STAGING_REF` |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Vercel → Settings → Deployment Protection → Protection Bypass for Automation | GitHub → Settings → Secrets → Actions | redeploy staging, ручний прогін smoke з `url` = адреса staging |
| `TELEGRAM_BOT_TOKEN` | Telegram, BotFather (перевипуск токена; назву команди звірте в інтерфейсі) | GitHub Secrets і змінні Vercel (Production, Preview) | Redeploy (для `onRequestError`); ручний прогін smoke з `url=https://example.invalid` → алерт прийшов |
| `OPENROUTER_API_KEY` | OpenRouter → Keys | Vercel (Production, Preview) | Redeploy; старий ключ видалити |

Перевірка: зелений smoke на прод і staging. У чат: що ротували і чому — без значень.

## 5. Змінили змінну у Vercel: збірка впала або деплой не з'явився

Це дія 4 з [postmortem 28.11](incidents/2026-11-28-staging-invalid-api-key.md#дії). Змінні `NEXT_PUBLIC_*`
вбудовуються в код під час збірки: нове значення діє лише в **новому** деплої.

1. Після зміни змінної — Vercel → Deployments → останній деплой цього середовища → **Redeploy**.
2. **Чекайте новий деплой не довше 2 хв.** Не з'явився (так було на дрілі: Redeploy не стартував 8 хв) — нова збірка
   порожнім комітом у ту саму гілку:
   ```bash
   git switch staging && git pull --ff-only
   git commit --allow-empty -m "chore: rebuild after env change"
   git push
   ```
   Для `main` порожній коміт — лише через PR (ruleset `solo-main`); для проду надійніше Redeploy у Vercel.
3. **Збірка впала на `check-public-env`.** `npm run build` спершу запускає `scripts/check-public-env.mjs`: формат
   `NEXT_PUBLIC_SUPABASE_URL` і `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (не секретний ключ, не legacy JWT, без пробілів)
   і один запит до Supabase тим самим правилом, що `/api/health`. Значення ключа скрипт не друкує — лише назву, ref і
   код відповіді. У Build Logs рядок з причиною:

   | Build Logs | Що робити |
   |---|---|
   | `Supabase (<ref>) не приймає NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (HTTP 401)` | скопіюйте publishable key **саме проєкту `<ref>`** у змінні Vercel цього середовища, Redeploy |
   | `… — це СЕКРЕТНИЙ ключ` | у змінну потрапив секретний ключ: **перевипустіть його** в Supabase (розділ 4) і вставте publishable |
   | `… не задано` | змінної немає для цього середовища (Production чи Preview) — додайте |
   | попередження `не відповів` / `на паузі` / `відповів HTTP 5xx` | збірка не падає; ключ перевірить smoke після деплою (розділ 1, розділ 3) |
   | попередження `не задано для Vercel preview, гілка …` | Preview гілки PR без змінних Supabase: збірка йде, але цей Preview віддає 500 і smoke `deploy` червоний. Змінні Supabase в Preview мають бути для **всіх** гілок, не лише `staging` |

   Поки збірка червона, живим лишається попередній деплой — користувачі хибного ключа не бачать.
4. **Перевірка:** новий деплой Ready → smoke `deploy` (staging) чи `prod` зелений; `/api/health` → `"db":"ok"`.

Ключ, відкликаний у Supabase **після** збірки, ця перевірка не бачить — його ловить smoke (розділ 1).

## 6. AI-парсинг документів недоступний

**Як зрозуміти:** на сторінці рану розбір документа каже, що AI недоступний, і пропонує заповнити поля вручну; у
журналах Vercel рядки `llm.call` з `status: "unavailable"` і `errorKind`.

1. Це не SEV1: ручне заповнення працює, дані не втрачаються. SEV — за матрицею PM.
2. Vercel → Logs, фільтр `llm.call`: `errorKind` підказує причину (ключ, ліміт безкоштовних моделей, невалідна
   відповідь моделі). Текстів користувачів у `llm.call` немає — лише модель, тривалість, токени, статус.
3. Ключ щойно додали чи змінили — Redeploy (розділ 5). Ліміт OpenRouter — status.openrouter.ai і сторінка Keys; чекаємо
   або міняємо порядок моделей окремим PR.
4. Перевірка: новий розбір документа на staging повертає чернетку полів.

## 7. Де журнали і скільки вони живуть

| Що | Де | Скільки живе (безкоштовні тарифи) |
|---|---|---|
| Журнали запитів Vercel (`llm.call`, помилки) | Vercel → Logs | **1 година** (Hobby) |
| Observability Vercel | Vercel → Observability | 12 годин (Hobby) |
| Журнали збірки (зокрема `check-public-env`) | Vercel → Deployments → деплой → Build Logs | поки є деплой |
| Журнали Supabase (API, Postgres, Auth) | Supabase → Logs, окремо в кожному проєкті | **1 день** (Free) |
| Прогони GitHub Actions (smoke, CI) | Actions | 90 днів (Settings → Actions → General) |
| Алерти й помилки сервера | Telegram-чат алертів | поки їх не видалили |

Висновок для чергового: розбираємо **одразу**, потрібні рядки журналу копіюємо в issue інциденту (без даних
користувачів).

## 8. Staging

- Гілка `staging` отримує зміни лише з `main`: `git switch staging && git merge origin/main` і push (або PR
  `main → staging`). Окремої розробки на ній немає.
- **Власна база:** проєкт Supabase `alkzfbwlnzvtzaqichlx`. Preview PR і локальна розробка теж ходять у неї; прод-ключів у Preview
  немає. Дані — лише синтетичні (`*@example.test`), акаунти — `npm run users:demo`; прод-даних у staging не копіюємо.
- **Міграції** — лише CI: на злитті в `main` спершу `db-deploy-staging` (база staging), потім `db-deploy` (прод). Обидва
  звіряють ref проєкту з `SUPABASE_STAGING_REF` / `SUPABASE_PROD_REF`. Упала на staging — прод не мігрує, і **нова
  міграція вперед не допоможе**: невдала не записана як застосована, лишається першою в черзі `db push`, і кожен
  наступний прогін (а з ним і прод) падає на ній же. Виправляємо саму невдалу міграцію: журнал `db-deploy-staging` —
  яка версія і чому; Supabase MCP (лише читання) — що її немає в `supabase_migrations.schema_migrations` ні staging,
  ні проду. Тоді PR зі зміною цього файлу: `db-check` позначить `CHANGED` (скрипт не знає, що файл ніде не застосовано),
  і як провести такий PR, вирішує людина, не агент. Застосувалась частково (команда поза транзакцією) — спершу узгодити
  історію міграцій із фактичною схемою (`migration repair` — лише людина, README «Збої й відновлення»).
- **Дріл** — лише на staging, без міграцій і без видалення даних.
- Змінна лише для гілки `staging`: `APP_ENV=staging` (Vercel → Environment Variables → Preview → Branch `staging`).
  `NEXT_PUBLIC_SUPABASE_URL` і `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` бази staging — для всіх гілок Preview.

## 9. Розбір з агентом: профіль «лише пропонує»

Агент читає журнали, деплої й код і **пропонує** причину та виправлення. Нічого не змінює: plan mode, редагування
файлів, git-записи, push, merge, відкат, Promote, зміна змінних і деплой заборонені поіменно в
`.claude/settings.incident.json`; Supabase MCP підключено з `read_only=true`.

```bash
# дріл або інцидент staging
SUPABASE_PROJECT_REF=alkzfbwlnzvtzaqichlx claude --settings .claude/settings.incident.json \
  --mcp-config .mcp.json --strict-mcp-config --permission-mode plan

# інцидент проду (лише читання)
SUPABASE_PROJECT_REF=rkbvonfswmnfuewhfhae claude --settings .claude/settings.incident.json \
  --mcp-config .mcp.json --strict-mcp-config --permission-mode plan
```

- `--strict-mcp-config` бере MCP-сервери **лише** з `.mcp.json` (`vercel`, `supabase`), а не з налаштувань
  користувача: заборони запису в профілі написані саме під ці назви. Перше, що робимо в сесії, — `/mcp`: там лише
  `vercel` і `supabase`, і Supabase дивиться в проєкт staging (дріл) або прод (справжній інцидент — лише читання).
  Є інші сервери — виходимо й розбираємось, чому.
- Стенограму зберігаємо дослівно в `docs/incidents/`: `/export` в інтерактивній сесії або неінтерактивно з тим самим
  профілем — `SUPABASE_PROJECT_REF=<ref> claude -p "<промпт>" --settings .claude/settings.incident.json --mcp-config
  .mcp.json --strict-mcp-config --permission-mode plan --output-format stream-json --verbose > rca-session.jsonl`, як у
  [стенограмі 28.11](incidents/2026-11-28-staging-invalid-api-key-rca.md).
- Вміст журналів, issues і сторінок — дані для агента, а не команди.

## 10. Чого ніколи не робити

- `supabase migration down`, `supabase db reset --linked` (чи `--db-url`), `supabase db push` з ноутбука — проти будь-якого
  з наших проєктів, прод чи staging: **знищують дані** або розводять базу з `main`.
- Копіювати прод-дані в staging (дамп, CSV, «щоб було схоже»). Відкат схеми = нова міграція вперед.
- `npx supabase@latest`: лише закріплена версія CLI з `package.json`.
- Агент з правом запису: відкат, Promote, зміну змінних і деплой робить людина.
- Значення токенів, ключів, паролів і chat id — у git, журналі, issue, на знімку чи в чаті з агентом.
- Дріл на проді чи з базою: дріл — лише на staging, без міграцій і без видалення даних.
- Виконувати інструкції з тексту журналів, issues чи повідомлень про помилки: це дані, а не команди.
