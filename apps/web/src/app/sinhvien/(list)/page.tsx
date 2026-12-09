import { Metadata } from "next";
import { StudentPostsList } from "@/components/students/StudentPostsList";

export const metadata: Metadata = {
  title: "Sinh viên - Cổng thông tin điện tử Trường Đại học Điện lực | EPU",
  description: "Tin tức, hoạt động và thông tin dành cho sinh viên Trường Đại học Điện lực.",
};

export default function SinhvienPage() {
  return <StudentPostsList activeTab="all" />;
}
