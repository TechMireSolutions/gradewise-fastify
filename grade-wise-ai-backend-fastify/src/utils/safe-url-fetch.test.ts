import http from "node:http";
import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { safeFetchText } from "./safe-url.js";

vi.mock("axios", () => ({
  default: { get: vi.fn() },
}));

describe("safeFetchText", () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
  });

  it("blocks a loopback URL before making any request", async () => {
    const server = http.createServer((_req, res) => {
      res.end("should never be returned");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Unexpected server address");
      }
      await expect(
        safeFetchText(`http://127.0.0.1:${address.port}/`)
      ).rejects.toThrow("not allowed");
      expect(axios.get).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("rejects a redirect that points to a private address", async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      status: 302,
      headers: { location: "http://127.0.0.1:9/secret" },
      data: "",
    } as never);

    await expect(safeFetchText("https://8.8.8.8/start")).rejects.toThrow(
      "not allowed"
    );
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it("follows a redirect to another public address", async () => {
    vi.mocked(axios.get)
      .mockResolvedValueOnce({
        status: 302,
        headers: { location: "https://1.1.1.1/next" },
        data: "",
      } as never)
      .mockResolvedValueOnce({
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
        data: "Public page text",
      } as never);

    const result = await safeFetchText("https://8.8.8.8/start");

    expect(result.text).toBe("Public page text");
    expect(result.url).toBe("https://1.1.1.1/next");
    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  it("rejects non-text content types", async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      status: 200,
      headers: { "content-type": "application/octet-stream" },
      data: "binary",
    } as never);

    await expect(safeFetchText("https://8.8.8.8/file")).rejects.toThrow(
      "must return text"
    );
  });
});
