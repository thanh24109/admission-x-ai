import type { Metadata } from "next";
import { SplitAuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Đăng ký tài khoản | Cổng thông tin học vụ Trường Đại học Điện lực",
  description:
    "Đăng ký tài khoản Sinh viên tại Cổng thông tin học vụ Trường Đại học Điện lực (EPU).",
};

export default function RegisterPage() {
  return (
    <SplitAuthLayout mode="register">
      <RegisterForm />
    </SplitAuthLayout>
  );
}
