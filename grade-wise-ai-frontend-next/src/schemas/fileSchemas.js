import { z } from "zod";

const ALLOWED_GOOGLE_DRIVE_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
  "drive.usercontent.google.com",
]);

const DRIVE_FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,128}$/;

export const PDF_GOOGLE_DRIVE_MESSAGE =
  "Direct PDF uploads are not accepted. To add a PDF, please upload it to your Google Drive (set sharing to 'Anyone with the link') and paste the Google Drive link instead.";

export const FILE_CONSTANTS = {
  MAX_FILE_SIZE: 10 * 1024 * 1024,
  ALLOWED_FILE_TYPES: [
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ],
  ALLOWED_EXTENSIONS: [".doc", ".docx", ".txt", ".ppt", ".pptx", ".jpg", ".jpeg", ".png", ".webp"],
};

export function isPdfFile(file) {
  const type = (file?.type || "").toLowerCase();
  const name = (file?.name || "").toLowerCase();
  return type === "application/pdf" || name.endsWith(".pdf");
}

export function isValidGoogleDriveUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_GOOGLE_DRIVE_HOSTS.has(host)) {
      return false;
    }

    const pathname = parsed.pathname;
    const filePathMatch = pathname.match(
      /^\/file\/d\/([a-zA-Z0-9_-]+)(?:\/(?:view|preview|edit))?\/?$/
    );
    if (filePathMatch?.[1] && DRIVE_FILE_ID_PATTERN.test(filePathMatch[1])) {
      return true;
    }

    if (pathname === "/open" || pathname === "/uc") {
      const idParam = parsed.searchParams.get("id")?.trim() || "";
      if (DRIVE_FILE_ID_PATTERN.test(idParam)) {
        return true;
      }
    }

    if (host === "drive.usercontent.google.com" && pathname === "/download") {
      const idParam = parsed.searchParams.get("id")?.trim() || "";
      if (DRIVE_FILE_ID_PATTERN.test(idParam)) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}

export const googleDriveLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Google Drive link is required")
    .url("Please enter a valid URL")
    .refine(
      (val) => isValidGoogleDriveUrl(val),
      "Please enter a valid Google Drive file link (e.g. https://drive.google.com/file/d/.../view)"
    ),
  name: z
    .string()
    .trim()
    .max(200, "Title must be less than 200 characters")
    .optional()
    .or(z.literal("")),
});

export const fileSchema = z
  .object({
    name: z.string().min(1, "File name is required"),
    size: z
      .number()
      .positive("File size must be positive")
      .max(
        FILE_CONSTANTS.MAX_FILE_SIZE,
        `File size must not exceed ${FILE_CONSTANTS.MAX_FILE_SIZE / (1024 * 1024)}MB`
      ),
    type: z.string(),
  })
  .superRefine((data, ctx) => {
    if (isPdfFile(data)) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: PDF_GOOGLE_DRIVE_MESSAGE,
      });
      return;
    }
    if (!FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes(data.type)) {
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message:
          "Invalid file type. Please upload DOC, DOCX, TXT, PPT, PPTX, or image files. For PDFs, upload to Google Drive and submit the link instead.",
      });
    }
  });

export const filesArraySchema = z
  .array(fileSchema)
  .min(1, "At least one file must be selected")
  .max(10, "Cannot upload more than 10 files at once");

export function validateFiles(files) {
  try {
    const fileObjects = Array.from(files).map((file) => ({
      name: file.name,
      size: file.size,
      type: file.type,
    }));

    if (fileObjects.some(isPdfFile)) {
      return {
        success: false,
        error: PDF_GOOGLE_DRIVE_MESSAGE,
      };
    }

    filesArraySchema.parse(fileObjects);
    return { success: true, data: files };
  } catch (error) {
    return {
      success: false,
      error: error.issues?.[0]?.message || error.errors?.[0]?.message || "Invalid file selection",
    };
  }
}
