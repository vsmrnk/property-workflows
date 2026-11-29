"use client";

import { useActionState, useState } from "react";
import { CONFIRM_NOTICE } from "@/lib/runs/progress";
import { Button } from "@/components/ui/button";
import { Icon } from "../../_components/ui";
import { markTaskDone, type MarkState } from "./actions";

/** На телефоні кнопка в рядку задачі — під палець (44px), на ширшому екрані — компактна `sm`. */
const TOUCH = "max-sm:h-11 max-sm:px-4";

/**
 * «Mark as done». Для останньої обов'язкової задачі рану (confirm) спершу питаємо підтвердження з назвою задачі
 * й «This cannot be undone»; «Cancel» нічого не надсилає — задача лишається «to do» (AC-TASK-04, AC-TASK-16).
 */
export function MarkDoneButton({
  runId,
  taskId,
  taskName,
  confirm = false,
}: {
  runId: string;
  taskId: string;
  taskName: string;
  confirm?: boolean;
}) {
  const [state, formAction, pending] = useActionState<MarkState>(markTaskDone.bind(null, runId, taskId), {});
  const [asking, setAsking] = useState(false);
  const markLabel = pending ? "Saving…" : "Mark as done";

  return (
    <form action={formAction} className="relative inline-flex flex-col items-end gap-2">
      {confirm && !asking ? (
        <Button type="button" variant="outline" size="sm" className={TOUCH} onClick={() => setAsking(true)} aria-label={`Mark “${taskName}” as done`}>
          <Icon name="check" />
          Mark as done
        </Button>
      ) : null}

      {confirm && asking ? (
        <div
          role="alertdialog"
          aria-labelledby={`confirm-${taskId}`}
          aria-describedby={`confirm-${taskId}-notice`}
          className="absolute top-full right-0 z-20 mt-2 flex w-80 flex-col gap-3 whitespace-normal rounded-lg border border-border bg-popover p-4 text-left text-sm text-popover-foreground shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95"
          data-testid="confirm-last-required"
        >
          <p id={`confirm-${taskId}`} className="font-semibold">
            Mark “{taskName}” as done?
          </p>
          <p id={`confirm-${taskId}-notice`} className="text-muted-foreground">
            This is the last required task: the run will be completed. {CONFIRM_NOTICE}.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setAsking(false)} autoFocus>
              Cancel
            </Button>
            <Button type="submit" variant="warning" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Confirm"}
            </Button>
          </div>
        </div>
      ) : null}

      {!confirm ? (
        <Button type="submit" variant="outline" size="sm" className={TOUCH} disabled={pending} aria-label={`Mark “${taskName}” as done`}>
          <Icon name="check" />
          {markLabel}
        </Button>
      ) : null}

      {state.error ? (
        <p role="alert" className="max-w-64 text-right text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
