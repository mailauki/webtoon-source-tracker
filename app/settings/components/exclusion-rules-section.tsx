"use client";

import type { ComponentProps } from "react";

import { RemovalRules } from "./removal-rules";
import { Section } from "@/components/list-section";

export function ExclusionRulesSection(props: ComponentProps<typeof RemovalRules>) {
  return (
    <Section
      title="Exclusion rules"
      footer="Remove every title with a status, source or genre — the ones in your library now, and any that match later."
    >
      <RemovalRules {...props} />
    </Section>
  );
}
