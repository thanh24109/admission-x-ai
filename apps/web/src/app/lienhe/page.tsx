import { Metadata } from "next";
import { Mail, MapPin, Phone, Printer } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ContactForm } from "@/components/contact/ContactForm";
import { RouteFinder } from "@/components/contact/RouteFinder";
import { EPU_FOOTER } from "@/data/footer";

export const metadata: Metadata = {
  title: "Liên hệ - Cổng thông tin điện tử Trường Đại học Điện lực | EPU",
  description: "Gửi liên hệ, xem bản đồ và tìm đường đi tới các cơ sở của Trường Đại học Điện lực.",
};

const { contacts, campuses } = EPU_FOOTER;

const telHref = (phone: string) => `tel:${phone.replace(/\D/g, "")}`;

const DETAILS = [
  { icon: MapPin, label: "Trụ sở chính", value: campuses[0].address },
  { icon: Phone, label: "Hành chính", value: contacts.adminPhone, href: telHref(contacts.adminPhone) },
  { icon: Phone, label: "Tuyển sinh", value: contacts.admissionHotline, href: telHref(contacts.admissionHotline) },
  { icon: Printer, label: "Fax", value: contacts.fax },
  { icon: Mail, label: "Email", value: contacts.email, href: `mailto:${contacts.email}` },
];

const headingClass = "text-xl font-bold tracking-tight text-school-navy dark:text-white";

export default function ContactPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-14 space-y-12">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-school-navy dark:text-white">Liên hệ</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Gửi câu hỏi tới nhà trường hoặc tìm đường đi tới các cơ sở của Trường Đại học Điện lực.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">
          <section aria-labelledby="contact-form-title">
            <h2 id="contact-form-title" className={`${headingClass} mb-4`}>
              Gửi liên hệ
            </h2>
            <ContactForm />
          </section>

          <section aria-labelledby="contact-details-title">
            <h2 id="contact-details-title" className={`${headingClass} mb-4`}>
              Thông tin liên hệ
            </h2>
            <dl className="divide-y divide-slate-200 dark:divide-slate-800">
              {DETAILS.map(({ icon: Icon, label, value, href }) => (
                <div key={label} className="flex gap-3 py-3 first:pt-0">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-epu-orange" aria-hidden="true" />
                  <div className="min-w-0 text-sm">
                    <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                    <dd className="mt-0.5 font-medium text-school-navy dark:text-slate-100 break-words">
                      {href ? (
                        <a href={href} className="hover:underline">
                          {value}
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section aria-labelledby="contact-map-title">
          <h2 id="contact-map-title" className={`${headingClass} mb-4`}>
            Tìm đường tới trường
          </h2>
          <RouteFinder />
        </section>
      </div>
    </PublicLayout>
  );
}
