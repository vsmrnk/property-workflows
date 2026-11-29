import type { ReactNode } from "react";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card } from "../../_components/ui";

/**
 * Рядок задачі на вузькому екрані (< sm) — не таблиця, а блок: назва на всю ширину, під нею статус і «Mark as done»
 * праворуч. Колонки фіксованої ширини (Status, дія) інакше з'їдали дві третини ширини телефона й обрізали назву.
 * Клітинки ті самі (без дублювання), змінюється лише відображення.
 */
export const TASK_ROW = "max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-2 max-sm:px-5 max-sm:py-3";
export const TASK_NAME_CELL = "whitespace-normal break-words pl-5 max-sm:min-w-0 max-sm:basis-full max-sm:p-0";
export const TASK_STATUS_CELL = "max-sm:p-0";
export const TASK_ACTION_CELL = "overflow-visible pr-5 text-right max-sm:ml-auto max-sm:p-0";

/**
 * Секція рану — картка з назвою секції й таблицею задач. Спільна для сторінки рану менеджера/адміністратора і
 * сторінки рану вендора (impl-vendor-access, U3): відрізняються лише друга колонка («Assignee» чи «Section»), прогрес
 * секції праворуч у шапці (вендору — без нього) і рядки задач.
 */
export function TaskSection({
  sectionKey,
  name,
  aside,
  secondColumn,
  children,
}: {
  sectionKey: string | number;
  name: ReactNode;
  aside?: ReactNode;
  secondColumn: "Assignee" | "Section";
  children: ReactNode;
}) {
  return (
    <Card className="@container overflow-visible">
      <section aria-labelledby={`section-${sectionKey}`}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 id={`section-${sectionKey}`} className="text-sm font-semibold">
            {name}
          </h2>
          {aside}
        </div>
        <Table className="table-fixed" containerClassName="overflow-visible">
          <TableHeader className="max-sm:sr-only">
            <TableRow>
              <TableHead className="pl-5">Task</TableHead>
              <TableHead className="hidden w-1/4 @2xl:table-cell">{secondColumn}</TableHead>
              <TableHead className="hidden w-28 sm:table-cell">Type</TableHead>
              <TableHead className="w-24">Status</TableHead>
              <TableHead className="w-40 pr-5 text-right">
                <span className="sr-only">Action</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{children}</TableBody>
        </Table>
      </section>
    </Card>
  );
}
