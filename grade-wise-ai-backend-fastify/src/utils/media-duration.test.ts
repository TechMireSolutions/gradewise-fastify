import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { findDuration } from "./media-duration.js";

let folder = "";
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "duration-test-"));
});
afterAll(() => rm(folder, { recursive: true }));

async function measure(mediaType: string, ...parts: Array<Buffer | string | number[]>) {
  const path = join(folder, "file");
  await writeFile(path, Buffer.concat(parts.map((part) => (typeof part === "string" ? Buffer.from(part, "latin1") : Buffer.from(part)))));
  return findDuration(path, mediaType);
}
const u32 = (value: number) => {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value);
  return buffer;
};
const le32 = (value: number) => u32(value).reverse();
const box = (type: string, body: Buffer) => Buffer.concat([u32(body.length + 8), Buffer.from(type), body]);

it("finds the length of an MP4, also when its header is at the end", async () => {
  const header = box("mvhd", Buffer.concat([Buffer.alloc(12), u32(1_000), u32(90_000), Buffer.alloc(80)]));
  expect(await measure("video/mp4", box("ftyp", Buffer.from("isom")), box("mdat", Buffer.alloc(5_000)), box("moov", header))).toBe(90);
});

it("finds the length of WAV, FLAC, Opus and MP3", async () => {
  const wav = ["RIFF", Buffer.alloc(4), "WAVEfmt ", le32(16), Buffer.alloc(8), le32(1_000), Buffer.alloc(4), Buffer.alloc(9_964)] as const;
  expect(await measure("audio/wav", ...wav)).toBeCloseTo(10, 0);
  // 44,100 samples a second, 441,000 samples.
  expect(await measure("audio/flac", "fLaC", Buffer.alloc(14), [0x0a, 0xc4, 0x40, 0xf0], u32(441_000), Buffer.alloc(20))).toBe(10);
  const end = Buffer.alloc(8);
  end.writeBigUInt64LE(480_000n);
  expect(await measure("audio/ogg", "OggS", Buffer.alloc(24), "OpusHead", Buffer.alloc(200), "OggS", [0, 4], end, Buffer.alloc(20))).toBe(10);
  // 128 kbit/s is 16,000 bytes a second.
  expect(await measure("audio/mpeg", [0xff, 0xfb, 0x90, 0], Buffer.alloc(159_996))).toBe(10);
});

it("does not guess, and does not hang on a damaged file", async () => {
  expect(await measure("video/webm", "anything")).toBeNull();
  expect(await measure("video/mp4", Buffer.alloc(500))).toBeNull();
  expect(await measure("audio/mpeg", "no frames here")).toBeNull();
  expect(await measure("audio/ogg", "")).toBeNull();
});
