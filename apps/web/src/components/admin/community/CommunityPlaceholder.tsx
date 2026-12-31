import { MessagesSquare } from "lucide-react";

/** Shown by the /admin/community pages until each one is built. */
export function CommunityPlaceholder({ title }: { title: string }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#667DAA] dark:text-[#9CB1D3]">Quản lý cộng đồng</p>
        <h1 className="mt-1 text-2xl font-bold text-[#07164F] dark:text-white">{title}</h1>
      </div>
      <div className="flex flex-col items-center rounded-xl border border-[#E3ECF8] bg-white px-6 py-16 text-center dark:border-[#253B5B] dark:bg-[#0F1F38]">
        <MessagesSquare className="h-8 w-8 text-[#667DAA] dark:text-[#9CB1D3]" />
        <p className="mt-4 text-sm font-semibold text-[#07164F] dark:text-white">
          Chức năng đang được xây dựng
        </p>
      </div>
    </div>
  );
}
