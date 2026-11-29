"use client";

import { useActionState, type ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, RequirementTag } from "../../_components/ui";
import { launchRun, type LaunchState } from "../actions";
import { taskSummary } from "@/lib/templates/format";
import { AssigneeSelect } from "./assignee-select";

type Task = { id: string; name: string; required: boolean };
type Section = { id: string; name: string; tasks: Task[] };
type Person = { id: string; email: string };

export function LaunchForm({
  templateId,
  sections,
  people,
  meId,
}: {
  templateId: string;
  sections: Section[];
  people: Person[];
  meId: string;
}) {
  const [state, formAction, pending] = useActionState<LaunchState, FormData>(launchRun, {});
  const others = people.filter((p) => p.id !== meId);

  const allTasks = sections.flatMap((section) => section.tasks);

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-8">
      <input type="hidden" name="templateId" value={templateId} />

      {/* Два кроки однаковою розкладкою: ліворуч назва кроку й пояснення, праворуч поля (від lg; вужче — одне під одним). */}
      <section aria-labelledby="step-case" className={STEP}>
        <StepIntro n={1} id="step-case" title="Case">
          The property or request this run is for. You become its run manager.
        </StepIntro>
        <Card className="p-5">
          <div className="flex max-w-xl flex-col gap-1.5">
            <Label htmlFor="caseName">Case name</Label>
            <Input
              id="caseName"
              name="caseName"
              autoComplete="off"
              defaultValue={state.caseName ?? ""}
              placeholder="Apartment 12, move-in"
              aria-describedby={state.error ? "caseName-help launch-error" : "caseName-help"}
              aria-invalid={state.error ? true : undefined}
              data-testid="case-name"
            />
            <p id="caseName-help" className="text-sm text-muted-foreground">
              Up to 100 characters.
            </p>
          </div>
          {state.error ? (
            <Alert variant="destructive" id="launch-error" className="mt-3 max-w-xl" data-testid="launch-error">
              <AlertDescription className="text-destructive">{state.error}</AlertDescription>
            </Alert>
          ) : null}
        </Card>
      </section>

      <section aria-labelledby="step-assignees" className={STEP}>
        <StepIntro n={2} id="step-assignees" title="Assignees">
          Tasks you don&apos;t assign stay with you.
          <span className="mt-2 block tabular-nums">{taskSummary(allTasks.length, allTasks.filter((t) => t.required).length)}</span>
        </StepIntro>
        <div className="flex min-w-0 flex-col gap-4">
          {sections.map((section) => (
            <Card key={section.id} className="@container">
              <fieldset>
                <legend className="sr-only">{section.name}</legend>
                <div aria-hidden="true" className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
                  <span className="text-sm font-semibold">{section.name}</span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {taskSummary(section.tasks.length, section.tasks.filter((t) => t.required).length)}
                  </span>
                </div>
                <Table className="table-fixed">
                  <TableHeader className="max-sm:sr-only">
                    <TableRow>
                      <TableHead className="pl-5">Task</TableHead>
                      <TableHead className="hidden w-28 @lg:table-cell">Type</TableHead>
                      <TableHead className="w-56 pr-5 @xl:w-72">Assignee</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {section.tasks.map((task) => (
                      <TableRow key={task.id}>
                        <TableCell className="pl-5">
                          <span id={`task-label-${task.id}`}>{task.name}</span>
                        </TableCell>
                        <TableCell className="hidden @lg:table-cell">
                          <RequirementTag required={task.required} />
                        </TableCell>
                        <TableCell className="pr-5">
                          <AssigneeSelect
                            id={`assignee-${task.id}`}
                            name={`assignee:${task.id}`}
                            labelId={`task-label-${task.id}`}
                            options={others.map((p) => ({ id: p.id, email: p.email }))}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </fieldset>
            </Card>
          ))}
        </div>
      </section>

      {/* Панель дій прижата до низу вікна: на короткій сторінці — унизу, на довгій — липне під час прокрутки. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-auto -mb-6 flex justify-end gap-2 border-t border-border bg-background px-4 py-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link href="/runs/new" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
        <Button type="submit" disabled={pending}>
          {pending ? "Launching…" : "Launch run"}
        </Button>
      </div>
    </form>
  );
}

const STEP = "grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8";

/** Назва кроку форми з номером і поясненням (номер — лише візуально; для читачів екрана досить заголовка). */
function StepIntro({ n, id, title, children }: { n: number; id: string; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 lg:pt-1">
      <span
        aria-hidden="true"
        className="grid size-6 shrink-0 place-items-center rounded-full border border-border bg-card text-xs font-semibold text-muted-foreground tabular-nums"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={id} className="text-base font-semibold leading-6">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}
