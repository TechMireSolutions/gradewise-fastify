"use client";

import UserDirectorySection from "@/components/admin/UserDirectorySection.jsx";

const ADMIN_ROLE_OPTIONS = [
  { value: "admin", label: "Admin" },
  { value: "instructor", label: "Instructor" },
  { value: "student", label: "Student" },
];

export default function AdminUsersSection(props) {
  return (
    <UserDirectorySection
      eyebrow="Account Governance"
      title="All Users"
      roleOptions={ADMIN_ROLE_OPTIONS}
      {...props}
    />
  );
}
