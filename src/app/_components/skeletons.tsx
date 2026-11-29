import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { TASK_ACTION_CELL, TASK_NAME_CELL, TASK_ROW, TASK_STATUS_CELL, TaskSection } from "../runs/[id]/task-section";
import { AppShell, Card, DimensionLine, Icon, PageHeader } from "./ui";

// Скелетони лише на місці даних з бази. Заголовки, підписи, кнопки й навігація — справжні й показуються одразу.

function Bar({ className }: { className: string }) {
  return <span className={`skeleton block ${className}`} />;
}

function TableRows({ rows, cols }: { rows: number; cols: string[] }) {
  return (
    <div className="divide-y divide-border">
      <div className="flex gap-6 px-5 py-3">
        {cols.map((w, i) => (
          <Bar key={i} className={`h-3 ${w}`} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-6 px-5 py-3.5">
          {cols.map((w, i) => (
            <Bar key={i} className={`h-4 ${w}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function RunsListSkeleton() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Runs" }]} busy>
      <PageHeader
        title="Runs"
        description={<Bar className="mt-1 h-3.5 w-40" />}
        actions={
          <Link href="/templates" className={buttonVariants()}>
            <Icon name="plus" />
            Launch a template
          </Link>
        }
      />
      <Card>
        <TableRows rows={4} cols={["w-48", "w-32", "w-40", "w-20", "w-32", "w-20"]} />
      </Card>
    </AppShell>
  );
}

/** Рядок тексту: висота як у справжнього рядка `text-sm` (20px), смуга всередині — щоб нічого не стрибало. */
function Line({ className, height = "h-5" }: { className: string; height?: string }) {
  return (
    <span className={`flex items-center ${height}`}>
      <Bar className={className} />
    </span>
  );
}

/**
 * Сторінка рану: та сама розкладка, що й готова (`runs/[id]/page.tsx`) — справжні `TaskSection` з тими самими
 * заголовками колонок і класами клітинок, тож колонки, висота рядків і секцій збігаються, і після завантаження нічого
 * не зсувається. Смуги — лише там, де будуть дані: назва, метадані, прогрес, задачі.
 */
export function RunDetailSkeleton() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Runs", href: "/" }, { label: "…" }]} busy>
      {/* Як PageHeader: назва, метадані й розмірна лінія під ними. */}
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <Line height="h-[1.8rem]" className="h-6 w-72 max-w-full" />
          <div className="mt-1">
            <Line className="h-3.5 w-[28rem] max-w-full" />
          </div>
        </div>
        <DimensionLine />
      </div>
      {/* Від xl — дві колонки, як у менеджера рану й адміна (права — «Parse a document»). Вміст правої колонки — лише
          обрис картки: хто блоку не бачить, після завантаження отримає одну колонку. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card className="flex flex-col gap-2 p-4">
            <div className="flex flex-col gap-1.5">
              <Line className="h-3.5 w-24" />
              <Bar className="h-2 w-full rounded-xs" />
              <Line className="h-3.5 w-28" />
            </div>
            <p className="text-sm text-muted-foreground">
              The run completes when every required task is done; optional tasks don&apos;t block it.
            </p>
          </Card>
          {[3, 2].map((rows, s) => (
            <TaskSection
              key={s}
              sectionKey={`skeleton-${s}`}
              name={<Line className="h-3.5 w-32" />}
              secondColumn="Assignee"
              aside={<Line className="h-3.5 w-20" />}
            >
              {Array.from({ length: rows }).map((_, r) => (
                <TableRow key={r} className={TASK_ROW}>
                  <TableCell className={TASK_NAME_CELL}>
                    <Line className={`h-3.5 ${r % 2 ? "w-36" : "w-44"}`} />
                    {/* Виконавець під назвою — як у готової сторінки, де колонки Assignee немає (вузька картка). */}
                    <div className="mt-0.5 @2xl:hidden">
                      <Line className="h-3 w-40" />
                    </div>
                  </TableCell>
                  <TableCell className="hidden @2xl:table-cell">
                    <Line className="h-3.5 w-36" />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Bar className="h-5 w-16 rounded-sm" />
                  </TableCell>
                  <TableCell className={TASK_STATUS_CELL}>
                    <Bar className="h-5 w-12 rounded-sm" />
                  </TableCell>
                  <TableCell className={TASK_ACTION_CELL}>
                    {/* Обрис кнопки «Mark as done» (outline), а не суцільна плашка — щоб не важила більше за дані. */}
                    <span className="ml-auto flex h-8 w-[8.5rem] items-center justify-center rounded-md border border-border">
                      <Bar className="h-3 w-20" />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TaskSection>
          ))}
        </div>
        <Card aria-hidden="true" className="hidden xl:block">
          <div className="border-b border-border px-5 py-3">
            <Line className="h-3.5 w-32" />
          </div>
          <div className="flex flex-col gap-2 p-5">
            <Line className="h-3.5 w-full" />
            <Line className="h-3.5 w-3/4" />
            <div className="mt-3 h-40 rounded-md border border-border" />
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export function TemplatesSkeleton() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Runs", href: "/" }, { label: "Launch a template" }]} busy>
      <PageHeader title="Launch a template" description="Choose the process to start for a case." />
      <Card>
        <TableRows rows={2} cols={["w-48", "w-16", "w-20", "w-16"]} />
      </Card>
    </AppShell>
  );
}

/**
 * Розділ «Templates» (список, сторінка шаблону, редактор, версії): назва сторінки відома лише після завантаження, тому
 * на її місці — смуга; крихта «Templates» і розмірна лінія — справжні. Без цього під час переходу показувався б
 * скелетон «Runs» з кореневого loading.tsx.
 */
export function TemplateAreaSkeleton() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Templates", href: "/templates" }, { label: "…" }]} busy>
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <Line height="h-[1.8rem]" className="h-6 w-64 max-w-full" />
          <div className="mt-1">
            <Line className="h-3.5 w-80 max-w-full" />
          </div>
        </div>
        <DimensionLine />
      </div>
      <Card>
        <TableRows rows={3} cols={["w-48", "w-16", "w-24", "w-32"]} />
      </Card>
    </AppShell>
  );
}
