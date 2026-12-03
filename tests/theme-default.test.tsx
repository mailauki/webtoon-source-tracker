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

import { ACCOUNT_THEME_KEY, ThemeDefault } from "@/components/theme-default";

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
  vi.stubGlobal("localStorage", memoryStorage());
});

describe("ThemeDefault", () => {
  it("applies the account's theme on load", () => {
    render(<ThemeDefault userId="u1" theme="light" />);

    expect(themes.setTheme).toHaveBeenCalledWith("light");
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBe("light");
  });

  it("does not undo a pick made after the page loaded", () => {
    const { rerender } = render(<ThemeDefault userId="u1" theme="light" />);

    // A pick in the header or Settings: useThemeChoice records it as both the
    // device's and the account's theme, and next-themes re-renders with a new
    // setTheme. The page's server-rendered theme is still the old one.
    localStorage.setItem("theme", "dark");
    localStorage.setItem(ACCOUNT_THEME_KEY, "dark");
    const afterPick = vi.fn();
    themes.setTheme = afterPick;
    rerender(<ThemeDefault userId="u1" theme="light" />);

    expect(afterPick).not.toHaveBeenCalled();
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBe("dark");
  });

  it("keeps one Realtime subscription across picks", async () => {
    const { rerender } = render(<ThemeDefault userId="u1" theme="light" />);
    await waitFor(() => expect(channel.subscribe).toHaveBeenCalledTimes(1));
    themes.setTheme = vi.fn();
    rerender(<ThemeDefault userId="u1" theme="light" />);
    await Promise.resolve();

    expect(channel.subscribe).toHaveBeenCalledTimes(1);
    expect(removeChannel).not.toHaveBeenCalled();
  });

  it("joins Realtime as the signed-in user, so RLS lets the changes through", async () => {
    render(<ThemeDefault userId="u1" theme="light" />);

    await waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
    expect(setAuth).toHaveBeenCalled();
    expect(setAuth.mock.invocationCallOrder[0]).toBeLessThan(
      channel.subscribe.mock.invocationCallOrder[0],
    );
  });

  it("does not subscribe once unmounted before the token is set", async () => {
    let finish!: () => void;
    setAuth.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const { unmount } = render(<ThemeDefault userId="u1" theme="light" />);
    unmount();
    finish();
    await Promise.resolve();

    expect(channel.subscribe).not.toHaveBeenCalled();
  });
});
