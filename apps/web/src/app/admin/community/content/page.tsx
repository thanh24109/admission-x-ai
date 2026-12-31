import { Metadata } from "next";
import { CommunityContent } from "@/components/admin/community/CommunityContent";

export const metadata: Metadata = {
  title: "Quản lý nội dung | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunityContentPage() {
  return <CommunityContent />;
}
