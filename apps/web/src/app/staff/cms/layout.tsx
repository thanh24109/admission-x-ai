import { RouteGuard } from "@/components/auth/RouteGuard";

/** Quản lý nội dung belongs to Công tác sinh viên only, not to the other staff-area roles. */
export default function StaffCmsLayout({ children }: { children: React.ReactNode }) {
  return <RouteGuard requiredRole="STUDENT_AFFAIRS">{children}</RouteGuard>;
}
