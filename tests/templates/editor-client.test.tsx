// @vitest-environment happy-dom
// Редактор шаблону в браузері (impl-template-versions-2 U4): підтвердження видалення секції й стан змін. Дії сервера
// підмінені: тест перевіряє, що бачить адміністратор і чи редактор надсилає дію, а не базу.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addTask, moveTaskToSection, removeSection, reorderTasks } from "@/app/templates/[id]/edit/actions";
import { Editor } from "@/app/templates/[id]/edit/editor";
import { TooltipProvider } from "@/components/ui/tooltip";

// eslint-disable-next-line no-restricted-syntax -- Server Action — мережева межа (POST-ендпойнт); тест перевіряє UI компонента, а саму дію — tests/runs/actions.test.ts, tests/templates/editor.test.tsx і SQL/RLS у tests/db/
vi.mock("@/app/templates/[id]/edit/actions", () => ({
  addSection: vi.fn(async () => {}),
  addTask: vi.fn(async () => {}),
  moveTaskToSection: vi.fn(async () => {}),
  removeSection: vi.fn(async () => {}),
  removeTask: vi.fn(async () => {}),
  renameSection: vi.fn(async () => {}),
  renameTask: vi.fn(async () => {}),
  renameTemplate: vi.fn(async () => {}),
  reorderSections: vi.fn(async () => {}),
  reorderTasks: vi.fn(async () => {}),
  setTaskRequired: vi.fn(async () => {}),
}));

const sections = [
  { id: "s1", name: "Before move-in" },
  { id: "s2", name: "Move-in day" },
];
const tasks = [
  { id: "a0", section_id: "s1", name: "Inspect the unit", required: true },
  { id: "a1", section_id: "s1", name: "Prepare the lease", required: true },
  { id: "b0", section_id: "s2", name: "Hand over the keys", required: true },
  { id: "b1", section_id: "s2", name: "Record meter readings", required: false },
  { id: "b2", section_id: "s2", name: "Order cleaning", required: false },
];

const renderEditor = () =>
  render(
    <TooltipProvider>
      <Editor templateId="tpl" name="Tenant move-in" sections={sections} tasks={tasks} />
    </TooltipProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const row = (taskId: string) => document.querySelector<HTMLElement>(`[data-task-id="${taskId}"]`)!;
const sectionOf = (taskId: string) => row(taskId).closest("[data-testid=editor-section]")?.getAttribute("aria-label");

describe("Редактор: перенесення задачі в іншу секцію з клавіатури", () => {
  it("AC-EDITOR-28: Alt+↓ на останній задачі «Before move-in» — вона стає першою в «Move-in day»", async () => {
    renderEditor();
    fireEvent.keyDown(row("a1"), { key: "ArrowDown", altKey: true });
    await waitFor(() => expect(moveTaskToSection).toHaveBeenCalledWith("tpl", "a1", "s2"));
    await waitFor(() => expect(reorderTasks).toHaveBeenCalledWith("tpl", "s2", ["a1", "b0", "b1", "b2"]));
    expect(sectionOf("a1")).toBe("Move-in day");
    expect(document.activeElement).toBe(row("a1"));
  });

  it("AC-EDITOR-28: Alt+↑ на першій задачі «Move-in day» — вона стає останньою в «Before move-in», без окремого запису порядку", async () => {
    renderEditor();
    fireEvent.keyDown(row("b0"), { key: "ArrowUp", altKey: true });
    await waitFor(() => expect(moveTaskToSection).toHaveBeenCalledWith("tpl", "b0", "s1"));
    expect(reorderTasks).not.toHaveBeenCalled();
    expect(sectionOf("b0")).toBe("Before move-in");
  });

  it("AC-EDITOR-28: Alt+↑ на першій задачі першої секції — нічого не переноситься", () => {
    renderEditor();
    fireEvent.keyDown(row("a0"), { key: "ArrowUp", altKey: true });
    expect(moveTaskToSection).not.toHaveBeenCalled();
    expect(reorderTasks).not.toHaveBeenCalled();
  });
});

describe("template editor in the browser", () => {
  it("AC-EDITOR-13: скасування видалення «Move-in day» — підтвердження з назвою й «This cannot be undone», секція і 3 задачі лишаються", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Remove section “Move-in day”" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain("Move-in day");
    expect(dialog.textContent).toContain("This cannot be undone");

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(removeSection).not.toHaveBeenCalled();
    const moveIn = screen.getAllByTestId("editor-section").find((s) => s.getAttribute("aria-label") === "Move-in day");
    expect(moveIn).toBeTruthy();
    expect(within(moveIn!).getAllByTestId("editor-task")).toHaveLength(3);
  });

  it("AC-EDITOR-14: підтверджене видалення «Move-in day» — редактор надсилає видалення саме цієї секції", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Remove section “Move-in day”" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(removeSection).toHaveBeenCalledWith("tpl", "s2"));
  });

  it("AC-EDITOR-25: зміну не збережено — «Your last change was not kept. Try again.» на місці стану, задача лишається в полі", async () => {
    vi.mocked(addTask).mockRejectedValueOnce(new Error("network"));
    renderEditor();
    expect(screen.getByTestId("keep-status").textContent).toBe("All changes kept");

    const field = screen.getByLabelText("New task in Move-in day") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "Sign handover act" } });
    fireEvent.submit(field.closest("form")!);

    await waitFor(() => expect(screen.getByTestId("keep-status").textContent).toBe("Your last change was not kept. Try again."));
    expect(screen.getByTestId("keep-status").getAttribute("role")).toBe("alert");
    expect(screen.getByTestId("keep-status").className).toContain("text-destructive");
    expect(field.value).toBe("Sign handover act");
  });

  it("AC-EDITOR-25: паралельна зміна, збережена пізніше, не ховає «Your last change was not kept. Try again.»", async () => {
    let finishSlow!: () => void;
    vi.mocked(addTask)
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finishSlow = resolve)))
      .mockRejectedValueOnce(new Error("network"));
    renderEditor();

    const slow = screen.getByLabelText("New task in Before move-in") as HTMLInputElement;
    fireEvent.change(slow, { target: { value: "Check smoke alarms" } });
    fireEvent.submit(slow.closest("form")!);
    const failing = screen.getByLabelText("New task in Move-in day") as HTMLInputElement;
    fireEvent.change(failing, { target: { value: "Sign handover act" } });
    fireEvent.submit(failing.closest("form")!);
    await waitFor(() => expect(screen.getByTestId("keep-status").textContent).toBe("Your last change was not kept. Try again."));

    await act(async () => finishSlow());
    expect(screen.getByTestId("keep-status").textContent).toBe("Your last change was not kept. Try again.");
  });
});
