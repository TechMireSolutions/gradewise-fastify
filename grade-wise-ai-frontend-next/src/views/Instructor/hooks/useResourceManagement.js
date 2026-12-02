import { useState, useEffect } from "react";
import useResourceStore from "@/features/resources/store.js";
import useModal from "@/hooks/useModal.js";
import {
  googleDriveLinkSchema,
  isPdfFile,
  validateFiles,
} from "@/schemas/resourceSchemas.js";

export default function useResourceManagement() {
  const {
    resources,
    fetchResources,
    uploadResources,
    uploadResourceLink,
    deleteResource,
  } = useResourceStore();

  const { modal, showModal, closeModal } = useModal();
  const [dragActive, setDragActive] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmittingLink, setIsSubmittingLink] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [driveUrl, setDriveUrl] = useState("");
  const [driveTitle, setDriveTitle] = useState("");
  const [driveError, setDriveError] = useState("");

  const [deleteConfirm, setDeleteConfirm] = useState({
    isOpen: false,
    resourceId: null,
    resourceName: "",
  });

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      try {
        setIsInitialLoading(true);
        await fetchResources();
      } catch (error) {
        if (!isMounted) return;
        showModal(
          "error",
          "Error",
          error.response?.data?.message || "Failed to load resources"
        );
      } finally {
        if (isMounted) setIsInitialLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer?.files && e.dataTransfer.files[0]) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = (e) => {
    if (e.target?.files && e.target.files[0]) {
      const selectedFiles = Array.from(e.target.files);
      e.target.value = "";
      handleFiles(selectedFiles);
    }
  };

  const handleFiles = async (files) => {
    const validation = validateFiles(files);
    if (!validation.success) {
      const hasPdf = files.some(isPdfFile);
      showModal(
        "error",
        hasPdf ? "PDF Uploads via Google Drive Only" : "Invalid Files",
        validation.error
      );
      return;
    }

    try {
      setIsUploading(true);
      await uploadResources(files);
      await fetchResources();
      showModal(
        "success",
        "Upload Complete",
        `Successfully uploaded ${files.length} resource${files.length > 1 ? "s" : ""}. They have been vectorized for assessment generation.`
      );
    } catch (error) {
      showModal(
        "error",
        "Upload Failed",
        error.response?.data?.message || error.message || "Failed to upload resources."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDriveLinkSubmit = async (e) => {
    e.preventDefault();
    setDriveError("");

    const parsed = googleDriveLinkSchema.safeParse({
      url: driveUrl,
      name: driveTitle,
    });

    if (!parsed.success) {
      setDriveError(
        parsed.error.issues?.[0]?.message || "Please enter a valid Google Drive link."
      );
      return;
    }

    try {
      setIsSubmittingLink(true);
      await uploadResourceLink({
        url: parsed.data.url,
        name: parsed.data.name || undefined,
      });
      await fetchResources();
      setDriveUrl("");
      setDriveTitle("");
      showModal(
        "success",
        "Google Drive PDF Added",
        "Your Google Drive PDF has been downloaded, parsed, and indexed for assessment generation."
      );
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to import PDF from Google Drive.";
      setDriveError(message);
      showModal("error", "Google Drive Import Failed", message);
    } finally {
      setIsSubmittingLink(false);
    }
  };

  const openDeleteConfirm = (resource) => {
    setDeleteConfirm({
      isOpen: true,
      resourceId: resource.id,
      resourceName: resource.name || resource.title || "this resource",
    });
  };

  const closeDeleteConfirm = () => {
    if (!isDeleting) {
      setDeleteConfirm({
        isOpen: false,
        resourceId: null,
        resourceName: "",
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm.resourceId) return;
    try {
      setIsDeleting(true);
      await deleteResource(deleteConfirm.resourceId);
      closeDeleteConfirm();
      showModal("success", "Deleted", "Resource removed successfully.");
    } catch (error) {
      showModal(
        "error",
        "Error",
        error.response?.data?.message || "Failed to delete resource."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    resources,
    isInitialLoading,
    isUploading,
    isSubmittingLink,
    isDeleting,
    dragActive,
    driveUrl,
    setDriveUrl,
    driveTitle,
    setDriveTitle,
    driveError,
    setDriveError,
    handleDrag,
    handleDrop,
    handleFileInput,
    handleDriveLinkSubmit,
    deleteConfirm,
    openDeleteConfirm,
    closeDeleteConfirm,
    handleDeleteConfirm,
    modal,
    closeModal,
  };
}
