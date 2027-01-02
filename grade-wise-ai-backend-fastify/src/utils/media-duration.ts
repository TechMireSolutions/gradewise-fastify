/** Finds the length of audio and video files from their headers, without decoding them. */
import { type FileHandle, open } from "node:fs/promises";

async function readAt(file: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, Math.max(0, position));
  return buffer.subarray(0, bytesRead);
}

/** MP4, M4A, MOV and 3GP are boxes in boxes. The length is in "moov" > "mvhd". */
async function readMp4(file: FileHandle, size: number): Promise<number | null> {
  let end = size;
  for (let at = 0, boxes = 0; at + 8 <= end && boxes < 1_000; boxes++) {
    const head = await readAt(file, at, 16);
    if (head.length < 8) return null;
    const type = head.toString("latin1", 4, 8);
    const isLarge = head.readUInt32BE(0) === 1;
    const length = isLarge && head.length === 16 ? Number(head.readBigUInt64BE(8)) : head.readUInt32BE(0) || end - at;
    const start = at + (isLarge ? 16 : 8);
    if (length < 8) return null;
    if (type === "moov") {
      end = at + length;
      at = start;
    } else if (type === "mvhd") {
      const box = await readAt(file, start, 32);
      if (box.length < 32) return null;
      const isLong = box[0] === 1;
      const timescale = box.readUInt32BE(isLong ? 20 : 12);
      const duration = isLong ? Number(box.readBigUInt64BE(24)) : box.readUInt32BE(16);
      return timescale > 0 ? duration / timescale : null;
    } else at += length;
  }
  return null;
}

async function readWav(file: FileHandle, size: number): Promise<number | null> {
  const head = await readAt(file, 0, 4_096);
  const format = head.indexOf("fmt ");
  const bytesPerSecond = format >= 0 && head.length >= format + 20 ? head.readUInt32LE(format + 16) : 0;
  return bytesPerSecond > 0 ? size / bytesPerSecond : null;
}

/** The last page of an Ogg file tells how many samples came before. Opus always counts 48,000 a second. */
async function readOgg(file: FileHandle, size: number): Promise<number | null> {
  const head = await readAt(file, 0, 128);
  const tail = await readAt(file, size - 70_000, 70_000);
  const page = tail.lastIndexOf("OggS");
  const vorbis = head.indexOf("\x01vorbis", 0, "latin1");
  const rate = head.includes("OpusHead") ? 48_000 : vorbis >= 0 && head.length >= vorbis + 16 ? head.readUInt32LE(vorbis + 12) : 0;
  if (page < 0 || rate === 0 || tail.length < page + 14) return null;
  return Number(tail.readBigUInt64LE(page + 6)) / rate;
}

async function readFlac(file: FileHandle): Promise<number | null> {
  const head = await readAt(file, 0, 26);
  if (head.length < 26) return null;
  const rate = head.readUIntBE(18, 3) >> 4;
  const samples = ((head[21] ?? 0) & 0x0f) * 2 ** 32 + head.readUInt32BE(22);
  return rate > 0 && samples > 0 ? samples / rate : null;
}

const MP3_KBPS = {
  v1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  v2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const MP3_RATES = [44_100, 48_000, 32_000];

async function readMp3(file: FileHandle, size: number): Promise<number | null> {
  const tag = await readAt(file, 0, 10);
  const isTagged = tag.toString("latin1", 0, 3) === "ID3";
  const tagSize = isTagged ? 10 + [6, 7, 8, 9].reduce((sum, i) => sum * 128 + ((tag[i] ?? 0) & 0x7f), 0) : 0;
  const head = await readAt(file, tagSize, 4_096);
  for (let at = 0; at + 200 < head.length; at++) {
    const [first = 0, second = 0, third = 0] = head.subarray(at, at + 3);
    // Layer III only, with a known bitrate and sample rate.
    if (first !== 0xff || (second & 0xe6) !== 0xe2) continue;
    const isV1 = (second & 0x18) === 0x18;
    const kbps = (isV1 ? MP3_KBPS.v1 : MP3_KBPS.v2)[third >> 4] ?? 0;
    const rate = (MP3_RATES[(third >> 2) & 3] ?? 0) / (isV1 ? 1 : (second & 0x18) === 0x10 ? 2 : 4);
    if (kbps === 0 || rate === 0) continue;
    // Files with a changing bitrate count their frames in the first one.
    const frame = head.subarray(at, at + 200);
    const counter = Math.max(frame.indexOf("Xing"), frame.indexOf("Info"));
    if (counter >= 0 && ((frame[counter + 7] ?? 0) & 1) === 1 && frame.length >= counter + 12) {
      return (frame.readUInt32BE(counter + 8) * (isV1 ? 1_152 : 576)) / rate;
    }
    return ((size - tagSize) * 8) / (kbps * 1_000);
  }
  return null;
}

/** In seconds, or null when the file does not tell. */
export async function findDuration(path: string, mediaType: string): Promise<number | null> {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    switch (mediaType) {
      case "audio/m4a":
      case "video/mp4":
      case "video/quicktime":
      case "video/3gpp":
        return await readMp4(file, size);
      case "audio/wav":
        return await readWav(file, size);
      case "audio/ogg":
        return await readOgg(file, size);
      case "audio/flac":
        return await readFlac(file);
      case "audio/mpeg":
        return await readMp3(file, size);
      default:
        return null;
    }
  } finally {
    await file.close();
  }
}
