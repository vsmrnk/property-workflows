import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { isVendor } from "@/lib/auth/require-role";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { emailOf, loadPeople } from "@/lib/runs/people";
import { countProgress, progressOf } from "@/lib/runs/progress";
import { createClient } from "@/lib/supabase/server";
import { AppShell, CLICKABLE_ROW, Card, Icon, PageHeader, ProgressBar, RowLink, RunStatusBadge, RunsEmpty } from "./_components/ui";
import { vendorHome } from "./_components/vendor-runs";

const launchedOn = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Kyiv" });

// Головна: рани, які бачить користувач (RLS: менеджер — свої й ті, де він виконавець; admin — усі) з прогресом
// «N of M done» (AC-TASK-06, AC-TASK-09).
export default async function Home() {
  const supabase = await createClient();

  // getClaims() перевіряє JWT. getSession() для авторизації на сервері не використовуємо.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) {
    redirect("/login");
  }

  // RLS: користувач бачить лише власний профіль. Роль — з profiles, не з user_metadata (ADR 0002).
  const { data: profile } = await supabase.from("profiles").select("email, full_name, role").eq("id", claims.sub).maybeSingle();
  // Вендор — свій список: лише рани, де він виконавець, і лише його задачі (AC-VENDOR-03, AC-VENDOR-10).
  if (isVendor(profile?.role)) {
    return vendorHome({ supabase, email: profile?.email ?? claims.email ?? "—" });
  }

  const [{ data: runs }, people] = await Promise.all([
    supabase
      .from("runs")
      .select("id, case_name, status, manager_id, created_at, template_name, run_tasks(status, required)")
      .order("created_at", { ascending: false }),
    loadPeople(supabase),
  ]);

  const inProgress = (runs ?? []).filter((r) => r.status === "in_progress").length;
  const completed = (runs ?? []).filter((r) => r.status === "completed").length;
  const launch = (
    <Link href="/runs/new" className={buttonVariants()}>
      <Icon name="plus" />
      Launch a template
    </Link>
  );

  return (
    <AppShell email={profile?.email ?? claims.email ?? "—"} role={profile?.role ?? null} crumbs={[{ label: "Runs" }]}>
      <PageHeader title="Runs" description={`${inProgress} in progress · ${completed} completed`} actions={launch} />

      {runs && runs.length > 0 ? (
        <Card>
          <Table data-testid="runs">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Case</TableHead>
                <TableHead className="hidden md:table-cell">Template</TableHead>
                <TableHead className="hidden lg:table-cell">Run manager</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="max-sm:pr-5">Progress</TableHead>
                <TableHead className="hidden pr-5 text-right sm:table-cell">Launched</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => {
                const tasks = run.run_tasks ?? [];
                const { done, total } = countProgress(tasks);
                return (
                  <TableRow key={run.id} className={CLICKABLE_ROW}>
                    {/* На телефоні назва кейсу переноситься, а прогрес — остання видима колонка з pr-5: інакше рядок
                        ширший за 390px і прогрес обрізається (назва, статус і прогрес — першими, PM). */}
                    <TableCell className="pl-5 max-sm:whitespace-normal max-sm:break-words">
                      <RowLink href={`/runs/${run.id}`}>{run.case_name}</RowLink>
                      <span className="mt-0.5 block text-sm text-muted-foreground md:hidden">{run.template_name}</span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{run.template_name}</TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{emailOf(people, run.manager_id)}</TableCell>
                    <TableCell>
                      <RunStatusBadge status={run.status} />
                    </TableCell>
                    <TableCell className="w-28 max-sm:pr-5 sm:w-44">
                      <ProgressBar
                        compact
                        status={run.status}
                        done={done}
                        total={total}
                        label={progressOf(tasks)}
                        required={countProgress(tasks.filter((t) => t.required))}
                      />
                    </TableCell>
                    <TableCell className="hidden pr-5 text-right text-muted-foreground tabular-nums sm:table-cell">
                      {launchedOn(run.created_at)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <RunsEmpty />
      )}
    </AppShell>
  );
}
