"use client";

import { List, ListItem } from "konsta/react";

import { Section, nextLink } from "@/components/list-section";

export function AboutSection() {
  return (
    <Section title="About">
      <List strong inset dividers>
        <ListItem
          link
          href="/privacy-policy"
          linkComponent={nextLink}
          title="Privacy policy"
        />
        <ListItem
          link
          href="/terms-of-service"
          linkComponent={nextLink}
          title="Terms of service"
        />
      </List>
    </Section>
  );
}
