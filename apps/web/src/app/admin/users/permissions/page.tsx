import { Metadata } from "next";
import { RoleManagementClient } from "@/components/admin/roles/RoleManagementClient";

export const metadata: Metadata = {
  title: "Quản lý vai trò & Phân quyền | EPU Admission X AI Admin",
  description:
    "Thiết lập vai trò người dùng và phân quyền truy cập các chức năng trong hệ thống Chatbot hỏi đáp tài liệu học vụ EPU.",
};

export default function PermissionsPage() {
  return <RoleManagementClient />;
}
