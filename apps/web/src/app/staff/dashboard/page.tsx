import { Metadata } from "next";
import { StaffDashboardClient } from "@/components/staff/dashboard/StaffDashboardClient";

export const metadata: Metadata = {
  title: "Bảng điều khiển Cán bộ học vụ | EPU Admission X AI",
  description:
    "Quản lý, kiểm duyệt và hỗ trợ tài liệu học vụ, chương trình đào tạo và giải đáp thắc mắc cho sinh viên Trường Đại học Điện lực (EPU).",
};

export default function StaffDashboardPage() {
  return <StaffDashboardClient />;
}
