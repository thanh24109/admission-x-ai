import { Metadata } from "next";
import { StudentPostsList } from "@/components/students/StudentPostsList";

export const metadata: Metadata = {
  title: "Hoạt động sinh viên - Cổng thông tin điện tử Trường Đại học Điện lực | EPU",
  description: "Các hoạt động Đoàn - Hội, tình nguyện, văn hóa, thể thao của sinh viên Trường Đại học Điện lực.",
};

export default function HoatdongsinhvienPage() {
  return <StudentPostsList activeTab="hoatdongsinhvien" />;
}
