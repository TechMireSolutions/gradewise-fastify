import {
  FaCrown,
  FaUserShield,
  FaChalkboardTeacher,
  FaGraduationCap,
  FaUser,
} from "react-icons/fa";

export const ROLE_ICON_MAP = {
  super_admin: FaCrown,
  admin: FaUserShield,
  instructor: FaChalkboardTeacher,
  student: FaGraduationCap,
};

export function getRoleIcon(role, fallback = FaUser) {
  return (role && ROLE_ICON_MAP[role]) || fallback;
}
