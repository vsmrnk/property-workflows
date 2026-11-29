import { AppShell, NotFoundState } from "./_components/ui";

// Невідома адреса: той самий стан «не знайдено» в каркасі застосунку (тема, навігація), а не біла сторінка 404 Next.
export default function NotFound() {
  return (
    <AppShell email={null} role={null} crumbs={[{ label: "Runs", href: "/" }, { label: "Not found" }]}>
      <NotFoundState title="Page not found" description="The link may be wrong, or the page has moved." back={{ href: "/", label: "Runs" }} />
    </AppShell>
  );
}
