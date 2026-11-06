import { Metadata } from "next";
import { ModelConfigClient } from "@/components/admin/ai-config/ModelConfigClient";

export const metadata: Metadata = {
  title: "Mô hình & tham số | Cấu hình chatbot - Admin EPU",
  description:
    "Quản lý mô hình ngôn ngữ, tham số sinh câu trả lời và các thiết lập suy luận cho chatbot học vụ EPU.",
};

export default function ModelsPage() {
  return <ModelConfigClient />;
}

