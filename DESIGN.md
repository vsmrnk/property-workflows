# Дизайн-система: Property Workflows

- **Джерело:** AI-агент — Claude Code (Claude Opus 5.5); промпт і процес — в описі PR дизайн-системи. Напрям
  задав розробник: «більше схоже на CRM — навігація збоку, хедер, щільний вигляд». Значення — OKLCH, контраст
  пораховано (WCAG 2.x).
- **Вхід від PM:** розділ «Вигляд і тон» у `requirements/product.md` (знімок 2026-10-25,
  solomchaak/property-workflows-spec#1) і вимога «Use one design system across the application»
  (`requirements/19-use-one-design-system.md`, AC-DSYS-01…04). Правила PM нижче — з позначкою «(PM)».
- **Код:** токени — `src/app/globals.css`; компоненти — `src/components/ui/` (shadcn/ui, Base UI); каркас і
  композитні блоки (сайдбар, хедер, заголовок сторінки, бейджі статусів, прогрес) — `src/app/_components/`;
  перевірка — `npm run check:design`.

## 1. Огляд

Внутрішня CRM-подібна система агенції з управління нерухомістю: менеджер запускає шаблон процесу для кейсу
(«Apartment 12, move-in») і веде задачі рану до кінця. Тон **(PM): calm, businesslike, precise** — застосунок
допомагає зайнятому менеджеру пройти довгий список кейсів; без жартів, знаків оклику, звинувачень («You made a
mistake») і жаргону. Працюють за робочим столом (від 1024 px) цілий день, тому інтерфейс **щільний, нейтральний,
передбачуваний**: сайдбар зліва, хедер з хлібними крихтами, дані — таблицями. **Один сильний акцентний колір (індиго)
— лише для основної дії екрана (Launch, Save) і ні для чого іншого (PM)**: навігація, посилання, логотип і фокус —
нейтральні. На телефоні (від 360 px) сайдбар ховається, навігація — рядком під хедером, таблиці ховають другорядні
колонки — назва кейсу, статус і прогрес ідуть першими (PM). Рядок, у якому кнопки не вміщаються (задача рану,
шаблон у списку), на телефоні стає блоком: назва на всю ширину, під нею решта клітинок. У редакторі шаблону на
телефоні немає колонки «#», а «Add task» і «Remove» секції — лише іконкою (назва для читача екрана та сама). Крихта
«‹ назад» на телефоні веде до найближчої сторінки з посиланням. Не годиться (PM): яскраві градієнти, декоративна
анімація, дрібний сірий текст, іконки без підпису, спливні вікна для рутинної інформації. Мова інтерфейсу —
англійська (рішення PM, питання #13); тексти — простою англійською, звертаючись до користувача, кнопки починаються з
дієслова («Launch», «Save»), повідомлення з AC — дослівно.

## 2. Кольори

Тема — вибір «Theme» у меню акаунта (у застосунку) і в хедері сторінки входу: сегментований перемикач з трьох іконок (монітор, сонце, місяць; назва — `aria-label` і підказка, обраний сегмент піднятий `bg-card` + `shadow-card` на доріжці `bg-muted`) (System / Light / Dark, за замовчуванням System; AC-DSYS-05/06): вибір пам'ятає `localStorage` пристрою, скрипт у `<head>` (`src/lib/theme.ts`) до першого малювання ставить на `<html>` `data-theme="light"|"dark"`. Темні токени — під `:root[data-theme="dark"]` і, без скрипта, під `@media (prefers-color-scheme: dark)`; варіант `dark:` — за `data-theme` (`@custom-variant dark`). Класу `.dark` немає. Статуси в темній темі — ті самі слова й кольори за змістом (синій, зелений), контраст ≥ 4.5 (AC-DSYS-07). У сторінках — лише класи з
колонки «Клас»: ніколи hex, `bg-[#…]`, сирі палітри (`zinc-500`, `bg-white`, `text-black`) чи колір у `style={{…}}`.
Прозорість — лише від токена (`bg-primary/90`).

| Токен | Для чого | Світла | Темна | Клас |
|---|---|---|---|---|
| `background` / `foreground` | тло контенту й основний текст | `oklch(98.4% 0.003 264)` / `oklch(21% 0.032 264.7)` | `oklch(16% 0.013 264)` / `oklch(96.7% 0.003 264.5)` | `bg-background`, `text-foreground` |
| `card` / `card-foreground` | картки, таблиці, хедер, поля | `oklch(100% 0 0)` / `oklch(21% 0.032 264.7)` | `oklch(20.5% 0.016 264)` / `oklch(96.7% 0.003 264.5)` | `bg-card`, `text-card-foreground` |
| `popover` / `popover-foreground` | список вибору, панель підтвердження | `oklch(100% 0 0)` / як `card-foreground` | `oklch(23% 0.017 264)` / як `card-foreground` | `bg-popover`, `text-popover-foreground` |
| `primary` / `primary-foreground` | **лише** основна дія екрана (одна на екран) | `oklch(51.1% 0.229 276.9)` / `oklch(100% 0 0)` | `oklch(67.3% 0.182 276.9)` / `oklch(16% 0.013 264)` | `bg-primary`, `text-primary-foreground` |
| `secondary` / `secondary-foreground` | другорядна дія («Launch» у рядку, «Cancel») | `oklch(96.7% 0.003 264.5)` / `oklch(21% 0.032 264.7)` | `oklch(27% 0.017 264)` / `oklch(96.7% 0.003 264.5)` | `bg-secondary`, `text-secondary-foreground` |
| `muted` / `muted-foreground` | наведення на рядок, статус «to do» (сірий, PM), підписи, допоміжний текст | `oklch(96.7% 0.003 264.5)` / `oklch(46% 0.025 264)` | `oklch(27% 0.017 264)` / `oklch(74% 0.02 262)` | `bg-muted`, `text-muted-foreground` |
| `accent` / `accent-foreground` | нейтральне виділення: вибраний пункт списку, наведення | `oklch(95.6% 0.004 264.5)` / `oklch(21% 0.032 264.7)` | `oklch(29% 0.018 264)` / `oklch(96.7% 0.003 264.5)` | `bg-accent`, `text-accent-foreground` |
| `destructive` / `destructive-soft` | текст помилки / тло повідомлення про помилку | `oklch(50.5% 0.19 27.5)` / `oklch(97.1% 0.013 17.4)` | `oklch(71% 0.17 22)` / `oklch(28.5% 0.065 25)` | `text-destructive`, `bg-destructive-soft` |
| `border` | межі карток, розділювачі рядків, хедер | `oklch(92.8% 0.006 264.5)` | `oklch(31.5% 0.017 264)` | `border-border`, `divide-border` |
| `input` | межа поля вводу й списку вибору | `oklch(64% 0.02 262)` | `oklch(56% 0.02 262)` | `border-input` |
| `destructive-foreground` | текст на суцільній кнопці видалення (`Button` `destructive`) | `oklch(100% 0 0)` | `oklch(16% 0.013 264)` | `text-destructive-foreground` |
| `ring` | кільце фокусу — завжди видиме (PM), нейтральне | як `foreground` | `oklch(62% 0.03 264)` (приглушений, щоб кільце не сліпило на темному) | `ring-ring`, `outline-ring` |
| `sidebar` / `sidebar-foreground` | бічна навігація / її пункти | `oklch(100% 0 0)` / `oklch(37.3% 0.034 259.7)` | `oklch(14% 0.012 264)` / `oklch(87% 0.01 260)` | `bg-sidebar`, `text-sidebar-foreground` |
| `sidebar-accent` / `-foreground` | поточний пункт навігації (нейтральний, + `font-semibold`) | як `accent` / `accent-foreground` | `oklch(27% 0.017 264)` / як `accent-foreground` | `bg-sidebar-accent`, `text-sidebar-accent-foreground` |
| `sidebar-border` | межа сайдбару | як `border` | `oklch(27% 0.016 264)` | `border-sidebar-border` |
| `status-progress` / `-foreground` | статус рану «in progress» | `oklch(97% 0.014 254.6)` / `oklch(48.8% 0.217 264.4)` | `oklch(29% 0.065 260)` / `oklch(80.9% 0.105 251.8)` | `bg-status-progress`, `text-status-progress-foreground` |
| `status-done` / `-foreground` | статус рану «completed», задачі «done» | `oklch(98.2% 0.018 155.8)` / `oklch(44.8% 0.119 151.3)` | `oklch(29% 0.055 152)` / `oklch(84.5% 0.13 155)` | `bg-status-done`, `text-status-done-foreground` |
| `status-draft` / `-foreground` | позначка «Unpublished changes» — теплий жовтий (PM) | `oklch(97.3% 0.05 95)` / `oklch(47.3% 0.137 46.2)` | `oklch(31% 0.065 70)` / `oklch(87.9% 0.15 91.6)` | `bg-status-draft`, `text-status-draft-foreground` |
| `warning` / `warning-foreground` | незворотна дія («Confirm» для «Mark as done» останньої обов'язкової задачі) — помітно інший колір-попередження, завжди з підтвердженням «This cannot be undone» (PM) | `oklch(55.3% 0.195 38.4)` / `oklch(100% 0 0)` | `oklch(75% 0.183 55.9)` / `oklch(16% 0.013 264)` | `bg-warning`, `text-warning-foreground` |
| `success` / `success-foreground` | суцільна позначка «виконано» | `oklch(52.7% 0.154 150.1)` / `oklch(100% 0 0)` | `oklch(72.3% 0.17 150)` / `oklch(16% 0.013 264)` | `bg-success`, `text-success-foreground` |
| `track` | тло смуги прогресу; заповнення — кольором статусу: `status-progress-foreground` (in progress) чи `status-done-foreground` (completed) | як `border` | як `border` | `bg-track` |

Декоративні токени (не для тексту, контраст не нормується): `skeleton`/`skeleton-shine` — завантаження (`.skeleton`);
`shadow-ink` — колір тіней `shadow-card` і `shadow-float` (розділ 4).

### Контраст

Пораховано WCAG 2.x для значень вище (OKLCH → sRGB, вивід скрипта — в описі PR). Темна тема: поверхні йдуть сходинками
`sidebar` < `background` < `card` < `popover`, межі карток і поля помітні, тіні в темній не потрібні — структуру тримають межі.

| Пара | Світла | Темна | Норма |
|---|---|---|---|
| `foreground` на `background` | 16.95 | 17.64 | ≥ 4.5 |
| `muted-foreground` на `background` | 6.81 | 8.42 | ≥ 4.5 |
| `muted-foreground` на `card` | 7.13 | 7.77 | ≥ 4.5 |
| `muted-foreground` на `accent` | 6.27 | 6.12 | ≥ 4.5 |
| `card-foreground` на `card` | 17.74 | 16.28 | ≥ 4.5 |
| `primary-foreground` на `primary` | 6.27 | 6.22 | ≥ 4.5 |
| `primary` на `card` (межа основної кнопки) | 6.27 | 5.74 | ≥ 3 |
| `secondary-foreground` на `secondary` | 16.13 | 13.70 | ≥ 4.5 |
| `accent-foreground` на `accent` | 15.61 | 12.83 | ≥ 4.5 |
| `status-draft-foreground` на `status-draft` | 6.62 | 9.24 | ≥ 4.5 |
| `warning-foreground` на `warning` | 5.25 | 8.16 | ≥ 4.5 |
| `warning` на `card` (межа кнопки) | 5.25 | 7.53 | ≥ 3 |
| `sidebar-foreground` на `sidebar` | 10.31 | 13.44 | ≥ 4.5 |
| `destructive` на `card` | 6.48 | 6.45 | ≥ 4.5 |
| `destructive` на `destructive-soft` | 5.93 | 5.30 | ≥ 4.5 |
| `destructive-foreground` на `destructive` | 6.48 | 6.99 | ≥ 4.5 |
| `status-progress-foreground` на `status-progress` | 6.15 | 7.83 | ≥ 4.5 |
| `status-done-foreground` на `status-done` | 6.78 | 9.03 | ≥ 4.5 |
| `success-foreground` на `success` | 4.99 | 8.46 | ≥ 4.5 |
| `input` на `card` | 3.36 | 3.85 | ≥ 3 |
| `input` на `background` | 3.21 | 4.17 | ≥ 3 |
| `ring` на `background` | 16.95 | 5.33 | ≥ 3 |
| `ring` на `card` | 17.74 | 4.92 | ≥ 3 |
| прогрес «in progress» на `track` | 5.42 | 7.14 | ≥ 3 |
| прогрес «completed» на `track` | 5.74 | 8.45 | ≥ 3 |

## 3. Типографіка

Шрифт — Geist (`next/font`, `--font-geist-sans` → `--font-sans`); моно — Geist Mono. Числа (прогрес, дати,
лічильники) — `tabular-nums`. Розмір заголовка сторінки — токен `@theme` (розмір + висота рядка + трекінг разом);
довільних `text-[…]` і `tracking-[…]` у сторінках немає.

| Роль | Клас | Де |
|---|---|---|
| Заголовок сторінки | `text-title font-semibold` (1.375rem / 1.3 / −0.015em) | один `<h1>` у `PageHeader` |
| Заголовок блоку | `text-base font-semibold` або `text-sm font-semibold` | «Assignees», назва секції в шапці картки |
| Заголовок колонки таблиці | `TableHead` (`text-sm font-medium`) | шапки таблиць |
| Основний текст, клітинки | `text-sm` | рядки таблиць, форми |
| Головне в рядку | `font-medium` | назва кейсу, задачі, шаблону |
| Підпис, допоміжний текст | `text-sm text-muted-foreground` — не менше `text-sm` («small grey text» не годиться, PM) | шаблон рану, email, «3 of 3 required» |
| Бейдж | `text-xs font-medium` | статуси, «required»/«optional», роль |

## 4. Каркас, відступи й радіуси

- **Каркас** (`AppShell`): сайдбар `w-60` зліва (`bg-sidebar`, `border-r`; знак продукту — назва «Property Workflows» текстом, без
  іконки-плашки, зверху у висоті хедера; під ним навігація) + колонка контенту: хедер `h-14` (`bg-card`, `border-b`, sticky; хлібні крихти зліва,
  справа меню акаунта — іконка акаунта, email і роль на одній ghost-кнопці (видно й без відкриття), у меню — «Signed in
  as», рядок «Theme» із сегментами і «Sign out») і `main` (`px-4 py-6 sm:px-6 lg:px-8`, контент на всю ширину колонки, між блоками `gap-6`).
  До `md` сайдбар прихований, навігація — горизонтальний рядок під хедером.
- **Запуск рану** (`/runs/new?template=…`): два пронумеровані кроки — «Case» і «Assignees»; від `lg` ліворуч назва кроку
  з поясненням (`14rem`), праворуч картки; шапки секцій — як на сторінці шаблону (назва жирним, праворуч «N tasks · M
  required»); панель дій «Cancel» (`ghost`) і «Launch run» прижата до низу вікна (`sticky bottom-0`, `bg-background`,
  `border-t`): на короткій сторінці стоїть унизу, на довгій — липне під час прокрутки.
- **Сторінка входу** (`/login`): той самий хедер `h-14` (знак продукту зліва, «Theme» справа). Під ним — одна пара
  по центру екрана (оптичний центр: `sm:pb-[14vh]`): форма `max-w-sm` без картки і від `lg` вигаданий приклад рану
  (`RunExample`: ті самі бейджі й смуга прогресу, без індиго, `aria-hidden`, без `data-testid` і `role="progressbar"`:
  це не дані рану, AC-DSYS-03), колонки `24rem` і `28rem`, вирівняні за центром, без підписів і приміток. Один
  одноразовий момент руху при відкритті (класи `login-rise` і `run-*` у `globals.css`): форма й картка з'являються
  (прозорість + 8px угору, 600 мс, ease-out), смуга прикладу заповнюється, три задачі по черзі змінюють «to do» на
  «done». Лише при `prefers-reduced-motion: no-preference`; інакше — одразу кінцевий стан. На вужчому екрані — лише
  форма. Іконка вкладки — `src/app/icon.svg` (індиго `--primary` і позначка виконаної задачі), не стандартна іконка Next.js.
- **Заголовок сторінки** (`PageHeader`): `h1` + бейдж статусу поруч + опис під ним; основна дія — праворуч. На сторінці
  рану опис — рядок метаданих через «·»: шаблон, версія, «Run manager …», «Launched …»; під ним одна картка прогресу.
- **Навігація:** пункти `h-9`, `rounded-md`, іконка 16px + текст (іконок без підпису немає, PM); поточний —
  нейтральний `bg-sidebar-accent text-sidebar-accent-foreground` і `aria-current="page"`. Лише наявні сторінки.
- **Відступи:** картка-зведення — `p-4`; картка з формою — `p-5`; шапка картки з таблицею — `px-5 py-3` з `border-b`;
  перша й остання колонки таблиці — `pl-5`/`pr-5`; між полем і підписом — `gap-1.5`; між полями — `gap-4`.
- **Радіуси:** `--radius: 0.5rem`; кнопки, поля, пункти навігації — `rounded-md` (6.4px); картки — `rounded-card`
  (12px); плаваючі панелі — `rounded-lg`; бейджі й аватари — `rounded-full`.
- **Тіні:** висоту елемента задає щось одне — межа або тінь. Картки — лише `border`, без тіні; `shadow-card` — ледь
  помітна (1px) під кнопками й полями; `shadow-float` — плаваючі панелі (список вибору, підтвердження).

## 5. Компоненти й варіанти

Лише з `@/components/ui`. Нові — `npx shadcn@4.22.1 add <назва>`; змінюються в `src/components/ui/` і лише токенами.

| Компонент | Варіанти | Правило |
|---|---|---|
| `Button` | `default`, `secondary`, `outline`, `ghost`, `warning`, `destructive`, `link`; розміри `default` (h-9), `sm` (h-8, `text-sm`), `lg`, `icon` | `default` (індиго) — **лише** одна основна дія на екран («Launch a template», «Sign in», «Launch run», «Save»); вимкнена `default` — сіра (`bg-muted`), а не бліда індиго; `warning` — підтвердження незворотної дії; `destructive` (суцільний червоний) — лише «Remove» у панелі підтвердження видалення; дія в рядку таблиці — `secondary`/`outline` `sm`, на телефоні «Mark as done» — висотою 44px (`max-sm:h-11`); у рядку шаблону «Edit» і «Versions» — `outline`, «Launch» — `secondary` (та сама рамка `border-input` плюс заливка `bg-secondary` — трохи важча); `ghost` у рядках таблиці не ставимо — на `bg-card` він майже невидимий; «Sign out» — пункт меню акаунта в хедері. Текст кнопки починається з дієслова (PM). Посилання-кнопка — `buttonVariants()` на `<Link>` (він сам зводить класи через `cn`, тож рамка `outline`/`secondary` не губиться за базовим `border-transparent`) |
| `Input` + `Label` | — | у кожного поля `Label` з `htmlFor`; placeholder — лише приклад формату (`name@example.test`) |
| `Card` | — | біле тло, `border`, `rounded-card`, без тіні; таблиця в картці — від краю до краю, шапка картки — `border-b`; картки-заповнювачі для однієї цифри чи email не робимо — такі дані йдуть рядком метаданих під заголовком |
| `Table` | `table-fixed` з ширинами колонок для однакових таблиць одна під одною | списки ранів, шаблонів, задач рану й виконавців — таблиці; на вузькому екрані другорядні колонки ховаються (`hidden md:table-cell`; у задачах рану — за шириною картки, `@container` + `hidden @2xl:table-cell`, бо від `xl` поруч права колонка), а їхній зміст — підписом під головною колонкою; рядок задачі рану до `sm` стає блоком (назва на всю ширину, під нею статус і дія — `TASK_ROW` у `src/app/runs/[id]/task-section.tsx`), ті самі клітинки без дублювання |
| `Badge` | `progress`, `done`, `muted`, `draft`, `outline` | статус — завжди текстом, колір лише підсилює (PM, AC-DSYS-01): «to do» — `muted` (сірий), «in progress» — `progress` (синій), «done»/«completed» — `done` (зелений), «Unpublished changes» — `draft` (теплий жовтий); «required»/«optional» і роль — `outline` |
| `Checkbox` | — | «Required» у рядку задачі редактора; завжди з `Label` (видимим чи `sr-only`) |
| `Tooltip` | — | лише пояснення до кнопки, що вже має текстову назву (`aria-label`); з клавіатури відкривається на фокус; суттєвої інформації лише в підказці немає |
| `Combobox` | — | вибір виконавця на запуску рану: тригер як у `Select`, у тригері й пунктах — лише текст email (фото в продукті немає, тож без аватарів-ініціалів), у спливаючому списку — поле «Search by email» і «No one matches.»; лише email, без ролей (AC-RUN-10, AC-VENDOR-02); список під полем, вирівняний по правому краю; висота списку — до `16.5rem` (≈ 7 пунктів), далі він гортається |
| `DropdownMenu` | — | меню акаунта в хедері: `bg-popover` + `shadow-float`, пункти з підсвіткою `bg-accent`; «Theme» — `DropdownMenuSegmentedGroup`/`DropdownMenuSegment` (вигляд як у `ToggleGroup`, але пункти `menuitemradio`; меню після вибору не закривається); дія пункту («Sign out») надсилає форму поза спливаючим меню |
| `Select` | — | поля «Parse a document»; тригер (і в `Combobox`) — «тиха заливка»: `bg-muted` без рамки й тіні, текст `font-medium`, на наведенні й відкритому списку — `bg-track`, на фокусі — кільце `ring`; список відкривається **під** полем і не ширший за потрібне (`alignItemWithTrigger={false}`), щоб не перекривати сусідні рядки таблиці; клавіатура (стрілки, Enter, Esc) — Base UI |
| «Parse a document» | — | Від `xl` разом із «Saved values» — права колонка сторінки рану (`24rem`, від `2xl` — `28rem`), `sticky` під хедером (`top-20`), довгий вміст гортається всередині; до `xl` і для тих, хто блоку не бачить, — одна колонка. `Card @container` із шапкою `border-b`, як у секцій рану; одне поле-композер: `Textarea` без власної рамки (3 рядки, росте з текстом до `max-h-96`) + панель дій знизу — «Upload a text file» (`ghost` з іконкою; у вузькій картці — «Upload» і лічильник без «/ 20,000»), лічильник символів «N / 20,000» і «Propose values» (`secondary` `sm`); рамка й кільце фокусу — на всьому полі. Розкладка полів і позицій кошторису — за шириною картки (`@md:`), не вікна |
| `ToggleGroup` | — | вибір одного з кількох коротких варіантів (лише «Theme» на сторінці входу): сегменти-іконки `size-7` на доріжці `bg-muted`, обраний — `bg-card` + `shadow-card`, `aria-pressed`; кожен сегмент — з `aria-label` і `Tooltip`; клавіатура (стрілки, Enter/Space) — Base UI |
| Підтвердження на місці | — | незворотна дія («Mark as done» для останньої обов'язкової задачі, AC-TASK-04/16): спливаюча панель `role="alertdialog"` під кнопкою — `bg-popover`, `border`, `shadow-float`, заголовок-питання з назвою задачі, текст наслідку «This cannot be undone», `Button` `secondary` «Cancel» (фокус на ньому) і `Button` `warning` «Confirm». Панель лишається всередині `<form>`, тому не модальна |
| Редактор шаблону | — | секції — `Card`, задачі — рядки-сітка всередині; назви редагуються на місці (`Input` без рамки, рамка — на наведенні й фокусі; Enter/вихід зберігає, Esc скасовує); «Remove» — `ghost` з текстом/`aria-label` і підтвердженням на місці; додавання — рядок з пунктирною межею, на фокусі — суцільна межа `ring`. Порядок: перетягування за ручку `GripVertical` (миша/дотик) або Alt/⌥ + ↑/↓ з фокусом на рядку чи його полі (клавіатура, `aria-keyshortcuts`); рядок переміщується з анімацією 200 мс (лише transform, вимикається `prefers-reduced-motion`), фокус лишається на ньому. Задачу можна перетягнути й в іншу секцію (під час перетягування на місці рядка — приглушений слот `bg-muted`, під курсором — копія рядка `bg-popover` + `shadow-float`); з клавіатури Alt/⌥ + ↑ з першого місця переносить її в кінець попередньої секції, Alt/⌥ + ↓ з останнього — на початок наступної. Остання клітинка рядка задачі — меню «⋯» (`ghost` `icon-sm`, `aria-label` «Actions for task “…”»): «Move to section» → інші секції і «Remove task» (`text-destructive`, з підтвердженням на місці); окремої колонки «Section» немає |
| `AlertDialog` / `Dialog` | — | модальні діалоги без власної форми (поки не використовуються); тло — `bg-background/60` |
| `Alert` | `destructive`, `default` | помилка форми — під полем чи над кнопкою дії, текст дослівно з AC; введене лишається в полях |

## 6. Стани

| Стан | Як виглядає | Приклад тексту (дослівно з коду / AC) |
|---|---|---|
| Порожній список ранів | `Card` по центру замість таблиці: повідомлення і посилання «Launch a template», без декоративної іконки (AC-DSYS-04) | «No runs yet. Launch a template to start one.» |
| Немає шаблонів | `text-sm text-muted-foreground` у `Card`, без дії (шаблони готує адміністратор) | «No templates yet. An administrator prepares templates before they can be launched.» |
| Помилка дії | `Alert` `destructive` під полем; поля зберігають введене | «Enter a case name» · «Case name must be at most 100 characters» (AC-RUN-03, AC-RUN-07) |
| Помилка входу | `Alert` `destructive` над «Sign in» | «Wrong email or password. Check them and try again.» |
| Відмова в доступі | сторінка без даних рану: лише заголовок і посилання назад | «Run not found» (AC-TASK-10: чужий ран не відрізняється від неіснуючого) |
| Відмова дії | текст `text-destructive` під кнопкою в рядку, стан задачі не змінюється | «Only the task's assignee, the run manager, or an administrator can mark a task as done» (AC-TASK-03) |
| Завантаження | `.skeleton` лише на місці даних (рядки таблиць, значення карток); каркас, заголовки, кнопки й навігація видно одразу; `aria-busy` + прихований «Loading…». Скелетон повторює розкладку готової сторінки (сторінка рану — ті самі `TaskSection` і класи клітинок), тож після завантаження нічого не зсувається; кнопка в рядку — обрисом, а не суцільною плашкою. Пошта й роль у хедері під час завантаження — останні відомі в цій вкладці, без скелетона | — |
| Успіх | без тостів і спливних вікон (PM): змінений стан видно на місці (задача «done», прогрес «N of M done») | «3 of 5 done» · «Version 2 saved» (приклад PM) |
| Вимкнена дія | `disabled` (`opacity-50`) + причина поруч текстом | — |

## 7. Доступність — мінімум

- `Label` у кожного поля; помилка поля — `role="alert"` і пов'язана з полем (`aria-describedby`).
- Видимий фокус: кільце `ring` (2px, відступ 2px) на кожному інтерактивному елементі; Tab проходить сайдбар,
  хедер і форму по порядку.
- Навігація — `<nav aria-label="Main">` з `aria-current="page"`; хлібні крихти — `<nav aria-label="Breadcrumb">`.
- Контраст — таблиця в розділі 2; нова пара кольорів без рядка в ній не з'являється.
- Статус ніколи не лише кольором — у бейджі завжди текст; виконана задача ще й закреслена.
- Смуга прогресу — `role="progressbar"` з `aria-valuetext` («3 of 5 done»).
- Колонка без видимого заголовка (дія в рядку) має `sr-only` заголовок; кнопка «Launch» у рядку — `sr-only` назву шаблону.
- `prefers-reduced-motion: reduce` вимикає відблиск скелетонів, анімації появи (зокрема на сторінці входу) й переміщення рядків.
- Усе, що робиться мишею, робиться й з клавіатури: перетягування рядків має альтернативу Alt/⌥ + ↑/↓ (системні Ctrl+↑/↓ на macOS не займаємо);
  рядок редактора фокусується сам (`tabIndex=0`, кільце `ring` всередині рядка).

## 8. Do / Don't

| ✅ Робимо | ❌ Не робимо |
|---|---|
| `bg-primary text-primary-foreground` — лише на основній дії | індиго на навігації, посиланнях, логотипі, прогресі; `bg-indigo-600 text-white`, `bg-[#4f46e5]`, `style={{ color: "#…" }}` |
| підтвердження незворотної дії — `Button variant="warning"` + «This cannot be undone» | незворотна дія без підтвердження чи в кольорі основної дії |
| `text-sm text-muted-foreground` для допоміжного | `text-xs text-muted-foreground` («small grey text») |
| `<Button>` / `buttonVariants()` з потрібним варіантом | власний `<button className="rounded-md bg-…">` у сторінці |
| дані — `Table` у `Card` | список карток-плиток для табличних даних |
| межа `border` на картці, `shadow-card` — лише на кнопках і полях | межа й тінь разом на картці, `shadow-[0_2px_16px_rgba(…)]`, градієнти, пастельні заливки |
| `text-title font-semibold` у `PageHeader` | `text-[1.75rem] tracking-[-0.03em]` |
| `<Badge variant="done">done</Badge>` — текст і колір, без крапки | зелена крапка без тексту чи крапка поруч із текстом |
| один `default`-`Button` на екран | дві індиго-кнопки поруч |
| новий пункт навігації — лише для наявної сторінки | пункти «на майбутнє» без сторінки |
| новий токен через розділ 9 | новий колір «лише для цієї сторінки» або сира палітра, перенесена в `src/components/ui` |

## 9. Як додати токен

1. Опишіть токен у таблиці розділу 2: для чого, значення в обох темах (OKLCH), контраст — рядок у таблиці контрасту.
2. `src/app/globals.css`: `--<назва>` у `:root`, у `:root[data-theme="dark"]` і те саме значення в `@media (prefers-color-scheme: dark)` (тест AC-DSYS-07 звіряє ці два блоки).
3. `--color-<назва>: var(--<назва>);` у `@theme inline` → з'являються класи `bg-<назва>`, `text-<назва>`, `border-<назва>`.
4. `npm run check:design` і знімок сторінки у світлій і темній темі.

## 10. Перевірка

- `npm run check:design` — жодного hex, довільного кольору, сирої палітри чи кольору в inline style поза
  `src/components/ui` і `globals.css`. CI: `.github/workflows/architecture.yml`, job «Дизайн-система: лише токени».
- Виняток — коментар `design-ok: <причина>` у тому самому рядку; кожен виняток — з реальною причиною.
- Візуально: знімки `/login`, `/`, `/runs/<id>` у світлій і темній темі (`docs/img/ws7-*`), Tab по сайдбару й формі,
  контраст, ширина 390 px.
