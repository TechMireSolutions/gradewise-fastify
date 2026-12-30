import { page, pageInner } from "@/lib/ui.js";
import { useRouter } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { ROLE_THEME, DEFAULT_THEME } from "./Profile/constants.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";
import ProfileHeader from "./Profile/components/ProfileHeader.jsx";
import ProfileCard from "./Profile/components/ProfileCard.jsx";
import AccountDetailsCard from "./Profile/components/AccountDetailsCard.jsx";
import GeminiApiKeyCard from "./Profile/components/GeminiApiKeyCard.jsx";
import AccessDenied from "./Profile/components/AccessDenied.jsx";
import { STAFF_ROLES } from "@/config/roles.js";

function Profile() {
  const { user } = useAuthStore();
  const router = useRouter();

  const theme = user ? (ROLE_THEME[user.role] ?? DEFAULT_THEME) : DEFAULT_THEME;
  const RoleIcon = theme.Icon;
  const dashboardLink = user ? getDestinationRoute(user.role) : "/";

  const handleChangePassword = () => {
    if (user) router.push("/forgot-password");
  };

  return (
    <div className={page}>
      <AmbientBackground />
      <MainLandmark className={pageInner}>
        {user ? (
          <>
            <ProfileHeader RoleIcon={RoleIcon} />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              <div className="lg:col-span-1">
                <ProfileCard user={user} theme={theme} RoleIcon={RoleIcon} />
              </div>
              <div className="lg:col-span-2 space-y-6">
                <AccountDetailsCard
                  user={user}
                  theme={theme}
                  RoleIcon={RoleIcon}
                  dashboardLink={dashboardLink}
                  onChangePassword={handleChangePassword}
                />
                <GeminiApiKeyCard owner={STAFF_ROLES.includes(user.role) ? "instructor" : "student"} />
              </div>
            </div>
          </>
        ) : (
          <AccessDenied />
        )}
      </MainLandmark>
    </div>
  );
}

export default Profile;
