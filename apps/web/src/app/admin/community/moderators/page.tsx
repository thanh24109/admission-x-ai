import { Metadata } from "next";
import { CommunityPlaceholder } from "@/components/admin/community/CommunityPlaceholder";

export const metadata: Metadata = {
  title: "Quản lý Mod | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunityModeratorsPage() {
  return <CommunityPlaceholder title="Quản lý Mod" />;
}
