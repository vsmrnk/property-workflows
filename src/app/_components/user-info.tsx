"use client";

import { ChevronDown, CircleUser, LogOut } from "lucide-react";
import { useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { signOut } from "../login/actions";
import { ThemeMenuRow } from "./theme-select";

// Останній відомий користувач цієї вкладки. Сторінки завантаження (loading.tsx) не мають даних, але пошта й роль
// між переходами не змінюються: показуємо їх, а не скелетон. Без попередньої сторінки (перше відкриття) — лише
// «Sign out» без пошти; правий край хедера від цього не зсувається.
// «Sign out» його забуває, щоб наступний користувач цієї вкладки не побачив пошти попереднього.
let lastKnown: { email: string; role: string | null } | null = null;

/**
 * Меню акаунта в хедері: іконка акаунта (фото в продукті немає), email і роль — одна кнопка; у меню ще вибір «Theme» (email і роль видно й без відкриття — `user-email`,
 * `user-role`), у меню — повний email і «Sign out». Форма виходу живе поза спливаючим меню (воно монтується лише
 * відкритим), пункт меню лише надсилає її.
 */
export function UserMenu({ email, role }: { email: string | null; role: string | null }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (email !== null) lastKnown = { email, role };
  }, [email, role]);

  const shown = email !== null ? { email, role } : lastKnown;
  const live = email !== null;
  return (
    <>
      <form ref={form} action={signOut} className="hidden" aria-hidden="true" />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={shown ? `Account ${shown.email}` : "Account"}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "max-w-72 gap-2 px-2 data-popup-open:bg-accent data-popup-open:text-accent-foreground",
          )}
        >
          <CircleUser className="size-4 text-muted-foreground" aria-hidden="true" />
          {shown ? (
            <span className="hidden min-w-0 items-center gap-2 sm:flex">
              <span className="min-w-0 truncate font-normal text-muted-foreground" data-testid={live ? "user-email" : undefined}>
                {shown.email}
              </span>
              <Badge variant="outline" data-testid={live ? "user-role" : undefined}>
                {shown.role ?? "—"}
              </Badge>
            </span>
          ) : null}
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {shown ? (
            <>
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex flex-col gap-0.5">
                  Signed in as
                  <span className="truncate text-sm font-medium text-foreground">{shown.email}</span>
                  <span className="capitalize">{shown.role ?? "—"}</span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <ThemeMenuRow />
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              lastKnown = null;
              form.current?.requestSubmit();
            }}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
