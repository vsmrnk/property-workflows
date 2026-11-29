import { RUN_NOT_FOUND } from "@/lib/runs/messages";
import { AppShell, NotFoundState } from "../../_components/ui";

// Чужий або неіснуючий ран (AC-TASK-10; відповідь PM на #4): лише «Run not found», жодної задачі.
// Той самий каркас, що й «Template not found»: сайдбар, хедер і крихти. notFound() не передає користувача, тому
// хедер — як на сторінці завантаження (email = null: останній відомий користувач цієї вкладки).
export default function RunNotFound() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Runs", href: "/" }, { label: "Not found" }]}>
      <NotFoundState
        title={RUN_NOT_FOUND}
        description="The link may be wrong, or the run is not shared with you."
        back={{ href: "/", label: "Runs" }}
        titleTestId="run-not-found"
      />
    </AppShell>
  );
}
