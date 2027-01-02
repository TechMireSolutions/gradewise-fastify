import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";
import { safeDownload, safeFetchFile } from "./safe-url.js";

vi.mock("axios", () => ({
  default: { get: vi.fn() },
}));

const stream = (...chunks: Array<string | Buffer>) => Readable.from(chunks.map((chunk) => Buffer.from(chunk)));
const answer = (data: Readable, headers: Record<string, string> = {}, status = 200) =>
  vi.mocked(axios.get).mockResolvedValueOnce({ status, headers, data } as never);

describe("safeFetchFile", () => {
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
        safeFetchFile(`http://127.0.0.1:${address.port}/`)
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
      data: stream(),
    } as never);

    await expect(safeFetchFile("https://8.8.8.8/start")).rejects.toThrow(
      "not allowed"
    );
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it("follows a redirect to another public address", async () => {
    vi.mocked(axios.get)
      .mockResolvedValueOnce({
        status: 302,
        headers: { location: "https://1.1.1.1/next" },
        data: stream(),
      } as never)
      .mockResolvedValueOnce({
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
        data: stream("Public ", "page text"),
      } as never);

    const result = await safeFetchFile("https://8.8.8.8/start");

    expect(result.buffer.toString()).toBe("Public page text");
    expect(result.url).toBe("https://1.1.1.1/next");
    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  it.each([
    [401, "URL_PRIVATE"],
    [403, "URL_PRIVATE"],
    [404, "URL_NOT_FOUND"],
    [500, "URL_FETCH_FAILED"],
  ])("says why status %i failed", async (status, code) => {
    vi.mocked(axios.get).mockResolvedValueOnce({ status, headers: {}, data: stream() } as never);
    await expect(safeFetchFile("https://8.8.8.8/file")).rejects.toMatchObject({ code });
  });

  it("tells a file that is too large from a site that does not answer", async () => {
    answer(stream("12345678901"));
    await expect(safeFetchFile("https://8.8.8.8/file", { maxBytes: 10 })).rejects.toMatchObject({ code: "URL_TOO_LARGE" });
    vi.mocked(axios.get).mockRejectedValueOnce(new Error("timeout of 8000ms exceeded"));
    await expect(safeFetchFile("https://8.8.8.8/file")).rejects.toMatchObject({ code: "URL_FETCH_FAILED" });
  });

  it("gives up on a site that stops in the middle", async () => {
    answer(new Readable({ read() {} }));
    await expect(safeFetchFile("https://8.8.8.8/file", { timeoutMs: 20 })).rejects.toMatchObject({ code: "URL_FETCH_FAILED" });
  });

  it("stops after the beginning when that is enough", async () => {
    const data = stream(Buffer.alloc(5_000, 1), Buffer.alloc(5_000, 2));
    answer(data, { "content-length": "10000" });
    const file = await safeFetchFile("https://8.8.8.8/film", { maxBytes: 6_000, stopAfterHead: (head) => head[0] === 1 });
    expect(file).toMatchObject({ isPartial: true, size: 10_000 });
    expect(file.buffer).toHaveLength(5_000);
    expect(data.destroyed).toBe(true);
  });
});

describe("safeDownload", () => {
  let folder = "";
  beforeEach(async () => {
    vi.mocked(axios.get).mockReset();
    folder = await mkdtemp(join(tmpdir(), "download-test-"));
    return () => rm(folder, { recursive: true });
  });
  const limits = { timeoutMs: 1_000, maxBytes: 10 };

  it("writes the file and tells its size", async () => {
    answer(stream("abc", "def"));
    const path = join(folder, "a");
    expect(await safeDownload("https://8.8.8.8/file", path, limits)).toMatchObject({ size: 6, hash: expect.stringMatching(/^bef57ec7/) });
    expect(await readFile(path, "utf8")).toBe("abcdef");
  });

  it("stops at the limit, whatever the website says about the size", async () => {
    answer(stream("123456", "789012"), { "content-length": "3" });
    await expect(safeDownload("https://8.8.8.8/file", join(folder, "b"), limits)).rejects.toMatchObject({ code: "URL_TOO_LARGE" });
    answer(stream("x"), { "content-length": "11" });
    await expect(safeDownload("https://8.8.8.8/file", join(folder, "c"), limits)).rejects.toMatchObject({ code: "URL_TOO_LARGE" });
  });

  it("follows no redirect into the private network", async () => {
    answer(stream(), { location: "http://169.254.169.254/latest" }, 302);
    await expect(safeDownload("https://8.8.8.8/file", join(folder, "d"), limits)).rejects.toThrow("not allowed");
    await expect(safeDownload("http://127.0.0.1/file", join(folder, "e"), limits)).rejects.toThrow("not allowed");
  });
});
