"use client";

import { List, ListItem } from "konsta/react";

import { AccentPicker } from "./accent-picker";
import { ThemePreference } from "./theme-preference";
import { Section } from "@/components/list-section";
import DefaultViewPicker from "./default-view-picker";

export function AppearanceSection({
  theme,
  accent,
  layout,
}: {
  theme: string | null;
  accent: string | null;
  layout: string | null;
}) {
  return (
    <Section
      title="Appearance"
      footer="Saved to your account and used on every device you sign in on. The theme button in the header sets the same thing."
    >
      <List strong inset>
        <ListItem title="Default view" after={<DefaultViewPicker saved={layout} />} />
        <ListItem title="Color" after={<AccentPicker saved={accent} />} />
        <ListItem title="Theme" after={<ThemePreference saved={theme} />} />
      </List>
    </Section>
  );
}
