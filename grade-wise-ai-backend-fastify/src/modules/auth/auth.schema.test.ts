import { describe, it, expect } from "vitest";
import {
  SignupSchema,
  LoginSchema,
  GoogleAuthSchema,
  ForgotPasswordSchema,
  ChangePasswordSchema,
  RememberedLoginSchema,
} from "./auth.schema.js";

describe("Auth Module Schemas", () => {
  describe("SignupSchema", () => {
    it("accepts valid signup payloads", () => {
      const valid = {
        name: "Dr. Jane Doe",
        email: "jane.doe@example.com",
        password: "SecurePassword123!",
        captchaToken: "test-token",
      };
      const result = SignupSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("rejects invalid emails", () => {
      const invalid = {
        name: "Jane Doe",
        email: "not-an-email",
        password: "SecurePassword123!",
      };
      const result = SignupSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it("enforces the same password rules as the web forms", () => {
      const base = { name: "Jane Doe", email: "jane@example.com" };
      for (const password of ["alllowercase1!", "ALLUPPERCASE1!", "NoNumbersHere!", "NoSymbol123", "Only Space1"]) {
        expect(SignupSchema.safeParse({ ...base, password }).success).toBe(false);
      }
      expect(SignupSchema.safeParse({ ...base, password: "Password1-" }).success).toBe(true);
    });

    it("rejects passwords shorter than 8 characters", () => {
      const invalid = {
        name: "Jane Doe",
        email: "jane@example.com",
        password: "short",
      };
      const result = SignupSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it("rejects names shorter than 2 characters", () => {
      const invalid = {
        name: "J",
        email: "jane@example.com",
        password: "SecurePassword123!",
      };
      const result = SignupSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe("LoginSchema & GoogleAuthSchema", () => {
    it("accepts valid email/password login", () => {
      const result = LoginSchema.safeParse({
        signInName: "user@example.com",
        password: "p",
      });
      expect(result.success).toBe(true);
    });

    it("accepts a sign-in name in any case, and nothing in between", () => {
      const read = (signInName: string) => LoginSchema.safeParse({ signInName, password: "p" }).data?.signInName;
      expect(read(" city-1042 ")).toBe("CITY-1042");
      expect(read("City-9a-07/b")).toBe("CITY-9A-07/B");
      expect(read(" User@Example.com")).toBe("user@example.com");
      for (const wrong of ["1042", "CITY", "CITY-", "-1042", "9A-1042", "user@", "CITY 1042"]) expect(read(wrong)).toBeUndefined();
    });

    it("rejects empty password in LoginSchema", () => {
      const result = LoginSchema.safeParse({
        signInName: "user@example.com",
        password: "",
      });
      expect(result.success).toBe(false);
    });

    it("validates GoogleAuth idToken", () => {
      expect(GoogleAuthSchema.safeParse({ idToken: "valid-jwt-token" }).success).toBe(true);
      expect(GoogleAuthSchema.safeParse({ idToken: "" }).success).toBe(false);
    });
  });

  describe("Password Reset & Remembered Login Schemas", () => {
    it("validates ForgotPasswordSchema", () => {
      expect(ForgotPasswordSchema.safeParse({ email: "user@example.com" }).success).toBe(true);
      expect(ForgotPasswordSchema.safeParse({ email: "bad-email" }).success).toBe(false);
    });

    it("validates ChangePasswordSchema requiring resetId and 8+ char password", () => {
      expect(
        ChangePasswordSchema.safeParse({
          resetId: "reset-token-123",
          newPassword: "FreshSecurePassword123!",
        }).success
      ).toBe(true);

      expect(
        ChangePasswordSchema.safeParse({
          resetId: "",
          newPassword: "FreshSecurePassword123!",
        }).success
      ).toBe(false);
    });

    it("validates RememberedLoginSchema", () => {
      expect(RememberedLoginSchema.safeParse({ userId: 12 }).success).toBe(true);
      expect(RememberedLoginSchema.safeParse({ userId: 0 }).success).toBe(false);
      expect(RememberedLoginSchema.safeParse({ email: "cached@example.com" }).success).toBe(false);
    });
  });
});
