import type { Metadata } from "next";
import { SplitAuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Đăng nhập | Cổng thông tin học vụ Trường Đại học Điện lực",
  description:
    "Đăng nhập Cổng thông tin học vụ Trường Đại học Điện lực (EPU) để tra cứu tài liệu, nhận hỗ trợ và thông báo học vụ mới nhất.",
};

export default function LoginPage() {
  return (
    <SplitAuthLayout mode="login">
      <LoginForm />
    </SplitAuthLayout>
  );
}
