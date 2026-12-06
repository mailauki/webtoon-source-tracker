"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signInWithEmail, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldGroup, FormError, TextField } from "@/components/auth/auth-parts";
import { textButtonClass } from "@/components/grouped-list";
import { cn } from "@/lib/utils";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<AuthState, FormData>(
    signInWithEmail,
    null,
  );

  return (
    <form action={action} className="grid gap-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <FieldGroup>
        <TextField
          id="email"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
        <TextField
          id="password"
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Required"
          required
        />
      </FieldGroup>

      <Link
        href="/auth/forgot-password"
        className={cn(textButtonClass, "-my-2 justify-self-start px-3 text-[15px]")}
      >
        Forgot password?
      </Link>

      {state?.error ? <FormError>{state.error}</FormError> : null}

      <SubmitButton>Sign in</SubmitButton>
    </form>
  );
}
