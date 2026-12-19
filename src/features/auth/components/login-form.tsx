"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { useForm } from "react-hook-form";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NO_SCHOOL_REASON } from "@/lib/routes";

import { signIn } from "../actions";
import { loginSchema, NO_SCHOOL_MESSAGE, type LoginInput } from "../schemas";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const [pending, startTransition] = useTransition();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", next },
  });
  const { errors } = form.formState;
  const problem = errors.root?.message ?? (params.get("reason") === NO_SCHOOL_REASON ? NO_SCHOOL_MESSAGE : null);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await signIn({ ...values, next });
      if (!result.ok) {
        for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
          if (field === "email" || field === "password") form.setError(field, { message });
        }
        form.setError("root", { message: result.error });
      }
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {problem ? (
        <Alert variant="danger">
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          className="h-10"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...form.register("email")}
        />
        {errors.email ? (
          <p id="email-error" className="text-xs text-danger">
            {errors.email.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          className="h-10"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...form.register("password")}
        />
        {errors.password ? (
          <p id="password-error" className="text-xs text-danger">
            {errors.password.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" className="h-10 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
