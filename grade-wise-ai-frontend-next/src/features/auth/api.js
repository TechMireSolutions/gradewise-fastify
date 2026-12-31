import apiClient from "@/lib/apiClient.js";

export const loginApi = (credentials) =>
  apiClient.post("/auth/login", credentials);

export const signupApi = (data) =>
  apiClient.post("/auth/signup", data);

export const googleAuthApi = (payload) =>
  apiClient.post("/auth/google-auth", payload);

export const rememberedLoginApi = (userId) =>
  apiClient.post("/auth/remembered-login", { userId });

export const forgetAccountApi = (userId) =>
  apiClient.post("/auth/forget-account", { userId });

export const logoutApi = () =>
  apiClient.post("/auth/logout", {});

export const meApi = () =>
  apiClient.get("/auth/me");

export const verifyEmailApi = (token) =>
  apiClient.get(`/auth/verify/${token}`);

export const resendVerificationApi = (data) =>
  apiClient.post("/auth/resend-verification", data);

export const forgotPasswordApi = (data) =>
  apiClient.post("/auth/forgot-password", data);

export const changePasswordApi = (data) =>
  apiClient.post("/auth/change-password", data);

export const registerStudentApi = (data) =>
  apiClient.post("/auth/register-student", data);

export const fetchStudentsApi = () =>
  apiClient.get("/auth/students");

export const getGeminiKeyStatusApi = () =>
  apiClient.get("/auth/gemini-key");

export const saveGeminiKeyApi = (apiKey) =>
  apiClient.put("/auth/gemini-key", { apiKey });

export const deleteGeminiKeyApi = () =>
  apiClient.delete("/auth/gemini-key");

export const testSavedGeminiKeyApi = () =>
  apiClient.post("/auth/gemini-key/test", {});
