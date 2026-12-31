import { Metadata } from "next";
import { CommunityCases } from "@/components/admin/community/CommunityCases";

export const metadata: Metadata = {
  title: "Cộng đồng | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunitiesPage() {
  return <CommunityCases />;
}
