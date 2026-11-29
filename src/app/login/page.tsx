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

// Мітки обрізу креслення в кутах аркуша: дві тонкі лінії, що не торкаються краю.
const CORNERS = [
  "-left-4 -top-4 border-l border-t",
  "-right-4 -top-4 border-r border-t",
  "-bottom-4 -left-4 border-b border-l",
  "-right-4 -bottom-4 border-b border-r",
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;

  // Той самий каркас, що й у застосунку (AC-DSYS-03): хедер h-14 на картці (знак продукту й «Theme») і робоча область
  // на кальці з аркушем. Без сайдбару — до входу навігації немає. Від lg аркуш — одне креслення: ліворуч вигаданий
  // приклад рану (поле креслення), праворуч основний напис з формою входу. На вужчому екрані — лише форма.
  return (
    <div className="flex min-h-svh flex-col bg-drafting">
      <header className="border-b border-border bg-card">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Brand />
          <ThemeSelect />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:py-12">
        <div className="login-rise relative w-full max-w-md lg:max-w-5xl">
          {CORNERS.map((c) => (
            <span key={c} aria-hidden="true" className={`absolute hidden size-3 border-foreground/35 lg:block ${c}`} />
          ))}
          <div className="grid overflow-hidden rounded-card border border-border bg-card text-card-foreground shadow-float lg:grid-cols-[minmax(0,1fr)_26rem]">
            <div className="hidden border-r border-border bg-background lg:flex">
              <RunExample />
            </div>

            <div className="flex flex-col justify-center p-6 sm:p-10 lg:px-12">
              <h1 className="text-display font-semibold font-stretch-semi-condensed">Sign in</h1>
              <p className="mt-2 text-sm text-muted-foreground">For the agency&apos;s team and its vendors.</p>
              <DimensionLine className="mt-6" />

              <Form action={login} className="mt-7 flex flex-col gap-4">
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
          </div>
        </div>
      </main>
    </div>
  );
}
