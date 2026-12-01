"use client";

import { useActionState } from "react";
import type { UserIdentity } from "@supabase/supabase-js";

import {
  linkProvider,
  unlinkProvider,
  type IdentityState,
} from "@/app/actions/identities";
import { BlockFooter, List, ListButton, ListItem } from "konsta/react";

import { textButtonClass } from "@/components/grouped-list";
import { cn } from "@/lib/utils";

const PROVIDER_LABELS: Record<string, string> = {
  email: "Email & password",
  google: "Google",
  discord: "Discord",
};

const LINKABLE = ["google", "discord"] as const;

export function LinkedLogins({ identities }: { identities: UserIdentity[] }) {
  const [state, unlinkAction] = useActionState<IdentityState, FormData>(
    unlinkProvider,
    null,
  );

  // Removing the only identity would lock the account out permanently.
  const isLastIdentity = identities.length < 2;
  const linked = new Set(identities.map((i) => i.provider));

  const unlinked = LINKABLE.filter((p) => !linked.has(p));

  // One form each for unlinking and linking; every row's button submits its
  // own value into it (`form` + `name`/`value`), since a list row can't hold
  // a form of its own.
  return (
    <>
      <form id="unlink-identity" action={unlinkAction} hidden />
      <form id="link-provider" action={linkProvider} hidden />
      <List strong inset dividers>
        {identities.map((identity) => (
          <ListItem
            key={identity.identity_id}
            title={PROVIDER_LABELS[identity.provider] ?? identity.provider}
            footer={
              identity.identity_data?.email
                ? (identity.identity_data.email as string)
                : undefined
            }
            after={
              <button
                type="submit"
                form="unlink-identity"
                name="identity_id"
                value={identity.identity_id}
                className={cn(textButtonClass, "text-destructive")}
                disabled={isLastIdentity}
                title={
                  isLastIdentity
                    ? "This is your only way to sign in. Add another login first."
                    : undefined
                }
              >
                Remove
              </button>
            }
          />
        ))}
        {unlinked.map((provider) => (
          <ListButton
            key={provider}
            type="submit"
            value={provider}
            linkProps={{ form: "link-provider", name: "provider" }}
          >
            Link {PROVIDER_LABELS[provider]}
          </ListButton>
        ))}
      </List>

      {state?.error || state?.message ? (
        <BlockFooter inset>
          {state.error ? (
            <span role="alert" className="text-destructive">
              {state.error}
            </span>
          ) : (
            state.message
          )}
        </BlockFooter>
      ) : null}
    </>
  );
}
