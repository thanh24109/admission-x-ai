import { Metadata } from "next";
import { StaffLayout } from "@/components/staff/layout/StaffLayout";

export const metadata: Metadata = {
  title: "Cán bộ học vụ | Cổng thông tin tuyển sinh EPU",
  description:
    "Không gian làm việc và bảng điều khiển dành cho Cán bộ học vụ – Trường Đại học Điện lực (EPU).",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <StaffLayout>{children}</StaffLayout>;
}
