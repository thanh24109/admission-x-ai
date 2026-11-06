import { Metadata } from "next";
import { PromptConfigClient } from "@/components/admin/ai-config/PromptConfigClient";

export const metadata: Metadata = {
  title: "Prompt & hướng dẫn | Cấu hình chatbot - Admin EPU",
  description:
    "Quản lý prompt hệ thống, hướng dẫn hành vi và các mẫu prompt được sử dụng bởi chatbot.",
};

export default function PromptsPage() {
  return <PromptConfigClient />;
}

