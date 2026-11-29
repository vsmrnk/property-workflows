"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
  type Active,
  type CollisionDetection,
  type Modifier,
  type Over,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowRight, CircleAlert, CircleCheck, CornerDownLeft, Ellipsis, GripVertical, Plus, Trash2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CONFIRM_NOTICE } from "@/lib/runs/progress";
import { ALL_CHANGES_KEPT, CHANGE_NOT_KEPT, taskSummary } from "@/lib/templates/format";
import { cn } from "@/lib/utils";
import {
  addSection,
  addTask,
  moveTaskToSection,
  removeSection,
  removeTask,
  renameSection,
  renameTask,
  renameTemplate,
  reorderSections,
  reorderTasks,
  setTaskRequired,
} from "./actions";
import { InlineName } from "./inline-name";
import { KeepContext, useKeep, type Keep } from "./keep";

type Section = { id: string; name: string };
type Task = { id: string; section_id: string; name: string; required: boolean };
type Model = { sections: Section[]; tasks: Task[] };
type Change =
  | { kind: "remove-section"; id: string }
  | { kind: "remove-task"; id: string }
  | { kind: "sections"; ids: string[] }
  | { kind: "tasks"; sectionId: string; ids: string[] }
  | { kind: "required"; id: string; required: boolean }
  | { kind: "place-task"; id: string; sectionId: string; ids: string[] };

const byIds = <T extends { id: string }>(rows: T[], ids: string[]) =>
  ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is T => r !== undefined);

// Оптимістична зміна: рядок зникає, переїжджає чи перемикається одразу, сервер підтверджує оновленою сторінкою.
function apply(model: Model, change: Change): Model {
  switch (change.kind) {
    case "remove-section":
      return {
        sections: model.sections.filter((s) => s.id !== change.id),
        tasks: model.tasks.filter((t) => t.section_id !== change.id),
      };
    case "remove-task":
      return { ...model, tasks: model.tasks.filter((t) => t.id !== change.id) };
    case "sections":
      return { ...model, sections: byIds(model.sections, change.ids) };
    case "tasks":
      return {
        ...model,
        tasks: [...model.tasks.filter((t) => t.section_id !== change.sectionId), ...byIds(model.tasks, change.ids)],
      };
    case "required":
      return { ...model, tasks: model.tasks.map((t) => (t.id === change.id ? { ...t, required: change.required } : t)) };
    case "place-task": {
      const tasks = model.tasks.map((t) => (t.id === change.id ? { ...t, section_id: change.sectionId } : t));
      return apply({ ...model, tasks }, { kind: "tasks", sectionId: change.sectionId, ids: change.ids });
    }
  }
}

/**
 * Робоча копія шаблону (design.md impl-template-versions, U3): секції й задачі перетягують за ручку, прибирають кнопкою з підтвердженням на місці, додають рядком унизу. Кожна дія одразу
 * пишеться в робочу копію (автозбереження, AC-EDITOR-01).
 */
export function Editor({ templateId, name, sections, tasks }: { templateId: string; name: string } & Model) {
  const [model, change] = useOptimistic<Model, Change>({ sections, tasks }, apply);
  const [, startTransition] = useTransition();
  // Рядки, що були на сторінці від початку, не анімуємо; нові (додані після) — плавно з'являються.
  const [initial] = useState(() => new Set([...sections, ...tasks].map((r) => r.id)));
  // Стан змін в одному місці редактора (AC-EDITOR-25): чи є незбережена зміна. Успіх запису знімає попередження,
  // лише якщо запис почався після останньої невдачі: паралельний успіх не ховає невдалу зміну.
  const [notKept, setNotKept] = useState(false);
  const failures = useRef(0);
  const keep = useCallback<Keep>(async (write) => {
    const failuresAtStart = failures.current;
    try {
      await write();
      if (failures.current === failuresAtStart) setNotKept(false);
    } catch (error) {
      failures.current += 1;
      setNotKept(true);
      throw error;
    }
  }, []);
  const run = (c: Change, action: () => Promise<void>) =>
    startTransition(async () => {
      change(c);
      try {
        await keep(action);
      } catch {
        // Оптимістична зміна відкочується разом із переходом; стан «not kept» уже показано.
      }
    });
  // Під час перетягування задачі — чернетка розкладки: задача вже стоїть у секції під курсором, сусіди розсуваються,
  // а в робочу копію пишемо лише після відпускання (AC-EDITOR-28: перенесення в іншу секцію).
  const [preview, setPreview] = useState<Model | null>(null);
  const [dragged, setDragged] = useState<Task | null>(null);
  const view = preview ?? model;
  const sectionIds = view.sections.map((s) => s.id);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const idsOf = (m: Model, sectionId: string) => m.tasks.filter((t) => t.section_id === sectionId).map((t) => t.id);

  const reorderSectionList = (ids: string[]) => run({ kind: "sections", ids }, () => reorderSections(templateId, ids));
  const reorder = (sectionId: string, ids: string[]) =>
    run({ kind: "tasks", sectionId, ids }, () => reorderTasks(templateId, sectionId, ids));
  const place = (taskId: string, sectionId: string, ids: string[]) =>
    run({ kind: "place-task", id: taskId, sectionId, ids }, async () => {
      await moveTaskToSection(templateId, taskId, sectionId);
      // moveTaskToSection ставить задачу останньою; інше місце в секції — окремим записом порядку.
      if (ids.at(-1) !== taskId) await reorderTasks(templateId, sectionId, ids);
    });
  // «Move to» з меню рядка — останньою в обраній секції (AC-EDITOR-28), як і дія сервера.
  const moveTaskTo = (task: Task, sectionId: string) => place(task.id, sectionId, [...idsOf(model, sectionId), task.id]);
  // Alt+↑/↓ з клавіатури: усередині секції — на сусіднє місце; з першого чи останнього — у сусідню секцію.
  const moveTaskByKey = (task: Task, dir: -1 | 1) => {
    const ids = idsOf(model, task.section_id);
    const i = ids.indexOf(task.id);
    if (i + dir >= 0 && i + dir < ids.length) return reorder(task.section_id, arrayMove(ids, i, i + dir));
    const target = model.sections[model.sections.findIndex((s) => s.id === task.section_id) + dir];
    if (!target) return;
    const targetIds = idsOf(model, target.id);
    place(task.id, target.id, dir < 0 ? [...targetIds, task.id] : [task.id, ...targetIds]);
  };

  const onDragOver = (active: Active, over: Over | null) => {
    const to = over?.data.current?.sectionId;
    if (active.data.current?.type !== "task" || !over || typeof to !== "string") return;
    setPreview((p) => {
      const current = p ?? model;
      const task = current.tasks.find((t) => t.id === active.id);
      if (!task || task.section_id === to) return p;
      const others = current.tasks.filter((t) => t.id !== task.id);
      const target = others.filter((t) => t.section_id === to);
      // Над задачею — стає перед нею або після (за серединою рядка); над порожнім місцем секції — останньою.
      let index = target.length;
      if (over.data.current?.type === "task") {
        const dragged = active.rect.current.translated;
        const below = dragged !== null && dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;
        index = target.findIndex((t) => t.id === over.id) + (below ? 1 : 0);
      }
      const anchor = target[index];
      const at = anchor ? others.indexOf(anchor) : target.length ? others.indexOf(target[target.length - 1]) + 1 : others.length;
      others.splice(at, 0, { ...task, section_id: to });
      return { ...current, tasks: others };
    });
  };

  const onDragEnd = (active: Active, over: Over | null) => {
    const draft = preview;
    setPreview(null);
    setDragged(null);
    const id = String(active.id);
    if (active.data.current?.type === "section") {
      if (!over || active.id === over.id) return;
      return reorderSectionList(arrayMove(sectionIds, sectionIds.indexOf(id), sectionIds.indexOf(String(over.id))));
    }
    const task = draft?.tasks.find((t) => t.id === id);
    if (!draft || !task) return;
    let ids = idsOf(draft, task.section_id);
    if (over && over.id !== active.id && ids.includes(String(over.id))) {
      ids = arrayMove(ids, ids.indexOf(id), ids.indexOf(String(over.id)));
    }
    const from = model.tasks.find((t) => t.id === id)?.section_id;
    if (from !== task.section_id) return place(id, task.section_id, ids);
    if (ids.join() !== idsOf(model, task.section_id).join()) reorder(task.section_id, ids);
  };

  return (
    <KeepContext value={keep}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 max-sm:basis-full">
          <span className="shrink-0 text-sm text-muted-foreground">Template name</span>
          <InlineName
            key={name}
            action={renameTemplate.bind(null, templateId)}
            id={`template-${templateId}`}
            label="Template name"
            name={name}
            className="max-w-md font-semibold"
          />
        </div>
        {notKept ? (
          <p role="alert" data-testid="keep-status" className="flex items-center gap-1.5 text-sm font-medium text-destructive">
            <CircleAlert className="size-4" aria-hidden />
            {CHANGE_NOT_KEPT}
          </p>
        ) : (
          <p role="status" data-testid="keep-status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CircleCheck className="size-4" aria-hidden />
            {ALL_CHANGES_KEPT}
          </p>
        )}
      </div>
      {model.sections.length === 0 ? (
        <Card className="p-5 text-sm text-muted-foreground" data-testid="editor-empty">
          No sections yet. Add the first section below, then add tasks to it.
        </Card>
      ) : (
        <DndContext
          id={`editor-${templateId}`}
          sensors={sensors}
          // Типова інструкція dnd-kit про пробіл не наша: з клавіатури рядок переставляє Alt+↑/↓.
          accessibility={{
            screenReaderInstructions: {
              draggable:
                "Drag with the mouse, or focus the row and press Alt+ArrowUp or Alt+ArrowDown to move it. A task moves into the next section from the first or last place.",
            },
          }}
          collisionDetection={collide}
          // Секції змінюють висоту, коли задача переходить між ними: міряємо їх щоразу, а не лише на старті.
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          modifiers={[verticalOnly]}
          onDragStart={({ active }) => {
            if (active.data.current?.type !== "task") return;
            setDragged(model.tasks.find((t) => t.id === active.id) ?? null);
            setPreview(model);
          }}
          onDragOver={({ active, over }) => onDragOver(active, over)}
          onDragEnd={({ active, over }) => onDragEnd(active, over)}
          onDragCancel={() => {
            setPreview(null);
            setDragged(null);
          }}
        >
          <SortableContext items={sectionIds} strategy={verticalListSortingStrategy}>
            <div className="flex flex-col">
              {view.sections.map((section, si) => (
                <SectionBlock
                  key={section.id}
                  templateId={templateId}
                  section={section}
                  index={si}
                  count={view.sections.length}
                  onMove={(dir) => reorderSectionList(arrayMove(sectionIds, si, si + dir))}
                  tasks={view.tasks.filter((t) => t.section_id === section.id)}
                  onTaskMove={moveTaskByKey}
                  sections={view.sections}
                  onTaskMoveTo={moveTaskTo}
                  entering={!initial.has(section.id)}
                  isNew={(id) => !initial.has(id)}
                  run={run}
                />
              ))}
            </div>
          </SortableContext>
          {/* Рядок, що їде за курсором: копія поверх сторінки, а на місці задачі — тьмяне місце, куди вона ляже. */}
          <DragOverlay modifiers={[verticalOnly]}>{dragged ? <TaskGhost task={dragged} /> : null}</DragOverlay>
        </DndContext>
      )}
      <AddRow
        label="Section name"
        placeholder="Add a section…"
        button="Add section"
        onAdd={(fd) => keep(() => addSection(templateId, fd))}
      />
    </KeepContext>
  );
}

type Run = (c: Change, action: () => Promise<void>) => void;
type Move = (dir: -1 | 1) => void;

// Лише вертикальне перетягування: рядок їде за курсором уздовж списку, не вбік.
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/**
 * Куди лягає перетягуваний рядок. Секцію ставимо лише між секціями. Задачу — у секцію під курсором: серед її задач
 * найближча, а в порожній секції — сама секція; у проміжку між секціями — нікуди (задача лишається, де була).
 */
const collide: CollisionDetection = (args) => {
  const of = (type: string) => args.droppableContainers.filter((c) => c.data.current?.type === type);
  if (args.active.data.current?.type === "section") return closestCenter({ ...args, droppableContainers: of("section") });
  const [section] = pointerWithin({ ...args, droppableContainers: of("section") });
  if (!section) return [];
  const tasks = of("task").filter((c) => c.data.current?.sectionId === section.id);
  return tasks.length ? closestCenter({ ...args, droppableContainers: tasks }) : [section];
};

// Задача, що щойно перейшла в іншу секцію з клавіатури: її рядок монтується наново, і фокус треба повернути.
let crossFocus: { taskId: string; elementId: string | null } | null = null;

// Момент останнього переміщення з клавіатури: лише тоді рядки анімують зміну місця самі (перетягування анімує dnd-kit).
let keyboardMoveAt = -Infinity;

function useSortableRow(id: string, index: number, data: { type: "section" | "task"; sectionId: string }) {
  const s = useSortable({ id, data });
  const style: CSSProperties = { transform: CSS.Translate.toString(s.transform), transition: s.transition };
  const node = useRef<HTMLElement | null>(null);
  const top = useRef<number | null>(null);
  // FLIP: рядок, що змінив місце після Alt+↑/↓, плавно доїжджає зі старої позиції до нової (і сусід, з яким помінялися).
  const { setNodeRef } = s;
  const ref = useCallback(
    (el: HTMLElement | null) => {
      setNodeRef(el);
      node.current = el;
    },
    [setNodeRef],
  );
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    const prev = top.current;
    top.current = el.offsetTop;
    if (prev === null || prev === el.offsetTop || performance.now() - keyboardMoveAt > 500) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ transform: `translateY(${prev - el.offsetTop}px)` }, { transform: "none" }], {
      duration: 200,
      easing: "cubic-bezier(0.2, 0, 0, 1)",
    });
  }, [index]);
  return {
    setRowRef: ref,
    style,
    dragging: s.isDragging,
    handle: { ref: s.setActivatorNodeRef, ...s.attributes, ...s.listeners },
  };
}

// Чи є позиція i в списку довжини n.
const inRange = (i: number, n: number) => i >= 0 && i < n;

function removeSectionQuestion(name: string, taskCount: number) {
  if (!taskCount) return `Remove section “${name}”?`;
  return `Remove section “${name}” and its ${taskCount === 1 ? "task" : `${taskCount} tasks`}?`;
}

function TaskTableHead() {
  return (
    <div role="row" className={cn(TASK_GRID, "border-b border-border py-2 pr-3 pl-2 text-sm font-medium sm:pr-5")}>
      <span role="columnheader">
        <span className="sr-only">Reorder</span>
      </span>
      <span role="columnheader" className={NUMBER_COL}>
        #
      </span>
      <span role="columnheader">Task</span>
      <span role="columnheader" className="text-center">
        Required
      </span>
      <span role="columnheader">
        <span className="sr-only">Actions</span>
      </span>
    </div>
  );
}

function SectionBlock({
  templateId,
  section,
  index,
  count,
  onMove,
  tasks,
  onTaskMove,
  sections,
  onTaskMoveTo,
  entering,
  isNew,
  run,
}: {
  templateId: string;
  section: Section;
  index: number;
  count: number;
  onMove: Move;
  tasks: Task[];
  onTaskMove: (task: Task, dir: -1 | 1) => void;
  sections: Section[];
  onTaskMoveTo: (task: Task, sectionId: string) => void;
  entering: boolean;
  isNew: (id: string) => boolean;
  run: Run;
}) {
  const [leaving, setLeaving] = useState(false);
  const keep = useKeep();
  const { setRowRef, style, dragging, handle } = useSortableRow(section.id, index, { type: "section", sectionId: section.id });
  const required = tasks.filter((t) => t.required).length;
  const taskIds = tasks.map((t) => t.id);
  const remove = () => run({ kind: "remove-section", id: section.id }, () => removeSection(templateId, section.id));
  const moveKeys = useMoveKeys(index, (dir) => inRange(index + dir, count), onMove);

  return (
    <Collapse entering={entering} leaving={leaving} onGone={remove} className="pb-6">
      <div
        ref={setRowRef}
        style={style}
        className={cn("relative", dragging && "z-20 rounded-card shadow-float ring-1 ring-input")}
      >
        <Card className="overflow-visible">
          <section aria-label={section.name} data-testid="editor-section">
            <ConfirmRemove
              question={removeSectionQuestion(section.name, tasks.length)}
              onConfirm={() => setLeaving(true)}
              className="rounded-t-card border-b border-border px-5 py-3"
            >
              {(ask) => (
                <div
                  // Сам рядок теж у порядку Tab: на ньому Alt+↑/↓ переставляє секцію, не заходячи в поле назви.
                  tabIndex={0}
                  role="group"
                  aria-label={`Section ${index + 1}: ${section.name}`}
                  onKeyDown={moveKeys}
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  className="flex items-center gap-2 rounded-t-card border-b border-border py-3 pr-3 pl-2 outline-none sm:pr-5 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
                >
                  <DragHandle label={`Reorder section “${section.name}”`} {...handle} />
                  <span className="figures shrink-0 text-sm text-muted-foreground">Section {index + 1}</span>
                  <InlineName
                    key={section.name}
                    action={renameSection.bind(null, templateId, section.id)}
                    id={`section-${section.id}`}
                    label="Section name"
                    name={section.name}
                    className="max-w-md font-semibold"
                  />
                  <span className="figures hidden shrink-0 text-sm text-muted-foreground sm:inline">
                    {taskSummary(tasks.length, required)}
                  </span>
                  <RemoveButton subject={`section “${section.name}”`} onClick={ask} />
                </div>
              )}
            </ConfirmRemove>

            {tasks.length ? (
              <div role="table" aria-label={`Tasks of ${section.name}`}>
                <TaskTableHead />
                <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
                  {tasks.map((task, ti) => (
                    <TaskRow
                      key={task.id}
                      templateId={templateId}
                      task={task}
                      index={ti}
                      // Із першого місця вгору й з останнього вниз задача переходить у сусідню секцію, якщо вона є.
                      canMove={(dir) => inRange(ti + dir, tasks.length) || inRange(index + dir, count)}
                      crossesSection={(dir) => !inRange(ti + dir, tasks.length)}
                      onMove={(dir) => onTaskMove(task, dir)}
                      sections={sections}
                      onMoveTo={(sectionId) => onTaskMoveTo(task, sectionId)}
                      entering={isNew(task.id)}
                      run={run}
                    />
                  ))}
                </SortableContext>
              </div>
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">No tasks in this section yet.</p>
            )}

            <AddRow
              label={`New task in ${section.name}`}
              placeholder="Add a task…"
              button="Add task"
              withRequired
              className="rounded-b-card border-t border-border"
              onAdd={(fd) => keep(() => addTask(templateId, section.id, fd))}
            />
          </section>
        </Card>
      </div>
    </Collapse>
  );
}

// На телефоні без колонки «#» (порядок видно й так) і з вужчими службовими колонками (кнопка «Add task» — лише
// іконка), щоб назва задачі лишалась читабельною.
const TASK_GRID =
  "grid grid-cols-[1.75rem_minmax(0,1fr)_4rem_2rem] items-center gap-1.5 sm:grid-cols-[2rem_1.5rem_minmax(0,1fr)_5rem_6rem] sm:gap-2";
const NUMBER_COL = "max-sm:hidden";

/** Копія рядка задачі, що їде за курсором під час перетягування (лише вигляд, без дій). */
function TaskGhost({ task }: { task: Task }) {
  return (
    <div
      aria-hidden="true"
      className={cn(TASK_GRID, "cursor-grabbing rounded-md bg-popover py-1.5 pr-3 pl-2 shadow-float ring-1 ring-input sm:pr-5")}
    >
      <span className="grid size-7 place-items-center text-foreground">
        <GripVertical className="size-4" />
      </span>
      <span className={NUMBER_COL} />
      <span className="truncate text-sm leading-8">{task.name}</span>
      <span className="flex items-center justify-center">
        <Checkbox checked={task.required} tabIndex={-1} />
      </span>
      <span />
    </div>
  );
}

function TaskRow({
  templateId,
  task,
  index,
  canMove,
  crossesSection,
  onMove,
  sections,
  onMoveTo,
  entering,
  run,
}: {
  templateId: string;
  task: Task;
  index: number;
  canMove: (dir: -1 | 1) => boolean;
  crossesSection: (dir: -1 | 1) => boolean;
  onMove: Move;
  sections: Section[];
  onMoveTo: (sectionId: string) => void;
  entering: boolean;
  run: Run;
}) {
  const [leaving, setLeaving] = useState(false);
  const { setRowRef, style, dragging, handle } = useSortableRow(task.id, index, { type: "task", sectionId: task.section_id });
  const remove = () => run({ kind: "remove-task", id: task.id }, () => removeTask(templateId, task.id));
  const moveKeys = useMoveKeys(index, canMove, (dir) => {
    if (crossesSection(dir)) {
      const el = document.activeElement;
      crossFocus = { taskId: task.id, elementId: el instanceof HTMLElement && el.id ? el.id : null };
    }
    onMove(dir);
  });
  // Рядок, що перейшов у сусідню секцію з клавіатури, змонтовано наново: повертаємо фокус туди, де він був.
  useLayoutEffect(() => {
    if (crossFocus?.taskId !== task.id) return;
    const { elementId } = crossFocus;
    crossFocus = null;
    const el =
      (elementId && document.getElementById(elementId)) ||
      document.querySelector<HTMLElement>(`[data-task-id="${task.id}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "nearest" });
  }, [task.id]);
  return (
    <Collapse entering={entering} leaving={leaving} onGone={remove}>
      <div
        ref={setRowRef}
        style={style}
        role="row"
        data-testid="editor-task"
        data-task-id={task.id}
        // Сам рядок теж у порядку Tab: на ньому Alt+↑/↓ переставляє задачу, не заходячи в поле назви.
        tabIndex={0}
        onKeyDown={moveKeys}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        className={cn(
          "relative border-b border-border bg-card transition-colors last:border-b-0 hover:bg-muted/40 outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
          // Місце, куди ляже задача: сам рядок їде за курсором копією (DragOverlay).
          dragging && "bg-muted hover:bg-muted *:opacity-30",
        )}
      >
        <ConfirmRemove
          question={`Remove task “${task.name}”?`}
          onConfirm={() => setLeaving(true)}
          className="px-5 py-2"
        >
          {(ask) => (
            <div className={cn(TASK_GRID, "py-1.5 pr-3 pl-2 sm:pr-5")}>
              <span role="cell">
                <DragHandle label={`Reorder task “${task.name}”`} {...handle} />
              </span>
              <span role="cell" className={cn(NUMBER_COL, "figures text-sm text-muted-foreground")}>
                {index + 1}
              </span>
              <span role="cell" className="min-w-0">
                <InlineName
                  key={task.name}
                  action={renameTask.bind(null, templateId, task.id)}
                  id={`task-${task.id}`}
                  label="Task name"
                  name={task.name}
                  className="-ml-2"
                />
              </span>
              <span role="cell" className="flex items-center justify-center">
                <Checkbox
                  checked={task.required}
                  aria-label={`Required: ${task.name}`}
                  data-testid="task-requirement"
                  onCheckedChange={(required) =>
                    run({ kind: "required", id: task.id, required }, () =>
                      setTaskRequired(templateId, task.id, required),
                    )
                  }
                />
              </span>
              <span role="cell" className="flex justify-end">
                <TaskMenu task={task} sections={sections} onMoveTo={onMoveTo} onRemove={ask} />
              </span>
            </div>
          )}
        </ConfirmRemove>
      </div>
    </Collapse>
  );
}

/** Плавна поява (новий рядок) і згортання (прибраний рядок); після згортання — onGone. */
function Collapse({
  entering,
  leaving,
  onGone,
  className,
  children,
}: {
  entering: boolean;
  leaving: boolean;
  onGone: () => void;
  className?: string;
  children: ReactNode;
}) {
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (!leaving) return;
    // Тривалість — як у transition нижче; з prefers-reduced-motion згортання миттєве, а пауза ледь помітна.
    const t = setTimeout(() => gone.current(), 200);
    return () => clearTimeout(t);
  }, [leaving]);
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
        leaving ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]",
        entering && "animate-in fade-in-0 slide-in-from-top-1 duration-200",
      )}
    >
      <div className={cn("min-h-0", leaving && "overflow-hidden")}>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Кнопка «Remove» → на місці рядка питання з назвою, «This cannot be undone», «Cancel» (фокус) і червона «Remove»
 * (Вигляд і тон PM: небезпечна дія — помітно інший колір і завжди з підтвердженням). Esc — те саме, що «Cancel».
 */
function ConfirmRemove({
  question,
  onConfirm,
  className,
  children,
}: {
  question: string;
  onConfirm: () => void;
  className?: string;
  children: (ask: () => void) => ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const cancel = () => {
    setAsking(false);
    requestAnimationFrame(() => host.current?.querySelector<HTMLElement>("[data-remove]")?.focus());
  };
  return (
    <div ref={host}>
      {asking ? (
        <div
          role="alertdialog"
          aria-label={question}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
          }}
          className={cn(
            "flex flex-wrap items-center gap-x-3 gap-y-2 bg-muted/60 text-sm animate-in fade-in-0 duration-150",
            className,
          )}
        >
          <p className="min-w-0 flex-1">
            <span className="font-medium">{question}</span>{" "}
            <span className="text-muted-foreground">{CONFIRM_NOTICE}.</span>
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={cancel} autoFocus>
              Cancel
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={onConfirm}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        children(() => setAsking(true))
      )}
    </div>
  );
}

/**
 * Alt+↑ / Alt+↓ (на Mac — ⌥) — клавіатурна заміна перетягування (Вигляд і тон PM: усе працює з клавіатури).
 * Діє з будь-якого поля рядка; переїжджає весь рядок, а фокус і курсор у полі лишаються там, де були.
 */
function useMoveKeys(index: number, canMove: (dir: -1 | 1) => boolean, onMove: Move) {
  const refocus = useRef<{ el: HTMLElement; start: number | null; end: number | null } | null>(null);
  // React переставляє вузли DOM, і перенесений вузол губить фокус — повертаємо його тому самому елементу.
  useLayoutEffect(() => {
    const r = refocus.current;
    refocus.current = null;
    if (!r || !r.el.isConnected || document.activeElement === r.el) return;
    r.el.focus({ preventScroll: true });
    if (r.el instanceof HTMLInputElement && r.start !== null) r.el.setSelectionRange(r.start, r.end);
    r.el.scrollIntoView({ block: "nearest" });
  }, [index]);
  return (e: KeyboardEvent<HTMLElement>) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    // Рядок усередині секції обробляє свої клавіші сам — секція не має рухатися разом із ним.
    if (e.defaultPrevented) return;
    e.preventDefault();
    const dir = e.key === "ArrowUp" ? -1 : 1;
    if (!canMove(dir)) return;
    const el = e.target as HTMLElement;
    refocus.current = {
      el,
      start: el instanceof HTMLInputElement ? el.selectionStart : null,
      end: el instanceof HTMLInputElement ? el.selectionEnd : null,
    };
    keyboardMoveAt = performance.now();
    onMove(dir);
  };
}

function RemoveButton({ subject, onClick }: { subject: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-remove
      onClick={onClick}
      className="shrink-0 text-muted-foreground hover:text-destructive max-sm:size-8 max-sm:px-0"
    >
      <Trash2 aria-hidden />
      <span className="max-sm:sr-only">Remove</span>
      <span className="sr-only"> {subject}</span>
    </Button>
  );
}

/**
 * Дії рядка задачі в одному меню «⋯»: перенести в іншу секцію (альтернатива перетягуванню, AC-EDITOR-28) і прибрати.
 * `data-remove` — на кнопці меню: після «Cancel» у підтвердженні фокус повертається сюди.
 */
function TaskMenu({
  task,
  sections,
  onMoveTo,
  onRemove,
}: {
  task: Task;
  sections: Section[];
  onMoveTo: (sectionId: string) => void;
  onRemove: () => void;
}) {
  const others = sections.filter((s) => s.id !== task.section_id);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            data-remove
            aria-label={`Actions for task “${task.name}”`}
            className="text-muted-foreground data-popup-open:bg-accent data-popup-open:text-foreground"
          />
        }
      >
        <Ellipsis aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {others.length ? (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Move to section</DropdownMenuLabel>
              {others.map((s) => (
                <DropdownMenuItem key={s.id} onClick={() => onMoveTo(s.id)}>
                  <ArrowRight className="text-muted-foreground" aria-hidden />
                  <span className="min-w-0 truncate">{s.name.trim() || "Untitled section"}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem onClick={onRemove} className="text-destructive data-highlighted:text-destructive">
          <Trash2 aria-hidden />
          Remove task
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DragHandle({
  label,
  ref,
  ...props
}: { label: string } & ReturnType<typeof useSortableRow>["handle"]) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            ref={ref}
            {...props}
            aria-label={label}
            // Ручка — лише для миші, у Tab не потрапляє.
            tabIndex={-1}
            className="grid size-7 cursor-grab touch-none place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:cursor-grabbing"
          />
        }
      >
        <GripVertical className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent>Drag to reorder, or Alt+↑ / Alt+↓ (⌥ on Mac) from the row</TooltipContent>
    </Tooltip>
  );
}

/**
 * Рядок додавання. Задача — останній рядок таблиці в тих самих колонках: «+», назва, «Required», «Add». Секція —
 * пунктирна картка під списком. Кнопка «Add» з'являється, щойно є назва, тож порожній рядок не надсилається і
 * помилки не потрібні. Enter додає; після додавання поле очищається й лишається у фокусі.
 */
function AddRow({
  label,
  placeholder,
  button,
  withRequired = false,
  className,
  onAdd,
}: {
  label: string;
  placeholder: string;
  button: string;
  withRequired?: boolean;
  className?: string;
  onAdd: (fd: FormData) => Promise<void>;
}) {
  const [row, inputRef] = useAddRow(onAdd);
  const field = (
    <AddField row={row} inputRef={inputRef} label={label} placeholder={placeholder} inTable={withRequired} />
  );
  const add = <AddButton row={row} button={button} compact={withRequired} />;

  if (withRequired) {
    return (
      <form onSubmit={row.submit} className={cn(TASK_GRID, "py-1.5 pr-3 pl-2 sm:pr-5", className)}>
        <span className={NUMBER_COL} />
        <Plus className="size-4 text-muted-foreground max-sm:justify-self-center" aria-hidden />
        <div className="-ml-2 min-w-0">{field}</div>
        <span className="flex justify-center">
          <Checkbox checked={row.required} onCheckedChange={row.setRequired} aria-label="Required" />
        </span>
        <span className="flex justify-end">{add}</span>
      </form>
    );
  }
  return (
    <form
      onSubmit={row.submit}
      className={cn(
        "flex items-center gap-2 rounded-card border border-dashed border-border py-2 pr-5 pl-4 transition-[color,background-color,border-color,box-shadow] hover:border-input focus-within:border-solid focus-within:border-ring focus-within:bg-card focus-within:shadow-card focus-within:ring-3 focus-within:ring-ring/15",
        className,
      )}
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">{field}</div>
      <span className="shrink-0">{add}</span>
    </form>
  );
}

// Стан рядка додавання: назва, «Required», помилка й надсилання (Enter додає; після додавання поле очищається й
// лишається у фокусі; якщо не вдалося — назва лишається в полі, щоб повторити).
function useAddRow(onAdd: (fd: FormData) => Promise<void>) {
  const [name, setName] = useState("");
  const [required, setRequired] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const empty = name.trim() === "";
  const ready = !empty && !pending;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ready) return;
    const fd = new FormData();
    fd.set("name", name.trim());
    if (required) fd.set("required", "on");
    startTransition(async () => {
      try {
        await onAdd(fd);
      } catch {
        setFailed(true);
        return;
      }
      setFailed(false);
      setName("");
      setRequired(false);
      input.current?.focus();
    });
  };
  const change = (value: string) => {
    setName(value);
    setFailed(false);
  };

  // Ref окремо від стану: стан читають під час рендера, а ref — лише React (атрибут ref).
  return [{ id, name, change, required, setRequired, failed, pending, empty, ready, submit }, input] as const;
}

type AddRowState = ReturnType<typeof useAddRow>[0];

function AddField({
  row,
  inputRef,
  label,
  placeholder,
  inTable,
}: {
  row: AddRowState;
  inputRef: RefObject<HTMLInputElement | null>;
  label: string;
  placeholder: string;
  inTable: boolean;
}) {
  const errorId = `${row.id}-error`;
  return (
    <>
      <Label htmlFor={row.id} className="sr-only">
        {label}
      </Label>
      {row.failed && (
        <span id={errorId} role="alert" className="sr-only">
          Could not add. Try again.
        </span>
      )}
      <Input
        ref={inputRef}
        id={row.id}
        name="name"
        value={row.name}
        onChange={(e) => row.change(e.target.value)}
        aria-invalid={row.failed || undefined}
        aria-describedby={row.failed ? errorId : undefined}
        placeholder={placeholder}
        autoComplete="off"
        className={cn(
          "h-8 border-transparent bg-transparent px-2 shadow-none dark:bg-transparent",
          // Рядок секції сам показує фокус рамкою навколо всього рядка — поле всередині без власної рамки.
          inTable ? "hover:border-input focus-visible:border-ring" : "focus-visible:border-transparent focus-visible:ring-0",
        )}
      />
    </>
  );
}

function AddButton({ row, button, compact }: { row: AddRowState; button: string; compact: boolean }) {
  return (
    <Button
      type="submit"
      variant="secondary"
      size="sm"
      disabled={!row.ready}
      className={cn("transition-opacity", compact && "max-sm:size-8 max-sm:px-0", row.empty && "invisible opacity-0")}
    >
      {compact ? <CornerDownLeft className="sm:hidden" aria-hidden /> : null}
      <span className={cn(compact && "max-sm:sr-only")}>{row.pending ? "Adding…" : button}</span>
    </Button>
  );
}
