import apiClient from "@/lib/apiClient.js";

const url = (instituteId, rest = "") => `/institutes/${instituteId}${rest}`;

/* =========================
   Institutes
========================= */

/** The institutes where the signed-in person works. */
export const fetchMyInstitutesApi = () => apiClient.get("/institutes");

/** Every institute, for site admins. */
export const fetchAllInstitutesApi = () => apiClient.get("/institutes/all");

/** `institute`: `name`, `code`, `ownerName` and `ownerEmail`. The owner gets an invitation by email. */
export const createInstituteApi = (institute) => apiClient.post("/institutes", institute);

export const fetchInstituteApi = (instituteId) => apiClient.get(url(instituteId));

/** `changes`: the name and any of the settings. */
export const updateInstituteApi = (instituteId, changes) => apiClient.put(url(instituteId), changes);

export const deleteInstituteApi = (instituteId) => apiClient.delete(url(instituteId));

/* =========================
   AI key
========================= */

export const saveInstituteKeyApi = (instituteId, apiKey) => apiClient.put(url(instituteId, "/ai-key"), { apiKey });

export const deleteInstituteKeyApi = (instituteId) => apiClient.delete(url(instituteId, "/ai-key"));

export const testInstituteKeyApi = (instituteId) => apiClient.post(url(instituteId, "/ai-key/test"));

/* =========================
   Staff
========================= */

/** `{ staff, invitations }`. */
export const fetchStaffApi = (instituteId) => apiClient.get(url(instituteId, "/staff"));

export const changeStaffRoleApi = (instituteId, userId, role) =>
  apiClient.put(url(instituteId, `/staff/${userId}`), { role });

/** `successorId` takes over the person's assessments, and is needed only when they have some. */
export const removeStaffApi = (instituteId, userId, successorId) =>
  apiClient.post(url(instituteId, `/staff/${userId}/remove`), successorId ? { successorId } : {});

/** `person`: `name`, `email` and `role`. */
export const inviteStaffApi = (instituteId, person) => apiClient.post(url(instituteId, "/invitations"), person);

export const resendInvitationApi = (instituteId, invitationId) =>
  apiClient.post(url(instituteId, `/invitations/${invitationId}/resend`));

export const cancelInvitationApi = (instituteId, invitationId) =>
  apiClient.delete(url(instituteId, `/invitations/${invitationId}`));

/** What the invited person sees. The token goes in the body, so that no log keeps it. */
export const viewInvitationApi = (token) => apiClient.post("/institutes/invitations/view", { token });

export const acceptInvitationApi = (token, password) =>
  apiClient.post("/institutes/invitations/accept", password ? { token, password } : { token });

/* =========================
   Students and classes
========================= */

/** `params`: `search`, `classId`, `page` and `limit`. Students are added through the import in `features/students`. */
export const fetchInstituteStudentsApi = (instituteId, params) =>
  apiClient.get(url(instituteId, "/students"), { params });

export const changeRollNumberApi = (instituteId, userId, rollNumber) =>
  apiClient.put(url(instituteId, `/students/${userId}`), { rollNumber });

export const removeInstituteStudentApi = (instituteId, userId) =>
  apiClient.delete(url(instituteId, `/students/${userId}`));

export const fetchClassesApi = (instituteId) => apiClient.get(url(instituteId, "/classes"));

/** `details`: `name` and `schoolYear`. */
export const createClassApi = (instituteId, details) => apiClient.post(url(instituteId, "/classes"), details);

export const updateClassApi = (instituteId, classId, details) =>
  apiClient.put(url(instituteId, `/classes/${classId}`), details);

export const deleteClassApi = (instituteId, classId) => apiClient.delete(url(instituteId, `/classes/${classId}`));

/** A new class with the same people. */
export const copyClassApi = (instituteId, classId, details) =>
  apiClient.post(url(instituteId, `/classes/${classId}/copy`), details);

export const addClassMembersApi = (instituteId, classId, userIds) =>
  apiClient.post(url(instituteId, `/classes/${classId}/members`), { userIds });

export const removeClassMembersApi = (instituteId, classId, userIds) =>
  apiClient.post(url(instituteId, `/classes/${classId}/members/remove`), { userIds });
