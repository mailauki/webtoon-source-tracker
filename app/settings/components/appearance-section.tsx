'use client'

import { List, ListItem } from "konsta/react";

import { AccentPicker } from "@/components/settings/accent-picker";
import { ThemePreference } from "@/components/settings/theme-preference";
import { Section } from "./section";

export function AppearanceSection({
  theme,
  accent,
}: {
  theme: string | null;
  accent: string | null;
}) {
  return (
    <Section
      title="Appearance"
      footer="Saved to your account and used on every device you sign in on. The theme button in the header sets the same thing."
    >
      <List strong inset>
        <ListItem title="Color" after={<AccentPicker saved={accent} />} />
        <ListItem title="Theme" after={<ThemePreference saved={theme} />} />
      </List>
    </Section>
  );
}
