"use client";

import { useMemo, useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
  createComboboxItems,
} from "@/components/ui/combobox";
import { Avatar } from "../../_components/avatar";

/** Колега для вибору — лише email (AC-RUN-10, відповідь PM на #5). */
export type AssigneeOption = { id: string; email: string };

type Item = { value: string; label: string };

// Порожнє значення у формі — «me, the run manager» (AC-RUN-04, 08, 09); у виборі — окремий ключ.
const ME = "me";
const ME_LABEL = "Me (run manager)";

/**
 * Вибір виконавця задачі: Combobox з @/components/ui — тригер як у Select, а в спливаючому списку поле пошуку за
 * email (колег може бути багато). Значення йде у форму прихованим полем `name`, тож server action launchRun отримує
 * те саме, що й раніше: "" — «Me (run manager)». У пунктах — лише email, без ролей (AC-RUN-10, AC-VENDOR-02).
 */
export function AssigneeSelect({
  id,
  name,
  labelId,
  options,
}: {
  id: string;
  name: string;
  labelId: string;
  options: AssigneeOption[];
}) {
  const items = useMemo(
    () =>
      createComboboxItems<Item, string>([{ value: ME, label: ME_LABEL }, ...options.map((o) => ({ value: o.id, label: o.email }))], {
        getValue: (item) => item.value,
        getLabel: (item) => item.label,
      }),
    [options],
  );
  const labelOf = (v: string) => (v === ME ? ME_LABEL : (options.find((o) => o.id === v)?.email ?? ME_LABEL));
  const [value, setValue] = useState<string>(ME);

  return (
    <div className="w-full">
      <input type="hidden" name={name} value={value === ME ? "" : value} />
      <Combobox items={items} value={value} onValueChange={(v) => setValue(typeof v === "string" ? v : ME)}>
        <ComboboxTrigger id={id} aria-labelledby={`${labelId} ${id}`} className="w-full">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <ComboboxValue>
              {(v: string | null) => {
                const current = v ?? ME;
                return (
                  <>
                    <Avatar label={labelOf(current)} me={current === ME} />
                    <span className="min-w-0 flex-1 truncate">{labelOf(current)}</span>
                  </>
                );
              }}
            </ComboboxValue>
          </span>
        </ComboboxTrigger>
        <ComboboxContent align="end" aria-label="Choose an assignee">
          <ComboboxInput placeholder="Search by email" aria-label="Search by email" />
          <ComboboxEmpty>No one matches.</ComboboxEmpty>
          <ComboboxList>
            {(item: Item) => (
              <ComboboxItem key={item.value} value={item.value}>
                <Avatar label={item.label} me={item.value === ME} />
                <span className="min-w-0 truncate">{item.label}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
