"use client";

import { Block } from "konsta/react";

export function ErrorBanner({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <Block strong inset>
      <p role="alert" className="text-destructive">
        {error}
      </p>
    </Block>
  );
}
