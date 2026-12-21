"use client";

import React, { useState } from "react";
import { BookOpenText, LifeBuoy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Made-up exchanges: no real regulation, article number or figure is quoted here. */
const EXAMPLES = [
  {
    topic: "Có trong tài liệu",
    question: "Em muốn phúc khảo bài thi thì làm thế nào?",
    answer:
      "Bạn nộp đơn đề nghị phúc khảo trong thời hạn ghi trong thông báo, tính từ ngày công bố điểm. Đơn cần nêu rõ học phần và ca thi.",
    icon: BookOpenText,
    noteTitle: "Nguồn trích dẫn",
    note: "Tên tài liệu, mục nói về phúc khảo và số trang",
  },
  {
    topic: "Câu hỏi chưa đủ rõ",
    question: "Điều kiện xét học bổng là gì?",
    answer:
      "Bạn đang hỏi về học bổng khuyến khích học tập hay học bổng của doanh nghiệp? Cho mình biết thêm khóa học để tra đúng quy định nhé.",
    icon: BookOpenText,
    noteTitle: "Hỏi lại trước khi trả lời",
    note: "Trợ lý chờ bạn bổ sung thông tin rồi mới tìm tài liệu",
  },
  {
    topic: "Hồ sơ cá nhân",
    question: "Em nợ một môn thì có được giảm học phí kỳ này không?",
    answer:
      "Trường hợp này cần cán bộ đối chiếu hồ sơ của bạn nên mình không kết luận thay được. Bạn hãy gửi yêu cầu hỗ trợ để được trả lời chính thức.",
    icon: LifeBuoy,
    noteTitle: "Bước tiếp theo",
    note: "Mở mục Yêu cầu hỗ trợ trong cổng sinh viên và chọn loại yêu cầu",
  },
];

export function AssistantExamples() {
  const [selected, setSelected] = useState(0);
  const example = EXAMPLES[selected];
  const NoteIcon = example.icon;

  return (
    <div className="mt-8 grid gap-6 md:grid-cols-[300px_1fr]">
      <div role="group" aria-label="Chọn câu hỏi ví dụ" className="flex flex-col gap-2">
        {EXAMPLES.map((item, index) => (
          <button
            key={item.question}
            type="button"
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={cn(
              "rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-navy/40 dark:focus-visible:ring-amber-400/60",
              index === selected
                ? "border-school-navy bg-white dark:border-amber-400 dark:bg-slate-900"
                : "border-slate-200 hover:bg-white dark:border-slate-800 dark:hover:bg-slate-900",
            )}
          >
            <span className="block text-xs text-slate-500 dark:text-slate-400">{item.topic}</span>
            <span className="mt-0.5 block text-sm font-semibold text-school-navy dark:text-slate-100">{item.question}</span>
          </button>
        ))}
      </div>

      <div
        aria-live="polite"
        className="flex min-h-[260px] flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
      >
        <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-school-navy px-4 py-2.5 text-sm leading-relaxed text-white dark:bg-slate-700">
          {example.question}
        </p>
        <div className="max-w-[92%] self-start">
          <p className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-100">
            {example.answer}
          </p>
          <p className="mt-3 flex gap-2.5 px-1 text-sm">
            <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-epu-orange" aria-hidden="true" />
            <span>
              <span className="font-semibold text-school-navy dark:text-slate-100">{example.noteTitle}</span>
              <span className="block text-slate-600 dark:text-slate-300">{example.note}</span>
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
