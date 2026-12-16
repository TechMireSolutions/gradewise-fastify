import { describe, it, expect } from "vitest";
import {
  createRememberToken,
  readRememberTokenUserId,
  verifyRememberToken,
  REMEMBER_TTL_SECONDS,
} from "./remember-token.js";

const user = { id: 7, password: "$2a$12$hashedpassword", uid: null };

describe("remember tokens", () => {
  it("verifies a token for the same user and credential", () => {
    const token = createRememberToken(user);
    expect(readRememberTokenUserId(token)).toBe(7);
    expect(verifyRememberToken(token, user)).toBe(true);
  });

  it("rejects a token for a different user", () => {
    const token = createRememberToken(user);
    expect(verifyRememberToken(token, { ...user, id: 8 })).toBe(false);
  });

  it("rejects a token after the password changes", () => {
    const token = createRememberToken(user);
    expect(verifyRememberToken(token, { ...user, password: "$2a$12$newhash" })).toBe(false);
  });

  it("rejects an expired token", () => {
    const issued = Date.now() - (REMEMBER_TTL_SECONDS + 60) * 1000;
    const token = createRememberToken(user, issued);
    expect(readRememberTokenUserId(token)).toBeNull();
    expect(verifyRememberToken(token, user)).toBe(false);
  });

  it("rejects a tampered token", () => {
    const [id, exp] = createRememberToken(user).split(".");
    expect(verifyRememberToken(`${id}.${exp}.forged`, user)).toBe(false);
    expect(verifyRememberToken("garbage", user)).toBe(false);
  });
});
