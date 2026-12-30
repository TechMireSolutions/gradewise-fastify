import crypto from "crypto";
import { AppError, UnauthorizedError } from "./errors.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer | null {
  const raw = process.env["ENCRYPTION_KEY"];
  if (!raw) return null;
  return crypto.createHash("sha256").update(raw).digest();
}

export function isEncryptionConfigured(): boolean {
  return getEncryptionKey() !== null;
}

export function isEncryptedSecret(value: string): boolean {
  return value.startsWith("enc:");
}

/**
 * Encrypts a secret with AES-256-GCM. Throws when ENCRYPTION_KEY is missing so
 * that API keys are never written to the database in plain text.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  if (!key) {
    throw new AppError(
      "ENCRYPTION_KEY_MISSING",
      "ENCRYPTION_KEY is not set on the server, so API keys cannot be stored securely.",
      500
    );
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSecret(value: string): string {
  if (!isEncryptedSecret(value)) return value;

  const key = getEncryptionKey();
  if (!key) {
    throw new AppError(
      "ENCRYPTION_KEY_MISSING",
      "ENCRYPTION_KEY is not set on the server, so stored encrypted API keys cannot be decrypted.",
      500
    );
  }

  const [, ivB64, tagB64, dataB64] = value.split(":");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new AppError(
      "INVALID_ENCRYPTED_SECRET",
      "Stored encrypted secret is malformed.",
      500
    );
  }

  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function encryptCommaSeparatedKeys(raw: string): string {
  if (!raw.trim()) return raw;
  return raw
    .split(",")
    .map((part) => encryptSecret(part.trim()))
    .join(",");
}

export function decryptCommaSeparatedKeys(raw: string): string {
  if (!raw.trim()) return raw;
  return raw
    .split(",")
    .map((part) => decryptSecret(part.trim()))
    .join(",");
}

// ─── One-time tokens (email verification, password reset) ────────────────────

const TOKEN_HASH_PREFIX = "sha256:";

/** Random URL-safe token sent to the user by email. Only its hash is stored. */
export function generateOneTimeToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/** Hash stored in the database for a one-time token. */
export function hashOneTimeToken(token: string): string {
  return TOKEN_HASH_PREFIX + crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const DEFAULT_CERTS_MAX_AGE_MS = 5 * 60 * 1000;
const MIN_CERTS_MAX_AGE_MS = 60 * 1000;
const MAX_CERTS_MAX_AGE_MS = 60 * 60 * 1000;

interface FirebaseTokenPayload {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
}

interface FirebaseCertCache {
  certificates: Record<string, string>;
  expiresAt: number;
}

const firebaseCertCache: FirebaseCertCache = {
  certificates: {},
  expiresAt: 0,
};

function parseMaxAgeMs(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return DEFAULT_CERTS_MAX_AGE_MS;
  const match = cacheControlHeader.match(/(?:^|,)\s*max-age=(\d+)/i);
  if (!match?.[1]) return DEFAULT_CERTS_MAX_AGE_MS;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds)) return DEFAULT_CERTS_MAX_AGE_MS;
  return Math.min(
    Math.max(seconds * 1000, MIN_CERTS_MAX_AGE_MS),
    MAX_CERTS_MAX_AGE_MS
  );
}

async function getFirebaseCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  const hasCachedCerts = Object.keys(firebaseCertCache.certificates).length > 0;
  if (hasCachedCerts && now < firebaseCertCache.expiresAt) {
    return firebaseCertCache.certificates;
  }

  try {
    const certsRes = await fetch(FIREBASE_CERTS_URL, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: "application/json" },
    });
    if (!certsRes.ok) throw new Error("Failed to fetch Firebase certs");
    const certs = (await certsRes.json()) as Record<string, string>;
    firebaseCertCache.certificates = certs;
    firebaseCertCache.expiresAt =
      now + parseMaxAgeMs(certsRes.headers.get("cache-control"));
    return certs;
  } catch (err) {
    if (hasCachedCerts) return firebaseCertCache.certificates;
    throw err;
  }
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<FirebaseTokenPayload> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed JWT");
  const [headerB64, payloadB64, sigB64] = parts as [string, string, string];

  const header = JSON.parse(
    Buffer.from(headerB64, "base64url").toString("utf8")
  ) as { kid?: string; alg?: string };

  if (!header.kid) throw new Error("Missing key id in token header");
  if (header.alg !== "RS256") throw new Error("Unsupported token algorithm");

  const certs = await getFirebaseCerts();

  const cert = certs[header.kid];
  if (!cert) throw new Error(`Unknown key id: ${header.kid}`);

  const pubKey = crypto.createPublicKey(cert);
  const sigBuf = Buffer.from(sigB64, "base64url");
  const data = `${headerB64}.${payloadB64}`;
  const valid = crypto.verify("RSA-SHA256", Buffer.from(data), pubKey, sigBuf);
  if (!valid) throw new Error("Invalid token signature");

  const payload = JSON.parse(
    Buffer.from(payloadB64, "base64url").toString("utf8")
  ) as FirebaseTokenPayload;

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp < now) throw new Error("Token expired");
  if (payload.iat > now + 300) throw new Error("Token issued in the future");
  if (payload.aud !== projectId) throw new Error("Invalid audience");
  if (payload.iss !== `https://securetoken.google.com/${projectId}`)
    throw new Error("Invalid issuer");

  return payload;
}

export async function verifyGoogleIdToken(idToken: string): Promise<{
  email: string;
  name: string;
  uid: string;
}> {
  const projectId = process.env["FIREBASE_PROJECT_ID"];

  if (!projectId) {
    throw new UnauthorizedError("GOOGLE_AUTH_NOT_CONFIGURED");
  }

  try {
    const payload = await verifyFirebaseIdToken(idToken, projectId);
    if (!payload.email || !payload.sub || payload.email_verified !== true) {
      throw new UnauthorizedError("INVALID_GOOGLE_TOKEN");
    }
    return {
      email: payload.email,
      name: payload.name ?? payload.email.split("@")[0] ?? "User",
      uid: payload.sub,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError("INVALID_GOOGLE_TOKEN");
  }
}
