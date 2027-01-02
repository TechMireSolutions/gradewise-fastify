import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  source: {} as Record<string, unknown>, saved: [] as Array<Record<string, unknown>>, open: vi.fn(), key: vi.fn(), hear: vi.fn(), ask: vi.fn(), minutes: "0",
}));
vi.mock("../../db/index.js", () => ({
  db: {
    update: () => ({
      set: (values: Record<string, unknown>) => {
        mocks.saved.push(values);
        return { where: () => Object.assign(Promise.resolve([]), { returning: async () => [mocks.source] }) };
      },
    }),
    select: (fields?: unknown) => ({
      from: () => ({ where: () => (fields ? Promise.resolve([{ minutes: mocks.minutes }]) : { limit: async () => [{ id: 7 }] }) }),
    }),
  },
}));
vi.mock("../config/assessment-ai-key.js", () => ({
  resolveAssessmentAiKey: mocks.key,
  isInstituteKeyProblem: (err: Error) => err.message === "institute key",
}));
vi.mock("./source-links.js", () => ({ openSourceLink: mocks.open }));
vi.mock("./source-check.js", () => ({ checkParts: mocks.ask }));
vi.mock("./readers/recording.js", () => ({ readRecording: mocks.hear }));

import { AppError } from "../../utils/errors.js";
import { readSource } from "./source-reading.service.js";

const options = { mayReadRecordings: false, isLastTry: false };
const page = { kind: "web_page", type: "text", name: "Site", text: "Cells are small." };
const last = () => mocks.saved.filter(({ status }) => status).at(-1);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.saved = [];
  mocks.minutes = "0";
  mocks.key.mockResolvedValue(undefined);
  mocks.source = { id: 1, assessmentId: 7, url: "https://site.example/", readCount: 0, tries: 1, content: null, choices: {} };
  mocks.open.mockResolvedValue({ type: "file", read: async () => page });
  mocks.ask.mockImplementation(async (_name: string, parts: unknown) => ({ parts }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("readSource", () => {
  it("stores the parts, and lets previews and prepared exams know", async () => {
    expect(await readSource(1, options)).toBe("done");
    expect(last()).toMatchObject({ status: "ready", kind: "web_page", name: "Site", choices: {}, content: { parts: [{ id: 0, text: page.text }] } });
    expect(mocks.saved.at(-1)).toHaveProperty("updatedAt");
  });

  it("tries again after a failure that may pass, and keeps the reason in the end", async () => {
    mocks.open.mockRejectedValue(new AppError("URL_BUSY", "busy", 503));
    await expect(readSource(1, options)).rejects.toThrow("busy");
    expect(last()).toMatchObject({ status: "waiting" });
    await readSource(1, { ...options, isLastTry: true });
    expect(last()).toMatchObject({ status: "failed", failure: "URL_BUSY" });
  });

  it("does not repeat what cannot work", async () => {
    mocks.key.mockRejectedValue(new Error("institute key"));
    expect(await readSource(1, options)).toBe("done");
    expect(last()).toMatchObject({ status: "failed", failure: "KEY_PROBLEM" });
  });

  it("leaves recordings to their own queue", async () => {
    mocks.open.mockResolvedValue({ type: "recording", recording: { name: "lesson.mp3" } });
    expect(await readSource(1, options)).toBe("later");
    expect(mocks.saved.at(-1)).toMatchObject({ kind: "recording", name: "lesson.mp3" });
    expect(mocks.hear).not.toHaveBeenCalled();
  });

  it("lets the platform's key listen for three hours in one assessment, and someone's own key always", async () => {
    mocks.open.mockResolvedValue({ type: "recording", recording: { name: "lesson.mp3" } });
    mocks.hear.mockResolvedValue({ content: { ...page, kind: "recording" }, minutes: 30 });
    mocks.minutes = "150";
    await readSource(1, { ...options, mayReadRecordings: true });
    expect(mocks.hear.mock.calls[0]?.[1]).toMatchObject({ maxMinutes: 30 });
    expect(last()).toMatchObject({ status: "ready", minutes: 30 });
    mocks.key.mockResolvedValue({ provider: "gemini", apiKey: "k" });
    await readSource(1, { ...options, mayReadRecordings: true });
    expect(mocks.hear.mock.calls[1]?.[1]).toMatchObject({ maxMinutes: 180 });
  });

  it("gives up a file that stops the worker every time", async () => {
    mocks.source = { ...mocks.source, tries: 9 };
    await readSource(1, options);
    expect(last()).toMatchObject({ status: "failed" });
    expect(mocks.open).not.toHaveBeenCalled();
  });
});
