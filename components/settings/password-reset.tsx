"use client";

import { useActionState } from "react";
import { BlockFooter, List, ListButton } from "konsta/react";

import {
  sendPasswordReset,
  type IdentityState,
} from "@/app/actions/identities";

/** "Send reset link": mails the signed-in account its own reset link. */
export function PasswordReset({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState<IdentityState, FormData>(
    sendPasswordReset,
    null,
  );

  return (
    <form action={action} className="k-block">
      <List strong inset>
        <ListButton
          type="submit"
          linkProps={{ disabled: pending || !!state?.message }}
        >
          {pending
            ? "Sending…"
            : state?.message
              ? "Link sent"
              : hasPassword
                ? "Send reset link"
                : "Email me a link to set one"}
        </ListButton>
      </List>
      {state ? (
        <BlockFooter inset>
          {state.error ? (
            <span role="alert" className="text-destructive">
              {state.error}
            </span>
          ) : (
            <span aria-live="polite">{state.message}</span>
          )}
        </BlockFooter>
      ) : null}
    </form>
  );
}
