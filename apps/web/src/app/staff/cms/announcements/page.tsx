import { Metadata } from "next";
import { StudentActivitiesManager } from "@/components/admin/cms/student-activities/StudentActivitiesManager";

export const metadata: Metadata = {
  title: "Quản lý Hoạt động sinh viên | Công tác sinh viên EPU",
  description:
    "Quản lý nội dung, kiểm duyệt và xuất bản các bài viết thuộc chuyên mục Hoạt động sinh viên Trường Đại học Điện lực.",
};

export default function StaffStudentActivitiesPage() {
  return <StudentActivitiesManager />;
}
