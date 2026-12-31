import { Metadata } from "next";
import { CommunityOverview } from "@/components/admin/community/CommunityOverview";

export const metadata: Metadata = {
  title: "Tổng quan | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunityOverviewPage() {
  return <CommunityOverview />;
}
