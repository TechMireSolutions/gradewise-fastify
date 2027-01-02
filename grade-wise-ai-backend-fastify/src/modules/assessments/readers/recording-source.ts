/** What is known about a recording before the AI listens to it. */
import { AppError } from "../../../utils/errors.js";
import { safeFetchFile } from "../../../utils/safe-url.js";

interface RecordingDetails {
  name: string;
  url: string;
  /** Missing when the website does not tell. */
  minutes?: number;
}

export type RecordingSource =
  | (RecordingDetails & { type: "file"; mediaType: string; size?: number })
  | (RecordingDetails & { type: "youtube" });

const PAGE_OPTIONS = { timeoutMs: 10_000, maxBytes: 8_000_000 };

/** The length of a video from its page. Nothing depends on it, because YouTube may change the page. */
async function findMinutes(url: string): Promise<number | undefined> {
  try {
    const page = (await safeFetchFile(url, PAGE_OPTIONS)).buffer.toString("utf8");
    const seconds = Number(/"lengthSeconds":"(\d+)"/.exec(page)?.[1]);
    return seconds > 0 ? Math.ceil(seconds / 60) : undefined;
  } catch {
    return undefined;
  }
}

/** Asks YouTube for the title, which it tells only about videos that everyone may see. */
export async function describeVideo(videoId: string): Promise<RecordingSource> {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  let answer: unknown;
  try {
    const query = new URLSearchParams({ url, format: "json" });
    answer = JSON.parse((await safeFetchFile(`https://www.youtube.com/oembed?${query}`, PAGE_OPTIONS)).buffer.toString("utf8"));
  } catch (err) {
    const isTemporary = err instanceof AppError && ["URL_BUSY", "URL_FETCH_FAILED"].includes(err.code) && !/status 400/.test(err.message);
    throw isTemporary ? err : new AppError("VIDEO_PRIVATE", "The video is not public.", 422);
  }
  const title = (answer as { title?: unknown } | null)?.title;
  const minutes = await findMinutes(url);
  return { type: "youtube", name: typeof title === "string" && title ? title : "YouTube video", url, ...(minutes && { minutes }) };
}

export const MAX_RECORDING = { minutes: 180, bytes: 500 * 1024 * 1024 };

/** The code of what makes a recording too much to read, as far as that is known before it is downloaded. */
export function findRecordingProblem(source: RecordingSource): "RECORDING_TOO_LONG" | "RECORDING_TOO_LARGE" | null {
  if ((source.minutes ?? 0) > MAX_RECORDING.minutes) return "RECORDING_TOO_LONG";
  return source.type === "file" && (source.size ?? 0) > MAX_RECORDING.bytes ? "RECORDING_TOO_LARGE" : null;
}
