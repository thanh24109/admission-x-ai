"use client";

import React from "react";
import type { LibraryDetail, MarkdownBlock } from "@/lib/library";

export function pageAnchor(page: number): string {
  return `trang-${page}`;
}

/** One Markdown block as React (never raw HTML): headings, lists, tables, paragraphs. */
export function MarkdownBlockView({ block }: { block: MarkdownBlock }) {
  switch (block.kind) {
    case "heading":
      return block.level <= 2 ? (
        <h3 className="text-base font-bold text-[#07164F] dark:text-white mt-5 mb-2">{block.text}</h3>
      ) : (
        <h4 className="text-sm font-bold text-[#07164F] dark:text-white mt-4 mb-1.5">{block.text}</h4>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className={`${block.ordered ? "list-decimal" : "list-disc"} pl-5 space-y-1 my-2`}>
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </Tag>
      );
    }
    case "table":
      return (
        <div className="my-3 overflow-x-auto rounded-lg border border-[#E3ECF8] dark:border-[#1E3250]">
          <table className="min-w-full text-xs">
            <thead className="bg-[#F1F5F9] dark:bg-[#122A4E]">
              <tr>
                {block.header.map((cell, index) => (
                  <th key={index} className="px-3 py-2 text-left font-semibold text-[#07164F] dark:text-white">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t border-[#E3ECF8] dark:border-[#1E3250] align-top">
                  {row.map((cell, index) => (
                    <td key={index} className="px-3 py-2">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p className="my-2">{block.text}</p>;
  }
}

/** The text of the document, page by page (anchors `#trang-N` for the outline). */
export function DocumentText({ document }: { document: LibraryDetail }) {
  if (document.pages.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-[#94A3B8] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730]">
        Chưa có nội dung chữ của tài liệu này. Vui lòng mở tệp gốc.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] shadow-xs divide-y divide-[#E3ECF8] dark:divide-[#1E3250]">
      {document.pages.map((page, index) => (
        <section
          key={page.page ?? `all-${index}`}
          id={page.page ? pageAnchor(page.page) : undefined}
          className="px-5 sm:px-8 py-6 scroll-mt-24"
        >
          {page.page !== null && (
            <span className="inline-block mb-2 px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
              Trang {page.page}
            </span>
          )}
          <div className="text-[13px] sm:text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1] break-words">
            {page.blocks.map((block, blockIndex) => (
              <MarkdownBlockView key={blockIndex} block={block} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
