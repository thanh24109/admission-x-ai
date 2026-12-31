import { Metadata } from "next";
import { CommunityAiLab } from "@/components/admin/community/CommunityAiLab";

export const metadata: Metadata = {
  title: "Thử nghiệm AI | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunityAiLabPage() {
  return <CommunityAiLab />;
}
