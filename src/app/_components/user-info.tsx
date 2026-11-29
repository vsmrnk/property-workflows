"use client";

import { useEffect, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// Останній відомий користувач цієї вкладки. Сторінки завантаження (loading.tsx) не мають даних, але пошта й роль
// між переходами не змінюються: показуємо їх, а не скелетон. Без попередньої сторінки (перше відкриття) — порожнє
// місце; правий край хедера (тема, вихід) від цього не зсувається.
let lastKnown: { email: string; role: string | null } | null = null;

export function UserInfo({ email, role, icon }: { email: string | null; role: string | null; icon: ReactNode }) {
  useEffect(() => {
    if (email !== null) lastKnown = { email, role };
  }, [email, role]);

  const shown = email !== null ? { email, role } : lastKnown;
  if (!shown) return null;
  return (
    <>
      {icon}
      <Tooltip>
        <TooltipTrigger
          render={<span tabIndex={0} />}
          className="max-w-56 truncate rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-testid={email !== null ? "user-email" : undefined}
        >
          {shown.email}
        </TooltipTrigger>
        <TooltipContent side="bottom">{shown.email}</TooltipContent>
      </Tooltip>
      <Badge variant="outline" data-testid={email !== null ? "user-role" : undefined}>
        {shown.role ?? "—"}
      </Badge>
    </>
  );
}
