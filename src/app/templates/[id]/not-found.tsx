import { TEMPLATE_NOT_FOUND, TEMPLATE_NOT_FOUND_HINT } from "@/lib/templates/format";
import { AppShell, NotFoundState } from "../../_components/ui";

// Редактор і версії неіснуючого шаблону (notFound()): той самий стан, що й сторінка шаблону для менеджера, у каркасі
// застосунку, а не біла сторінка 404 за замовчуванням Next.
export default function TemplateNotFound() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Templates", href: "/templates" }, { label: "Not found" }]}>
      <NotFoundState
        title={TEMPLATE_NOT_FOUND}
        description={TEMPLATE_NOT_FOUND_HINT}
        back={{ href: "/templates", label: "Templates" }}
        titleTestId="template-not-found"
      />
    </AppShell>
  );
}
