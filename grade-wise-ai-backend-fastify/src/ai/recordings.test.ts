import { createServer, request as httpRequest, type IncomingHttpHeaders, type Server } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ port: 0, keys: vi.fn(), generate: vi.fn() }));
// The bytes go to a server in this test instead of Google.
vi.mock("node:https", () => ({
  request: (url: string, options: object, onResponse: never) => httpRequest(`http://127.0.0.1:${mocks.port}${new URL(url).pathname}`, options, onResponse),
}));
vi.mock("node:timers/promises", () => ({ setTimeout: async () => undefined }));
vi.mock("./providers.js", () => ({ getGeminiAccess: mocks.keys }));
vi.mock("ai", () => ({ generateText: mocks.generate }));

import { askAboutSection, deleteRecording, findListener, sendRecording } from "./recordings.js";

const listener = { apiKey: "secret", model: "gemini-test" };
const calls: Array<{ method: string; url: string; headers: Headers }> = [];
let states: string[] = [];
let received = { body: "", headers: {} as IncomingHttpHeaders };
let server: Server;
let folder = "";

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "recordings-test-"));
  await writeFile(join(folder, "voice"), "sound");
  server = createServer((request, response) => {
    received = { body: "", headers: request.headers };
    request.on("data", (part) => (received.body += part));
    request.on("end", () => response.end(JSON.stringify({ file: { name: "files/1", uri: "https://google.example/files/1", state: states.shift() } })));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  mocks.port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  server.close();
  await rm(folder, { recursive: true });
});

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push({ method: init.method ?? "GET", url, headers: new Headers(init.headers) });
    if (url.includes("/upload/")) return new Response("", { headers: { "x-goog-upload-url": "https://upload.example/session" } });
    return Response.json({ name: "files/1", uri: "https://google.example/files/1", state: states.shift() });
  });
});

describe("sendRecording", () => {
  const file = () => ({ path: join(folder, "voice"), size: 5, mediaType: "audio/mpeg" });

  it("streams the file and waits until Google has opened it", async () => {
    states = ["PROCESSING", "PROCESSING", "ACTIVE"];
    expect(await sendRecording(listener, file())).toEqual({ uri: "https://google.example/files/1", mediaType: "audio/mpeg", name: "files/1" });
    expect(received.body).toBe("sound");
    expect(received.headers).toMatchObject({ "content-length": "5", "x-goog-upload-command": "upload, finalize" });
    expect(calls.map(({ method }) => method)).toEqual(["POST", "GET", "GET"]);
    // The key goes in a header, because addresses end up in logs.
    expect(calls.every(({ url, headers }) => !url.includes("secret") && headers.get("x-goog-api-key") === "secret")).toBe(true);
  });

  it("deletes a file that Google cannot open", async () => {
    states = ["PROCESSING", "FAILED"];
    await expect(sendRecording(listener, file())).rejects.toThrow("could not open");
    expect(calls.at(-1)).toMatchObject({ method: "DELETE", url: expect.stringContaining("/v1beta/files/1") });
  });
});

it("never fails because a file could not be deleted", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
  await expect(deleteRecording(listener, { uri: "", mediaType: "", name: "files/1" })).resolves.toBeUndefined();
});

describe("findListener", () => {
  it("never pays with the platform's key for someone who brings another one", async () => {
    mocks.keys.mockResolvedValue([listener]);
    expect(await findListener({ provider: "openai", apiKey: "o", model: "gpt" })).toBeNull();
    expect(await findListener({ provider: "gemini", apiKey: "own", model: "gemini-test" })).toMatchObject({ apiKey: "own" });
    expect(await findListener()).toEqual(listener);
    mocks.keys.mockResolvedValue([]);
    expect(await findListener()).toBeNull();
  });
});

describe("askAboutSection", () => {
  const ask = (mediaType: string, name?: string) => askAboutSection(listener, { uri: "https://google.example/files/1", mediaType, name }, { from: 1200, to: 2400 }, { system: "s", prompt: "p", picturesPerSecond: 0.1 });
  const sent = () => mocks.generate.mock.lastCall?.[0];

  it("cuts a video to its section, and keeps nothing at Google", async () => {
    mocks.generate.mockResolvedValue({ text: "Cells", usage: {} });
    expect(await ask("video/mp4")).toBe("Cells");
    expect(sent().messages[0].content[0].providerOptions.google.processing).toEqual({ type: "static", startOffset: 1200, endOffset: 2400, fps: 0.1 });
    expect(sent().providerOptions.google.store).toBe(false);
    expect(sent().messages[0].content[0].data).toBeInstanceOf(URL);
    await ask("audio/mpeg", "files/1");
    // The library downloads addresses that it does not know.
    expect(sent().messages[0].content[0].data).toEqual({ google: "https://google.example/files/1" });
    expect(sent().messages[0].content[0]).not.toHaveProperty("providerOptions");
  });
});
