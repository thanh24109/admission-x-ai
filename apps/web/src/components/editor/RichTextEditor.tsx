"use client";

import React, { useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { Placeholder } from "@tiptap/extensions";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface RichTextValue {
  html: string;
  /** Plain text, blocks separated by blank lines. */
  text: string;
  isEmpty: boolean;
}

interface RichTextEditorProps {
  id?: string;
  initialHtml?: string;
  onChange: (value: RichTextValue) => void;
  placeholder?: string;
  labelledBy?: string;
  invalid?: boolean;
  className?: string;
}

/** Tailwind resets headings, lists and tables; this gives them back to article content. */
const ARTICLE_CONTENT_CLASS = cn(
  "text-sm leading-relaxed text-slate-800 dark:text-slate-200 break-words",
  "[&_p]:my-2 [&_h1]:my-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:my-3 [&_h2]:text-lg [&_h2]:font-bold",
  "[&_h3]:my-2.5 [&_h3]:text-base [&_h3]:font-semibold [&_h4]:my-2 [&_h4]:font-semibold",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li_p]:my-0.5",
  "[&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 dark:[&_blockquote]:border-slate-600 [&_blockquote]:pl-3 [&_blockquote]:italic",
  "[&_a]:text-[#0866F5] dark:[&_a]:text-[#5BA4FF] [&_a]:underline [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg",
  "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_td]:border [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-slate-600 dark:[&_td]:border-slate-600",
  "[&_th]:bg-slate-100 dark:[&_th]:bg-slate-800 [&_th]:px-2 [&_td]:px-2 [&_th]:py-1 [&_td]:py-1 [&_th]:text-left [&_.tableWrapper]:overflow-x-auto",
  "[&_hr]:my-4 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-700",
);

// Pasted pages keep images by web address; Word's file:/// and inline data pictures are dropped.
const WebImage = Image.extend({
  parseHTML: () => [{ tag: 'img[src^="https://"]' }, { tag: 'img[src^="http://"]' }, { tag: 'img[src^="/"]' }],
});

/** Only what these extensions know survives a paste: scripts, styles and classes are dropped. */
function articleExtensions(placeholder = "") {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: {
        openOnClick: false,
        defaultProtocol: "https",
        HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
      },
    }),
    WebImage,
    TableKit.configure({ table: { resizable: false } }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Placeholder.configure({ placeholder }),
  ];
}

export function RichTextEditor({
  id,
  initialHtml = "",
  onChange,
  placeholder,
  labelledBy,
  invalid,
  className,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: articleExtensions(placeholder),
    content: initialHtml,
    immediatelyRender: false, // Next.js renders this on the server first
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        role: "textbox",
        "aria-multiline": "true",
        ...(labelledBy ? { "aria-labelledby": labelledBy } : {}),
        class: cn(ARTICLE_CONTENT_CLASS, "min-h-[220px] px-3 py-2 focus:outline-none"),
      },
    },
    onUpdate: ({ editor: current }) =>
      onChange({
        html: current.getHTML(),
        text: current.getText({ blockSeparator: "\n\n" }),
        isEmpty: current.isEmpty,
      }),
  });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border bg-slate-50 dark:bg-slate-900/70 focus-within:ring-2 focus-within:ring-[#0866F5]/40",
        invalid ? "border-rose-500" : "border-slate-200 dark:border-slate-700",
        className,
      )}
    >
      {editor ? <Toolbar editor={editor} /> : <div className="h-10 border-b border-slate-200 dark:border-slate-700" />}
      <EditorContent
        editor={editor}
        className={cn(
          "max-h-[45vh] min-h-[220px] overflow-y-auto",
          "[&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-slate-400 [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
        )}
      />
    </div>
  );
}

/** Read-only rendering of editor HTML, through the same schema (never raw HTML in the page). */
export function RichTextView({ html }: { html: string }) {
  const editor = useEditor(
    {
      extensions: articleExtensions(),
      content: html,
      editable: false,
      immediatelyRender: false,
      editorProps: { attributes: { class: ARTICLE_CONTENT_CLASS } },
    },
    [html],
  );
  return <EditorContent editor={editor} />;
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      justify: e.isActive({ textAlign: "justify" }),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const run = () => editor.chain().focus();
  const applyLink = () => {
    const url = (linkUrl ?? "").trim();
    const chain = run().extendMarkRange("link");
    if (!url) chain.unsetLink().run();
    else {
      const href = /^(https?:\/\/|mailto:|tel:|\/)/i.test(url) ? url : `https://${url}`;
      if (editor.state.selection.empty && !state.link) {
        run().insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href } }] }).run();
      } else chain.setLink({ href }).run();
    }
    setLinkUrl(null);
  };

  const groups: ToolProps[][] = [
    [
      { label: "Hoàn tác", icon: Undo2, onClick: () => run().undo().run(), disabled: !state.canUndo },
      { label: "Làm lại", icon: Redo2, onClick: () => run().redo().run(), disabled: !state.canRedo },
    ],
    [
      { label: "Tiêu đề lớn", icon: Heading2, active: state.h2, onClick: () => run().toggleHeading({ level: 2 }).run() },
      { label: "Tiêu đề nhỏ", icon: Heading3, active: state.h3, onClick: () => run().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: "Đậm", icon: Bold, active: state.bold, onClick: () => run().toggleBold().run() },
      { label: "Nghiêng", icon: Italic, active: state.italic, onClick: () => run().toggleItalic().run() },
      { label: "Gạch chân", icon: Underline, active: state.underline, onClick: () => run().toggleUnderline().run() },
      { label: "Gạch ngang", icon: Strikethrough, active: state.strike, onClick: () => run().toggleStrike().run() },
    ],
    [
      { label: "Danh sách chấm", icon: List, active: state.bullet, onClick: () => run().toggleBulletList().run() },
      { label: "Danh sách số", icon: ListOrdered, active: state.ordered, onClick: () => run().toggleOrderedList().run() },
      { label: "Trích dẫn", icon: Quote, active: state.quote, onClick: () => run().toggleBlockquote().run() },
    ],
    [
      { label: "Căn trái", icon: AlignLeft, active: state.left, onClick: () => run().setTextAlign("left").run() },
      { label: "Căn giữa", icon: AlignCenter, active: state.center, onClick: () => run().setTextAlign("center").run() },
      { label: "Căn phải", icon: AlignRight, active: state.right, onClick: () => run().setTextAlign("right").run() },
      { label: "Căn đều", icon: AlignJustify, active: state.justify, onClick: () => run().setTextAlign("justify").run() },
    ],
    [
      {
        label: "Chèn liên kết",
        icon: Link2,
        active: state.link || linkUrl !== null,
        onClick: () =>
          setLinkUrl((open) => (open === null ? String(editor.getAttributes("link").href ?? "") : null)),
      },
      {
        label: "Xóa định dạng",
        icon: RemoveFormatting,
        onClick: () => run().unsetAllMarks().clearNodes().unsetTextAlign().run(),
      },
    ],
  ];

  return (
    <div className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div role="toolbar" aria-label="Định dạng văn bản" className="flex flex-wrap items-center gap-y-1 px-1.5 py-1">
        {groups.map((tools, index) => (
          <div
            key={index}
            className={cn("flex items-center", index > 0 && "ml-1 border-l border-slate-200 pl-1 dark:border-slate-700")}
          >
            {tools.map((tool) => (
              <Tool key={tool.label} {...tool} />
            ))}
          </div>
        ))}
      </div>
      {linkUrl !== null && (
        <div className="flex items-center gap-2 border-t border-slate-200 px-2 py-1.5 dark:border-slate-700">
          <input
            autoFocus
            aria-label="Địa chỉ liên kết"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // not a submit of the surrounding form
                applyLink();
              } else if (e.key === "Escape") {
                e.stopPropagation();
                setLinkUrl(null);
              }
            }}
            placeholder="https://... (để trống để gỡ liên kết)"
            className="h-8 min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded bg-[#0866F5] px-3 text-xs font-semibold text-white hover:bg-[#0757D6]"
          >
            Áp dụng
          </button>
        </div>
      )}
    </div>
  );
}

interface ToolProps {
  label: string;
  icon: React.ElementType;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function Tool({ label, icon: Icon, active, disabled, onClick }: ToolProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the selection in the editor
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded transition-colors disabled:opacity-35",
        active
          ? "bg-[#0866F5]/12 text-[#0866F5] dark:bg-[#0866F5]/25 dark:text-[#5BA4FF]"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
