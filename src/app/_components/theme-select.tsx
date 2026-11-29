"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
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

/**
 * Вибір «Theme» у хедері (AC-DSYS-05, AC-DSYS-06): System за замовчуванням, вибір пам'ятає пристрій.
 * Три сегменти з іконками; назва кожного — aria-label і підказка, обраний — натиснутий (aria-pressed).
 */
export function ThemeSelect() {
  const choice = useSyncExternalStore(subscribe, readThemeChoice, () => "system" as const);
  return (
    <ToggleGroup
      aria-label="Theme"
      data-testid="theme-select"
      value={[choice]}
      onValueChange={(next) => {
        const v = next[0];
        if (v === "system" || v === "light" || v === "dark") choose(v);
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
