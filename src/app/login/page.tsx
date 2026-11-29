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

  // Той самий каркас, що й у застосунку (AC-DSYS-03): шапка зі знаком продукту й «Theme». Під нею від lg дві колонки —
  // форма й вигаданий приклад рану без підписів, верхом на одній лінії; на вужчому екрані лише форма.
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border bg-card">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Brand />
          <ThemeSelect />
        </div>
      </header>
      {/* Одна колонка — по центру з оптичним зсувом угору; від lg обидві колонки починаються на одній висоті (pt-[20vh]), тож верх форми й картки на одній лінії. */}
      <div className="grid flex-1 lg:grid-cols-2">
        <main className="flex items-center justify-center px-4 py-12 sm:pb-[16vh] lg:items-start lg:pt-[20vh] lg:pb-12">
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
          </div>
        </main>
        <aside className="hidden items-start justify-center border-l border-border px-8 pt-[20vh] pb-12 lg:flex">
          <RunExample />
        </aside>
      </div>
    </div>
  );
}
