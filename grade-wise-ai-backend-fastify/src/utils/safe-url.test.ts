import { describe, it, expect } from "vitest";
import { assertPublicHttpUrl, isPrivateAddress } from "./safe-url.js";

describe("safe URL utilities", () => {
  it("blocks private, loopback, link-local, reserved, and mapped addresses", () => {
    const blocked = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "192.0.2.10",
      "192.168.1.1",
      "198.18.0.1",
      "224.0.0.1",
      "240.0.0.1",
      "::",
      "::1",
      "fc00::1",
      "fe80::1",
      "ff02::1",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.1",
    ];
    for (const address of blocked) {
      expect(isPrivateAddress(address), address).toBe(true);
    }
  });

  it("allows public addresses and marks unparseable input unsafe", () => {
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("1.1.1.1")).toBe(false);
    expect(isPrivateAddress("2001:4860:4860::8888")).toBe(false);
    expect(isPrivateAddress("not-an-ip")).toBe(true);
  });

  it("rejects non-http protocols, embedded credentials, and private hosts", async () => {
    await expect(assertPublicHttpUrl("file:///etc/passwd")).rejects.toThrow();
    await expect(assertPublicHttpUrl("ftp://example.com/file")).rejects.toThrow();
    await expect(assertPublicHttpUrl("https://user:pass@example.com")).rejects.toThrow();
    await expect(assertPublicHttpUrl("http://localhost:5005")).rejects.toThrow();
    await expect(assertPublicHttpUrl("http://127.0.0.1/")).rejects.toThrow();
    await expect(assertPublicHttpUrl("http://[::1]/")).rejects.toThrow();
    await expect(assertPublicHttpUrl("http://169.254.169.254/latest/meta-data/")).rejects.toThrow();
  });

  it("accepts a public http(s) IP literal", async () => {
    const url = await assertPublicHttpUrl("https://8.8.8.8/path");
    expect(url.toString()).toBe("https://8.8.8.8/path");
  });
});
