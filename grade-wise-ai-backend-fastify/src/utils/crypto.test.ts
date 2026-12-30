import { describe, it, expect } from "vitest";
import {
  encryptSecret,
  decryptSecret,
  generateOneTimeToken,
  hashOneTimeToken,
  isEncryptionConfigured,
} from "./crypto.js";

describe("crypto utils", () => {
  it("round-trips encrypted secrets when ENCRYPTION_KEY is set", () => {
    process.env["ENCRYPTION_KEY"] = "test-key-for-vitest-only";
    const plain = "sk-test-api-key-12345";
    const encrypted = encryptSecret(plain);
    expect(encrypted).toMatch(/^enc:/);
    expect(decryptSecret(encrypted)).toBe(plain);
    delete process.env["ENCRYPTION_KEY"];
  });

  it("refuses to store secrets in plain text when the encryption key is absent", () => {
    delete process.env["ENCRYPTION_KEY"];
    expect(isEncryptionConfigured()).toBe(false);
    expect(() => encryptSecret("plain")).toThrow(/ENCRYPTION_KEY/);
  });

  it("still reads legacy plaintext values", () => {
    delete process.env["ENCRYPTION_KEY"];
    expect(decryptSecret("plain")).toBe("plain");
  });

  it("throws when decrypting an encrypted secret without ENCRYPTION_KEY", () => {
    process.env["ENCRYPTION_KEY"] = "test-key-for-vitest-only";
    const encrypted = encryptSecret("sk-secret");
    delete process.env["ENCRYPTION_KEY"];
    expect(() => decryptSecret(encrypted)).toThrow(/ENCRYPTION_KEY/);
  });

  it("throws when decrypting a malformed encrypted secret", () => {
    process.env["ENCRYPTION_KEY"] = "test-key-for-vitest-only";
    expect(() => decryptSecret("enc:only-two-parts")).toThrow(/malformed/i);
    delete process.env["ENCRYPTION_KEY"];
  });
});

describe("one-time tokens", () => {
  it("generates distinct 64-char hex tokens", () => {
    const a = generateOneTimeToken();
    const b = generateOneTimeToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it("hashes deterministically and never returns the raw token", () => {
    const token = generateOneTimeToken();
    const hash = hashOneTimeToken(token);
    expect(hash).toBe(hashOneTimeToken(token));
    expect(hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
  });
});
