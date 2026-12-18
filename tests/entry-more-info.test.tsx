import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { EntryMoreInfo } from "@/app/entry/[id]/components/entry-more-info";

afterEach(cleanup);

function rowFor(text: string): HTMLElement {
  const row = screen
    .getAllByRole("listitem")
    .find((li) => within(li).queryByText(text) !== null);
  if (!row) throw new Error(`No row found for ${text}`);
  return row;
}

describe("EntryMoreInfo", () => {
  it("labels the other names by script", () => {
    render(
      <EntryMoreInfo
        romanized="Na Honjaman Level Up"
        altTitles={["나 혼자만 레벨업", "Only I Level Up"]}
      />,
    );

    expect(within(rowFor("Na Honjaman Level Up")).getByText("Romanized")).toBeInTheDocument();
    expect(within(rowFor("나 혼자만 레벨업")).getByText("Native")).toBeInTheDocument();
    expect(within(rowFor("Only I Level Up")).getByText("Synonym")).toBeInTheDocument();
  });

  it("renders nothing when there is nothing to show", () => {
    const { container } = render(<EntryMoreInfo />);
    expect(container).toBeEmptyDOMElement();
  });
});
