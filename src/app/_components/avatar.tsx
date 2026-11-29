import { User } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Кружок із першою літерою email (без імен — AC-RUN-10). `me` — «я сам»: іконка людини на контрастному тлі,
 * щоб «Me (run manager)» у виборі виконавця не плутався з колегою на ту саму літеру.
 */
export function Avatar({ label, me = false, className }: { label: string; me?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
        me ? "bg-foreground text-background" : "bg-accent text-accent-foreground",
        className,
      )}
      aria-hidden="true"
    >
      {me ? <User className="size-3.5" /> : label.slice(0, 1).toUpperCase()}
    </span>
  );
}
