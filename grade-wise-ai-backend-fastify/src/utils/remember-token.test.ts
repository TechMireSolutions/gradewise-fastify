import { describe, it, expect } from "vitest";
import {
  createRememberToken,
  readRememberTokenUserId,
  verifyRememberToken,
} from "./remember-token.js";

const user = { id: 7, password: "$2a$12$hashedpassword", uid: null };

describe("remember tokens", () => {
  it("verifies a token for the same user and credential", () => {
    const token = createRememberToken(user, 30);
    expect(readRememberTokenUserId(token)).toBe(7);
    expect(verifyRememberToken(token, user)).toBe(true);
  });

  it("rejects a token for a different user", () => {
    const token = createRememberToken(user, 30);
    expect(verifyRememberToken(token, { ...user, id: 8 })).toBe(false);
  });

  it("rejects a token after the password changes", () => {
    const token = createRememberToken(user, 30);
    expect(verifyRememberToken(token, { ...user, password: "$2a$12$newhash" })).toBe(false);
  });

  it("rejects an expired token", () => {
    const issued = Date.now() - (30 * 86_400 + 60) * 1000;
    const token = createRememberToken(user, 30, issued);
    expect(readRememberTokenUserId(token)).toBeNull();
    expect(verifyRememberToken(token, user)).toBe(false);
  });

  it("rejects a tampered token", () => {
    const [id, exp] = createRememberToken(user, 30).split(".");
    expect(verifyRememberToken(`${id}.${exp}.forged`, user)).toBe(false);
    expect(verifyRememberToken("garbage", user)).toBe(false);
  });
});
