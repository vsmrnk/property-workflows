import { Check, ChevronLeft, ChevronRight, FileUp, Plus, User } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card as UiCard } from "@/components/ui/card";
import { NO_RUNS } from "@/lib/runs/messages";
import { NOT_ENOUGH_RIGHTS } from "@/lib/templates/format";
import { requirementLabel } from "@/lib/runs/progress";
import { cn } from "@/lib/utils";
import { UserMenu } from "./user-info";
import { SidebarNav } from "./sidebar-nav";

// Композитні блоки застосунку на компонентах @/components/ui і токенах DESIGN.md: каркас (сайдбар + хедер),
// заголовок сторінки, бейджі статусів, смуга прогресу. Колір статусу завжди дублюється текстом (не лише колір — a11y).

const ICONS = { plus: Plus, check: Check, back: ChevronLeft, user: User, upload: FileUp };

export function Icon({ name, className = "size-4" }: { name: keyof typeof ICONS; className?: string }) {
  const Glyph = ICONS[name];
  return <Glyph className={className} aria-hidden="true" />;
}

/**
 * Знак продукту: фасад будинку тонкою лінією з позначкою виконаної задачі всередині — нерухомість і процес одним
 * штрихом — і назва звуженим гротеском, як напис у штампі креслення. Колір — чорнило (акцент лише для основної дії).
 */
export function Brand() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" aria-hidden="true">
        <path d="M2.75 9 10 2.75 17.25 9v8.25H2.75Z" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="m6.75 12.25 2.25 2.25 4.25-4.75" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[0.9375rem] font-semibold tracking-tight font-stretch-semi-condensed">Property Workflows</span>
    </span>
  );
}

/**
 * Порожній стан: план порожньої кімнати — стіни, проріз дверей із дугою відчинення і розмірна лінія над ним
 * (умовні позначення креслення). Декоративний, тож прихований від читача екрана; текст стану поруч.
 */
export function EmptyPlan() {
  return (
    <svg viewBox="0 0 96 64" className="h-16 w-24 text-input" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M8 7h80M8 4v6M88 4v6" strokeWidth="1" />
      <path d="M56 58H8V16h80v42H74" strokeWidth="2" strokeLinejoin="miter" />
      <path d="M56 58V40" strokeWidth="1.25" />
      <path d="M56 40a18 18 0 0 1 18 18" strokeWidth="1" strokeDasharray="2 2.5" />
    </svg>
  );
}

export type Crumb = { label: string; href?: string };

/**
 * Каркас застосунку: сайдбар зліва (знак і навігація), хедер (хлібні крихти, користувач, вихід) і контент.
 * На вузькому екрані сайдбар ховається, навігація переходить у рядок під хедером.
 * email = null — сторінка завантаження: у хедері останній відомий користувач цієї вкладки (UserMenu), решта статична.
 */
export function AppShell({
  email,
  role,
  crumbs = [],
  children,
  busy = false,
}: {
  email: string | null;
  role: string | null;
  crumbs?: Crumb[];
  children: ReactNode;
  busy?: boolean;
}) {
  // Крихта «назад» на телефоні — найближча попередня з посиланням: у редакторі й версіях батьківська крихта
  // (назва шаблону) без посилання, і без цього з них не було шляху назад.
  const before = crumbs.slice(0, -1);
  const linked = before.findLastIndex((c) => c.href);
  const back = crumbs.length === 1 ? 0 : linked >= 0 ? linked : crumbs.length - 2;
  return (
    <div className="flex min-h-svh">
      <aside className="rail sticky top-0 hidden h-svh w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Link href="/" className="rounded-sm text-sidebar-accent-foreground">
            <Brand />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNav role={role} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-drafting">
        <header className="sticky top-0 z-10 border-b border-border bg-card">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {/* На телефоні — лише батьківська крихта як «‹ Runs»: поточна сторінка й так у заголовку h1, а повний
                    ланцюжок поруч із меню акаунта обрізався до кількох літер. */}
                {crumbs.map((c, i) => {
                  const last = i === crumbs.length - 1;
                  const parent = i === back;
                  return (
                    <li
                      key={`${c.label}-${i}`}
                      className={cn(
                        "flex min-w-0 items-center gap-1.5",
                        last && "font-medium text-foreground",
                        !parent && "max-sm:hidden",
                      )}
                    >
                      {i > 0 ? <ChevronRight className="size-3.5 shrink-0 max-sm:hidden" aria-hidden="true" /> : null}
                      {c.href && !last ? (
                        <Link href={c.href} className="flex min-w-0 items-center gap-1 rounded-sm hover:text-foreground">
                          <ChevronLeft className="size-4 shrink-0 sm:hidden" aria-hidden="true" />
                          <span className="truncate">{c.label}</span>
                        </Link>
                      ) : (
                        <span className="truncate" aria-current={last ? "page" : undefined}>
                          {c.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
            {/* Праворуч — одне меню акаунта: email, роль, вибір «Theme» і вихід. */}
            <UserMenu email={email} role={role} />
          </div>
          <div className="border-t border-border px-4 py-2 md:hidden">
            <SidebarNav orientation="horizontal" role={role} />
          </div>
        </header>
        {busy ? (
          <p role="status" className="sr-only">
            Loading…
          </p>
        ) : null}
        {/* Контент тягнеться до низу вікна: панель дій форми (mt-auto) стоїть унизу й на короткій сторінці. */}
        <main className="flex flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8" aria-busy={busy || undefined}>
          <div className="flex w-full flex-1 flex-col gap-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** Заголовок сторінки: h1, опис і дії праворуч (одна основна дія на екран — DESIGN.md §5). */
export function PageHeader({
  title,
  description,
  actions,
  badge,
  titleTestId,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
  titleTestId?: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-title font-semibold font-stretch-semi-condensed" data-testid={titleTestId}>
              {title}
            </h1>
            {badge}
          </div>
          {description ? <div className="mt-1 text-sm text-muted-foreground">{description}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      <DimensionLine />
    </div>
  );
}

/** Розмірна лінія креслення: тонка лінія з поділками на кінцях — межа між заголовком сторінки і її вмістом. */
export function DimensionLine({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative h-px bg-border before:absolute before:-top-[3px] before:left-0 before:h-[7px] before:w-px before:bg-input after:absolute after:-top-[3px] after:right-0 after:h-[7px] after:w-px after:bg-input",
        className,
      )}
    />
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex w-fit items-center gap-1 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
      <Icon name="back" />
      {children}
    </Link>
  );
}

/** Рядок таблиці, що відкривається кліком будь-де: разом з RowLink у першій клітинці. */
export const CLICKABLE_ROW = "group relative cursor-pointer";

/**
 * Посилання рядка зі списку ранів: назва кейсу, а його псевдоелемент `after` розтягнутий на весь рядок
 * (`CLICKABLE_ROW` — `relative`), тож клік будь-де в рядку відкриває сторінку. Для клавіатури й читача екрана це
 * одне посилання з назвою кейсу — як і було.
 */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-sm font-medium underline-offset-4 after:absolute after:inset-0 group-hover:underline"
    >
      {children}
    </Link>
  );
}

/** Card з @/components/ui. */
export function Card({ children, className, ...rest }: { children: ReactNode; className?: string; "data-testid"?: string }) {
  return (
    <UiCard className={className} {...rest}>
      {children}
    </UiCard>
  );
}

/**
 * «Не знайдено» — одна картка для рану, шаблону й невідомої адреси: посилання назад над нею, назва (h1) і пояснення.
 */
export function NotFoundState({
  title,
  description,
  back,
  titleTestId,
}: {
  title: string;
  description: string;
  back: { href: string; label: string };
  titleTestId?: string;
}) {
  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <Card className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <h1 className="text-title font-semibold font-stretch-semi-condensed" data-testid={titleTestId}>
          {title}
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      </Card>
    </>
  );
}

/**
 * Відмова на сторінці (AC-EDITOR-07, AC-DSYS-02): «Not enough rights» і «Back to templates» у тому самому каркасі,
 * без жодних даних. Сторінка, що її показує, не робить запитів до даних, яких роль не бачить.
 */
export function AccessDenied({ role = null }: { role?: string | null } = {}) {
  // Вендору сторінок шаблонів немає зовсім: «Back to templates» вело б на ту саму відмову — тож «Back to runs»
  // (impl-vendor-access, U4; AC-VENDOR-08).
  const back = role === "vendor" ? { href: "/", label: "Back to runs" } : { href: "/templates", label: "Back to templates" };
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div data-testid="access-denied" className="contents">
        <h1 className="text-title font-semibold font-stretch-semi-condensed">{NOT_ENOUGH_RIGHTS}</h1>
        <Link href={back.href} className={buttonVariants({ variant: "link" })}>
          {back.label}
        </Link>
      </div>
    </Card>
  );
}

/** Порожній список ранів (AC-DSYS-04): текст PM дослівно й посилання «Launch a template» замість порожньої таблиці. */
export function RunsEmpty() {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <EmptyPlan />
      <div data-testid="runs-empty" className="contents">
        <p className="font-medium">{NO_RUNS}</p>
        <Link href="/runs/new" className={buttonVariants({ variant: "link" })}>
          Launch a template
        </Link>
      </div>
    </Card>
  );
}

const RUN_STATUS: Record<string, { label: string; variant: "progress" | "done" }> = {
  in_progress: { label: "in progress", variant: "progress" },
  completed: { label: "completed", variant: "done" },
};

export function RunStatusBadge({ status }: { status: string }) {
  const s = RUN_STATUS[status];
  return (
    <Badge variant={s?.variant ?? "muted"} data-testid="run-status">
      {s?.label ?? status}
    </Badge>
  );
}

export function TaskStatusBadge({ status }: { status: string }) {
  const done = status === "done";
  return (
    <Badge variant={done ? "done" : "muted"} data-testid="task-status">
      {done ? <Icon name="check" className="size-3" /> : null}
      {done ? "done" : "to do"}
    </Badge>
  );
}

export function ProgressBar({
  done,
  total,
  label,
  required,
  status,
  compact = false,
}: {
  done: number;
  total: number;
  label: string;
  /** Обов'язкові задачі: саме вони завершують ран (припущення PM), тож показуємо їх окремо. */
  required?: { done: number; total: number };
  /** Статус рану: колір заповнення — за ним (ран «completed» може мати невиконані необов'язкові задачі). */
  status?: string;
  /** Рядок таблиці: підпис і смуга в один рядок. */
  compact?: boolean;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  // Заповнення — кольором статусу: «completed» зелений, інакше «in progress» синій (Вигляд і тон, AC-DSYS-01).
  const complete = status ? status === "completed" : total > 0 && done === total;
  // Смуга — масштабна лінійка: поділка на кожну задачу (до 24), інакше — чверті.
  const segments = total > 0 && total <= 24 ? total : 4;
  return (
    <div className="flex min-w-24 flex-col gap-1.5">
      <span className={cn("figures text-sm", compact ? "font-medium" : "font-semibold")} data-testid="run-progress">
        {label}
      </span>
      <div className="relative h-2 w-full overflow-hidden rounded-xs bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={label} aria-label={label}>
        <div
          className={cn("h-full transition-[width] duration-500", complete ? "bg-status-done-foreground" : "bg-status-progress-foreground")}
          style={{ width: `${pct}%` }}
        />
        <span aria-hidden="true" className="scale-ticks absolute inset-0" style={{ "--segments": segments } as CSSProperties} />
      </div>
      {required ? (
        <span className="figures text-sm text-muted-foreground" data-testid="run-required-progress">
          {required.done} of {required.total} required
        </span>
      ) : null}
    </div>
  );
}

/** «required» або «optional» поруч зі статусом задачі (AC-TASK-15): текст — з requirementLabel. */
export function RequirementTag({ required }: { required: boolean }) {
  return (
    <Badge variant="outline" className={cn(!required && "text-muted-foreground")} data-testid="task-requirement">
      {requirementLabel(required)}
    </Badge>
  );
}
