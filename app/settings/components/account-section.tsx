"use client";

import type { UserIdentity } from "@supabase/supabase-js";
import { List, ListItem } from "konsta/react";

import { LinkedLogins } from "./linked-logins";
import { Section, nextLink } from "@/components/list-section";

export function AccountSection({
  displayName,
  identities,
  isPro,
  admin,
}: {
  displayName: string | null;
  identities: UserIdentity[];
  isPro: boolean;
  admin: boolean;
}) {
  return (
    <Section title="Account" description={displayName ?? "Your account"}>
      <LinkedLogins identities={identities} />
      <List strong inset dividers>
        <ListItem
          link
          href="/pro"
          linkComponent={nextLink}
          title="Pro"
          after={isPro ? "On" : "Get Pro"}
        />
        {admin ? (
          <ListItem link href="/admin" linkComponent={nextLink} title="Admin" />
        ) : null}
      </List>
      <form action="/auth/logout" method="post">
        <List strong inset>
          <ListItem
            link
            linkComponent="button"
            linkProps={{ type: "submit" }}
            chevron={false}
            title={<span className="text-destructive">Sign out</span>}
          />
        </List>
      </form>
    </Section>
  );
}
