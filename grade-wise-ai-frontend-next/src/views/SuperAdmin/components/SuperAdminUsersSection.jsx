"use client";

import UserDirectorySection from "@/components/admin/UserDirectorySection.jsx";

const SUPER_ADMIN_ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Admins" },
  { value: "admin", label: "Admins" },
  { value: "instructor", label: "Instructors" },
  { value: "student", label: "Students" },
];

export default function SuperAdminUsersSection(props) {
  return (
    <UserDirectorySection
      eyebrow="Account Directory"
      title="Platform Users"
      roleOptions={SUPER_ADMIN_ROLE_OPTIONS}
      canDelete
      {...props}
    />
  );
}
