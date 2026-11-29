import { notFound, redirect } from "next/navigation";
import { isVendor } from "@/lib/auth/require-role";
import { emailOf, loadPeople } from "@/lib/runs/people";
import { canMarkDone, countProgress, groupBySection, needsConfirmation, progressOf } from "@/lib/runs/progress";
import { createClient } from "@/lib/supabase/server";
import { runVersionLabel } from "@/lib/templates/format";
import { cn } from "@/lib/utils";
import { TableCell, TableRow } from "@/components/ui/table";
import { AppShell, Card, Icon, PageHeader, ProgressBar, RequirementTag, RunStatusBadge, TaskStatusBadge } from "../../_components/ui";
import { MarkDoneButton } from "./mark-done-button";
import { runDocuments } from "./saved-documents";
import { TASK_ACTION_CELL, TASK_NAME_CELL, TASK_ROW, TASK_STATUS_CELL, TaskSection } from "./task-section";
import { vendorRun } from "./vendor-run";

// Сторінка рану: прогрес «N of M done» (AC-TASK-05), статус кожної задачі (AC-TASK-08), «Mark as done» лише для
// виконавця, менеджера рану чи адміністратора (AC-TASK-01, 02, 07). Ран, якого RLS не віддає (AC-TASK-06), —
// notFound() — «Run not found» (AC-TASK-10, рішення PM: solomchaak/property-workflows-spec#4).
export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { id } = await params;
  // Вендор бачить лише свої задачі через функції вендора (AC-VENDOR-04…06; impl-vendor-access, U3). Роль — з profiles.
  const { data: viewerProfile } = await supabase.from("profiles").select("email, role").eq("id", claims.sub).maybeSingle();
  if (isVendor(viewerProfile?.role)) {
    return vendorRun({ supabase, runId: id, email: viewerProfile?.email ?? claims.email ?? "—" });
  }

  const { data: run } = await supabase
    .from("runs")
    .select("id, case_name, status, manager_id, created_at, template_version, template_name")
    .eq("id", id)
    .maybeSingle();
  if (!run) notFound();

  const me = viewerProfile;
  const [{ data: tasks }, people] = await Promise.all([
    supabase
      .from("run_tasks")
      .select("id, section_name, section_position, name, required, position, assignee_id, status")
      .eq("run_id", id)
      .order("section_position")
      .order("position"),
    loadPeople(supabase),
  ]);
  const documents = await runDocuments({ supabase, runId: id, people });
  const viewer = { id: claims.sub, role: me?.role ?? null };
  const allTasks = tasks ?? [];
  const { done, total } = countProgress(allTasks);

  const sections = groupBySection(allTasks);

  const launched = new Date(run.created_at).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Kyiv",
  });

  const manager = emailOf(people, run.manager_id);

  return (
    <AppShell
      email={me?.email ?? claims.email ?? "—"}
      role={viewer.role}
      crumbs={[{ label: "Runs", href: "/" }, { label: run.case_name }]}
    >
      <PageHeader
        title={run.case_name}
        titleTestId="case-name"
        badge={<RunStatusBadge status={run.status} />}
        description={
          // Шаблон, версія, менеджер і дата — один рядок метаданих під назвою, а не три картки-заповнювачі.
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{run.template_name}</span>
            <span aria-hidden="true">·</span>
            <span className="figures" data-testid="run-template-version">{runVersionLabel(run.template_version)}</span>
            <span aria-hidden="true">·</span>
            <span className="min-w-0 truncate">
              Run manager <span className="text-foreground">{manager}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Launched <span className="figures">{launched}</span></span>
          </span>
        }
      />

      {/* Від xl «Parse a document» і «Saved values» — у правій колонці, що лишається на екрані під час прокручування
          задач (sticky під хедером, довгий вміст гортається всередині). Хто блоку не бачить (AC-DOCAI-14/15) —
          одна колонка. */}
      <div
        className={cn(
          "grid items-start gap-6",
          documents && "xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]",
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="flex flex-col gap-2 p-4">
            <ProgressBar
              status={run.status}
              done={done}
              total={total}
              label={progressOf(allTasks)}
              required={countProgress(allTasks.filter((t) => t.required))}
            />
            <p className="text-sm text-muted-foreground">
              The run completes when every required task is done; optional tasks don&apos;t block it.
            </p>
          </Card>

          {sections.map((section) => (
            <TaskSection
              key={section.key}
              sectionKey={section.key}
              name={section.name}
              secondColumn="Assignee"
              aside={<span className="figures text-sm text-muted-foreground">{progressOf(section.tasks)}</span>}
            >
              {section.tasks.map((task) => (
                <TableRow key={task.id} data-testid="run-task" className={TASK_ROW}>
                  <TableCell className={TASK_NAME_CELL}>
                    <span className={cn("font-medium", task.status === "done" && "text-muted-foreground line-through decoration-1")}>
                      {task.name}
                    </span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground @2xl:hidden">
                      <Icon name="user" className="size-3.5 shrink-0" />
                      <span className="truncate">{emailOf(people, task.assignee_id)}</span>
                    </span>
                  </TableCell>
                  <TableCell className="hidden truncate text-muted-foreground @2xl:table-cell">
                    <span data-testid="task-assignee">{emailOf(people, task.assignee_id)}</span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <RequirementTag required={task.required} />
                  </TableCell>
                  <TableCell className={TASK_STATUS_CELL}>
                    <TaskStatusBadge status={task.status} />
                  </TableCell>
                  <TableCell className={TASK_ACTION_CELL}>
                    {canMarkDone(task, run, viewer) ? (
                      <MarkDoneButton
                        runId={run.id}
                        taskId={task.id}
                        taskName={task.name}
                        confirm={needsConfirmation(task, allTasks)}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TaskSection>
          ))}
        </div>

        {documents ? (
          <div className="flex min-w-0 flex-col gap-6 xl:sticky xl:top-20 xl:max-h-[calc(100svh-6.5rem)] xl:overflow-y-auto">
            {documents}
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
