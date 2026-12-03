import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// next-themes hands out a new setTheme whenever the theme changes, so each
// render here can be given a fresh one, as a pick would.
const { themes, channel, removeChannel, setAuth } = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn() };
  channel.on.mockReturnValue(channel);
  channel.subscribe.mockReturnValue(channel);
  return {
    themes: { setTheme: vi.fn() },
    channel,
    removeChannel: vi.fn(async () => "ok"),
    setAuth: vi.fn(async () => {}),
  };
});
vi.mock("next-themes", () => ({
  useTheme: () => ({ setTheme: themes.setTheme }),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ channel: () => channel, removeChannel, realtime: { setAuth } }),
}));

import {
  ACCOUNT_THEME_KEY,
  resetPendingSaves,
  savingToAccount,
  ThemeDefault,
} from "@/components/theme-default";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  themes.setTheme = vi.fn();
  channel.subscribe.mockClear();
  removeChannel.mockClear();
  setAuth.mockClear();
  channel.on.mockClear();
  resetPendingSaves();
  delete document.documentElement.dataset.accent;
  vi.stubGlobal("localStorage", memoryStorage());
});

/** Renders signed in and returns what Realtime would call with an update to the profile row. */
async function renderLive(props: { theme: string | null; accent: string | null }) {
  render(<ThemeDefault userId="u1" {...props} />);
  await waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
  const onUpdate = channel.on.mock.calls[0][2] as (payload: { new: object }) => void;
  return (row: { theme?: string | null; accent?: string | null }) =>
    onUpdate({ new: { theme: props.theme, accent: props.accent, ...row } });
}

describe("ThemeDefault", () => {
  it("applies the account's theme on load", () => {
    render(<ThemeDefault userId="u1" theme="light" accent={null} />);

    expect(themes.setTheme).toHaveBeenCalledWith("light");
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBe("light");
  });

  it("does not undo a pick made after the page loaded", () => {
    const { rerender } = render(<ThemeDefault userId="u1" theme="light" accent={null} />);

    // A pick in the header or Settings: useThemeChoice records it as both the
    // device's and the account's theme, and next-themes re-renders with a new
    // setTheme. The page's server-rendered theme is still the old one.
    localStorage.setItem("theme", "dark");
    localStorage.setItem(ACCOUNT_THEME_KEY, "dark");
    const afterPick = vi.fn();
    themes.setTheme = afterPick;
    rerender(<ThemeDefault userId="u1" theme="light" accent={null} />);

    expect(afterPick).not.toHaveBeenCalled();
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBe("dark");
  });

  it("keeps one Realtime subscription across picks", async () => {
    const { rerender } = render(<ThemeDefault userId="u1" theme="light" accent={null} />);
    await waitFor(() => expect(channel.subscribe).toHaveBeenCalledTimes(1));
    themes.setTheme = vi.fn();
    rerender(<ThemeDefault userId="u1" theme="light" accent={null} />);
    await Promise.resolve();

    expect(channel.subscribe).toHaveBeenCalledTimes(1);
    expect(removeChannel).not.toHaveBeenCalled();
  });

  it("joins Realtime as the signed-in user, so RLS lets the changes through", async () => {
    render(<ThemeDefault userId="u1" theme="light" accent={null} />);

    await waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
    expect(setAuth).toHaveBeenCalled();
    expect(setAuth.mock.invocationCallOrder[0]).toBeLessThan(
      channel.subscribe.mock.invocationCallOrder[0],
    );
  });

  it("does not subscribe once unmounted before the token is set", async () => {
    let finish!: () => void;
    setAuth.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const { unmount } = render(<ThemeDefault userId="u1" theme="light" accent={null} />);
    unmount();
    finish();
    await Promise.resolve();

    expect(channel.subscribe).not.toHaveBeenCalled();
  });

  it("does not let the echo of an earlier pick undo a newer one", async () => {
    const update = await renderLive({ theme: "light", accent: null });
    const afterPicks = themes.setTheme;
    afterPicks.mockClear();

    // Picks dark, then light: both saved, both on their way back.
    savingToAccount("theme", "dark");
    savingToAccount("theme", "light");
    localStorage.setItem("theme", "light");
    localStorage.setItem(ACCOUNT_THEME_KEY, "light");

    update({ theme: "dark" });
    update({ theme: "light" });
    expect(afterPicks).not.toHaveBeenCalled();

    // Back to news once this tab's own saves are all accounted for.
    update({ theme: "dark" });
    expect(afterPicks).toHaveBeenCalledWith("dark");
  });

  it("takes an update for one field without touching the other's pending save", async () => {
    const update = await renderLive({ theme: "light", accent: "blue" });
    savingToAccount("accent", "green");
    document.documentElement.dataset.accent = "green";

    // The theme's echo carries the accent as it was before the green save.
    update({ theme: "light", accent: "blue" });

    expect(document.documentElement.dataset.accent).toBe("green");
  });

  it("follows another device's accent", async () => {
    const update = await renderLive({ theme: "light", accent: null });

    update({ accent: "purple" });
    expect(document.documentElement.dataset.accent).toBe("purple");
    expect(localStorage.getItem("accent")).toBe("purple");

    update({ accent: "blue" });
    expect(document.documentElement.dataset.accent).toBeUndefined();
  });

  it("applies the account's accent on load, and the default when none is saved", () => {
    const { rerender } = render(<ThemeDefault userId={null} theme={null} accent="orange" />);
    expect(document.documentElement.dataset.accent).toBe("orange");

    rerender(<ThemeDefault userId={null} theme={null} accent={null} />);
    expect(document.documentElement.dataset.accent).toBeUndefined();
  });

  it("forgets a save that fails, so later updates are news again", async () => {
    const update = await renderLive({ theme: "light", accent: null });
    const release = savingToAccount("accent", "red");
    release();

    update({ accent: "pink" });
    expect(document.documentElement.dataset.accent).toBe("pink");
  });
});
