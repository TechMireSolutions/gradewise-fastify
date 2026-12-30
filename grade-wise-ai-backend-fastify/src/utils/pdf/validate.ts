import type { PdfValidationResult, PhysicalPaperOptions } from "./types.js";

/** True when the bytes start with the PDF file signature. */
export function hasPdfSignature(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

export function validateAndProcessPdf(
  buffer: Buffer,
  options?: Partial<PhysicalPaperOptions>
): PdfValidationResult {
  const issues: string[] = [];

  if (!Buffer.isBuffer(buffer) || buffer.length < 200) {
    issues.push("Generated PDF stream is empty or corrupt (< 200 bytes)");
    return { isValid: false, issues, buffer };
  }

  // Check PDF signature header
  if (!hasPdfSignature(buffer)) {
    issues.push("Missing valid %PDF- magic signature header");
  }

  // Check EOF trailer
  const tail = buffer.toString("binary", Math.max(0, buffer.length - 2048));
  if (!tail.includes("%%EOF")) {
    issues.push("Truncated PDF structure: Missing %%EOF trailer marker");
  }

  // Validate critical paper option constraints
  if (options) {
    if (options.totalMarks !== undefined && options.totalMarks <= 0) {
      issues.push("Total marks must be a positive numeric value");
    }
    if (options.paperTime !== undefined && options.paperTime.trim() === "") {
      issues.push("Paper time field is empty or unformatted");
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
    buffer,
  };
}
