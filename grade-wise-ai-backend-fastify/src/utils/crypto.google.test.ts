import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import crypto from "node:crypto";
import { verifyGoogleIdToken } from "./crypto.js";

describe("Google ID token verification", () => {
  const projectId = "gradewise-test-project";
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const kid = "test-key";

  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ [kid]: publicKeyPem }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=300",
      },
    })
  );

  function createToken(
    overrides: Record<string, unknown> = {},
    header: Record<string, unknown> = { alg: "RS256", kid }
  ): string {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: "firebase-user-123",
      email: "student@example.com",
      email_verified: true,
      name: "Student",
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      iat: now,
      exp: now + 3600,
      ...overrides,
    };
    const head = Buffer.from(JSON.stringify(header)).toString("base64url");
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto
      .sign("RSA-SHA256", Buffer.from(`${head}.${body}`), privateKey)
      .toString("base64url");
    return `${head}.${body}.${signature}`;
  }

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("accepts a signed token with a verified email", async () => {
    await expect(verifyGoogleIdToken(createToken({ auth_time: 1_700_000_000 }), projectId)).resolves.toEqual({
      email: "student@example.com",
      name: "Student",
      uid: "firebase-user-123",
      signedInAt: new Date(1_700_000_000_000),
    });
  });

  it("rejects a token whose email is not verified", async () => {
    await expect(
      verifyGoogleIdToken(createToken({ email_verified: false }), projectId)
    ).rejects.toThrow("INVALID_GOOGLE_TOKEN");
  });

  it("rejects unsupported signing algorithms and mismatched audiences", async () => {
    await expect(
      verifyGoogleIdToken(createToken({}, { alg: "none", kid }), projectId)
    ).rejects.toThrow("INVALID_GOOGLE_TOKEN");
    await expect(
      verifyGoogleIdToken(createToken({ aud: "some-other-project" }), projectId)
    ).rejects.toThrow("INVALID_GOOGLE_TOKEN");
  });

  it("rejects tokens issued in the future", async () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    await expect(
      verifyGoogleIdToken(createToken({ iat: future }), projectId)
    ).rejects.toThrow("INVALID_GOOGLE_TOKEN");
  });
});
