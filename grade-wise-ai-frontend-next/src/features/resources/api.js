import apiClient from "@/lib/apiClient.js";

export const fetchResourcesAPI = () =>
  apiClient.get("/resources/all");

export const fetchAllResourcesAPI = () =>
  apiClient.get("/resources/all");

export const uploadResourcesAPI = (files) => {
  const formData = new FormData();
  const fileList = Array.isArray(files) ? files : files ? Array.from(files) : [];
  fileList.forEach((file) => formData.append("files", file));

  return apiClient.post("/resources", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const uploadGoogleDriveLinkAPI = ({ url, name, visibility = "private" }) =>
  apiClient.post("/resources", {
    url,
    ...(name ? { name } : {}),
    visibility,
  });

export const deleteResourceAPI = (resourceId) =>
  apiClient.delete(`/resources/${resourceId}`);
