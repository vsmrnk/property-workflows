import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Icon } from "../_components/ui";

// Вигаданий ран для сторінки входу: показує, що робить застосунок, і не є даними жодного рану (AC-DSYS-03).
// Назви навмисно не збігаються з жодним шаблоном, секцією, задачею чи раном сида (AC-EDITOR-09 шукає їх на сторінці).
// Тому — без data-testid і без role="progressbar", прихований від допоміжних технологій (aria-hidden) і без фокусу.
// Один раз при відкритті ран «відбувається»: смуга заповнюється, а виконані задачі по черзі отримують «done»
// (класи run-* у globals.css; за prefers-reduced-motion: reduce — одразу кінцевий стан).
// Затримки галочок узгоджені із заповненням смуги (0.45 с → 1.35 с).
const TICK_DELAY = ["[--run-delay:550ms]", "[--run-delay:850ms]", "[--run-delay:1150ms]"];

const TASKS = [
  { name: "Agree on the final walkthrough", done: true },
  { name: "Collect all key sets", done: true },
  { name: "Photograph the rooms", done: true },
  { name: "Settle the deposit", done: false },
  { name: "Update the listing", done: false },
];

export function RunExample() {
  const done = TASKS.filter((t) => t.done).length;
  return (
    <figure aria-hidden="true" className="login-rise w-full select-none [--rise-delay:120ms]">
      <div className="rounded-card border border-border bg-card text-card-foreground">
        <div className="flex flex-col gap-3 border-b border-border p-5">
          <span className="text-sm text-muted-foreground">Tenant move-out · <span className="figures">v2</span></span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Apartment 7, move-out</span>
            <Badge variant="progress">in progress</Badge>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="figures text-sm font-medium">
              {done} of {TASKS.length} tasks done
            </span>
            <div className="relative h-2 w-full overflow-hidden rounded-xs bg-track">
              <div className="run-fill h-full w-3/5 bg-status-progress-foreground" />
              <span className="scale-ticks absolute inset-0 [--segments:5]" />
            </div>
          </div>
        </div>
        <ul className="divide-y divide-border">
          {TASKS.map((t, i) => (
            <li
              key={t.name}
              className={cn("flex items-center justify-between gap-3 px-5 py-2.5 text-sm", t.done && TICK_DELAY[i])}
            >
              <span className={t.done ? "run-dim text-muted-foreground" : undefined}>{t.name}</span>
              {t.done ? (
                // «to do» і «done» в одній клітинці сітки: «to do» зникає, коли «done» з'являється.
                <span className="grid justify-items-end [&>*]:col-start-1 [&>*]:row-start-1">
                  <Badge variant="muted" className="run-untick opacity-0">
                    to do
                  </Badge>
                  <Badge variant="done" className="run-tick">
                    <Icon name="check" className="size-3" />
                    done
                  </Badge>
                </span>
              ) : (
                <Badge variant="muted">to do</Badge>
              )}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
