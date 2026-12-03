"use client";

import { useActionState } from "react";

import { requestPasswordReset, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldGroup, FormDone, FormError, TextField } from "@/components/auth/auth-parts";

export function ForgotPasswordForm() {
  const [state, action] = useActionState<AuthState, FormData>(
    requestPasswordReset,
    null,
  );

  if (state?.message) {
    return (
      <FormDone>{state.message}</FormDone>
    );
  }

  return (
    <form action={action} className="grid gap-4">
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
      </FieldGroup>

      {state?.error ? <FormError>{state.error}</FormError> : null}

      <SubmitButton>Send reset link</SubmitButton>
    </form>
  );
}
