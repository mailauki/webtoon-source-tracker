import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { saveTheme, setTheme, state } = vi.hoisted(() => ({
  saveTheme: vi.fn(async () => ({})),
  setTheme: vi.fn(),
  state: { theme: "system" as string | undefined },
}));
vi.mock("@/app/actions/theme", () => ({ saveTheme }));
vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: state.theme, setTheme }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { ACCOUNT_THEME_KEY } from "@/components/theme-default";
import { useThemeChoice } from "@/components/use-theme-choice";

// The environment's own localStorage is Node's, which lacks parts of the Web
// Storage API; an in-memory one gives each test a clean slate.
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
  saveTheme.mockClear();
  setTheme.mockClear();
  state.theme = "system";
  vi.stubGlobal("localStorage", memoryStorage());
});

describe("useThemeChoice", () => {
  it("saves a signed-in pick to the account and marks the device as following it", async () => {
    const { result } = renderHook(() => useThemeChoice({ saveToAccount: true }));

    await act(async () => result.current.pick("dark"));

    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(saveTheme).toHaveBeenCalledWith("dark");
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBe("dark");
  });

  it("changes only the device on a signed-out page", async () => {
    const { result } = renderHook(() => useThemeChoice({ saveToAccount: false }));

    await act(async () => result.current.pick("light"));

    expect(setTheme).toHaveBeenCalledWith("light");
    expect(saveTheme).not.toHaveBeenCalled();
    expect(localStorage.getItem(ACCOUNT_THEME_KEY)).toBeNull();
  });

  it("does nothing when the theme already chosen is picked again", async () => {
    state.theme = "dark";
    const { result } = renderHook(() => useThemeChoice({ saveToAccount: true }));

    await act(async () => result.current.pick("dark"));

    expect(setTheme).not.toHaveBeenCalled();
    expect(saveTheme).not.toHaveBeenCalled();
  });

  it("reports the device's theme, so both controls show the same choice", () => {
    state.theme = "light";
    const header = renderHook(() => useThemeChoice({ saveToAccount: true }));
    const settings = renderHook(() =>
      useThemeChoice({ saveToAccount: true, saved: "dark" }),
    );

    expect(header.result.current.current).toBe("light");
    expect(settings.result.current.current).toBe("light");
  });
});
