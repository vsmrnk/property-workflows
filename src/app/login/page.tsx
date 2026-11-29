import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand } from "../_components/ui";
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

  // Той самий каркас, що й у застосунку (AC-DSYS-03): шапка зі знаком продукту й «Theme». Під нею — форма зліва й
  // вигаданий приклад рану справа (від lg; на вужчому екрані лишається сама форма).
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border bg-card">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Brand />
          <ThemeSelect />
        </div>
      </header>
      <div className="grid flex-1 lg:grid-cols-2">
        <main className="flex justify-center px-4 pt-16 pb-10 sm:pt-[14vh]">
          <div className="w-full max-w-sm">
            <h1 className="text-title font-semibold">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">For the agency&apos;s team and its vendors.</p>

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

            <p className="mt-8 border-t border-border pt-4 text-sm text-muted-foreground">
              Accounts are created by an administrator. There is <span className="whitespace-nowrap">no sign-up</span>.
            </p>
          </div>
        </main>
        <aside className="hidden items-start justify-center border-l border-border px-8 pt-[14vh] pb-10 lg:flex">
          <RunExample />
        </aside>
      </div>
    </div>
  );
}
