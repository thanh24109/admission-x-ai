import { Metadata } from "next";
import { CommunityBotCommands } from "@/components/admin/community/CommunityBotCommands";

export const metadata: Metadata = {
  title: "Lệnh bot | Quản lý cộng đồng | EPU Admin",
};

export default function AdminCommunityBotCommandsPage() {
  return <CommunityBotCommands />;
}
