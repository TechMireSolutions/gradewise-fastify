import PageHeader from "@/components/layout/PageHeader.jsx";

export default function ProfileHeader({ RoleIcon }) {
  return <PageHeader title="My Profile" description="Your account details and settings." icon={RoleIcon} />;
}
