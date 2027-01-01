import { describe, it, expect } from "vitest";
import {
  AddAiKeysSchema,
  SetProviderModelSchema,
  DeleteAiKeySchema,
  TestInlineAiKeySchema,
  BulkUpdateConfigsSchema,
  ByokPolicySchema,
  EmailAccountSchema,
} from "./config.schema.js";
import { ProviderEnum, PurposeEnum } from "../../ai/constants.js";

describe("Config Module Schemas", () => {
  it("validates ProviderEnum and PurposeEnum", () => {
    expect(ProviderEnum.safeParse("gemini").success).toBe(true);
    expect(ProviderEnum.safeParse("openai").success).toBe(true);
    expect(ProviderEnum.safeParse("anthropic").success).toBe(false); // canonical is claude

    expect(PurposeEnum.safeParse("text").success).toBe(true);
    expect(PurposeEnum.safeParse("pdf").success).toBe(true);
    expect(PurposeEnum.safeParse("grading").success).toBe(true);
  });

  describe("AddAiKeysSchema & SetProviderModelSchema", () => {
    it("validates valid key addition payload", () => {
      const payload = {
        provider: "gemini",
        purpose: "text",
        keys: ["AIzaSyD-12345", "AIzaSyD-67890"],
        model: "gemini-3.5-flash-lite",
      };
      expect(AddAiKeysSchema.safeParse(payload).success).toBe(true);
    });

    it("rejects empty keys array with empty strings", () => {
      const invalid = {
        provider: "openai",
        purpose: "pdf",
        keys: [""],
      };
      expect(AddAiKeysSchema.safeParse(invalid).success).toBe(false);
    });

    it("validates SetProviderModelSchema", () => {
      expect(
        SetProviderModelSchema.safeParse({
          provider: "claude",
          purpose: "text",
          model: "claude-sonnet-4-6",
        }).success
      ).toBe(true);

      expect(
        SetProviderModelSchema.safeParse({
          provider: "claude",
          purpose: "text",
          model: "",
        }).success
      ).toBe(false);
    });
  });

  describe("DeleteAiKeySchema & TestAiKeySchema", () => {
    it("validates non-negative keyIndex", () => {
      expect(
        DeleteAiKeySchema.safeParse({
          provider: "groq",
          purpose: "text",
          keyIndex: 0,
        }).success
      ).toBe(true);

      expect(
        DeleteAiKeySchema.safeParse({
          provider: "groq",
          purpose: "text",
          keyIndex: -1,
        }).success
      ).toBe(false);
    });

    it("validates TestInlineAiKeySchema", () => {
      expect(
        TestInlineAiKeySchema.safeParse({
          provider: "deepseek",
          apiKey: "sk-deepseek-123",
          model: "deepseek-chat",
        }).success
      ).toBe(true);
    });
  });

  describe("BulkUpdateConfigsSchema", () => {
    it("validates list of key-value pairs", () => {
      const payload = {
        configs: [
          { key: "TEXT_GEMINI_KEYS", value: "a,b" },
          { key: "GRADING_OPENAI_MODEL", value: "gpt" },
        ],
      };
      expect(BulkUpdateConfigsSchema.safeParse(payload).success).toBe(true);
    });

    it("changes AI settings only: the others are the super admin's", () => {
      for (const key of ["EMAIL_USER", "EMAIL_PASS", "RECAPTCHA_SECRET_KEY", "FIREBASE_PROJECT_ID", "SESSION_HOURS", "ANYTHING"]) {
        expect(BulkUpdateConfigsSchema.safeParse({ configs: [{ key, value: "x" }] }).success).toBe(false);
      }
    });
  });

  describe("EmailAccountSchema", () => {
    it("accepts an App Password as Google shows it and refuses a normal password", () => {
      expect(EmailAccountSchema.parse({ address: " School@Gmail.com ", appPassword: "abcd efgh ijkl mnop" })).toEqual({
        address: "school@gmail.com",
        appPassword: "abcdefghijklmnop",
      });
      expect(EmailAccountSchema.safeParse({ address: "a@gmail.com", appPassword: "MyPassword1!" }).success).toBe(false);
    });
  });

  describe("ByokPolicySchema", () => {
    it("accepts disabled/optional/required per role and rejects unknown modes", () => {
      expect(
        ByokPolicySchema.safeParse({ instructor: "required", student: "optional" }).success
      ).toBe(true);
      expect(
        ByokPolicySchema.safeParse({ instructor: "sometimes", student: "optional" }).success
      ).toBe(false);
    });
  });
});
