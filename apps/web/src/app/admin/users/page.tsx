import { Metadata } from "next";
import { UserManagementClient } from "@/components/admin/users/UserManagementClient";

export const metadata: Metadata = {
  title: "Danh sách người dùng | EPU Admission X AI Admin",
  description:
    "Quản lý tài khoản người dùng trong hệ thống, phân quyền và trạng thái truy cập Cổng thông tin học vụ EPU.",
};

export default function AdminUsersPage() {
  return <UserManagementClient />;
}
