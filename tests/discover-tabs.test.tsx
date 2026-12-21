import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";

// "New collection" sits beside the tabs; its action reaches server-only code.
vi.mock("@/app/actions/collections", () => ({ createCollection: vi.fn(async () => null) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { DiscoverTabs } from "@/app/discover/components/discover-tabs";

afterEach(cleanup);

describe("DiscoverTabs", () => {
  it("shows your collections first, and curated ones on their tab", async () => {
    render(<DiscoverTabs yours={<p>mine</p>} curated={<p>picked</p>} />);

    expect(screen.getByRole("tab", { name: "Your collections" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("mine")).toBeInTheDocument();
    expect(screen.queryByText("picked")).toBeNull();

    await userEvent.click(screen.getByRole("tab", { name: "Curated" }));

    expect(screen.getByText("picked")).toBeInTheDocument();
    expect(screen.queryByText("mine")).toBeNull();
  });
});
