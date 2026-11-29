"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { DropdownMenuSegment, DropdownMenuSegmentedGroup } from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { applyTheme, readThemeChoice, THEME_KEY, THEME_OPTIONS, type ThemeChoice } from "@/lib/theme";

// Зміна вибору в цій вкладці — подія "theme-change"; в інших вкладках того самого пристрою — "storage": там
// застосовуємо тему теж, а не лише оновлюємо назву вибору.
function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_KEY && event.key !== null) return;
    applyTheme();
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("theme-change", onChange);
  };
}

function choose(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Сховище недоступне (приватний режим): тема діє до закриття сторінки.
  }
  applyTheme(choice);
  window.dispatchEvent(new Event("theme-change"));
}

const GLYPHS = { system: Monitor, light: Sun, dark: Moon } as const;

function useThemeChoice() {
  return useSyncExternalStore(subscribe, readThemeChoice, () => "system" as const);
}

const isChoice = (v: unknown): v is ThemeChoice => v === "system" || v === "light" || v === "dark";

/**
 * Вибір «Theme» у меню акаунта (хедер застосунку): рядок «Theme» і ті самі три сегменти, але як пункти меню
 * (menuitemradio, aria-checked). Меню після вибору не закривається — тему видно одразу.
 */
export function ThemeMenuRow() {
  const choice = useThemeChoice();
  return (
    <div className="flex items-center justify-between gap-3 py-1 pr-1 pl-2 text-sm">
      <span id="theme-menu-label">Theme</span>
      <DropdownMenuSegmentedGroup
        aria-labelledby="theme-menu-label"
        data-testid="theme-select"
        value={choice}
        onValueChange={(v) => {
          if (isChoice(v)) choose(v);
        }}
      >
        {THEME_OPTIONS.map((o) => {
          const Glyph = GLYPHS[o.value];
          return (
            <DropdownMenuSegment key={o.value} value={o.value} aria-label={o.label} label={o.label} title={o.label}>
              <Glyph aria-hidden="true" />
            </DropdownMenuSegment>
          );
        })}
      </DropdownMenuSegmentedGroup>
    </div>
  );
}

/**
 * Вибір «Theme» на сторінці входу (AC-DSYS-05, AC-DSYS-06): System за замовчуванням, вибір пам'ятає пристрій.
 * Три сегменти з іконками; назва кожного — aria-label і підказка, обраний — натиснутий (aria-pressed).
 */
export function ThemeSelect() {
  const choice = useThemeChoice();
  return (
    <ToggleGroup
      aria-label="Theme"
      data-testid="theme-select"
      value={[choice]}
      onValueChange={(next) => {
        const v = next[0];
        if (isChoice(v)) choose(v);
      }}
    >
      {THEME_OPTIONS.map((o) => {
        const Glyph = GLYPHS[o.value];
        return (
          <Tooltip key={o.value}>
            <TooltipTrigger render={<ToggleGroupItem value={o.value} aria-label={o.label} />}>
              <Glyph aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent side="bottom">{o.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </ToggleGroup>
  );
}
