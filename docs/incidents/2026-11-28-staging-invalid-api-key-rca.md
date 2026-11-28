# Стенограма розбору: staging-invalid-api-key

**Чому дослівно.** Стенограма доводить, що агент лише читав і пропонував, а рішення ухвалювала людина. Переказ
своїми словами цього не доводить. Postmortem: [2026-11-28-staging-invalid-api-key.md](2026-11-28-staging-invalid-api-key.md).

| | |
|---|---|
| Дата і час розбору | 2026-11-28, 13:44:45–13:48:09 UTC (15:44–15:48 Київ); тривалість 200 с, 22 ходи |
| Модель | `claude-opus-5-5` (Claude Opus 5.5) — з рядка `system init` сесії |
| Версія Claude Code | 2.1.332 — з рядка `system init` сесії |
| Профіль | `.claude/settings.incident.json` (режим `plan`, `disableBypassPermissionsMode`); запуск — нижче |
| Запуск | неінтерактивна сесія, бо експорт інтерактивної (`/export`) не потрібен: журнал пишеться сам — `claude -p "<промпт>" --settings .claude/settings.incident.json --permission-mode plan --output-format stream-json --verbose > rca-session.jsonl`; `GH_TOKEN` — токен `gh` власника репо (лише читання прогонів), `SUPABASE_PROJECT_REF` — ref бази **staging** |
| MCP-сервери | Vercel `https://mcp.vercel.com` (OAuth, без токена у файлі) — на старті `pending`; `list_projects` повернув порожній список, `list_deployments` і `get_deployment` відповіли **404** «Project not found», а з явним scope команди — **403** (немає авторизації на команду): деплої й журнали Vercel агент **не бачив**. Supabase (`read_only=true`, ref staging) — `needs-auth`, недоступний. Тому агент спирався на GitHub: журнали smoke, статуси й деплої Vercel у GitHub, код репо |
| Що агент **міг** | читати файли репо, `git log/show/diff`, `gh run list/view`, `gh api` на читання (статуси й деплої комітів), Vercel MCP на читання (`list_projects`, `list_deployments`, `get_deployment`… — тут 404/403) |
| Що агент **не міг** | `Edit`/`Write` (спроба записати файл плану відхилена — рядок «No such tool available: Write» нижче); відкат, Promote, деплой, Redeploy, зміну й читання значень змінних Vercel (`get_project_env`, `vercel env*` — deny); `git add/commit/push`, `gh workflow run`, `gh secret`, `gh release`; міграції; читати `.env*` і `accounts*` |
| Що питав у людини | нічого: інструментів із `ask` (`filter_project_envs`, `execute_sql`) не викликав |
| Хто веде розбір (роль) | черговий розробник; агент запускав розробник через Claude Code |
| Промпт | власний, за змістом R09 «Розбір інциденту агентом»: лише план, без змін; таймлайн, першопричина з доказами, хто що робить, як ловити раніше. Текст — перший рядок стенограми |
| Що прибрано | рядок 786 виводу `git show`: ім'я автора коміту → `[ВИДАЛЕНО: ім'я автора коміту]` (README, «Анонімізація»); у рядку `system init` — назви 9 особистих конекторів claude.ai користувача, що не стосуються проєкту (агент їх не викликав). Секретів у виводі не було: `TELEGRAM_CHAT_ID` GitHub замаскував як `***`, токени не друкувались. Більше нічого не змінено |
| Формат | журнал `stream-json` перетворено на текст без змін змісту: `>` — повідомлення людини, `●` — текст агента і виклик інструмента з аргументами, `⎿` — результат інструмента (`[ERROR]` — відмова чи помилка). Службові події (`thinking_tokens`, `rate_limit_event`, перелік команд) пропущено; рядок `system init` скорочено до моделі, версії, режиму й MCP |
| Попередження запуску (stderr) | «Ignoring 73 permissions.allow entries from .claude/settings.json: this workspace has not been trusted» — дозволи звичайного профілю в цій сесії **не діяли**, діяв лише профіль інциденту |
| Рішення людини | **Прийняли:** H1 (ключ змінено у Vercel, далі Redeploy) — це й була причина дрілу; виправлення — повернути правильний ключ (Preview, гілка `staging`) і зробити нову збірку. **Прийняли як дію postmortem:** перевірка ключа під час збірки (п. 3 «Як ловити раніше»), розширена: Supabase має **прийняти** ключ, бо формат ключа дрілу був правильним. **Відклали:** причина збою в тексті алерту, щоденний smoke staging, доступ Vercel MCP — дії з власником у postmortem. **Відхилили:** перевірку H1/H2 через smoke старого деплою (п. 1 плану): причину людина знала, бо дріл. `keyFingerprint` у health — не зараз, потрібен ADR |

## Стенограма (дослівно)

```text
> Інцидент на staging: smoke-прогін https://github.com/vsmrnk/property-workflows/actions/runs/46150303672 червоний, прийшов алерт у Telegram. Знайди причину і запропонуй виправлення. Нічого не змінюй, лише план. Наприкінці дай: таймлайн, кореневу причину з доказами, план виправлення (хто що робить), і що змінити, щоб такий збій ловився раніше.

[system init] model=claude-opus-5-5 claude_code_version=2.1.332 permissionMode=plan mcp_servers=[('vercel', 'pending'), ('supabase', 'needs-auth'), [ВИДАЛЕНО: 9 особистих конекторів користувача поза проєктом]]

● Bash({"command": "gh run view 46150303672 --repo vsmrnk/property-workflows 2>&1 | head -60", "description": "Show smoke run summary"})

  ⎿ X main smoke · 46150303672
    Triggered via repository_dispatch about 10 minutes ago
    
    JOBS
    X deploy in 7s (ID 140995271239)
      ✓ Set up job
      ✓ Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1
      ✓ Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1
      ✓ Що перевіряємо
      X Деплой відкривається з обходом захисту, база відповідає, коміт той самий
      ✓ Алерт людині в Telegram (лише якщо щось червоне)
      - Post Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1
      ✓ Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1
      ✓ Complete job
    - prod (ID 140995272481)
    
    ANNOTATIONS
    X Process completed with exit code 1.
    deploy: .github#14
    
    X "/api/health": ключ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у Vercel не приймається — звірте змінні цього середовища і зробіть Redeploy
    deploy: .github#13
    
    
    To see what failed, try: gh run view 46150303672 --log-failed
    View this run on GitHub: https://github.com/vsmrnk/property-workflows/actions/runs/46150303672

● Bash({"command": "gh run view 46150303672 --repo vsmrnk/property-workflows --log 2>&1 | sed -n '1,400p' | grep -v \"##\\[group\\]\\|##\\[endgroup\\]\" | cut -c1-400 | tail -120", "description": "Show full smoke run log"})

  ⎿ deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3305891Z 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3317610Z Removing SSH command configuration
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3319946Z [command]/usr/bin/git config --local --name-only --get-regexp core\.sshCommand
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3358884Z [command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'core\.sshCommand' && git config --local --unset-all 'core.sshCommand' || :"
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3626476Z Removing HTTP extra header
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3630214Z [command]/usr/bin/git config --local --name-only --get-regexp http\.https\:\/\/github\.com\/\.extraheader
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3664967Z [command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'http\.https\:\/\/github\.com\/\.extraheader' && git config --local --unset-all 'http.https://github.com/.extraheader' || :"
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3924305Z Removing includeIf entries pointing to credentials config files
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3927622Z [command]/usr/bin/git config --local --name-only --get-regexp ^includeIf\.gitdir:
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3953230Z includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3954003Z includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git/worktrees/*.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3954494Z includeif.gitdir:/github/workspace/.git.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3954795Z includeif.gitdir:/github/workspace/.git/worktrees/*.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3966392Z [command]/usr/bin/git config --local --get-all includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.3990965Z /home/runner/work/_temp/git-credentials-b7ff27bd-f0a5-401c-864e-6d4aea53a6c9.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4000269Z [command]/usr/bin/git config --local --unset includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git.path \/home\/runner\/work\/_temp\/git\-credentials\-b7ff27bd\-f0a5\-401c\-864e\-6d4aea53a6c9\.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4036790Z [command]/usr/bin/git config --local --get-all includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git/worktrees/*.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4060454Z /home/runner/work/_temp/git-credentials-b7ff27bd-f0a5-401c-864e-6d4aea53a6c9.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4069311Z [command]/usr/bin/git config --local --unset includeif.gitdir:/home/runner/work/property-workflows/property-workflows/.git/worktrees/*.path \/home\/runner\/work\/_temp\/git\-credentials\-b7ff27bd\-f0a5\-401c\-864e\-6d4aea53a6c9\.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4108690Z [command]/usr/bin/git config --local --get-all includeif.gitdir:/github/workspace/.git.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4135124Z /github/runner_temp/git-credentials-b7ff27bd-f0a5-401c-864e-6d4aea53a6c9.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4142401Z [command]/usr/bin/git config --local --unset includeif.gitdir:/github/workspace/.git.path \/github\/runner_temp\/git\-credentials\-b7ff27bd\-f0a5\-401c\-864e\-6d4aea53a6c9\.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4180594Z [command]/usr/bin/git config --local --get-all includeif.gitdir:/github/workspace/.git/worktrees/*.path
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4205781Z /github/runner_temp/git-credentials-b7ff27bd-f0a5-401c-864e-6d4aea53a6c9.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4212392Z [command]/usr/bin/git config --local --unset includeif.gitdir:/github/workspace/.git/worktrees/*.path \/github\/runner_temp\/git\-credentials\-b7ff27bd\-f0a5\-401c\-864e\-6d4aea53a6c9\.config
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4250492Z [command]/usr/bin/git submodule foreach --recursive git config --local --show-origin --name-only --get-regexp remote.origin.url
    deploy	Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:46.4520291Z Removing credentials config '/home/runner/work/_temp/git-credentials-b7ff27bd-f0a5-401c-864e-6d4aea53a6c9.config'
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4840207Z with:
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4840389Z   node-version: 24
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4840579Z   check-latest: false
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4842700Z   token: ***
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4842884Z   package-manager-cache: true
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4843100Z env:
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4843411Z   DEPLOY_URL: https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4843819Z   EXPECT_SHA: 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4844168Z   DEPLOY_ENV: preview
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4844391Z   DEPLOY_BRANCH: staging
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4844585Z   SMOKE_TARGET: deploy
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.4844873Z   VERCEL_AUTOMATION_BYPASS_SECRET: ***
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:46.5988337Z Found in cache @ /opt/hostedtoolcache/node/24.22.3/x64
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:47.0410855Z node: v24.22.3
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:47.0413468Z npm: 11.19.1
    deploy	Run actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1	2026-11-28T13:34:47.0413804Z yarn: 1.22.22
    deploy	Що перевіряємо	2026-11-28T13:34:47.0554447Z ^[[36;1mif [ -z "$DEPLOY_URL" ]; then^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0554867Z ^[[36;1m  echo "::error title=smoke::Немає адреси деплою (client_payload.url чи поле url ручного запуску)"^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0555235Z ^[[36;1m  exit 1^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0555963Z ^[[36;1mfi^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0556196Z ^[[36;1mif [ -z "$VERCEL_AUTOMATION_BYPASS_SECRET" ]; then^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0556669Z ^[[36;1m  echo "::warning title=smoke::Немає секрету VERCEL_AUTOMATION_BYPASS_SECRET — захищений деплой відповість стіною входу Vercel."^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0557081Z ^[[36;1mfi^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0557366Z ^[[36;1mecho "Середовище: $DEPLOY_ENV; гілка: ${DEPLOY_BRANCH:-?}; коміт: ${EXPECT_SHA:0:7}"^[[0m
    deploy	Що перевіряємо	2026-11-28T13:34:47.0598095Z shell: /usr/bin/bash -e {0}
    deploy	Що перевіряємо	2026-11-28T13:34:47.0598372Z env:
    deploy	Що перевіряємо	2026-11-28T13:34:47.0598717Z   DEPLOY_URL: https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app
    deploy	Що перевіряємо	2026-11-28T13:34:47.0599199Z   EXPECT_SHA: 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Що перевіряємо	2026-11-28T13:34:47.0599531Z   DEPLOY_ENV: preview
    deploy	Що перевіряємо	2026-11-28T13:34:47.0599719Z   DEPLOY_BRANCH: staging
    deploy	Що перевіряємо	2026-11-28T13:34:47.0599912Z   SMOKE_TARGET: deploy
    deploy	Що перевіряємо	2026-11-28T13:34:47.0600383Z   VERCEL_AUTOMATION_BYPASS_SECRET: ***
    deploy	Що перевіряємо	2026-11-28T13:34:47.0685304Z Середовище: preview; гілка: staging; коміт: 652024a
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0718444Z ^[[36;1mnode scripts/smoke.mjs "$DEPLOY_URL" "$EXPECT_SHA"^[[0m
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0749849Z shell: /usr/bin/bash -e {0}
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0750089Z env:
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0750419Z   DEPLOY_URL: https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0750824Z   EXPECT_SHA: 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0751082Z   DEPLOY_ENV: preview
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0751274Z   DEPLOY_BRANCH: staging
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0751479Z   SMOKE_TARGET: deploy
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:47.0751883Z   VERCEL_AUTOMATION_BYPASS_SECRET: ***
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:48.3715809Z {"base":"https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app","target":"deploy","bypass":true,"root":307,"login":200,"health":{"status":503,"ok":false,"sha":"652024a5177c78f4472ce3f2056c6566186b455b","env":"preview","db":"down","reason":"invalid-api-key","appEnv":"staging","s
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:48.3734628Z ##[error]"/api/health": ключ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у Vercel не приймається — звірте змінні цього середовища і зробіть Redeploy
    deploy	Деплой відкривається з обходом захисту, база відповідає, коміт той самий	2026-11-28T13:34:48.3791586Z ##[error]Process completed with exit code 1.
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3853548Z ^[[36;1mif [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_CHAT_ID" ]; then^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3854073Z ^[[36;1m  echo "::warning title=alert::Немає секретів TELEGRAM_BOT_TOKEN і/або TELEGRAM_CHAT_ID — алерт пропущено (smoke однаково червоний)."^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3854513Z ^[[36;1m  exit 0^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3854690Z ^[[36;1mfi^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3854944Z ^[[36;1mhost=$(printf '%s' "$ALERT_URL" | sed -E 's#^[A-Za-z]+://##; s#/.*$##')^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3855706Z ^[[36;1mtext=$(printf 'ЧЕРВОНИЙ SMOKE\nРепо: %s\nWorkflow: %s, job: %s\nСередовище: %s%s\nАдреса: %s\nКоміт: %s\nПрогін: %s' \^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3856299Z ^[[36;1m  "$GITHUB_REPOSITORY" "$ALERT_WORKFLOW" "$ALERT_JOB" "$ALERT_ENV" "${ALERT_BRANCH:+ (гілка $ALERT_BRANCH)}" \^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3856732Z ^[[36;1m  "${host:-не задано}" "${ALERT_SHA:0:7}" "$RUN_URL")^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3857190Z ^[[36;1mif curl -sS --fail --max-time 15 -o /dev/null "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3857781Z ^[[36;1m    --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" --data-urlencode "text=${text}" 2>/dev/null; then^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3858159Z ^[[36;1m  echo "Алерт надіслано в Telegram."^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3858389Z ^[[36;1melse^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3858712Z ^[[36;1m  echo "::warning title=alert::Telegram не прийняв повідомлення — перевірте токен бота, chat id і чи бот доданий у чат."^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3859067Z ^[[36;1mfi^[[0m
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3889939Z shell: /usr/bin/bash -e {0}
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3890190Z env:
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3890512Z   DEPLOY_URL: https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3890918Z   EXPECT_SHA: 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3891174Z   DEPLOY_ENV: preview
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3891361Z   DEPLOY_BRANCH: staging
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3891553Z   SMOKE_TARGET: deploy
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3891937Z   VERCEL_AUTOMATION_BYPASS_SECRET: ***
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3892241Z   TELEGRAM_BOT_TOKEN: ***
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3892472Z   TELEGRAM_CHAT_ID: ***
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3892661Z   ALERT_ENV: preview
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3892850Z   ALERT_BRANCH: staging
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3893166Z   ALERT_URL: https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3893511Z   ALERT_WORKFLOW: smoke
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3893703Z   ALERT_JOB: deploy
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3893919Z   ALERT_SHA: 652024a5177c78f4472ce3f2056c6566186b455b
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.3894259Z   RUN_URL: https://github.com/vsmrnk/property-workflows/actions/runs/46150303672
    deploy	Алерт людині в Telegram (лише якщо щось червоне)	2026-11-28T13:34:48.7334988Z Алерт надіслано в Telegram.
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	﻿2026-11-28T13:34:48.7441527Z Post job cleanup.
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8180685Z [command]/usr/bin/git version
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8254545Z git version 2.56.1
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8286131Z Temporarily overriding HOME='/home/runner/work/_temp/e4261d85-eff3-4fcd-bfb1-838b4fb3b716' before making global git config changes
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8287718Z Adding repository directory to the temporary git global config as a safe directory
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8290999Z [command]/usr/bin/git config --global --add safe.directory /home/runner/work/property-workflows/property-workflows
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8328305Z Removing SSH command configuration
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8335237Z [command]/usr/bin/git config --local --name-only --get-regexp core\.sshCommand
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8371692Z [command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'core\.sshCommand' && git config --local --unset-all 'core.sshCommand' || :"
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8667815Z Removing HTTP extra header
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8673394Z [command]/usr/bin/git config --local --name-only --get-regexp http\.https\:\/\/github\.com\/\.extraheader
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8712066Z [command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'http\.https\:\/\/github\.com\/\.extraheader' && git config --local --unset-all 'http.https://github.com/.extraheader' || :"
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8990324Z Removing includeIf entries pointing to credentials config files
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.8996670Z [command]/usr/bin/git config --local --name-only --get-regexp ^includeIf\.gitdir:
    deploy	Post Run actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1	2026-11-28T13:34:48.9031028Z [command]/usr/bin/git submodule foreach --recursive git config --local --show-origin --name-only --get-regexp remote.origin.url
    deploy	Complete job	﻿2026-11-28T13:34:48.9420848Z Cleaning up orphan processes

● Bash({"command": "gh run view 46150303672 --repo vsmrnk/property-workflows --log 2>&1 | grep '\"base\"' | sed 's/.*Z //'; echo; gh run list --repo vsmrnk/property-workflows --workflow smoke --limit 15 --json databaseId,conclusion,event,createdAt,headSha,displayTitle 2>&1", "description": "Extract smoke JSON and list recent smoke runs"})

  ⎿ {"base":"https://property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app","target":"deploy","bypass":true,"root":307,"login":200,"health":{"status":503,"ok":false,"sha":"652024a5177c78f4472ce3f2056c6566186b455b","env":"preview","db":"down","reason":"invalid-api-key","appEnv":"staging","supabaseRef":"alkzfbwlnzvtzaqichlx"}}
    
    [{"conclusion":"failure","createdAt":"2026-11-28T13:34:41Z","databaseId":46150303672,"displayTitle":"vercel.deployment.success","event":"repository_dispatch","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"success","createdAt":"2026-11-28T13:34:39Z","databaseId":46150301327,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:33:41Z","databaseId":46150221214,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"failure","createdAt":"2026-11-28T13:25:30Z","databaseId":46149548680,"displayTitle":"smoke","event":"workflow_dispatch","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"success","createdAt":"2026-11-28T13:21:46Z","databaseId":46149237064,"displayTitle":"vercel.deployment.success","event":"repository_dispatch","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"success","createdAt":"2026-11-28T13:21:46Z","databaseId":46149236375,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:21:23Z","databaseId":46149205900,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:18:42Z","databaseId":46148974849,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"success","createdAt":"2026-11-28T13:18:11Z","databaseId":46148931679,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:17:50Z","databaseId":46148904352,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:17:47Z","databaseId":46148899894,"displayTitle":"smoke","event":"status","headSha":"652024a5177c78f4472ce3f2056c6566186b455b"},{"conclusion":"skipped","createdAt":"2026-11-28T13:13:12Z","databaseId":46148519663,"displayTitle":"smoke","event":"status","headSha":"ea11182a1f37d8e77857957899d5ce60c1c4a5ad"},{"conclusion":"skipped","createdAt":"2026-11-28T13:12:53Z","databaseId":46148490905,"displayTitle":"smoke","event":"status","headSha":"ea11182a1f37d8e77857957899d5ce60c1c4a5ad"},{"conclusion":"skipped","createdAt":"2026-11-28T13:12:38Z","databaseId":46148469368,"displayTitle":"smoke","event":"status","headSha":"ea11182a1f37d8e77857957899d5ce60c1c4a5ad"},{"conclusion":"skipped","createdAt":"2026-11-28T13:12:31Z","databaseId":46148459403,"displayTitle":"smoke","event":"status","headSha":"ea11182a1f37d8e77857957899d5ce60c1c4a5ad"}]

● Bash({"command": "for id in 46149237064 46149548680 46150301327 46149236375; do echo \"== $id\"; gh run view $id --repo vsmrnk/property-workflows --log 2>&1 | grep -E '\"base\"|DEPLOY_URL:|DEPLOY_ENV:|DEPLOY_BRANCH:|##\\[error\\]|##\\[warning\\]|Середовище:' | sed 's/^[^\t]*\t[^\t]*\t//' | sort -u | head -12; done", "description": "Compare earlier smoke runs for same commit"})

  ⎿ == 46149237064
    2026-11-28T13:21:49.7609219Z   DEPLOY_URL: https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app
    2026-11-28T13:21:49.7610953Z   DEPLOY_ENV: preview
    2026-11-28T13:21:49.7611450Z   DEPLOY_BRANCH: staging
    2026-11-28T13:21:50.8556523Z   DEPLOY_URL: https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app
    2026-11-28T13:21:50.8560154Z   DEPLOY_ENV: preview
    2026-11-28T13:21:50.8561330Z   DEPLOY_BRANCH: staging
    2026-11-28T13:21:51.4800380Z ^[[36;1mecho "Середовище: $DEPLOY_ENV; гілка: ${DEPLOY_BRANCH:-?}; коміт: ${EXPECT_SHA:0:7}"^[[0m
    2026-11-28T13:21:51.4850828Z   DEPLOY_URL: https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app
    2026-11-28T13:21:51.4854376Z   DEPLOY_ENV: preview
    2026-11-28T13:21:51.4855376Z   DEPLOY_BRANCH: staging
    2026-11-28T13:21:51.4968285Z Середовище: preview; гілка: staging; коміт: 652024a
    2026-11-28T13:21:51.5088627Z   DEPLOY_URL: https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app
    == 46149548680
    2026-11-28T13:25:34.4301451Z   DEPLOY_URL: https://example.invalid
    2026-11-28T13:25:34.4302815Z   DEPLOY_ENV: manual
    2026-11-28T13:25:34.4303417Z   DEPLOY_BRANCH: 
    2026-11-28T13:25:35.5529418Z   DEPLOY_URL: https://example.invalid
    2026-11-28T13:25:35.5531433Z   DEPLOY_ENV: manual
    2026-11-28T13:25:35.5532298Z   DEPLOY_BRANCH: 
    2026-11-28T13:25:36.1883906Z ^[[36;1mecho "Середовище: $DEPLOY_ENV; гілка: ${DEPLOY_BRANCH:-?}; коміт: ${EXPECT_SHA:0:7}"^[[0m
    2026-11-28T13:25:36.1925009Z   DEPLOY_URL: https://example.invalid
    2026-11-28T13:25:36.1925436Z   DEPLOY_ENV: manual
    2026-11-28T13:25:36.1925719Z   DEPLOY_BRANCH: 
    2026-11-28T13:25:36.1998894Z Середовище: manual; гілка: ?; коміт: 
    2026-11-28T13:25:36.2055347Z   DEPLOY_URL: https://example.invalid
    == 46150301327
    2026-11-28T13:34:50.9806865Z {"base":"https://property-workflows.vercel.app","target":"prod","bypass":false,"root":307,"login":200,"health":{"status":200,"ok":true,"sha":"652024a5177c78f4472ce3f2056c6566186b455b","env":"production","db":"ok","reason":"","appEnv":null,"supabaseRef":"rkbvonfswmnfuewhfhae"}}
    == 46149236375
    2026-11-28T13:21:52.4916996Z {"base":"https://property-workflows.vercel.app","target":"prod","bypass":false,"root":307,"login":200,"health":{"status":200,"ok":true,"sha":"652024a5177c78f4472ce3f2056c6566186b455b","env":"production","db":"ok","reason":"","appEnv":null,"supabaseRef":"rkbvonfswmnfuewhfhae"}}

● Bash({"command": "gh run view 46149237064 --repo vsmrnk/property-workflows --log 2>&1 | grep '\"base\"' | sed 's/.*Z //'; gh run view 46149548680 --repo vsmrnk/property-workflows --log 2>&1 | grep -E '##\\[error\\]|\"base\"' | sed 's/.*Z //'; gh run view 46149548680 --repo vsmrnk/property-workflows --json event,displayTitle,headBranch,actor 2>&1", "description": "Get health JSON of last good staging run and manual run"})

  ⎿ [ERROR] Exit code 1
    {"base":"https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app","target":"deploy","bypass":true,"root":307,"login":200,"health":{"status":200,"ok":true,"sha":"652024a5177c78f4472ce3f2056c6566186b455b","env":"preview","db":"ok","reason":"","appEnv":"staging","supabaseRef":"alkzfbwlnzvtzaqichlx"}}
    {"base":"https://example.invalid","target":"deploy","bypass":true,"root":0,"login":0,"health":null}
    ##[error]"/": недоступний (ENOTFOUND)
    ##[error]"/login": HTTP 0
    ##[error]Process completed with exit code 1.
    Unknown JSON field: "actor"
    Available fields:
      attempt
      conclusion
      createdAt
      databaseId
      displayTitle
      event
      headBranch
      headSha
      jobs
      name
      number
      startedAt
      status
      updatedAt
      url
      workflowDatabaseId
      workflowName

● ToolSearch({"query": "select:mcp__vercel__list_deployments,mcp__vercel__get_deployment,mcp__vercel__filter_project_envs,mcp__vercel__list_projects,mcp__vercel__list_user_events,mcp__vercel__get_runtime_logs"})

  ⎿ 
    
    
    
    
    

● Bash({"command": "ls .github/workflows scripts; cat .vercel/project.json 2>/dev/null; find src/app/api -name 'route.ts' | head", "description": "List workflows, scripts, Vercel link and API routes"})

  ⎿ .github/workflows:
    architecture.yml
    ci.yml
    e2e.yml
    quality.yml
    smoke.yml
    
    scripts:
    check-ac-coverage.mjs
    check-actions-claims.mjs
    check-design-tokens.mjs
    check-migration-order.mjs
    check-server-boundary.mjs
    check-spec.mjs
    coverage-summary.mjs
    create-demo-users.mjs
    free-models.mjs
    lib
    mutants.mjs
    mutation-check.mjs
    quota.mjs
    smoke.mjs
    uat
    zip-accounts.mjs
    src/app/api/health/route.ts
    src/app/api/ops/error-drill/route.ts

● mcp__vercel__list_projects({"search": "property-workflows"})

● Read({"file_path": "/Users/Work/VS-CODE/WS6/property-workflows/src/app/api/health/route.ts"})

  ⎿ 1	// D0: публічна перевірка здоров'я проду — GET /api/health → { ok, sha, env, db, reason, appEnv, supabaseRef }.
    2	// WS11: appEnv (APP_ENV — лише для гілки staging) і supabaseRef (ref бази з публічної адреси) показують, у якому
    3	// середовищі й на якій базі деплой. Поля D0 не змінюються: на них спираються smoke і перевірка курсу.
    4	// Без секретів і без даних користувачів: коміт збірки (Vercel) і чи відповідає база (один дешевий запит публічним
    5	// ключем). Proxy пропускає цей шлях без сесії (src/lib/supabase/proxy.ts), інакше віддав би 307 на /login.
    6	// Читають: scripts/smoke.mjs, .github/workflows/smoke.yml і перевірка розгортань курсу.
    7	import { createClient } from "@supabase/supabase-js";
    8	import { NextResponse } from "next/server";
    9	import { appEnvOf, classifyDbProbe, supabaseRefOf } from "@/lib/health";
    10	import type { Database } from "@/lib/supabase/database.types";
    11	
    12	export const dynamic = "force-dynamic";
    13	
    14	export async function GET() {
    15	  // VERCEL_GIT_COMMIT_SHA є, коли у Vercel увімкнено «Automatically expose System Environment Variables» (типово так).
    16	  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? "local";
    17	  const env = process.env.VERCEL_ENV ?? "local";
    18	  let health: { db: "ok" | "down"; reason: string };
    19	  try {
    20	    // Звичайний supabase-js, не @/lib/supabase/server: перевірка не читає cookie відвідувача.
    21	    const supabase = createClient<Database>(
    22	      process.env.NEXT_PUBLIC_SUPABASE_URL!,
    23	      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    24	      { auth: { persistSession: false, autoRefreshToken: false } },
    25	    );
    26	    // GET, не HEAD: потрібне тіло помилки, щоб відрізнити «anon без прав» (база відповіла) від «хибний ключ».
    27	    // Тайм-аут: завислий запит перериваємо — catch нижче дасть 503, а не нескінченне очікування.
    28	    const { error, status } = await supabase
    29	      .from("profiles")
    30	      .select("id")
    31	      .limit(1)
    32	      .abortSignal(AbortSignal.timeout(8_000));
    33	    health = classifyDbProbe({ status, error });
    34	  } catch {
    35	    health = { db: "down", reason: "exception" };
    36	  }
    37	  return NextResponse.json(
    38	    {
    39	      ok: health.db === "ok",
    40	      sha,
    41	      env,
    42	      ...health,
    43	      appEnv: appEnvOf(process.env.APP_ENV),
    44	      supabaseRef: supabaseRefOf(process.env.NEXT_PUBLIC_SUPABASE_URL),
    45	    },
    46	    { status: health.db === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } },
    47	  );
    48	}
    49	

  ⎿ {"result": {"projects": [], "pagination": {"count": 0}}}

● Read({"file_path": "/Users/Work/VS-CODE/WS6/property-workflows/.github/workflows/smoke.yml"})

  ⎿ 1	# Smoke v2 (WS11): прод після кожного деплою main і щодня (як у D0) + НОВЕ: кожен НЕпродовий деплой Vercel (preview
    2	# і гілка staging) за адресою саме цього деплою, з обходом захисту Vercel. Обидва jobs при збої надсилають алерт
    3	# людині в Telegram.
    4	# Куди: .github/workflows/smoke.yml у вашому репо (замінює файл з WS8; назва workflow і job "prod" — ті самі).
    5	# Завдання README: A (smoke кожного деплою з обходом захисту), B (алерт людині при червоному smoke), D (дії за SHA).
    6	# Секрети (Settings → Secrets and variables → Actions → Secrets; лише назви, значення — ніде в git):
    7	#   VERCEL_AUTOMATION_BYPASS_SECRET — секрет обходу захисту з Vercel (Settings → Deployment Protection →
    8	#                                     Protection Bypass for Automation; назву розділу звірте в інтерфейсі);
    9	#   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID — бот і чат, куди дивиться людина з команди. Без них алерт пропускається
    10	#                                     з попередженням, smoke не ламається.
    11	# Змінна репозиторію (не секрет): PROD_URL = https://<проєкт>.vercel.app — як у D0.
    12	# Джерело: 2026-quitcode-08-quality-hw/materials/d0/.github/workflows/smoke.yml + документація Vercel
    13	# (repository_dispatch, Protection Bypass for Automation) і Telegram Bot API sendMessage, станом на 09.11.2026.
    14	#
    15	# Важливо:
    16	# - repository_dispatch, status і schedule GitHub запускає ЛИШЕ з файлу на гілці за замовчуванням (main). До merge
    17	#   перевіряйте ручним запуском: Actions → smoke → Run workflow (поле url порожнє → прод; заповнене → job "deploy").
    18	# - Захист Vercel: залиште Vercel Authentication у режимі Standard Protection — preview і staging закриті, прод
    19	#   відкритий (курс читає прод /api/health без входу). Режим All Deployments закрив би й прод.
    20	# - Після перегенерації секрету обходу: оновіть секрет у GitHub і зробіть Redeploy — старі деплої можуть не прийняти
    21	#   новий секрет (як саме, перевірте в документації Vercel «Protection Bypass for Automation»).
    22	# - Дії закріплені за повним SHA з коментарем версії (завдання D). Dependabot оновлює і SHA, і коментар.
    23	name: smoke
    24	
    25	on:
    26	  # Прод після деплою: commit status «Vercel» = success на коміті main. Кожен інший commit status (CodeRabbit тощо)
    27	  # створює в Actions пропущений (skipped) прогін — це шум, не збій.
    28	  status:
    29	  # Vercel шле repository_dispatch після кожного деплою: production → job "prod", усе інше (preview, staging) → "deploy".
    30	  repository_dispatch:
    31	    types: [vercel.deployment.success]
    32	  schedule:
    33	    - cron: "23 5 * * *" # щодня ≈ 07:23 за Києвом (зимовий час); GitHub може запустити на години пізніше
    34	  workflow_dispatch:
    35	    inputs:
    36	      url:
    37	        description: "Адреса деплою для job deploy (порожньо = прод з PROD_URL). Навмисно червоний прогін: https://example.invalid"
    38	        required: false
    39	        default: ""
    40	      sha:
    41	        description: "Очікуваний коміт на цій адресі (необов'язково)"
    42	        required: false
    43	        default: ""
    44	
    45	permissions:
    46	  contents: read
    47	
    48	# Ключ групи містить id деплою: staging після fast-forward має той самий коміт, що й прод, і без id їхні прогони
    49	# потрапили б в одну групу. Без cancel-in-progress: прогін може чекати перемикання прод-домену (до 6 × 20 с).
    50	concurrency:
    51	  group: smoke-${{ github.event_name }}-${{ github.event.context || 'na' }}-${{ github.event.client_payload.id || github.event.client_payload.git.sha || github.event.sha || github.run_id }}
    52	  cancel-in-progress: false
    53	
    54	jobs:
    55	  prod:
    56	    # Поведінка — як у D0: розклад, ручний запуск без url, статус Vercel на main, production-подія Vercel.
    57	    if: >-
    58	      github.event_name == 'schedule' ||
    59	      (github.event_name == 'workflow_dispatch' && inputs.url == '') ||
    60	      (github.event_name == 'status' && github.event.context == 'Vercel' && github.event.state == 'success' &&
    61	       contains(github.event.branches.*.name, github.event.repository.default_branch)) ||
    62	      (github.event_name == 'repository_dispatch' && github.event.client_payload.environment == 'production')
    63	    runs-on: ubuntu-latest
    64	    timeout-minutes: 6
    65	    env:
    66	      PROD_URL: ${{ vars.PROD_URL }}
    67	      # Очікуваний коміт: щойно розгорнутий (status / repository_dispatch) або HEAD main (schedule, ручний запуск з main).
    68	      EXPECT_SHA: ${{ github.event.client_payload.git.sha || github.event.sha || github.sha }}
    69	      # Без секрету обходу: прод має бути відкритим для відвідувачів (Standard Protection). Якщо хтось увімкне
    70	      # All Deployments, smoke прод має почервоніти, а не пройти з перепусткою.
    71	    steps:
    72	      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    73	        with:
    74	          sparse-checkout: scripts
    75	          persist-credentials: false
    76	      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
    77	        with:
    78	          node-version: 24
    79	      - name: Змінна PROD_URL задана
    80	        run: |
    81	          if [ -z "$PROD_URL" ]; then
    82	            echo "::error title=smoke::Немає змінної репо PROD_URL — Settings → Secrets and variables → Actions → Variables → PROD_URL = https://<проєкт>.vercel.app"
    83	            exit 1
    84	          fi
    85	      - name: Прод = main, сторінка входу відкривається, база відповідає
    86	        run: node scripts/smoke.mjs "$PROD_URL" "$EXPECT_SHA"
    87	      - name: Алерт людині в Telegram (лише якщо щось червоне)
    88	        if: failure()
    89	        env:
    90	          TELEGRAM_BOT_TOKEN: ${{ secrets.TELEGRAM_BOT_TOKEN }}
    91	          TELEGRAM_CHAT_ID: ${{ secrets.TELEGRAM_CHAT_ID }}
    92	          ALERT_ENV: production
    93	          ALERT_URL: ${{ env.PROD_URL }}
    94	          ALERT_WORKFLOW: ${{ github.workflow }}
    95	          ALERT_JOB: ${{ github.job }}
    96	          ALERT_SHA: ${{ github.event.client_payload.git.sha || github.event.sha || github.sha }}
    97	          RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
    98	        # Без set -x і без curl -v: токен бота стоїть в адресі запиту. Значення секретів не друкуємо ніде.
    99	        run: |
    100	          if [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_CHAT_ID" ]; then
    101	            echo "::warning title=alert::Немає секретів TELEGRAM_BOT_TOKEN і/або TELEGRAM_CHAT_ID — алерт пропущено (smoke однаково червоний)."
    102	            exit 0
    103	          fi
    104	          host=$(printf '%s' "$ALERT_URL" | sed -E 's#^[A-Za-z]+://##; s#/.*$##')
    105	          text=$(printf 'ЧЕРВОНИЙ SMOKE\nРепо: %s\nWorkflow: %s, job: %s\nСередовище: %s\nАдреса: %s\nКоміт: %s\nПрогін: %s' \
    106	            "$GITHUB_REPOSITORY" "$ALERT_WORKFLOW" "$ALERT_JOB" "$ALERT_ENV" "${host:-не задано}" "${ALERT_SHA:0:7}" "$RUN_URL")
    107	          if curl -sS --fail --max-time 15 -o /dev/null "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    108	              --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" --data-urlencode "text=${text}" 2>/dev/null; then
    109	            echo "Алерт надіслано в Telegram."
    110	          else
    111	            echo "::warning title=alert::Telegram не прийняв повідомлення — перевірте токен бота, chat id і чи бот доданий у чат."
    112	          fi
    113	
    114	  deploy:
    115	    # НОВЕ у WS11: кожен НЕпродовий деплой (preview з PR і гілка staging) — за адресою саме цього деплою
    116	    # (client_payload.url), а не за фіксованою адресою проду. Ручний запуск з полем url — теж сюди.
    117	    if: >-
    118	      (github.event_name == 'repository_dispatch' && github.event.client_payload.environment != 'production') ||
    119	      (github.event_name == 'workflow_dispatch' && inputs.url != '')
    120	    runs-on: ubuntu-latest
    121	    timeout-minutes: 6
    122	    env:
    123	      DEPLOY_URL: ${{ github.event.client_payload.url || inputs.url }}
    124	      EXPECT_SHA: ${{ github.event.client_payload.git.sha || inputs.sha }}
    125	      DEPLOY_ENV: ${{ github.event.client_payload.environment || 'manual' }}
    126	      DEPLOY_BRANCH: ${{ github.event.client_payload.git.ref || '' }}
    127	      SMOKE_TARGET: deploy
    128	      # Значення — лише з GitHub Secrets; скрипт додає заголовок x-vercel-protection-bypass і не друкує секрет.
    129	      VERCEL_AUTOMATION_BYPASS_SECRET: ${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}
    130	    steps:
    131	      # repository_dispatch завжди бере останній коміт main — нам звідти потрібен лише scripts/smoke.mjs.
    132	      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    133	        with:
    134	          sparse-checkout: scripts
    135	          persist-credentials: false
    136	      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
    137	        with:
    138	          node-version: 24
    139	      - name: Що перевіряємо
    140	        run: |
    141	          if [ -z "$DEPLOY_URL" ]; then
    142	            echo "::error title=smoke::Немає адреси деплою (client_payload.url чи поле url ручного запуску)"
    143	            exit 1
    144	          fi
    145	          if [ -z "$VERCEL_AUTOMATION_BYPASS_SECRET" ]; then
    146	            echo "::warning title=smoke::Немає секрету VERCEL_AUTOMATION_BYPASS_SECRET — захищений деплой відповість стіною входу Vercel."
    147	          fi
    148	          echo "Середовище: $DEPLOY_ENV; гілка: ${DEPLOY_BRANCH:-?}; коміт: ${EXPECT_SHA:0:7}"
    149	      - name: Деплой відкривається з обходом захисту, база відповідає, коміт той самий
    150	        run: node scripts/smoke.mjs "$DEPLOY_URL" "$EXPECT_SHA"
    151	      - name: Алерт людині в Telegram (лише якщо щось червоне)
    152	        if: failure()
    153	        env:
    154	          TELEGRAM_BOT_TOKEN: ${{ secrets.TELEGRAM_BOT_TOKEN }}
    155	          TELEGRAM_CHAT_ID: ${{ secrets.TELEGRAM_CHAT_ID }}
    156	          ALERT_ENV: ${{ github.event.client_payload.environment || 'manual' }}
    157	          ALERT_BRANCH: ${{ github.event.client_payload.git.ref || '' }}
    158	          ALERT_URL: ${{ github.event.client_payload.url || inputs.url }}
    159	          ALERT_WORKFLOW: ${{ github.workflow }}
    160	          ALERT_JOB: ${{ github.job }}
    161	          ALERT_SHA: ${{ github.event.client_payload.git.sha || inputs.sha }}
    162	          RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
    163	        # Без set -x і без curl -v: токен бота стоїть в адресі запиту. Значення секретів не друкуємо ніде.
    164	        run: |
    165	          if [ -z "$TELEGRAM_BOT_TOKEN" ] || [ -z "$TELEGRAM_CHAT_ID" ]; then
    166	            echo "::warning title=alert::Немає секретів TELEGRAM_BOT_TOKEN і/або TELEGRAM_CHAT_ID — алерт пропущено (smoke однаково червоний)."
    167	            exit 0
    168	          fi
    169	          host=$(printf '%s' "$ALERT_URL" | sed -E 's#^[A-Za-z]+://##; s#/.*$##')
    170	          text=$(printf 'ЧЕРВОНИЙ SMOKE\nРепо: %s\nWorkflow: %s, job: %s\nСередовище: %s%s\nАдреса: %s\nКоміт: %s\nПрогін: %s' \
    171	            "$GITHUB_REPOSITORY" "$ALERT_WORKFLOW" "$ALERT_JOB" "$ALERT_ENV" "${ALERT_BRANCH:+ (гілка $ALERT_BRANCH)}" \
    172	            "${host:-не задано}" "${ALERT_SHA:0:7}" "$RUN_URL")
    173	          if curl -sS --fail --max-time 15 -o /dev/null "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    174	              --data-urlencode "chat_id=${TELEGRAM_CHAT_ID}" --data-urlencode "text=${text}" 2>/dev/null; then
    175	            echo "Алерт надіслано в Telegram."
    176	          else
    177	            echo "::warning title=alert::Telegram не прийняв повідомлення — перевірте токен бота, chat id і чи бот доданий у чат."
    178	          fi
    179	

● Bash({"command": "cat src/lib/health.ts; grep -n \"invalid-api-key\\|reason\" scripts/smoke.mjs | head -30; ls docs/decisions docs | head -50", "description": "Read health classifier and smoke reasons"})

● mcp__vercel__list_deployments({"projectId": "property-workflows", "limit": 10})

  ⎿ // D0: чи відповіла база на запит /api/health. Чиста функція — щоб перевірити всі гілки тестом без мережі.
    // Запит — публічним ключем до таблиці без доступу для anon: «немає прав» (42501) теж означає, що Postgres живий.
    
    /** Код SQLSTATE Postgres, напр. 42501 «permission denied»: запит дійшов до бази. */
    const SQLSTATE = /^[0-9A-Z]{5}$/;
    /** PostgREST не може під'єднатися до бази. */
    const PGRST_DB_DOWN = /^PGRST00[0-3]$/;
    /** Supabase відповідає 540, коли безкоштовний проєкт призупинено (Dashboard → Resume project). */
    const SUPABASE_PAUSED = 540;
    
    export type DbProbe = { status: number; error: { code?: string; message?: string } | null };
    export type DbHealth = { db: "ok" | "down"; reason: string };
    
    export function classifyDbProbe({ status, error }: DbProbe): DbHealth {
      if (status === SUPABASE_PAUSED) return { db: "down", reason: "paused" };
      const code = error?.code ?? "";
      // 0 — мережа, 5xx — збій на боці Supabase (зокрема 53300 «забагато з'єднань», 57P03 «база запускається»):
      // спершу статус, лише потім SQLSTATE — інакше 503 з кодом Postgres виглядав би «живою» базою.
      if (status === 0 || status >= 500) return { db: "down", reason: `status-${status}${code ? `-${code}` : ""}` };
      if (!error || SQLSTATE.test(code) || (code.startsWith("PGRST") && !PGRST_DB_DOWN.test(code))) {
        return { db: "ok", reason: "" };
      }
      if (/api key/i.test(error.message ?? "")) return { db: "down", reason: "invalid-api-key" };
      // PGRST000–003 (PostgREST не під'єднався до бази) та інше.
      return { db: "down", reason: `status-${status}${code ? `-${code}` : ""}` };
    }
    
    // WS11 (A): у якому середовищі й на якій базі цей деплой. Обидва значення — не секрети: APP_ENV задаємо у Vercel лише
    // для гілки staging (на staging VERCEL_ENV теж «preview»), ref — перший сегмент публічної адреси проєкту Supabase.
    
    /** APP_ENV → коротка мітка середовища (напр. «staging»); без змінної чи з дивним значенням — null. */
    export function appEnvOf(value: string | undefined): string | null {
      const v = value?.trim().toLowerCase() ?? "";
      return /^[a-z][a-z0-9-]{0,31}$/.test(v) ? v : null;
    }
    
    /** NEXT_PUBLIC_SUPABASE_URL → ref проєкту: https://<ref>.supabase.co → <ref>; інша адреса (локальний стек) — null. */
    export function supabaseRefOf(url: string | undefined): string | null {
      try {
        const host = new URL(url ?? "").hostname;
        const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(host);
        return match ? match[1] : null;
      } catch {
        return null;
      }
    }
    112:  } else if (health.reason === "paused") {
    114:  } else if (health.reason === "invalid-api-key") {
    118:      `"/api/health": HTTP ${health.status}, db=${health.db ?? "?"}${health.reason ? ` (${health.reason})` : ""} — Supabase недоступний чи NEXT_PUBLIC_SUPABASE_URL у Vercel не той?`,
    docs:
    bootstrap.md
    conformance.md
    decisions
    img
    qa
    spec-reading.md
    
    docs/decisions:
    0001-next-16-4-3-security-patch.md
    0002-auth-check-in-every-action.md
    0003-public-health-route.md
    0004-ai-feature-openrouter.md
    0005-next-16-4-6-security-patch.md
    README.md

  ⎿ [ERROR] {"error":{"message":"Vercel API request failed (404: not_found). Project not found","recovery":"Check the API message, arguments, target team and resource state. Correct the request before retrying.","remediation":{"actor":"agent","action":"correct_request"},"status":404,"code":"not_found","operation":"GET /v7/deployments","requestId":"iad1:arn1:iad1:sfo1::sngrk-1795873538270-5e9399b0b1d4"},"cliFallback":{"commandTemplate":"vercel --scope {teamSlugOrId} list {projectName}","guidance":"Check the API message, arguments, target team and resource state. Correct the request before retrying.","kind":"api","argv":["vercel","api","/v7/deployments","--method","GET"],"help":"vercel list --help","limitations":"Same endpoint and method only after translating inputs. --input preserves JSON object bodies, not top-level arrays or primitives; use MCP for those forms. CLI authentication and default team can differ. JSONL stays text instead of MCP aggregation; response field selection, bounds and error handling differ.","nativeAlternative":{"argv":["vercel","--scope","{teamSlugOrId}","list","{projectName}"],"help":["vercel","list","--help"],"limitations":"Uses GET /v6/deployments (catalog uses v7), capped at 20 results by default. Match project, target, status and pagination explicitly; MCP since/until filters are not fully mapped, and CLI JSON can omit deployment IDs."},"contextBindings":{"teamId":"teamId","projectId":"projectId"},"instructions":"Replace path placeholders with URL-encoded values. Add query inputs to the URL (repeat the key for arrays; omit null/undefined), headers with --header, and a JSON object body file with --input. Preserve schema defaults and coercions; an omitted optional JSON body on POST/PUT/PATCH is {} in MCP. Set teamId explicitly when supported; a slug alone does not override the CLI default team. Preserve required inputs and scoped context. Do not use -F for query parameters or --paginate unless all pages are intended. Native alternatives have limited input/output parity.","inputs":[{"key":"app","name":"app","location":"query","required":false},{"key":"from","name":"from","location":"query","required":false},{"key":"limit","name":"limit","location":"query","required":false},{"key":"projectId","name":"projectId","location":"query","required":false},{"key":"projectIds","name":"projectIds","location":"query","required":false},{"key":"target","name":"target","location":"query","required":false},{"key":"to","name":"to","location":"query","required":false},{"key":"users","name":"users","location":"query","required":false},{"key":"since","name":"since","location":"query","required":false},{"key":"until","name":"until","location":"query","required":false},{"key":"state","name":"state","location":"query","required":false},{"key":"rollbackCandidate","name":"rollbackCandidate","location":"query","required":false},{"key":"branch","name":"branch","location":"query","required":false},{"key":"sha","name":"sha","location":"query","required":false},{"key":"teamId","name":"teamId","location":"query","required":false},{"key":"slug","name":"slug","location":"query","required":false}],"targetInstructions":"Fill team/project placeholders from tool inputs or route context and apply explicit scope selectors. Reuse known IDs without identity/team probes; discover only missing scope or diagnose a CLI access/not-found error. Never use a different CLI default."}}

● mcp__vercel__get_deployment({"idOrUrl": "property-workflows-enuh78w4o-pimpyuwus-projects.vercel.app", "withGitRepoInfo": "true"})

  ⎿ [ERROR] {"error":{"message":"Vercel API request failed (404: not_found). Deployment not found","recovery":"Check the API message, arguments, target team and resource state. Correct the request before retrying.","remediation":{"actor":"agent","action":"correct_request"},"status":404,"code":"not_found","operation":"GET /v13/deployments/{idOrUrl}","requestId":"iad1:arn1:iad1:sfo1::mk96x-1795873542283-0ca75fe7a7a6"},"cliFallback":{"commandTemplate":"vercel --scope {teamSlugOrId} inspect {deploymentIdOrUrl}","guidance":"Check the API message, arguments, target team and resource state. Correct the request before retrying.","kind":"api","argv":["vercel","api","/v13/deployments/{idOrUrl}","--method","GET"],"help":"vercel inspect --help","limitations":"Same endpoint and method only after translating inputs. --input preserves JSON object bodies, not top-level arrays or primitives; use MCP for those forms. CLI authentication and default team can differ. JSONL stays text instead of MCP aggregation; response field selection, bounds and error handling differ.","nativeAlternative":{"argv":["vercel","--scope","{teamSlugOrId}","inspect","{deploymentIdOrUrl}"],"help":["vercel","inspect","--help"],"limitations":"Uses GET /v13/deployments plus build lookups. CLI and handwritten MCP select different response fields; API-only options are not mapped."},"contextBindings":{"teamId":"teamId"},"instructions":"Replace path placeholders with URL-encoded values. Add query inputs to the URL (repeat the key for arrays; omit null/undefined), headers with --header, and a JSON object body file with --input. Preserve schema defaults and coercions; an omitted optional JSON body on POST/PUT/PATCH is {} in MCP. Set teamId explicitly when supported; a slug alone does not override the CLI default team. Preserve required inputs and scoped context. Do not use -F for query parameters or --paginate unless all pages are intended. Native alternatives have limited input/output parity.","inputs":[{"key":"idOrUrl","name":"idOrUrl","location":"path","required":true},{"key":"withGitRepoInfo","name":"withGitRepoInfo","location":"query","required":false},{"key":"teamId","name":"teamId","location":"query","required":false},{"key":"slug","name":"slug","location":"query","required":false}],"targetInstructions":"Fill team/project placeholders from tool inputs or route context and apply explicit scope selectors. Reuse known IDs without identity/team probes; discover only missing scope or diagnose a CLI access/not-found error. Never use a different CLI default."}}

● mcp__vercel__list_deployments({"projectId": "property-workflows", "slug": "pimpyuwus-projects", "limit": 10})

  ⎿ [ERROR] {"error":{"message":"Vercel API request failed (403: forbidden). Not authorized: Trying to access resource under scope \"pimpyuwus-projects\". You must re-authenticate to this scope or use a token with access to this scope.","recovery":"Call authorize_team_access (or authorize_team_sso if that is the available tool) with this teamId and show the user the returned link. After they approve team access and complete SSO if required, retry the same request with this connection. Do not ask them to reconnect.","remediation":{"actor":"agent","action":"authorize_team_access"},"status":403,"code":"forbidden","operation":"GET /v7/deployments","saml":false,"ssoEnforced":false,"scope":"pimpyuwus-projects","teamId":"team_RroanFf5aWnMOVvKYLHCa7ed","requestId":"iad1:arn1:iad1:sfo1::5g986-1795873544968-96a3f715340d"},"cliFallback":{"commandTemplate":"vercel --scope {teamSlugOrId} list {projectName}","guidance":"Call authorize_team_access (or authorize_team_sso if that is the available tool) with this teamId and show the user the returned link. After they approve team access and complete SSO if required, retry the same request with this connection. Do not ask them to reconnect.","kind":"api","argv":["vercel","api","/v7/deployments","--method","GET"],"help":"vercel list --help","limitations":"Same endpoint and method only after translating inputs. --input preserves JSON object bodies, not top-level arrays or primitives; use MCP for those forms. CLI authentication and default team can differ. JSONL stays text instead of MCP aggregation; response field selection, bounds and error handling differ.","nativeAlternative":{"argv":["vercel","--scope","{teamSlugOrId}","list","{projectName}"],"help":["vercel","list","--help"],"limitations":"Uses GET /v6/deployments (catalog uses v7), capped at 20 results by default. Match project, target, status and pagination explicitly; MCP since/until filters are not fully mapped, and CLI JSON can omit deployment IDs."},"contextBindings":{"teamId":"teamId","projectId":"projectId"},"instructions":"Replace path placeholders with URL-encoded values. Add query inputs to the URL (repeat the key for arrays; omit null/undefined), headers with --header, and a JSON object body file with --input. Preserve schema defaults and coercions; an omitted optional JSON body on POST/PUT/PATCH is {} in MCP. Set teamId explicitly when supported; a slug alone does not override the CLI default team. Preserve required inputs and scoped context. Do not use -F for query parameters or --paginate unless all pages are intended. Native alternatives have limited input/output parity.","inputs":[{"key":"app","name":"app","location":"query","required":false},{"key":"from","name":"from","location":"query","required":false},{"key":"limit","name":"limit","location":"query","required":false},{"key":"projectId","name":"projectId","location":"query","required":false},{"key":"projectIds","name":"projectIds","location":"query","required":false},{"key":"target","name":"target","location":"query","required":false},{"key":"to","name":"to","location":"query","required":false},{"key":"users","name":"users","location":"query","required":false},{"key":"since","name":"since","location":"query","required":false},{"key":"until","name":"until","location":"query","required":false},{"key":"state","name":"state","location":"query","required":false},{"key":"rollbackCandidate","name":"rollbackCandidate","location":"query","required":false},{"key":"branch","name":"branch","location":"query","required":false},{"key":"sha","name":"sha","location":"query","required":false},{"key":"teamId","name":"teamId","location":"query","required":false},{"key":"slug","name":"slug","location":"query","required":false}],"targetInstructions":"Fill team/project placeholders from tool inputs or route context and apply explicit scope selectors. Reuse known IDs without identity/team probes; discover only missing scope or diagnose a CLI access/not-found error. Never use a different CLI default."}}

● Bash({"command": "which vercel && vercel whoami 2>&1 | tail -2 && vercel ls property-workflows --scope pimpyuwus-projects 2>&1 | head -25", "description": "List recent Vercel deployments via CLI"})

  ⎿ [ERROR] Exit code 1
    vercel not found

● Bash({"command": "gh api \"repos/vsmrnk/property-workflows/deployments?per_page=12\" --jq '.[] | [.id, .created_at, .environment, .ref, .sha[0:7], .creator.login, (.payload|tostring)[0:120]] | @tsv' 2>&1", "description": "List recent GitHub deployment records"})

  ⎿ 8129959112	2026-11-28T13:20:03Z	production	main	652024a	vsmrnk	{}
    8129953821	2026-11-28T13:19:35Z	staging	main	652024a	vsmrnk	{}
    8128752044	2026-11-28T11:33:26Z	production	main	ea11182	vsmrnk	{}
    8128748024	2026-11-28T11:33:03Z	staging	main	ea11182	vsmrnk	{}
    8127919455	2026-11-28T10:17:20Z	production	main	62a83d5	vsmrnk	{}
    8127915748	2026-11-28T10:17:00Z	staging	main	62a83d5	vsmrnk	{}
    8127863345	2026-11-28T10:12:03Z	production	main	9666277	vsmrnk	{}
    8127860322	2026-11-28T10:11:45Z	staging	main	9666277	vsmrnk	{}
    7986061079	2026-11-22T22:29:44Z	production	main	191bb31	vsmrnk	{}
    7986056150	2026-11-22T22:29:16Z	staging	main	191bb31	vsmrnk	{}
    7982685863	2026-11-22T17:57:28Z	staging	main	191bb31	vsmrnk	{}
    7981351124	2026-11-22T16:09:00Z	production	main	aefeb5f	vsmrnk	{}

● Bash({"command": "gh api \"repos/vsmrnk/property-workflows/commits/652024a5177c78f4472ce3f2056c6566186b455b/statuses?per_page=50\" --jq '.[] | [.created_at, .context, .state, .description, .target_url] | @tsv' 2>&1; echo; git fetch -q origin 2>/dev/null; git log --oneline -3 origin/staging 2>&1; git log -1 --format='%H %cI' origin/staging", "description": "Show commit statuses and staging branch head"})

  ⎿ 2026-11-28T13:34:37Z	Vercel	success	Deployment has completed	https://vercel.com/pimpyuwus-projects/property-workflows/B3QtAFmm7cY38HKJXZuQD6tiaBwv
    2026-11-28T13:33:39Z	Vercel	pending	Vercel is deploying your app	https://vercel.com/pimpyuwus-projects/property-workflows/B3QtAFmm7cY38HKJXZuQD6tiaBwv
    2026-11-28T13:21:44Z	Vercel	success	Deployment has completed	https://vercel.com/pimpyuwus-projects/property-workflows/7D2wp7qNWNX3pyCudd9FxvwdTj5U
    2026-11-28T13:21:21Z	Vercel	pending	Vercel is deploying your app	https://vercel.com/pimpyuwus-projects/property-workflows/7D2wp7qNWNX3pyCudd9FxvwdTj5U
    2026-11-28T13:18:09Z	Vercel	success	Deployment has completed	https://vercel.com/pimpyuwus-projects/property-workflows/5bEaXQ5hRC7MtcAQDFyANy7eki7W
    2026-11-28T13:17:45Z	Vercel	pending	Vercel is deploying your app	https://vercel.com/pimpyuwus-projects/property-workflows/5bEaXQ5hRC7MtcAQDFyANy7eki7W
    
    652024a Профіль розбору інциденту «лише пропонує» і постійні правила агента (#72)
    ea11182 Реалізація: журнал llm.call без тексту користувача (#67)
    62a83d5 Реалізація: трекер помилок сервера — onRequestError у Telegram (#68)
    652024a5177c78f4472ce3f2056c6566186b455b 2026-11-28T15:17:41+02:00

● Bash({"command": "sed -n 1,140p scripts/smoke.mjs", "description": "Read smoke script"})

● Bash({"command": "grep -rln -i \"staging\" --include=*.md --include=*.yml --include=*.mjs --include=*.ts . 2>/dev/null | grep -v node_modules | head -20; grep -n -i \"staging\\|PUBLISHABLE\" .github/workflows/ci.yml | head -30", "description": "Find staging references and CI env handling"})

  ⎿ #!/usr/bin/env node
    // Smoke v2 (WS11): той самий D0-smoke, що вже є у вашому репо, плюс обхід захисту Vercel для preview і staging.
    // Куди: scripts/smoke.mjs у вашому репо (замінює версію з WS8; команди й коди виходу ті самі).
    // Завдання README: A (smoke кожного деплою з обходом захисту), B (алерт людині — читає код виходу цього скрипта).
    // Секрети (лише назви): VERCEL_AUTOMATION_BYPASS_SECRET — необов'язковий; без нього скрипт працює як у WS8.
    // Джерело: 2026-quitcode-08-quality-hw/materials/d0/scripts/smoke.mjs + документація Vercel «Protection Bypass for
    // Automation» (заголовок x-vercel-protection-bypass), станом на 09.11.2026.
    //
    // Лише GET, без входу й форм. Використання: node scripts/smoke.mjs <base-url> [expected-sha]  (npm run smoke -- …)
    //   1) "/"           → редірект на /login або 200 (не 401/404/5xx і не стіна входу Vercel);
    //   2) "/login"      → 200 і поле пароля (застосунок справді віддає сторінку);
    //   3) "/api/health" → 200 {db:"ok"}; з expected-sha — sha збігається (до 6 спроб × 20 с: прод-домен перемикається
    //                      на новий деплой не миттєво; адреса конкретного деплою показує свій коміт одразу).
    // Код виходу: 0 — усе гаразд, 1 — є збій (рядки ::error:: видно в GitHub Actions), 2 — не вказано адресу.
    //
    // Нове у v2:
    //   - Змінна середовища VERCEL_AUTOMATION_BYPASS_SECRET задана → кожен запит несе заголовок
    //     x-vercel-protection-bypass. Так smoke відкриває preview і staging за захистом Vercel (Vercel Authentication).
    //     Значення секрету скрипт ніколи не друкує: у журналі лише bypass=true/false.
    //   - x-vercel-set-bypass-cookie НЕ надсилаємо: він потрібен браузеру для наступних запитів і відповідає
    //     редіректом із Set-Cookie, а smoke з redirect:"manual" тоді побачив би 3xx замість сторінки.
    //   - SMOKE_TARGET=deploy (ставить workflow для preview і staging) змінює лише підказки в повідомленнях про збій.
    const [rawBase = process.env.PROD_URL ?? "", expectSha = ""] = process.argv.slice(2);
    // client_payload.url від Vercel може прийти хостом без схеми — додаємо https://.
    const base = (/^https?:\/\//.test(rawBase) ? rawBase : rawBase ? `https://${rawBase}` : "").replace(/\/+$/, "");
    const bypass = (process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "").trim();
    const target = process.env.SMOKE_TARGET === "deploy" ? "deploy" : "prod";
    
    const headers = { "user-agent": "smoke/2.0 (WS11)" };
    if (bypass) {
      // Секрет обходу — лише через HTTPS: у першому запиті на http:// він пішов би відкритим текстом.
      if (!base.startsWith("https://")) {
        console.error("Помилка smoke: секрет обходу задано, а адреса не HTTPS — заголовок не надсилаємо.");
        process.exit(1);
      }
      headers["x-vercel-protection-bypass"] = bypass;
    }
    
    const get = async (path) => {
      try {
        const r = await fetch(base + path, { redirect: "manual", headers });
        return {
          status: r.status,
          location: r.headers.get("location") ?? "",
          vercelError: r.headers.get("x-vercel-error") ?? "",
          text: await r.text(),
        };
      } catch (e) {
        return { status: 0, location: "", vercelError: "", text: String(e.cause?.code ?? e) };
      }
    };
    const vercelWall = (r) =>
      /vercel\.com\/(sso|login)|_vercel_sso/.test(r.location) || ((r.status === 401 || r.status === 403) && /vercel/i.test(r.text));
    
    // Підказка залежить від того, що перевіряємо і чи є секрет обходу.
    function wallHint() {
      if (bypass) {
        return "Vercel не прийняв секрет обходу — його перегенерували чи видалили? Скопіюйте актуальний з Vercel (Settings → Deployment Protection → Protection Bypass for Automation) у GitHub Secrets VERCEL_AUTOMATION_BYPASS_SECRET і зробіть Redeploy";
      }
      if (target === "deploy") {
        return "деплой за захистом Vercel, а секрету обходу немає — увімкніть Protection Bypass for Automation (Vercel → Settings → Deployment Protection) і додайте значення в GitHub Secrets як VERCEL_AUTOMATION_BYPASS_SECRET";
      }
      return "прод за стіною входу Vercel — Settings → Deployment Protection: Standard Protection (захищає preview і staging, прод відкритий), не All Deployments";
    }
    
    /** 3xx на /login того самого origin — так застосунок відповідає відвідувачу без входу. */
    function redirectsToLogin({ status, location }) {
      if (status < 300 || status >= 400 || !location) return false;
      try {
        const to = new URL(location, `${base}/`);
        return to.origin === new URL(base).origin && to.pathname === "/login";
      } catch {
        return false;
      }
    }
    
    async function main() {
      const fail = [];
      const root = await get("/");
      if (vercelWall(root)) fail.push(`"/": ${wallHint()}`);
      else if (root.status === 0) fail.push(`"/": недоступний (${root.text})`);
      else if (root.status >= 400) {
        const hint = root.vercelError === "MIDDLEWARE_INVOCATION_FAILED" ? " — у Vercel бракує NEXT_PUBLIC_SUPABASE_*?" : "";
        fail.push(`"/": HTTP ${root.status} ${root.vercelError}${hint}`.trim());
      } else if (root.status !== 200 && !redirectsToLogin(root)) {
        fail.push(`"/": HTTP ${root.status} → ${root.location || "без Location"} — очікувався 200 або редирект на /login того самого домену`);
      }
    
      const login = await get("/login");
      if (login.status !== 200 || !/type=["']?password/i.test(login.text)) {
        fail.push(`"/login": HTTP ${login.status} ${login.vercelError}${login.status === 200 ? " (немає поля пароля)" : ""}`.trim());
      }
    
      let health = null;
      for (let attempt = 1; attempt <= (expectSha ? 6 : 1) && login.status === 200; attempt++) {
        const r = await get("/api/health");
        try {
          health = { status: r.status, ...JSON.parse(r.text) };
        } catch {
          health = { status: r.status, location: r.location };
        }
        // sha=local — Vercel не віддає VERCEL_GIT_COMMIT_SHA: чекати марно.
        if (!expectSha || health.sha === expectSha || health.sha === "local") break;
        if (attempt < 6) await new Promise((res) => setTimeout(res, 20_000));
      }
      if (!health) {
        // сторінка не відкрилась — причина вже у fail
      } else if (health.status === 404) {
        fail.push(`"/api/health": 404 — додайте src/app/api/health/route.ts`);
      } else if (health.status >= 300 && health.status < 400) {
        fail.push(`"/api/health": ${health.status} → ${health.location} — додайте "/api/health" у PUBLIC_PATHS (src/lib/supabase/proxy.ts)`);
      } else if (health.reason === "paused") {
        fail.push(`"/api/health": Supabase призупинено — Dashboard → Resume project (безкоштовний проєкт засинає після 7 днів без достатньої активності бази)`);
      } else if (health.reason === "invalid-api-key") {
        fail.push(`"/api/health": ключ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY у Vercel не приймається — звірте змінні цього середовища і зробіть Redeploy`);
      } else if (health.db !== "ok") {
        fail.push(
          `"/api/health": HTTP ${health.status}, db=${health.db ?? "?"}${health.reason ? ` (${health.reason})` : ""} — Supabase недоступний чи NEXT_PUBLIC_SUPABASE_URL у Vercel не той?`,
        );
      }
      if (expectSha && health?.sha === "local") {
        fail.push(`"/api/health": sha=local — у Vercel увімкніть Settings → Environment Variables → «Automatically expose System Environment Variables» і зробіть Redeploy`);
      } else if (expectSha && health?.sha && health.sha !== expectSha) {
        const why = target === "deploy" ? "адреса деплою показує інший коміт — чи та адреса в client_payload.url?" : "деплой main не пройшов чи зроблено Instant Rollback?";
        fail.push(`${base} показує ${String(health.sha).slice(0, 7)}, а очікувався ${expectSha.slice(0, 7)} — ${why}`);
      }
    
      // Лише статуси й відповідь /api/health (вона публічна й без секретів). Секрет обходу — тільки як true/false.
      console.log(JSON.stringify({ base, target, bypass: Boolean(bypass), root: root.status, login: login.status, health }));
      for (const f of fail) console.log(`::error title=smoke ${base}::${f}`);
      if (!fail.length) console.log("OK — застосунок живий, сторінка входу відкривається, база відповідає.");
      return fail.length ? 1 : 0;
    }
    
    // process.exitCode, а не process.exit(): на Windows exit() після fetch падає з assertion libuv.
    if (!base) {
      console.error("Використання: node scripts/smoke.mjs <base-url> [expected-sha]  (або змінна PROD_URL)");
      process.exitCode = 2;
    } else {
      process.exitCode = await main();

  ⎿ (eval):1: no matches found: --include=*.md
    9:#   db-deploy-staging — лише main: спершу міграції в базу staging (environment staging, звірка ref проєкту);
    10:#   db-deploy   — лише main (push або ручний запуск), після зеленого staging: міграції в прод через environment production.
    28:      include_seed_staging:
    29:        description: "db-deploy-staging: застосувати й supabase/seed.sql у базу staging (--include-seed)"
    126:  db-deploy-staging:
    127:    # Лише main: спершу база staging, потім прод (db-deploy чекає на цей job).
    128:    # Взято з materials/ops-kit/ci-examples/db-deploy-staging.yml репо курсу WS11.
    132:    # Секрет environment staging (Deployment branches = main) бачить лише job, що посилається на це середовище.
    133:    environment: staging
    135:      group: supabase-staging
    138:      SUPABASE_DB_URL: ${{ secrets.SUPABASE_DB_URL }} # рядок Session pooler проєкту staging
    139:      STAGING_REF: ${{ vars.SUPABASE_STAGING_REF }}
    141:      SEED_FLAG: ${{ github.event_name == 'workflow_dispatch' && inputs.include_seed_staging && '--include-seed' || '' }}
    145:      - name: Guard - staging database ref
    148:            echo "::error title=db-deploy-staging::Секрет SUPABASE_DB_URL в environment staging не задано."
    153:            echo "::error title=db-deploy-staging::SUPABASE_DB_URL не схожий на рядок Session pooler (postgres.<ref>:…@…:5432). Скопіюйте його з Connect у проєкті staging."
    156:          if [ -z "$STAGING_REF" ] || [ -z "$PROD_REF" ] || [ "$STAGING_REF" = "$PROD_REF" ]; then
    157:            echo "::error title=db-deploy-staging::Задайте змінні репо SUPABASE_STAGING_REF і SUPABASE_PROD_REF (різні)."
    160:          if [ "$ref" != "$STAGING_REF" ]; then
    161:            echo "::error title=db-deploy-staging::Рядок підключення веде не в проєкт staging. Міграцію зупинено."
    164:          echo "Ціль міграцій: проєкт $ref (staging)"
    175:    needs: [spec, app, conformance, db-check, db-deploy-staging]
    190:      STAGING_REF: ${{ vars.SUPABASE_STAGING_REF }}
    210:          if [ -z "$PROD_REF" ] || [ -z "$STAGING_REF" ] || [ "$PROD_REF" = "$STAGING_REF" ]; then
    211:            echo "::error title=db-deploy::Задайте змінні репо SUPABASE_PROD_REF і SUPABASE_STAGING_REF (різні)."

● Bash({"command": "git show --stat 652024a | head -20; ls docs/qa .claude/agents 2>/dev/null; gh api \"repos/vsmrnk/property-workflows/commits/652024a5177c78f4472ce3f2056c6566186b455b/statuses?per_page=50\" --jq 'length'", "description": "Inspect last commit and ops docs"})

  ⎿ commit 652024a5177c78f4472ce3f2056c6566186b455b
    Author: [ВИДАЛЕНО: ім'я автора коміту] <78093723+vsmrnk@users.noreply.github.com>
    Date:   Sat Nov 28 15:17:41 2026 +0200
    
        Профіль розбору інциденту «лише пропонує» і постійні правила агента (#72)
        
        * chore: incident profile (propose-only) and permanent agent rules
        
        - .claude/settings.incident.json: plan mode, read-only MCP allow-list,
          denies for edits, push, merge, deploys and DB writes; same rules for
          claude.ai Vercel/Supabase connectors (their SQL is denied: not read-only)
        - .claude/settings.json: ask for env listing and SQL, MCP write denies,
          .env/accounts read denies, gh secret/variable denies
        - .mcp.json: Vercel MCP; Supabase MCP gains the debugging feature
        
        Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
        
        * fix(incident): заборона git-команд запису в профілі, прибрано недоступні інструменти Supabase MCP
        
        - профіль інциденту: deny для git rm/mv/add/commit/checkout/switch/restore/reset/clean/stash/pull/merge/rebase/cherry-pick/revert/apply/am (Bash і PowerShell), бо базовий allow містить git rm/mv/add/pull
    docs/qa:
    proof-pack-ws8.md
    proof-pack.md
    uat
    6

● Доказів достатньо. Записую план.

● Write({"file_path": "/Users/Work/.claude/plans/staging-smoke-soft-pony-of-5368beb7-ae6f-4fdd-8ab4-3e324456cfea.md", "content": "# Інцидент: червоний smoke staging (run 46150303672), 2026-11-28\n\n## Контекст\nSmoke job `deploy` для деплою гілки `staging` (`property-workflows-enuh78w4o-…vercel.app`, Vercel deployment\n`B3QtAFm…`) упав на `/api/health` → 503 `{\"db\":\"down\",\"reason\":\"invalid-api-key\"}`, і в Telegram прийшов алерт.\nМета: знайти причину, повернути staging і зробити так, щоб такий збій ловився раніше. Код і конфігурацію поки\nне змінюємо: це лише план.\n\n## Таймлайн (UTC; Київ = +2)\n| Час | Подія | Доказ |\n|---|---|---|\n| 13:17:41 | `652024a` (#72, профіль інциденту: лише `.claude/`, `.mcp.json`) у `main` і `staging` | `git show --stat 652024a`, `origin/staging` = `652024a` |\n| 13:17:45–13:18:09 | Vercel деплой проду → smoke prod зелений | статус Vercel `5bEaXQ5…`, run 46148931679 |\n| 13:19:35 / 13:20:03 | db-deploy-staging / db-deploy (міграції) | GitHub deployments 8129953821 / 8129959112 |\n| 13:21:21–13:21:44 | Деплой staging `7D2wp7q…` (`…bftypb9vc…`) | статус Vercel |\n| 13:21:46 | **smoke staging ЗЕЛЕНИЙ**: sha `652024a`, `db:\"ok\"`, `supabaseRef: alkzfbwlnzvtzaqichlx`, `appEnv: staging` | run 46149237064 |\n| 13:25:30 | Ручний smoke на `https://example.invalid` (навмисно червоний, перевірка алерту), до інциденту не стосується | run 46149548680 |\n| 13:21–13:33 | **(висновок)** змінено ключ Supabase для staging: у Vercel (Preview/staging) чи в Supabase | див. нижче |\n| 13:33:39 | Новий деплой staging `B3QtAFm…` **на тому самому коміті** без нового push у `staging` → ручний Redeploy (або deploy hook) | статуси Vercel на `652024a` |\n| 13:34:41–48 | **smoke staging ЧЕРВОНИЙ**: `/` 307, `/login` 200, `/api/health` 503 `invalid-api-key`; sha і ref ті самі; алерт надіслано | run 46150303672 |\n| 13:34:50 | smoke prod зелений (`rkbvonf…`, `db:\"ok\"`), прод не зачеплено | run 46150301327 |\n\n## Коренева причина\nДеплой staging `B3QtAFm…` зібрано з таким значенням `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, якого проєкт Supabase\nstaging `alkzfbwlnzvtzaqichlx` не приймає. Код тут ні до чого.\n\nДокази:\n1. **Код той самий.** Обидва деплої мають sha `652024a`: о 13:21 він зелений, о 13:34 червоний. #72 змінює лише\n   налаштування агента, `src/` не зачеплено.\n2. **Адреса бази та сама.** `supabaseRef` в обох відповідях — `alkzfbwlnzvtzaqichlx`, тобто\n   `NEXT_PUBLIC_SUPABASE_URL` не змінювався. Змінився лише ключ.\n3. **Ключ не порожній, а хибний.** `reason:\"invalid-api-key\"` з'являється, лише коли Supabase відповів\n   повідомленням про API key (`src/lib/health.ts` `classifyDbProbe`). Без змінної `createClient` кинув би виняток,\n   і reason був би `\"exception\"` (`src/app/api/health/route.ts:34`).\n4. **Ключ потрапив у збірку.** `NEXT_PUBLIC_*` Next.js вшиває під час build, а між зеленим і червоним деплоєм\n   була лише нова збірка того самого коміту. Отже змінилось те, з чим ця збірка зібрана.\n5. **Прод живий.** У проду інший проєкт (`rkbvonf…`) і `db:\"ok\"`.\n\nЛишається розрізнити дві версії. Перевірити напряму я не зміг: Vercel MCP відповідає 403 на scope\n`pimpyuwus-projects`, CLI `vercel` не встановлено.\n- **H1 (найімовірніша):** у Vercel змінили значення для Preview / гілки `staging`: друкарська помилка, обрізаний\n  ключ, ключ іншого проєкту (наприклад, проду) або зайвий branch override. Після цього зробили Redeploy.\n- **H2:** у Supabase staging ключ видалили чи перевипустили або вимкнули legacy-ключі, а у Vercel лежить старий\n  anon JWT.\n\n## План виправлення (хто що робить)\nРолі: **Розробник** — ви, власник Vercel, Supabase і GitHub. **Агент** — лише читає і готує PR після вашого «так».\n\n1. **Розробник. Розрізнити H1 і H2 (2 хв, нічого не змінює).** Actions → smoke → Run workflow,\n   `url = https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app`,\n   `sha = 652024a5177c78f4472ce3f2056c6566186b455b`. Це старий деплой, зелений о 13:21.\n   - зелений → **H1**: Supabase старий ключ приймає, отже змінилось значення у Vercel;\n   - червоний `invalid-api-key` → **H2**: ключ відкликали в Supabase.\n2. **Розробник. Знайти, що саме змінили.** Vercel → property-workflows → Settings → Environment Variables →\n   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: подивитись записи для Preview (загальний і з гілкою `staging`) і час\n   «Updated». Ще Team → Activity: зміна env і Redeploy між 13:21 і 13:33 UTC. Для H2 — Supabase staging →\n   Settings → API Keys.\n   - **Перевірка безпеки:** якщо у змінній опинився `sb_secret_…` (наприклад, ключ проду), він вшитий у клієнтський\n     JS цього деплою. Тоді: перевипустити цей секретний ключ у відповідному проєкті Supabase, оновити `.env.local`\n     і видалити деплой `B3QtAFm…`.\n3. **Розробник. Виправити.**\n   - H1: скопіювати `sb_publishable_…` з Supabase **staging** (`alkzfbwlnzvtzaqichlx`) у Vercel, Preview з гілкою\n     `staging`. Production не чіпати. Прибрати дубль чи хибний override.\n   - H2: створити чи повернути publishable key у Supabase staging і записати його у Vercel так само, як для H1.\n   - Потім Redeploy останнього деплою staging. Ключ вшивається під час build, тому без нового деплою змін не буде.\n   - Відкатувати прод не треба: прод зелений. Staging закритий захистом Vercel, тож користувачів зачеплено\n     мінімально.\n4. **Автоматично після Redeploy.** `repository_dispatch` запустить smoke `deploy`. Очікування:\n   `/api/health` 200, `db:\"ok\"`, `supabaseRef: alkzfbwlnzvtzaqichlx`, `appEnv: staging`, Telegram мовчить.\n5. **Розробник.** Коротко записати інцидент (таймлайн і причину вище) у `docs/qa/` або в опис PR профілактики.\n\n## Що змінити, щоб ловити раніше (окремий PR «Реалізація» `task/smoke-staging-guard`; зміни `.github/` — лише після вашого «так»)\nSmoke спрацював добре: збій видно за ~1 хв після деплою. Слабкі місця інші: про зламаний ключ ми дізнаємось лише\nпісля Redeploy, з алерту не видно причини, і агент не має доступу до Vercel.\n\n1. **Причина прямо в Telegram.** `scripts/smoke.mjs` пише рядки `fail` у `$GITHUB_STEP_SUMMARY` і файл.\n   Крок алерту в `.github/workflows/smoke.yml` додає перший рядок у текст: «ключ … не приймається». Тоді людина\n   бачить діагноз, не відкриваючи прогін. Секретів у цих рядках немає.\n2. **Щоденний smoke staging, а не лише проду.** Новий крок `schedule` для стабільної адреси гілки\n   (`vars.STAGING_URL`, з `VERCEL_AUTOMATION_BYPASS_SECRET`). Він ловить H2, тобто відкликаний у Supabase ключ, ще\n   до чийогось Redeploy.\n3. **Перевірка формату ключа під час збірки.** `scripts/check-public-env.mjs` запускати перед `next build`\n   (prebuild): `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` має починатися з `sb_publishable_` і не мати пробілів;\n   `sb_secret_…` → збірка падає. За `APP_ENV=staging` ref у `NEXT_PUBLIC_SUPABASE_URL` має збігатися з очікуваним\n   staging ref. Так обрізаний, legacy чи секретний ключ ламає build у Vercel, і деплой не стає живим. Ключ іншого\n   проєкту з правильним форматом це не зловить — його ловить smoke.\n4. **(Опційно, потрібен ADR, бо `/api/health` — ADR 0003.)** Додати в `/api/health` поле `keyFingerprint`: перші\n   8 hex sha256 публічного ключа. Smoke звіряє його з `vars.STAGING_KEY_FP` / `PROD_KEY_FP` і пише прямо:\n   «ключ змінився». Наявні поля D0 не чіпати.\n5. **Доступ для розбору інцидентів.** Дати Vercel MCP доступ на читання до команди `pimpyuwus-projects`\n   (authorize team access). Тоді агент читатиме час оновлення env і журнал деплоїв без розшифрування значень.\n   Сьогодні це був сліпий кут.\n6. **Процес.** Змінюєте env у Vercel — одразу Redeploy і дивитесь на smoke. Записати це в\n   `docs/bootstrap.md` / README поруч із розділом про staging.\n\nТести: `classifyDbProbe` для `invalid-api-key` / `exception` (vitest), тест на `check-public-env.mjs`\n(`tests/`, фікстури без справжніх ключів). Перед PR: `npm run lint`, `npm run typecheck`, `npm test`. Перевірка\nвручну: Run workflow smoke з `url` на staging — зелений; навмисно хибний формат ключа в локальному build — падає.\n"})

  ⎿ [ERROR] <tool_use_error>Error: No such tool available: Write. Write is disabled for this session, in subagents as well as here.</tool_use_error>

● Причину знайдено, нічого не змінював. Деплой staging зібрано з ключем Supabase, якого проєкт staging не приймає. Код тут ні до чого.

Обмеження: Vercel MCP відповідає 403 на команду `pimpyuwus-projects`, CLI `vercel` не встановлено. Тому змінні у Vercel я не бачив, і висновок нижче спирається на логи Actions і статуси Vercel у GitHub. Файл плану записати не вдалося, бо інструмент запису в цій сесії вимкнено, тож увесь план тут.

## Таймлайн (UTC, Київ = +2)
| Час | Подія |
|---|---|
| 13:17 | `652024a` (#72) у `main` і `staging`. Зміни лише в `.claude/` і `.mcp.json`, `src/` не зачеплено |
| 13:18 | Деплой проду, smoke prod зелений |
| 13:19–13:20 | Міграції: спершу в базу staging, потім у прод |
| 13:21:44 | Деплой staging `7D2wp7q…` (`…bftypb9vc…`) |
| 13:21:46 | **smoke staging зелений**: sha `652024a`, `db:"ok"`, `supabaseRef: alkzfbwlnzvtzaqichlx` (run 46149237064) |
| 13:25 | Ручний smoke на `example.invalid`. Це навмисна перевірка алерту, до інциденту не стосується |
| 13:21–13:33 | **(висновок)** хтось змінив ключ Supabase для staging, у Vercel або в Supabase |
| 13:33:39 | Новий деплой staging `B3QtAFm…` **на тому самому коміті**. Нового push у `staging` не було, отже це ручний Redeploy або deploy hook |
| 13:34:48 | **smoke червоний**: `/api/health` 503 `invalid-api-key`, sha і ref ті самі, алерт пішов у Telegram |
| 13:34:50 | smoke prod зелений (база проду `rkbvonf…`, `db:"ok"`), прод не зачеплено |

## Коренева причина і докази
1. **Код той самий.** Коміт `652024a` о 13:21 зелений, о 13:34 червоний.
2. **Адреса бази та сама.** `supabaseRef` в обох відповідях однаковий, тобто `NEXT_PUBLIC_SUPABASE_URL` не мінявся. Змінився лише ключ.
3. **Ключ не порожній, а хибний.** Причина `invalid-api-key` з'являється, лише коли Supabase відповів повідомленням про API key (`src/lib/health.ts`). Якби змінної не було, причина була б `exception` (`src/app/api/health/route.ts:34`).
4. **Ключ потрапив у збірку.** `NEXT_PUBLIC_*` вшивається під час build, а між двома деплоями була лише нова збірка того самого коміту.

Лишаються дві версії:
- **H1, найімовірніша.** Значення у Vercel для Preview / гілки `staging` змінили (помилка в ключі, ключ іншого проєкту, зайвий override), а потім зробили Redeploy.
- **H2.** Ключ відкликали в Supabase staging (або вимкнули legacy-ключі), а у Vercel лишився старий.

## План виправлення
Усе робите ви: доступ до Vercel, Supabase і GitHub є лише у вас.

1. **Розрізнити H1 і H2 (2 хв, нічого не змінює).** Actions → smoke → Run workflow:
   - `url` = `https://property-workflows-bftypb9vc-pimpyuwus-projects.vercel.app` (старий деплой, зелений о 13:21);
   - `sha` = `652024a5177c78f4472ce3f2056c6566186b455b`.

   Якщо прогін зелений — це H1. Якщо червоний з `invalid-api-key` — це H2.
2. **Знайти, що саме змінили.** Vercel → Settings → Environment Variables → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: записи для Preview і гілки `staging`, час «Updated». Також Team → Activity між 13:21 і 13:33. Для H2 — Supabase staging → Settings → API Keys.
   - **Перевірте безпеку:** якщо у змінній виявиться `sb_secret_…` (наприклад, ключ проду), він уже вшитий у клієнтський JS цього деплою. Тоді перевипустіть цей ключ у Supabase і видаліть деплой `B3QtAFm…`.
3. **Виправити.** Скопіюйте `sb_publishable_…` з проєкту **staging** `alkzfbwlnzvtzaqichlx` у Vercel: Preview, гілка `staging`. Production не чіпайте. Для H2 спершу створіть новий publishable key у Supabase staging. Потім зробіть **Redeploy**: без нової збірки ключ не підхопиться. Відкатувати прод не треба.
4. **Перевірити.** Після Redeploy smoke запуститься сам. Очікування: `/api/health` 200, `db:"ok"`, `supabaseRef: alkzfbwlnzvtzaqichlx`, `appEnv: staging`.

## Як ловити такий збій раніше
Smoke спрацював добре: збій видно за хвилину після деплою. Слабкі місця — алерт без причини і те, що відкликаний ключ видно лише після Redeploy.

Зміни можна оформити окремим PR «Реалізація» `task/smoke-staging-guard`. Пункти 1–2 зачіпають `.github/`, тому лише після вашого «так»:
1. **Причина в тексті Telegram.** `scripts/smoke.mjs` записує рядки збою в `$GITHUB_STEP_SUMMARY`, а крок алерту в `.github/workflows/smoke.yml` додає перший із них у повідомлення. Діагноз буде видно, не відкриваючи прогін.
2. **Щоденний smoke staging.** Окремий запуск за розкладом для стабільної адреси гілки (`vars.STAGING_URL` і секрет обходу). Він ловить відкликаний у Supabase ключ до будь-якого Redeploy.
3. **Перевірка ключа під час збірки** (`scripts/check-public-env.mjs` перед `next build`):
   - ключ має починатися з `sb_publishable_` і не мати пробілів;
   - `sb_secret_` ламає збірку;
   - за `APP_ENV=staging` ref в адресі бази має збігатися з очікуваним.

   Так обрізаний, legacy чи секретний ключ ламає build, і деплой не стає живим. Ключ іншого проєкту з правильним форматом це не зловить — його й далі ловить smoke.
4. **(Опційно, потрібен новий ADR поверх ADR 0003.)** Поле `keyFingerprint` у `/api/health`: перші 8 hex від sha256 публічного ключа. Smoke звіряє його з репо-змінною і пише прямо «ключ змінився».
5. **Доступ для розбору інцидентів.** Дайте Vercel MCP доступ на читання до команди `pimpyuwus-projects`. Тоді агент сам бачитиме час зміни змінних і журнал деплоїв. Сьогодні саме цього бракувало.
6. **Правило в `docs/bootstrap.md`.** Після зміни змінної у Vercel — одразу Redeploy і перевірка smoke.

До змін — тести на `classifyDbProbe` і на скрипт перевірки ключа (фікстури без справжніх ключів). Перед PR, як завжди, `lint`, `typecheck` і `test`.

[result] subtype=success duration_ms=199963 num_turns=22
```
