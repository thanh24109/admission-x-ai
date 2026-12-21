import { Metadata } from "next";
import Link from "next/link";
import { Check, FileSearch, LifeBuoy, MessageSquareText, ShieldCheck, UserCheck } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { AssistantExamples } from "@/components/about/AssistantExamples";

export const metadata: Metadata = {
  title: "Giới thiệu về Trợ lý AI | Trường Đại học Điện lực (EPU)",
  description:
    "Trợ lý AI học vụ của Trường Đại học Điện lực: trả lời câu hỏi từ tài liệu của Trường, kèm nguồn trích dẫn, và kết nối sinh viên với cán bộ phụ trách.",
};

// What the page says must match the system: the assistant cites its sources, hands over when it
// has no basis, and never creates a support ticket by itself (the student sends it).
const HIGHLIGHTS = [
  { icon: FileSearch, title: "Có nguồn trích dẫn", text: "Ghi rõ tài liệu và mục đã dùng để trả lời" },
  { icon: ShieldCheck, title: "Không suy đoán", text: "Nói rõ khi chưa tìm thấy căn cứ" },
  { icon: UserCheck, title: "Có cán bộ hỗ trợ", text: "Gửi yêu cầu tới đúng đơn vị phụ trách" },
];

const PILLARS = [
  {
    icon: MessageSquareText,
    title: "Hỏi đáp tài liệu học vụ",
    text: "Đặt câu hỏi bằng tiếng Việt như đang nhắn tin. Trợ lý tìm trong kho tài liệu đã được Trường kiểm duyệt rồi trả lời.",
    points: [
      "Câu trả lời kèm tên tài liệu, mục và số trang để đối chiếu.",
      "Hỏi lại khi câu hỏi chưa đủ rõ, và hiểu các câu hỏi nối tiếp.",
      "Có thể hỏi bằng giọng nói và nghe đọc câu trả lời trên trình duyệt hỗ trợ.",
    ],
  },
  {
    icon: LifeBuoy,
    title: "Yêu cầu hỗ trợ gửi cán bộ",
    text: "Những việc cần xem hồ sơ riêng hoặc cần người có thẩm quyền quyết định sẽ do cán bộ của Trường trả lời.",
    points: [
      "Tiếp nhận bởi cán bộ học vụ, Công tác sinh viên hoặc Trung tâm CNTT.",
      "Theo dõi từng bước: mới gửi, đang xử lý, chờ bổ sung, đã trả lời.",
      "Đính kèm được tệp PDF, JPG, PNG và nhận thông báo khi có phản hồi.",
    ],
  },
];

const STEPS = [
  { title: "Hiểu câu hỏi", text: "Nhận diện chủ đề như học phần, điểm thi, học phí, học bổng hay tốt nghiệp." },
  { title: "Tìm trong tài liệu", text: "Chỉ tìm trong các tài liệu đã được kiểm duyệt và đưa vào kho tri thức." },
  { title: "Trả lời kèm nguồn", text: "Soạn câu trả lời từ nội dung tìm được và dẫn nguồn để bạn kiểm tra lại." },
  { title: "Chuyển sang cán bộ", text: "Khi chưa đủ căn cứ, trợ lý nói rõ để bạn gửi yêu cầu tới đơn vị phụ trách." },
];

const ROLES = [
  { who: "Sinh viên", text: "Hỏi đáp học vụ, xem nguồn trích dẫn, gửi và theo dõi yêu cầu hỗ trợ." },
  { who: "Cán bộ Trường", text: "Cập nhật tài liệu, soạn câu hỏi thường gặp và trả lời yêu cầu của sinh viên." },
  { who: "Quản trị viên", text: "Kiểm duyệt tài liệu trước khi trợ lý được dùng, quản lý người dùng và phân quyền." },
];

const container = "mx-auto max-w-6xl px-4 sm:px-6";
const h2 = "text-2xl font-bold tracking-tight text-school-navy dark:text-white sm:text-3xl";
const lead = "mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base";
const primary =
  "inline-flex items-center justify-center rounded-full bg-school-navy px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-school-navy-light dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300";
const secondary =
  "inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-school-navy transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800";

export default function AboutAssistantPage() {
  return (
    <PublicLayout>
      <section className={`${container} grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-16`}>
        <div>
          <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-school-navy dark:text-white sm:text-4xl lg:text-5xl">
            Trợ lý AI học vụ của Trường Đại học Điện lực
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Trả lời thắc mắc học vụ dựa trên tài liệu của Trường và luôn cho biết thông tin lấy từ đâu. Khi chưa đủ căn
            cứ, trợ lý nói rõ để bạn gửi yêu cầu tới cán bộ phụ trách.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/candidate/chat" className={primary}>
              Hỏi Trợ lý AI
            </Link>
            <a href="#cach-hoat-dong" className={secondary}>
              Xem cách hoạt động
            </a>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Cần đăng nhập bằng tài khoản sinh viên.</p>
        </div>

        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4 py-5">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-epu-orange" aria-hidden="true" />
              <div>
                <p className="font-semibold text-school-navy dark:text-slate-100">{title}</p>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-900 sm:py-16">
        <div className={container}>
          <h2 className={h2}>Trợ lý giúp được gì</h2>
          <p className={lead}>Trợ lý trả lời nhanh những gì đã có trong tài liệu; việc riêng của từng sinh viên do cán bộ giải quyết.</p>
          <div className="mt-8 grid gap-10 md:grid-cols-2">
            {PILLARS.map(({ icon: Icon, title, text, points }) => (
              <div key={title}>
                <Icon className="h-7 w-7 text-school-navy dark:text-amber-400" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-bold text-school-navy dark:text-slate-100">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
                <ul className="mt-4 space-y-2.5">
                  {points.map((point) => (
                    <li key={point} className="flex gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${container} py-12 sm:py-16`}>
        <h2 className={h2}>Ví dụ một cuộc trao đổi</h2>
        <p className={lead}>Chọn một câu hỏi để xem cách trợ lý phản hồi. Nội dung chỉ để minh họa, không phải quy định của Trường.</p>
        <AssistantExamples />
      </section>

      <section
        id="cach-hoat-dong"
        className="scroll-mt-24 border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-900 sm:py-16"
      >
        <div className={container}>
          <h2 className={h2}>Từ câu hỏi đến câu trả lời</h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-school-navy text-sm font-bold text-white dark:bg-amber-400 dark:text-amber-950">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-bold text-school-navy dark:text-slate-100">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${container} py-12 sm:py-16`}>
        <h2 className={h2}>Ai sử dụng hệ thống</h2>
        <dl className="mt-6 divide-y divide-slate-200 dark:divide-slate-800">
          {ROLES.map(({ who, text }) => (
            <div key={who} className="grid gap-1 py-4 sm:grid-cols-[200px_1fr] sm:gap-6">
              <dt className="font-bold text-school-navy dark:text-slate-100">{who}</dt>
              <dd className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 flex flex-col gap-5 rounded-2xl bg-school-navy p-6 text-white sm:p-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">Bạn đang có thắc mắc về học vụ?</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
              Trợ lý AI có thể trả lời chưa đầy đủ. Với việc quan trọng, hãy mở nguồn trích dẫn để kiểm tra hoặc hỏi cán bộ phụ trách.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href="/candidate/chat"
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-school-navy transition-colors hover:bg-slate-200"
            >
              Hỏi Trợ lý AI
            </Link>
            <Link
              href="/lienhe"
              className="rounded-full border border-white/50 px-6 py-2.5 text-sm font-semibold transition-colors hover:bg-white/10"
            >
              Liên hệ nhà trường
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
