"use client";

import type { ComponentProps } from "react";

import { CustomSources } from "./custom-sources";
import { Section } from "@/components/list-section";

export function SourcesSection(props: ComponentProps<typeof CustomSources>) {
  return (
    <Section
      title="Sources"
      footer="Your own sources are private to you, and grouped under “Other” anywhere sources are aggregated."
    >
      <CustomSources {...props} />
    </Section>
  );
}
