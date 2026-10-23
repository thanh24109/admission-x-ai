import { cookies } from "next/headers";
import type { Metadata } from "next";
import { HomepageI18nProvider } from "@/i18n/HomepageI18nProvider";
import { COOKIE_NAME, parseLocale } from "@/i18n/config";
import HomePageContent from "@/components/HomePageContent";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get(COOKIE_NAME)?.value;
  const locale = parseLocale(rawLocale);

  if (locale === "en") {
    return {
      title: "Electric Power University Portal | EPU - Electric Power University",
      description:
        "Official portal of Electric Power University (EPU). Up-to-date admissions information, academic programs, news, and student activities.",
    };
  }

  return {
    title: "Cổng thông tin điện tử Trường Đại học Điện lực | EPU - Electric Power University",
    description:
      "Cổng thông tin điện tử chính thức của Trường Đại học Điện lực (EPU). Cập nhật nhanh chóng tin tức, sự kiện, thông tin tuyển sinh, đào tạo và các hoạt động của sinh viên.",
  };
}

export default async function HomePage() {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get(COOKIE_NAME)?.value;
  const initialLocale = parseLocale(rawLocale);

  return (
    <HomepageI18nProvider initialLocale={initialLocale}>
      <HomePageContent />
    </HomepageI18nProvider>
  );
}
