import { PublicLayout } from "@/components/layout/PublicLayout";
import { StudentCategoryTabs } from "@/components/students/StudentCategoryTabs";

/**
 * Shared shell of /sinhvien and /sinhvien/hoatdongsinhvien. The tabs live here, not in the
 * pages, so they stay mounted across the switch and the active pill slides between tabs.
 */
export default function StudentListLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicLayout>
      <div className="pt-1 pb-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="pointer-events-none sticky top-[70px] z-40 mb-4 pt-2">
            <div className="pointer-events-auto w-full">
              <StudentCategoryTabs />
            </div>
          </div>
          <div className="relative z-0 mt-4">{children}</div>
        </div>
      </div>
    </PublicLayout>
  );
}
