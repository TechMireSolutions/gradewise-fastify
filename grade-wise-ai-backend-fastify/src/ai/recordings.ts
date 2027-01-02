/**
 * Lets Gemini listen to audio and watch videos. A file is sent to Google in a stream, because the AI
 * library would hold all of it in memory, and is deleted there as soon as it has been read.
 */
import { createReadStream } from "node:fs";
import { request } from "node:https";
import { pipeline } from "node:stream/promises";
import { setTimeout as wait } from "node:timers/promises";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import { errorMessage } from "../utils/errors.js";
import { type EphemeralProviderConfig, logAiUsage, formatUsageLog } from "./generate.js";
import { normalizeProviderModel } from "./constants.js";
import { getGeminiAccess } from "./providers.js";
import { RECORDING_TIMEOUTS_MS } from "./timeouts.js";

const API = "https://generativelanguage.googleapis.com";
const POLL_EVERY_MS = 5_000;
const MAX_OUTPUT_TOKENS = 60_000;

/** The key that listens. A file sent with one key can only be read with the same one. */
export interface Listener {
  apiKey: string;
  model: string;
  onResult?: EphemeralProviderConfig["onResult"];
}

/** Null when nobody can listen: whoever brings a key pays with it, so the platform's never steps in. */
export async function findListener(ephemeralProvider?: EphemeralProviderConfig): Promise<Listener | null> {
  if (ephemeralProvider) {
    const { provider, model } = ephemeralProvider;
    return provider === "gemini" ? { ...ephemeralProvider, model: normalizeProviderModel(provider, model) } : null;
  }
  const keys = await getGeminiAccess();
  return keys[Math.floor(Math.random() * keys.length)] ?? null;
}

export interface SentRecording {
  uri: string;
  mediaType: string;
  /** Google's name for the file, to delete it. */
  name?: string;
}

interface GoogleFile {
  name: string;
  uri: string;
  state?: string;
}

function assertAccepted(response: Response, what: string): void {
  if (!response.ok) throw new Error(`Gemini refused to ${what} a recording (status ${response.status}).`);
}

/** Sends the bytes of the file. `fetch` cannot tell the size of a stream, which Google asks for. */
function sendBytes(url: string, path: string, size: number, signal: AbortSignal): Promise<GoogleFile> {
  return new Promise((resolve, reject) => {
    const sending = request(
      url,
      {
        method: "POST",
        signal,
        headers: { "Content-Length": size, "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (part: string) => (body += part));
        response.on("error", reject);
        response.on("end", () => {
          try {
            if (response.statusCode !== 200) throw new Error(`Gemini refused a recording (status ${response.statusCode}).`);
            resolve((JSON.parse(body) as { file: GoogleFile }).file);
          } catch (err) {
            reject(err as Error);
          }
        });
      }
    );
    pipeline(createReadStream(path), sending).catch(reject);
  });
}

export async function sendRecording(
  { apiKey }: Listener,
  { path, size, mediaType }: { path: string; size: number; mediaType: string }
): Promise<SentRecording> {
  const key = { "x-goog-api-key": apiKey };
  const opened = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: {
      ...key,
      "Content-Type": "application/json",
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(size),
      "X-Goog-Upload-Header-Content-Type": mediaType,
    },
    // The name of the instructor's file is nobody else's business.
    body: JSON.stringify({ file: { display_name: "recording" } }),
  });
  // The answer has no body, only the address in a header.
  assertAccepted(opened, "take");
  const uploadUrl = opened.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("Gemini gave no address for the recording.");

  let file = await sendBytes(uploadUrl, path, size, AbortSignal.timeout(RECORDING_TIMEOUTS_MS.upload));
  const sent: SentRecording = { uri: file.uri, mediaType, name: file.name };
  const giveUpAt = Date.now() + RECORDING_TIMEOUTS_MS.processing;
  try {
    while (file.state === "PROCESSING") {
      if (Date.now() > giveUpAt) throw new Error("Gemini took too long to open a recording.");
      await wait(POLL_EVERY_MS);
      const response = await fetch(`${API}/v1beta/${file.name}`, { headers: key, signal: AbortSignal.timeout(30_000) });
      assertAccepted(response, "open");
      file = (await response.json()) as GoogleFile;
    }
    if (file.state === "FAILED") throw new Error("Gemini could not open a recording.");
    return sent;
  } catch (err) {
    await deleteRecording({ apiKey, model: "" }, sent);
    throw err;
  }
}

/** Google deletes the file by itself after two days if this fails. */
export async function deleteRecording({ apiKey }: Listener, { name }: SentRecording): Promise<void> {
  if (!name) return;
  try {
    const response = await fetch(`${API}/v1beta/${name}`, {
      method: "DELETE",
      headers: { "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
  } catch (err) {
    console.warn("[Recordings] A recording could not be deleted at Google:", errorMessage(err));
  }
}

/** The answer to a prompt about one part of a recording. Of a video only that part is paid for. */
export async function askAboutSection(
  { apiKey, model, onResult }: Listener,
  { uri, mediaType, name }: SentRecording,
  { from, to }: { from: number; to: number },
  { system, prompt, picturesPerSecond }: { system: string; prompt: string; picturesPerSecond: number }
): Promise<string> {
  const isVideo = mediaType.startsWith("video/");
  const section = { processing: { type: "static" as const, startOffset: from, endOffset: to, fps: picturesPerSecond } };
  try {
    const { text, usage } = await generateText({
      model: createGoogleGenerativeAI({ apiKey }).interactions(model),
      system,
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      abortSignal: AbortSignal.timeout(RECORDING_TIMEOUTS_MS.section),
      // Google would otherwise keep the conversation.
      providerOptions: { google: { store: false } },
      messages: [
        {
          role: "user",
          content: [
            // By reference, or the library would download a file that is at Google already.
            // First the recording: what every call begins with is cheaper from the second call on.
            { type: "file", data: name ? { google: uri } : new URL(uri), mediaType, ...(isVideo && { providerOptions: { google: section } }) },
            { type: "text", text: prompt },
          ],
        },
      ],
    });
    logAiUsage(formatUsageLog("recording", { type: "gemini", modelName: model }, usage));
    onResult?.(null);
    return text;
  } catch (err) {
    onResult?.(err);
    throw err;
  }
}
