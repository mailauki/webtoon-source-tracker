"use client";

import { useActionState } from "react";

import { updatePassword, type AuthState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { FieldGroup, FormError, TextField } from "@/components/auth/auth-parts";

export function ResetPasswordForm() {
  const [state, action] = useActionState<AuthState, FormData>(
    updatePassword,
    null,
  );

  return (
    <form action={action} className="grid gap-4">
      <FieldGroup hint="At least 8 characters.">
        <TextField
          id="password"
          label="New"
          aria-label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="New password"
          required
        />
        <TextField
          id="confirm"
          label="Confirm"
          aria-label="Confirm new password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Repeat it"
          required
        />
      </FieldGroup>

      {state?.error ? <FormError>{state.error}</FormError> : null}

      <SubmitButton>Update password</SubmitButton>
    </form>
  );
}
