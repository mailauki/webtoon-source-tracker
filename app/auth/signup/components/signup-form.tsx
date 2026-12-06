"use client";

import { useActionState } from "react";

import { signUpWithEmail, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldGroup, FormDone, FormError, TextField } from "@/components/auth/auth-parts";

export function SignupForm() {
  const [state, action] = useActionState<AuthState, FormData>(
    signUpWithEmail,
    null,
  );

  // On success the message is deliberately ambiguous about whether the account
  // already existed, so we replace the form rather than leave it submittable.
  if (state?.message) {
    return (
      <FormDone>{state.message}</FormDone>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <FieldGroup hint="At least 8 characters.">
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
          autoComplete="new-password"
          minLength={8}
          placeholder="Required"
          required
        />
      </FieldGroup>

      {state?.error ? <FormError>{state.error}</FormError> : null}

      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}
