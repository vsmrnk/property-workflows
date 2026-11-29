"use client";

import { LayoutTemplate, ListChecks } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Пункти навігації — лише наявні сторінки зрізу й лише ті, що доступні ролі. Активний пункт — за поточною адресою.
const ITEMS = [
  { href: "/", label: "Runs", icon: ListChecks, active: (p: string) => p === "/" || p.startsWith("/runs/") },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, active: (p: string) => p.startsWith("/templates") },
];

// Вендор не працює з шаблонами (матриця прав): у його навігації лише «Runs» (impl-vendor-access, U5).
const itemsFor = (role: string | null | undefined) => (role === "vendor" ? ITEMS.filter((i) => i.href === "/") : ITEMS);

/** Бічна навігація (vertical) або рядок навігації під хедером на вузькому екрані (horizontal). */
export function SidebarNav({
  orientation = "vertical",
  role = null,
}: {
  orientation?: "vertical" | "horizontal";
  role?: string | null;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "flex-row overflow-x-auto")}>
      {itemsFor(role).map(({ href, label, icon: Icon, active }) => {
        const current = active(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            // Активний пункт — заливка й лінія по краю (як обраний шар на кресленні). У сайдбарі (аркуш чорнила) — токени
            // sidebar-* і лінія кольору паперу ліворуч; у рядку навігації на телефоні (світлий хедер) — нейтральні
            // токени аркуша й лінія чорнилом знизу.
            className={cn(
              "relative flex h-9 shrink-0 items-center gap-2.5 rounded-sm px-2.5 text-sm font-medium transition-colors",
              orientation === "vertical"
                ? current
                  ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                : current
                  ? "bg-accent font-semibold text-accent-foreground before:absolute before:inset-x-2 before:bottom-0 before:h-0.5 before:bg-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
