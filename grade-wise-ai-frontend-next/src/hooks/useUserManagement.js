import { useState, useCallback, useRef } from "react";
import useAuthStore from "@/features/auth/store.js";
import useAdminStore from "@/features/admin/store.js";
import useModal from "./useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** `pageSize` users are loaded at a time; the backend allows up to 200. */
export default function useUserManagement({ pageSize = 50 } = {}) {
  const { user } = useAuthStore();
  const {
    overview,
    getAdminOverview,
    getAdminUsers,
    changeUserRole: changeRoleInStore,
    deleteUser: deleteUserInStore,
    createAdminUser: createAdminUserInStore,
  } = useAdminStore();

  const { modal, showModal, closeModal } = useModal();

  const [users, setUsers] = useState([]);
  /** Users matching the current search and role, on every page. */
  const [matchCount, setMatchCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const queryRef = useRef({ search: "", role: "", page: 1 });
  const latestRequest = useRef(0);

  // Popup modal state
  const [activeModal, setActiveModal] = useState(null); // 'create' | 'change-role' | 'delete' | null
  const [selectedUser, setSelectedUser] = useState(null);

  const closeActiveModal = useCallback(() => {
    setActiveModal(null);
    setSelectedUser(null);
  }, []);

  const openCreateModal = useCallback(() => {
    setActiveModal("create");
  }, []);

  const openRoleModal = useCallback((targetUser) => {
    setSelectedUser(targetUser);
    setActiveModal("change-role");
  }, []);

  /** Loads a page of users. Anything not passed in `changes` stays as it was. */
  const fetchUsers = useCallback(async (changes = {}) => {
    const query = { ...queryRef.current, ...changes };
    queryRef.current = query;
    const requestId = ++latestRequest.current;
    setLoading(true);
    setLoadError(null);

    try {
      const [result] = await Promise.all([
        getAdminUsers({
          search: query.search || undefined,
          role: query.role || undefined,
          page: query.page,
          limit: pageSize,
        }),
        getAdminOverview().catch(() => null),
      ]);
      // A newer search, filter or page has replaced this one.
      if (requestId !== latestRequest.current) return;

      const list = result?.users || [];
      const total = result?.total ?? list.length;
      const lastPage = Math.max(1, Math.ceil(total / pageSize));
      // Deleting the only user on the last page leaves that page empty.
      if (query.page > lastPage) {
        await fetchUsers({ page: lastPage });
        return;
      }
      setUsers(list);
      setMatchCount(total);
      setCurrentPage(query.page);
      setHasLoaded(true);
    } catch (error) {
      if (requestId !== latestRequest.current) return;
      if (error?.response?.status === 403 || error?.status === 403) {
        useAuthStore.getState().fetchMe().catch(() => {});
      }
      setLoadError(getErrorMessage(error, "Users could not be loaded."));
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [getAdminUsers, getAdminOverview, pageSize]);

  const handleRoleChange = async (userId, newRole, userName, userEmail) => {
    try {
      setActionLoading(`role-${userId}`);
      await changeRoleInStore(userId, newRole);
      closeActiveModal();
      await fetchUsers();
      showModal("success", "Success", `Successfully changed ${userName || userEmail}'s role to ${newRole}.`);
    } catch (error) {
      showModal(
        "error",
        "Error",
        error.message || "Failed to change user role. Please try again."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateUser = async (formData) => {
    try {
      setActionLoading("create-user");
      await createAdminUserInStore({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role || "student",
      });
      closeActiveModal();
      await fetchUsers();
      showModal("success", "User Created", `Successfully created ${formData.name} as ${formData.role || "student"}.`);
    } catch (error) {
      showModal(
        "error",
        "Failed to Create User",
        error.message || "An unexpected error occurred while creating the user."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteUser = (userId, userName) => {
    setSelectedUser({ id: userId, name: userName });
    setActiveModal("delete");
  };

  const confirmDeleteUser = async () => {
    if (!selectedUser) return;
    const { id, name } = selectedUser;
    try {
      setActionLoading(`delete-${id}`);
      await deleteUserInStore(id);
      closeActiveModal();
      await fetchUsers();
      showModal("success", "User Deleted", `${name} has been deleted successfully.`);
    } catch (error) {
      showModal("error", "Error", error.message || "Failed to delete user.");
    } finally {
      setActionLoading(null);
    }
  };

  // Counts of every user, from the database. Null until they load.
  const counts = overview?.users;
  const stats = {
    super_admin: counts?.superAdmins ?? null,
    admin: counts?.admins ?? null,
    instructor: counts?.instructors ?? null,
    student: counts?.students ?? null,
    verified: counts?.verified ?? null,
    unverified: counts?.unverified ?? null,
  };

  return {
    user,
    users,
    totalUsers: counts?.total ?? null,
    matchCount,
    currentPage,
    pageSize,
    hasLoaded,
    loadError,
    loading,
    actionLoading,
    modal,
    closeModal,
    fetchUsers,
    showModal,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    stats,
    searchQuery,
    setSearchQuery,
    roleFilter,
    setRoleFilter,
    // Popup modal controls
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
  };
}
