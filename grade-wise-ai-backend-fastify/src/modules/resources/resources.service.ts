import { db, resources } from "../../db/index.js";
import { eq, or, sql } from "drizzle-orm";
import type { Resource } from "../../db/schema.js";
import mammoth from "mammoth";
import { AppError, ForbiddenError, NotFoundError, ValidationError } from "../../utils/errors.js";
import {
  fetchGoogleDrivePdf,
  isGoogleDriveHost,
  isGoogleDriveUrl,
} from "./google-drive.js";
import { ensureResourceBookIdentity } from "../assessments/book-identity.service.js";
import type { SourcePage } from "../assessments/source-pages.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";

export const PDF_UPLOAD_REJECTED_MESSAGE =
  "Direct PDF uploads are not accepted. Please upload your PDF to Google Drive (set sharing to 'Anyone with the link') and submit the Google Drive link instead.";

export function isPdfFile(file: { filename?: string; mimetype?: string }): boolean {
  const mimetype = (file.mimetype ?? "").toLowerCase();
  const ext = (file.filename ?? "").split(".").pop()?.toLowerCase() ?? "";
  return mimetype === "application/pdf" || ext === "pdf";
}

export async function getResourcesService(userId: number): Promise<Resource[]> {
  return db
    .select()
    .from(resources)
    .where(or(eq(resources.uploadedBy, userId), eq(resources.visibility, "public")))
    .orderBy(sql`${resources.createdAt} DESC`);
}

export async function extractTextFromFile(file: {
  buffer: Buffer;
  filename: string;
  mimetype: string;
}): Promise<string> {
  const mimetype = file.mimetype ?? "";
  const ext = (file.filename ?? "").split(".").pop()?.toLowerCase() ?? "";

  try {
    if (
      mimetype.includes("text/") ||
      ["txt", "md", "csv", "json"].includes(ext)
    ) {
      return file.buffer.toString("utf8").replace(/\u0000/g, "").trim();
    }

    if (
      mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      ext === "docx"
    ) {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      return (result.value ?? "").trim();
    }
  } catch (err) {
    console.warn(`[Resources] Failed to extract text from ${file.filename}:`, err);
  }

  return "";
}

export async function uploadResourceService(
  files: Array<{ buffer: Buffer; filename: string; mimetype: string }>,
  userId: number,
  name?: string,
  url?: string,
  visibility: "private" | "public" = "private"
): Promise<{ uploaded: Resource[]; skipped: string[] }> {
  if (files.some((file) => isPdfFile(file))) {
    throw new AppError("PDF_UPLOAD_NOT_ALLOWED", PDF_UPLOAD_REJECTED_MESSAGE, 400);
  }

  const uploaded: Resource[] = [];
  const skipped: string[] = [];

  const trimmedUrl = url?.trim();
  if (trimmedUrl && files.length === 0) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      throw new ValidationError("Please provide a valid URL.");
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      throw new ValidationError("Please provide a valid URL.");
    }

    if (isGoogleDriveHost(trimmedUrl) || isGoogleDriveUrl(trimmedUrl)) {
      const fetched = await fetchGoogleDrivePdf(trimmedUrl);
      const [inserted] = await db.insert(resources).values({
        name: name?.trim() || fetched.filename,
        url: trimmedUrl,
        contentType: "url",
        fileType: "application/pdf",
        fileSize: fetched.buffer.length,
        visibility: visibility || "private",
        uploadedBy: userId,
      }).returning();

      if (inserted) {
        uploaded.push(inserted);
        const pages = fetched.pages.length > 0 ? fetched.pages : [fetched.text];
        const sourcePages: SourcePage[] = [];
        for (let i = 0; i < pages.length; i++) {
          const pageText = pages[i];
          if (!pageText) continue;
          sourcePages.push({
            pageNumber: i + 1,
            sourceName: inserted.name,
            resourceId: inserted.id,
            text: pageText.trim(),
          });
          await db.execute(sql`
            INSERT INTO resource_chunks (resource_id, chunk_text, chunk_index)
            VALUES (${inserted.id}, ${pageText}, ${i})
          `);
        }

        // Layer 1: generate the whole-book identity card once at ingestion.
        // Best-effort — assessment generation lazily retries if this fails.
        if (sourcePages.length > 0) {
          let ephemeralProvider: EphemeralProviderConfig | null = null;
          try {
            ephemeralProvider = await getInstructorEphemeralProvider(userId);
          } catch {
            // Resource ingestion must not fail solely because a required
            // instructor key is missing; generation endpoints enforce policy.
            ephemeralProvider = null;
          }
          const card = await ensureResourceBookIdentity(
            {
              id: inserted.id,
              name: inserted.name,
              bookIdentity: inserted.bookIdentity,
              bookIdentityHash: inserted.bookIdentityHash,
            },
            sourcePages,
            ephemeralProvider ?? undefined
          );
          if (card) inserted.bookIdentity = card;
        }
      }
      return { uploaded, skipped };
    }

    const [inserted] = await db.insert(resources).values({
      name: name?.trim() || trimmedUrl,
      url: trimmedUrl,
      contentType: "url",
      visibility: visibility || "private",
      uploadedBy: userId,
    }).returning();

    if (inserted) {
      uploaded.push(inserted);
      await db.execute(sql`
        INSERT INTO resource_chunks (resource_id, chunk_text, chunk_index)
        VALUES (${inserted.id}, ${trimmedUrl}, 0)
      `);
    }
    return { uploaded, skipped };
  }

  for (const file of files) {
    const extractedText = await extractTextFromFile(file);
    if (!extractedText) {
      skipped.push(file.filename ?? "unnamed file");
      continue;
    }

    const [inserted] = await db.insert(resources).values({
      name: name || file.filename,
      fileType: file.mimetype,
      fileSize: file.buffer.length,
      visibility: visibility || "private",
      uploadedBy: userId,
    }).returning();

    if (inserted) {
      uploaded.push(inserted);
      await db.execute(sql`
        INSERT INTO resource_chunks (resource_id, chunk_text, chunk_index)
        VALUES (${inserted.id}, ${extractedText}, 0)
      `);
    }
  }
  return { uploaded, skipped };
}

export async function deleteResourceService(
  id: number,
  userId: number,
  role: string
): Promise<void> {
  const [existing] = await db
    .select({ id: resources.id, uploadedBy: resources.uploadedBy })
    .from(resources)
    .where(eq(resources.id, id))
    .limit(1);

  if (!existing) throw new NotFoundError("Resource");
  if (!["admin", "super_admin"].includes(role) && existing.uploadedBy !== userId) {
    throw new ForbiddenError("Access denied to this resource");
  }

  await db.execute(sql`DELETE FROM resource_chunks WHERE resource_id = ${id}`);
  await db.delete(resources).where(eq(resources.id, id));
}
