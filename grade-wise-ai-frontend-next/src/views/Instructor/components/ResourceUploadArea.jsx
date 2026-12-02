import { cn } from "@/lib/cn.js";
import { accentPanel, btn, focusRing } from "@/lib/ui.js";
import {
  FaUpload,
  FaInfoCircle,
  FaDatabase,
  FaGoogleDrive,
  FaLink,
} from "react-icons/fa";
import { Button, Input, Label } from "@/components/ui";
import LoadingSpinner from "@/components/ui/LoadingSpinner.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";

export default function ResourceUploadArea({
  isUploading,
  isSubmittingLink = false,
  dragActive,
  driveUrl = "",
  onDriveUrlChange,
  driveTitle = "",
  onDriveTitleChange,
  driveError = "",
  onDriveLinkSubmit,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
  onFileInput,
}) {
  const isBusy = isUploading || isSubmittingLink;

  return (
    <DashboardSectionCard
      title="Upload New Resources"
      subtitle="Supported files and Google Drive PDF links are automatically parsed, indexed, and vectorized for context-driven question generation."
      icon={FaUpload}
    >
      <div className="space-y-6">
        {/* Drag and Drop Area */}
        <div
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          onDrop={onDrop}
          className={cn(
            "relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all duration-300",
            dragActive
              ? "border-indigo-500 bg-indigo-500/10"
              : "border-border bg-card/60 hover:border-indigo-500/50 hover:bg-indigo-500/5"
          )}
        >
          <input
            type="file"
            multiple
            disabled={isBusy}
            accept=".doc,.docx,.txt,.ppt,.pptx,.jpg,.jpeg,.png,.webp"
            onChange={onFileInput}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            id="file-upload"
            aria-label="Upload educational resources"
          />
          <div className="pointer-events-none">
            <div
              className={cn(
                accentPanel,
                "w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
              )}
            >
              {isUploading ? (
                <LoadingSpinner size="md" color="blue" />
              ) : (
                <FaUpload
                  className={cn(
                    "text-2xl transition-colors duration-200",
                    dragActive ? "text-indigo-300" : "text-indigo-700 dark:text-indigo-400"
                  )}
                  aria-hidden="true"
                />
              )}
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1 text-balance">
              {isUploading
                ? "Uploading & vectorizing files..."
                : dragActive
                ? "Drop files here"
                : "Drag and drop educational files here"}
            </h3>
            <p className="text-muted-foreground mb-4 text-sm text-pretty">
              or click to browse your computer
            </p>
            <label
              htmlFor="file-upload"
              className={cn(
                btn.primary,
                "inline-flex items-center gap-2 px-5 py-2.5 min-h-11 pointer-events-auto cursor-pointer",
                focusRing,
                isBusy && "opacity-60 cursor-wait pointer-events-none"
              )}
            >
              <FaUpload className="text-xs" aria-hidden="true" />
              <span>{isUploading ? "Processing..." : "Choose Files"}</span>
            </label>
          </div>
        </div>

        {/* Google Drive PDF Link Section */}
        <form
          onSubmit={onDriveLinkSubmit}
          className="rounded-2xl border border-border bg-card/60 p-5 sm:p-6 space-y-4 text-start"
          noValidate
        >
          <div className="flex items-start gap-3">
            <div className={cn(accentPanel, "w-10 h-10 rounded-xl flex items-center justify-center shrink-0")}>
              <FaGoogleDrive className="text-indigo-700 dark:text-indigo-300 text-lg" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-foreground text-balance">
                Add PDF via Google Drive Link
              </h3>
              <p className="text-sm text-muted-foreground text-pretty mt-0.5">
                Direct PDF file uploads are not accepted. Upload your PDF to your Google Drive, set sharing to{" "}
                <strong className="text-foreground">Anyone with the link</strong>, and paste the link below.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="google-drive-url" required>
                Google Drive PDF Link
              </Label>
              <Input
                id="google-drive-url"
                type="url"
                hasIcon={false}
                value={driveUrl}
                onChange={(e) => onDriveUrlChange?.(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                disabled={isBusy}
                error={Boolean(driveError)}
                aria-describedby={driveError ? "google-drive-url-error" : undefined}
              />
              {driveError && (
                <p
                  id="google-drive-url-error"
                  role="alert"
                  className="mt-1.5 text-sm text-red-700 dark:text-red-400 text-pretty"
                >
                  {driveError}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <Label htmlFor="google-drive-title">
                  Resource Title (Optional)
                </Label>
                <Input
                  id="google-drive-title"
                  type="text"
                  hasIcon={false}
                  value={driveTitle}
                  onChange={(e) => onDriveTitleChange?.(e.target.value)}
                  placeholder="e.g., Lecture 1 — Data Structures"
                  disabled={isBusy}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={isSubmittingLink}
                disabled={isBusy}
                className="min-h-11 px-5 py-2.5 inline-flex items-center justify-center gap-2 shrink-0"
              >
                <FaLink className="text-xs" aria-hidden="true" />
                <span>{isSubmittingLink ? "Importing PDF..." : "Add Google Drive PDF"}</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Info Section */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
          <div className="flex gap-3 items-start">
            <FaInfoCircle className="text-amber-700 dark:text-amber-400 text-base mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-start">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-1 text-balance">
                Supported Formats & PDF Policy
              </p>
              <p className="text-sm text-muted-foreground text-pretty">
                Direct upload: DOC, DOCX, TXT, PPT, PPTX, JPG, PNG (Max: 10MB each). For PDFs, upload to your Google Drive and submit the link above.
              </p>
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
                <FaDatabase className="text-indigo-700 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                Documents and Google Drive PDFs are automatically parsed and indexed for context-driven question generation.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardSectionCard>
  );
}
