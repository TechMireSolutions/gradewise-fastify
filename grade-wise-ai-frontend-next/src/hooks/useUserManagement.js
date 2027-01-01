import { useState, useCallback, useRef } from "react";
import useAuthStore from "@/features/auth/store.js";
import useAdminStore from "@/features/admin/store.js";
import { useQueryClient } from "@tanstack/react-query";
import { ACTIVITY_KEY } from "./useActivity.js";
import useModal from "./useModal.js";
import { formatRole } from "@/utils/roleDisplay.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** `pageSize` users are loaded at a time; the backend allows up to 200. */
export default function useUserManagement({ pageSize = 50 } = {}) {
  const { user } = useAuthStore();
  const {
    overview,
    getAdminOverview,
    getAdminUsers,
    changeUserRole: changeRoleInStore,
    changeAccount: changeAccountInStore,
    createAdminUser: createAdminUserInStore,
  } = useAdminStore();

  const { modal, showModal, closeModal } = useModal();
  const queryClient = useQueryClient();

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
  const [statusFilter, setStatusFilter] = useState("");

  const queryRef = useRef({ search: "", role: "", status: "", page: 1 });
  const latestRequest = useRef(0);

  // Popup modal state
  const [activeModal, setActiveModal] = useState(null); // 'create' | 'change-role' | 'stop' | 'erase' | null
  const [selectedUser, setSelectedUser] = useState(null);

  const closeActiveModal = useCallback(() => {
    setActiveModal(null);
    setSelectedUser(null);
  }, []);

  const openCreateModal = useCallback(() => {
    setActiveModal("create");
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
          status: query.status || undefined,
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
      // Erasing the only user on the last page leaves that page empty.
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

  /** Runs one change, closes its dialog, loads the list again and reports how it went. */
  const runChange = async (actionId, work, success, failureTitle = "Nothing was changed") => {
    setActionLoading(actionId);
    try {
      await work();
      closeActiveModal();
      queryClient.invalidateQueries({ queryKey: [ACTIVITY_KEY] });
      await fetchUsers();
      showModal("success", ...success);
    } catch (error) {
      showModal("error", failureTitle, getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const handleRoleChange = (userId, newRole, userName) =>
    runChange(`role-${userId}`, () => changeRoleInStore(userId, newRole), [
      "Role changed",
      `${userName} is now: ${formatRole(newRole)}.`,
    ]);

  const handleCreateUser = ({ name, email, password, role }) =>
    runChange(
      "create-user",
      () => createAdminUserInStore({ name, email, password, role }),
      ["User created", `${name} was added as: ${formatRole(role)}.`],
      "The user was not created"
    );

  const openFor = (dialog) => (targetUser) => {
    setSelectedUser(targetUser);
    setActiveModal(dialog);
  };

  const changeAccount = ({ id }, action, success) =>
    runChange(`${action}-${id}`, () => changeAccountInStore(id, action), success);

  const confirmStop = () =>
    changeAccount(selectedUser, "stop", [
      "Account stopped",
      `${selectedUser.name} is signed out and cannot sign in. Everything else stays as it was.`,
    ]);
  const confirmErase = () =>
    changeAccount(selectedUser, "erase", ["Personal data erased", "The results stay, under the name Deleted user."]);
  const startAccount = (targetUser) =>
    changeAccount(targetUser, "start", ["Account started", `${targetUser.name} can sign in again.`]);

  /** What the buttons of a user's row do. Only the super admin can erase. */
  const rowActions = {
    currentUser: user,
    actionLoading,
    onChangeRole: openFor("change-role"),
    onStop: openFor("stop"),
    onStart: startAccount,
    onErase: user?.role === "super_admin" ? openFor("erase") : undefined,
  };

  // Counts of every user, from the database. Null until they load.
  const counts = overview?.users;
  const stats = {
    super_admin: counts?.superAdmins ?? null,
    admin: counts?.admins ?? null,
    instructor: counts?.instructors ?? null,
    student: counts?.students ?? null,
    stopped: counts?.stopped ?? null,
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
    confirmStop,
    confirmErase,
    rowActions,
    stats,
    searchQuery,
    setSearchQuery,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    // Popup modal controls
    activeModal,
    selectedUser,
    openCreateModal,
    closeActiveModal,
  };
}
