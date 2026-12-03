'use client'

import { Block, List } from "konsta/react";

import { AgeRangeForm } from "@/components/settings/age-range-form";
import { MatureContent } from "@/components/settings/mature-content";
import { Section } from "./section";

export function ContentSection({
  ageRange,
  hideMature,
  isAdult,
}: {
  ageRange: string | null;
  hideMature: boolean;
  isAdult: boolean;
}) {
  return (
    <Section
      title="Content"
      footer="MyAnimeList rates some titles as explicit or borderline. This decides whether they show up as you browse; an entry you already track stays on your list either way. Your age is a range, not a birthday — until you confirm you are 18 or over, adult titles stay hidden."
    >
      <Block strong inset>
        <AgeRangeForm current={ageRange} />
      </Block>
      <List strong inset>
        <MatureContent initialHidden={hideMature} locked={!isAdult} />
      </List>
    </Section>
  );
}
