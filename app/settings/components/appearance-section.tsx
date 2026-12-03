'use client'

import { Chip, List, ListItem, Segmented, SegmentedButton } from "konsta/react";

import { ThemePreference } from "@/components/settings/theme-preference";
import { Section } from "./section";

export function AppearanceSection({ theme }: { theme: string | null }) {
  return (
    <Section
      title="Appearance"
      footer="Saved to your account and used on every device you sign in on. The theme button in the header sets the same thing."
    >
      <List strong inset>
        <ListItem title="Color" after={
          <Segmented strong rounded>
            <SegmentedButton aria-label="Blue">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-blue-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton aria-label="Purple">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-purple-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton aria-label="Pink">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-pink-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton aria-label="Red">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-red-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton aria-label="Orange">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-orange-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton active={true} aria-label="Yellow">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-yellow-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
            <SegmentedButton aria-label="Green">
              <Chip
                className="w-6 h-6"
                colors={{ fillBgIos: 'bg-green-500', fillTextIos: 'text-white' }}
              />
            </SegmentedButton>
          </Segmented>
        } />
        <ListItem title="Theme" after={<ThemePreference saved={theme} />} />
      </List>
    </Section>
  );
}
