import { beforeEach, describe, expect, it, vi } from "vitest";

const { getClaims, resetPasswordForEmail } = vi.hoisted(() => ({
  getClaims: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims, resetPasswordForEmail } }),
}));
vi.mock("@/lib/auth/dal", () => ({ verifySession: async () => ({ userId: "u1" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { sendPasswordReset } from "@/app/actions/identities";

describe("sendPasswordReset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPasswordForEmail.mockResolvedValue({ error: null });
  });

  it("mails the session's own address, through the recovery flow", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "u1", email: "me@example.com" } } });

    const result = await sendPasswordReset();

    expect(resetPasswordForEmail).toHaveBeenCalledWith("me@example.com", {
      redirectTo: expect.stringContaining("/auth/confirm?type=recovery&next=/auth/reset-password"),
    });
    expect(result).toEqual({ message: "A reset link is on its way to me@example.com." });
  });

  it("sends nothing when the account has no email", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } } });

    expect(await sendPasswordReset()).toHaveProperty("error");
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });
});
