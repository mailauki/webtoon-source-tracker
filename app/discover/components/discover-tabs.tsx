"use client";

import { useState } from "react";
import { Segmented, SegmentedButton } from "konsta/react";

import NavToolbar from "@/components/nav-toolbar";

import { NewCollection } from "./new-collection";

const TABS = [
  { value: "yours", label: "Your collections" },
  { value: "curated", label: "Curated" },
] as const;

type Tab = (typeof TABS)[number]["value"];

/**
 * Discover's navbar, with the two kinds of collection as tabs in its
 * subnavbar — the same segmented control the library's layout toggle uses —
 * and "New collection" beside them.
 *
 * Both sections arrive rendered from the server; this only chooses which one
 * shows. Yours leads, so /discover#your-collections still lands on it.
 * `children` sit between the bar and the tab, on both tabs.
 */
export function DiscoverTabs({
  yours,
  curated,
  children,
}: {
  yours: React.ReactNode;
  curated: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("yours");

  return (
    <>
      <NavToolbar
        pageTitle="Discover"
        subnavbar={
          <div className="flex w-full items-center justify-between gap-2">
            <Segmented
              strong
              rounded
              role="tablist"
              aria-label="Collections"
              className="max-w-sm"
            >
              {TABS.map(({ value, label }) => (
                <SegmentedButton
                  key={value}
                  type="button"
                  role="tab"
                  id={`discover-tab-${value}`}
                  aria-selected={tab === value}
                  aria-controls="discover-tabpanel"
                  active={tab === value}
                  onClick={() => setTab(value)}
                >
                  {label}
                </SegmentedButton>
              ))}
            </Segmented>
            <NewCollection />
          </div>
        }
      />
      {children}
      <div
        role="tabpanel"
        id="discover-tabpanel"
        aria-labelledby={`discover-tab-${tab}`}
      >
        {tab === "yours" ? yours : curated}
      </div>
    </>
  );
}
