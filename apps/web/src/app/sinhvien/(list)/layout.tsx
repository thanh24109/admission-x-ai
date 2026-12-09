import { PublicLayout } from "@/components/layout/PublicLayout";
import { StudentListShell } from "@/components/students/StudentListShell";

/**
 * Shared shell of /sinhvien, /sinhvien/hoatdongsinhvien, and /sinhvien/cauhoithuonggap.
 * StudentListShell keeps both the tabs and the AnimatePresence post container mounted
 * across route switches so both the pill glide and article transitions stay continuous.
 */
export default function StudentListLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicLayout>
      <StudentListShell>{children}</StudentListShell>
    </PublicLayout>
  );
}
