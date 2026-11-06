import { Metadata } from "next";
import { SourceConfigClient } from "@/components/admin/ai-config/SourceConfigClient";

export const metadata: Metadata = {
  title: "Nguồn chuyên tư vấn | Cấu hình chatbot - Admin EPU",
  description:
    "Thiết lập độ ưu tiên và phạm vi sử dụng các nguồn tri thức cho chatbot khi trả lời câu hỏi.",
};

export default function SourcesPage() {
  return <SourceConfigClient />;
}

