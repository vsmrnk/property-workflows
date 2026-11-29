import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Icon } from "../_components/ui";

// Вигаданий ран для сторінки входу: показує, що робить застосунок, і не є даними жодного рану (AC-DSYS-03).
// Назви навмисно не збігаються з жодним шаблоном, секцією, задачею чи раном сида (AC-EDITOR-09 шукає їх на сторінці).
// Тому — без data-testid і без role="progressbar", прихований від допоміжних технологій (aria-hidden) і без фокусу.
// Це поле креслення на аркуші входу: заголовок рану, смуга прогресу й дві секції задач на всю висоту аркуша.
// Один раз при відкритті ран «відбувається»: смуга заповнюється, а виконані задачі по черзі отримують «done»
// (класи run-* у globals.css; за prefers-reduced-motion: reduce — одразу кінцевий стан).
// Затримки галочок узгоджені із заповненням смуги (0.45 с → 1.35 с).
const TICK_DELAY = ["[--run-delay:550ms]", "[--run-delay:850ms]", "[--run-delay:1150ms]"];

const SECTIONS = [
  {
    name: "Walkthrough",
    tasks: [
      { name: "Agree on the final walkthrough", done: true },
      { name: "Collect all key sets", done: true },
      { name: "Photograph the rooms", done: true },
    ],
  },
  {
    name: "Settlement",
    tasks: [
      { name: "Settle the deposit", done: false },
      { name: "Update the listing", done: false },
      { name: "Archive the documents", done: false },
    ],
  },
];

const ALL = SECTIONS.flatMap((s) => s.tasks);
// Затримка галочки — за порядком серед виконаних задач.
const DELAY = new Map(ALL.filter((t) => t.done).map((t, i) => [t.name, TICK_DELAY[i]]));

export function RunExample() {
  const done = ALL.filter((t) => t.done).length;
  return (
    <figure aria-hidden="true" className="flex w-full flex-col select-none">
      <div className="flex flex-col gap-3 px-8 pt-8 pb-7">
        <span className="text-sm text-muted-foreground">
          Tenant move-out · <span className="figures">v2</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-title font-semibold font-stretch-semi-condensed">Apartment 7, move-out</span>
          <Badge variant="progress">in progress</Badge>
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          <span className="figures text-sm font-medium">
            {done} of {ALL.length} tasks done
          </span>
          <div className="relative h-2 w-full overflow-hidden rounded-xs bg-track">
            <div className="run-fill h-full w-1/2 bg-status-progress-foreground" />
            <span className="scale-ticks absolute inset-0 [--segments:6]" />
          </div>
        </div>
      </div>
        {SECTIONS.map((section) => (
          <div key={section.name}>
            <div className="border-y border-border bg-muted px-8 py-2 text-sm font-semibold">{section.name}</div>
            <ul className="divide-y divide-border">
              {section.tasks.map((t) => {
                const delay = DELAY.get(t.name);
                return (
                  <li key={t.name} className={cn("flex items-center justify-between gap-3 px-8 py-3 text-sm", delay)}>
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
                );
              })}
            </ul>
          </div>
        ))}
    </figure>
  );
}
