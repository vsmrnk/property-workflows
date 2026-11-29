import { Badge } from "@/components/ui/badge";
import { Icon } from "../_components/ui";

// Вигаданий ран для сторінки входу: показує, що робить застосунок, і не є даними жодного рану (AC-DSYS-03).
// Тому — без data-testid і без role="progressbar", прихований від допоміжних технологій і підписаний «Example run».
const TASKS = [
  { name: "Hand over the keys", done: true },
  { name: "Record the meter readings", done: true },
  { name: "Check the inventory list", done: true },
  { name: "Sign the move-in report", done: false },
  { name: "Send the welcome letter", done: false },
];

export function RunExample() {
  const done = TASKS.filter((t) => t.done).length;
  return (
    <figure aria-hidden="true" className="flex w-full max-w-md flex-col gap-3 select-none">
      <div className="rounded-card border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-5">
          <span className="text-sm text-muted-foreground">Tenant move-in · v3</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Apartment 12, move-in</span>
            <Badge variant="progress">in progress</Badge>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium tabular-nums">
              {done} of {TASKS.length} tasks done
            </span>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-track">
              <div className="h-full w-3/5 rounded-full bg-status-progress-foreground" />
            </div>
          </div>
        </div>
        <ul className="divide-y divide-border">
          {TASKS.map((t) => (
            <li key={t.name} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
              <span className={t.done ? "text-muted-foreground" : undefined}>{t.name}</span>
              <Badge variant={t.done ? "done" : "muted"}>
                {t.done ? <Icon name="check" className="size-3" /> : null}
                {t.done ? "done" : "to do"}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="text-sm text-muted-foreground">Example run. Your runs appear after you sign in.</figcaption>
    </figure>
  );
}
