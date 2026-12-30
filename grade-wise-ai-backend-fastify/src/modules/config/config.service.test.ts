import { describe, it, expect } from "vitest";
import { maskKey } from "../../utils/api-keys.js";

describe("Config Service Helpers", () => {
  describe("maskKey", () => {
    it("returns full bullet mask for empty or short keys (length <= 8)", () => {
      expect(maskKey("")).toBe("••••••••");
      expect(maskKey("1234")).toBe("••••••••");
      expect(maskKey("12345678")).toBe("••••••••");
    });

    it("masks middle of standard length API keys preserving 6 prefix and 4 suffix chars", () => {
      const standardKey = "sk-proj-1234567890abcdef";
      const masked = maskKey(standardKey);
      expect(masked).toBe("sk-pro••••cdef");
      expect(masked.startsWith("sk-pro")).toBe(true);
      expect(masked.endsWith("cdef")).toBe(true);
      expect(masked.includes("••••")).toBe(true);
    });

    it("masks keys with length just above 8 correctly", () => {
      const nineCharKey = "123456789";
      expect(maskKey(nineCharKey)).toBe("123456••••6789");
    });
  });
});

describe("encryptKeyList", () => {
  it("encrypts plaintext keys and keeps already-encrypted ones", async () => {
    const { encryptKeyList } = await import("./config.service.js");
    const { decryptSecret, encryptSecret } = await import("../../utils/crypto.js");
    process.env["ENCRYPTION_KEY"] = "test-key-for-vitest-only";
    const existing = encryptSecret("sk-old");
    const result = encryptKeyList(` sk-new , ${existing},,`);
    const parts = result.split(",");
    expect(parts).toHaveLength(2);
    expect(parts.every((p) => p.startsWith("enc:"))).toBe(true);
    expect(parts[1]).toBe(existing);
    expect(decryptSecret(parts[0]!)).toBe("sk-new");
    delete process.env["ENCRYPTION_KEY"];
  });

  it("refuses to save plaintext keys without ENCRYPTION_KEY", async () => {
    const { encryptKeyList } = await import("./config.service.js");
    delete process.env["ENCRYPTION_KEY"];
    expect(() => encryptKeyList("sk-new")).toThrow(/ENCRYPTION_KEY/);
  });
});
