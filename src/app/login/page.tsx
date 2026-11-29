import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand, DimensionLine } from "../_components/ui";
import { ThemeSelect } from "../_components/theme-select";
import { login } from "./actions";
import { RunExample } from "./run-example";

const ERRORS: Record<string, string> = {
  missing: "Enter your email and password.",
  invalid: "Wrong email or password. Check them and try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;

  // Той самий каркас, що й у застосунку (AC-DSYS-03). Від lg ліворуч — аркуш чорнила на всю висоту, як сайдбар: знак
  // продукту в рядку h-14, під ним на сітці вигаданий приклад рану. Праворуч — колонка з хедером h-14 («Theme») і
  // формою на кальці. На вужчому екрані — лише хедер (знак продукту й «Theme») і форма.
  return (
    <div className="flex min-h-svh">
      <aside className="rail hidden w-[46%] max-w-3xl shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-6 text-sidebar-accent-foreground">
          <Brand />
        </div>
        <div className="flex flex-1 items-center justify-center bg-drafting-ink px-10 py-12 xl:px-16">
          <div className="w-full max-w-md">
            <RunExample />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-drafting">
        <header className="border-b border-border bg-card">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:justify-end lg:px-8">
            <span className="lg:hidden">
              <Brand />
            </span>
            <ThemeSelect />
          </div>
        </header>
        {/* Оптичний центр: нижній відступ більший за верхній, щоб форма не «провисала». */}
        <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:pb-[14vh] lg:px-8">
          <div className="login-rise w-full max-w-sm rounded-card border border-border bg-card p-6 shadow-card sm:p-8">
            <h1 className="text-title font-semibold font-stretch-semi-condensed">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">For the agency&apos;s team and its vendors.</p>
            <DimensionLine className="mt-5" />

            <Form action={login} className="mt-6 flex flex-col gap-4">
              {typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null}
              <Field name="email">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="name@example.test"
                  aria-describedby={message ? "login-error" : undefined}
                />
                <FieldError match="valueMissing">Enter your email.</FieldError>
                <FieldError match="typeMismatch">Enter an email like name@example.test.</FieldError>
              </Field>
              <Field name="password">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  aria-describedby={message ? "login-error" : undefined}
                />
                <FieldError match="valueMissing">Enter your password.</FieldError>
              </Field>
              {message ? (
                <Alert variant="destructive" id="login-error">
                  <AlertDescription className="text-destructive">{message}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" className="mt-2 w-full">
                Sign in
              </Button>
            </Form>
          </div>
        </main>
      </div>
    </div>
  );
}
