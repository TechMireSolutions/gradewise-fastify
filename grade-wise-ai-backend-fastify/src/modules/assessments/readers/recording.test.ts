import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listener: vi.fn(), send: vi.fn(), ask: vi.fn(), remove: vi.fn(), download: vi.fn(), duration: vi.fn(), stored: new Map<string, unknown>(),
}));
vi.mock("../../../ai/recordings.js", () => ({
  findListener: mocks.listener, sendRecording: mocks.send, askAboutSection: mocks.ask, deleteRecording: mocks.remove,
}));
vi.mock("../../../utils/safe-url.js", () => ({ safeDownload: mocks.download }));
vi.mock("../../../utils/media-duration.js", () => ({ findDuration: mocks.duration }));
vi.mock("../../../utils/stored-json.js", () => ({
  readStoredJson: async (key: string) => mocks.stored.get(key) ?? null,
  storeJson: async (key: string, value: unknown) => void mocks.stored.set(key, value),
}));

import { APICallError } from "ai";
import { AppError } from "../../../utils/errors.js";
import { readRecording, readSectionReply } from "./recording.js";

const voice = { type: "file", name: "lesson.mp3", url: "https://site.example/a.mp3", mediaType: "audio/mpeg" } as const;
const video = { type: "youtube", name: "Cells", url: "https://www.youtube.com/watch?v=aircAruvnKk" } as const;
const options = { maxMinutes: 180, readCount: 0 };
const asked = () => mocks.ask.mock.calls.map(([, , { from, to }, { system }]) => ({ part: [from / 60, to / 60], what: system.startsWith("You copy") ? "screen" : "speech" }));
const sections = () => asked().filter(({ what }) => what === "speech").map(({ part }) => part);
const clock = (seconds: number) => `[${[seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":")}]`;
/** Speech without a gap: one line a minute. */
const talk = (from: number, to: number, text = "Part") =>
  Array.from({ length: (to - from) / 60 }, (_, i) => `${clock(from + i * 60)} ${i === 0 ? `${text} ${from / 60}` : `minute ${from / 60 + i}`}`).join("\n");
const said = (content: unknown) => (content as { text: string }).text.split("\n").filter((line) => !line.startsWith("minute ")).join("\n");
let path = "";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.stored.clear();
  mocks.listener.mockResolvedValue({ apiKey: "k", model: "m" });
  mocks.send.mockResolvedValue({ uri: "https://google.example/f", mediaType: "audio/mpeg", name: "files/1" });
  mocks.download.mockImplementation(async (_url: string, to: string) => {
    path = to;
    await writeFile(to, "x");
    return { size: 1, hash: "hash" };
  });
  mocks.ask.mockImplementation(async (_listener, _sent, { from, to }, { system }) => (system.startsWith("You copy") ? "SILENCE" : talk(from, to)));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

it("reads the end mark and silence", () => {
  const section = { from: 0, to: 60 };
  expect(readSectionReply("[00:00:05] Cells are small.\n=== END ===", section)).toEqual({ lines: [{ at: 5, text: "Cells are small." }], isEnd: true });
  expect(readSectionReply("[00:01] [Music]\n[00:09] (موسیقی)\n[00:20] [?] cells", section).lines).toEqual([{ at: 20, text: "[?] cells" }]);
  expect(readSectionReply("SILENCE.", section)).toEqual({ lines: [], isEnd: false });
});

describe("readRecording", () => {
  it("reads a long recording in sections, and deletes it everywhere", async () => {
    mocks.duration.mockResolvedValue(50 * 60);
    const onProgress = vi.fn();
    const { content, minutes } = await readRecording(voice, { ...options, onProgress });
    expect(content).toMatchObject({ kind: "recording", type: "text", name: "lesson.mp3" });
    expect(said(content)).toBe("Part 0\nPart 20\nPart 40");
    expect(minutes).toBe(50);
    expect(sections()).toEqual([[0, 20], [20, 40], [40, 50]]);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(existsSync(dirname(path))).toBe(false);
    expect(onProgress).toHaveBeenLastCalledWith(1);
  });

  it("deletes everything after a failure too, and then pays only for what is missing", async () => {
    mocks.duration.mockResolvedValue(40 * 60);
    mocks.ask.mockResolvedValueOnce(talk(0, 1200)).mockRejectedValueOnce(new Error("busy"));
    await expect(readRecording(voice, options)).rejects.toMatchObject({ code: "RECORDING_FAILED" });
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(existsSync(dirname(path))).toBe(false);
    mocks.ask.mockClear();
    expect(said((await readRecording(voice, options)).content)).toBe("Part 0\nPart 20");
    expect(sections()).toEqual([[20, 40]]);
    // "Read again" hears all of it.
    await readRecording(voice, { ...options, readCount: 1 });
    expect(sections()).toHaveLength(3);
  });

  it("finds the end of a recording that does not tell its length", async () => {
    mocks.duration.mockResolvedValue(null);
    mocks.ask.mockResolvedValueOnce(talk(0, 1200)).mockResolvedValueOnce(`${talk(1200, 1320)}\n=== END ===`);
    expect(said((await readRecording(voice, options)).content)).toBe("Part 0\nPart 20");
    expect(mocks.ask).toHaveBeenCalledTimes(2);
    mocks.ask.mockResolvedValue(talk(0, 1200));
    expect(said((await readRecording(voice, { ...options, readCount: 1 })).content)).toBe("Part 0");
  });

  it("hears again what the AI skipped, and only that", async () => {
    mocks.duration.mockResolvedValue(20 * 60);
    mocks.ask.mockResolvedValueOnce(`${talk(0, 300)}\n${talk(900, 1200)}`).mockResolvedValueOnce(talk(240, 900, "Missed"));
    expect(said((await readRecording(voice, options)).content)).toBe("Part 0\nMissed 4\nPart 15");
    expect(sections()).toEqual([[0, 20], [4, 15]]);
    // A whole lesson that came back as its last sentence.
    mocks.ask.mockClear();
    mocks.ask.mockResolvedValueOnce("Goodbye.").mockResolvedValueOnce(talk(0, 1200));
    expect(said((await readRecording(voice, { ...options, readCount: 1 })).content)).toContain("Part 0");
    expect(mocks.ask).toHaveBeenCalledTimes(2);
  });

  it("asks for the text on the screen by itself, and puts it where it is shown", async () => {
    mocks.ask.mockImplementation(async (_listener, _sent, { from, to }, { system }) => (system.startsWith("You copy") ? "[00:01:30] F = ma\n[00:03:10] F = ma" : talk(from, to)));
    const { content } = await readRecording({ ...video, minutes: 4 }, options);
    expect((content as { text: string }).text).toBe("Part 0\nminute 1\nOn screen: F = ma\nminute 2\nminute 3");
    expect(asked().map(({ what }) => what)).toEqual(["speech", "screen"]);
  });

  it("refuses what is too long before paying for it", async () => {
    mocks.duration.mockResolvedValue(181 * 60);
    await expect(readRecording(voice, options)).rejects.toMatchObject({ code: "RECORDING_TOO_LONG" });
    await expect(readRecording({ ...video, minutes: 50 }, { ...options, maxMinutes: 40 })).rejects.toMatchObject({ code: "RECORDING_LIMIT" });
    await expect(readRecording({ ...voice, size: 600 * 1024 * 1024 }, options)).rejects.toMatchObject({ code: "RECORDING_TOO_LARGE" });
    mocks.download.mockRejectedValue(new AppError("URL_TOO_LARGE", "x", 422));
    await expect(readRecording(voice, options)).rejects.toMatchObject({ code: "RECORDING_TOO_LARGE" });
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("gives YouTube's link to Gemini without downloading anything", async () => {
    await readRecording({ ...video, minutes: 19 }, options);
    expect(mocks.ask.mock.calls[0]?.[1]).toEqual({ uri: video.url, mediaType: "video/mp4" });
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("says when Google refuses to write down published work, which no other try changes", async () => {
    const responseBody = '{"error":{"message":"Request blocked due to copyright/recitation content.","code":"recitation"}}';
    mocks.ask.mockRejectedValue(new APICallError({ message: "", url: "", requestBodyValues: {}, statusCode: 400, responseBody }));
    await expect(readRecording({ ...video, minutes: 19 }, options)).rejects.toMatchObject({ code: "RECORDING_PUBLISHED", statusCode: 422 });
  });

  it("says when there is no Gemini key and when nobody speaks", async () => {
    mocks.ask.mockResolvedValue("SILENCE");
    await expect(readRecording({ ...video, minutes: 5 }, options)).rejects.toMatchObject({ code: "RECORDING_SILENT" });
    mocks.listener.mockResolvedValue(null);
    await expect(readRecording(video, options)).rejects.toMatchObject({ code: "RECORDING_NO_KEY" });
  });
});
