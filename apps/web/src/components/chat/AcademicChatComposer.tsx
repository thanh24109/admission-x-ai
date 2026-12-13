"use client";

import React, { useState, useRef, useEffect } from "react";
import { SendHorizonal, Paperclip, Loader2, Mic, Square } from "lucide-react";
import { useSpeechInput } from "./useSpeechInput";
import { formatRecordingTime, mergeTranscript } from "@/lib/speechInput";

interface AcademicChatComposerProps {
  onSendMessage: (text: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function AcademicChatComposer({
  onSendMessage,
  isLoading = false,
  disabled = false,
  placeholder = "Hỏi về quy chế, học phí, lịch học, thủ tục...",
}: AcademicChatComposerProps) {
  const [text, setText] = useState("");
  const [tooltip, setTooltip] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const speech = useSpeechInput((spoken) => {
    setText((prev) => mergeTranscript(prev, spoken));
    requestAnimationFrame(() => textareaRef.current?.focus());
  });
  const isListening = speech.state !== "idle";
  const shownText = isListening ? mergeTranscript(text, speech.transcript) : text;

  // While recording, Enter (anywhere on the page) stops and fills the box; Esc cancels.
  const { state: speechState, stop: stopSpeech, cancel: cancelSpeech } = speech;
  useEffect(() => {
    if (speechState === "idle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        stopSpeech();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelSpeech();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [speechState, stopSpeech, cancelSpeech]);

  // Speech errors use the same notice line as the attachment hint.
  const speechError = speech.error;
  const clearSpeechError = speech.clearError;
  useEffect(() => {
    if (!speechError) return;
    setTooltip(speechError);
    const timer = setTimeout(() => {
      setTooltip(null);
      clearSpeechError();
    }, 5000);
    return () => clearTimeout(timer);
  }, [speechError, clearSpeechError]);

  // Auto-resize textarea height as user types
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120
      )}px`;
    }
  }, [shownText]);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || isLoading || disabled || isListening) return;
    onSendMessage(trimmed);
    setText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isListening) {
      if (e.key === "Enter") e.preventDefault(); // handled by the window listener
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const showAttachmentNotice = () => {
    setTooltip("Tính năng đính kèm tài liệu học vụ sẽ sớm khả dụng.");
    setTimeout(() => setTooltip(null), 3000);
  };

  return (
    <div className="p-3 sm:p-4 bg-white dark:bg-[#0A1730] border-t border-[#E3ECF8] dark:border-[#1E3250]">
      {tooltip && (
        <div className="mb-2 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 px-3 py-1.5 rounded-lg inline-block animate-in fade-in duration-150">
          {tooltip}
        </div>
      )}

      {isListening && (
        <div className="mb-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 animate-in fade-in duration-150" role="status" aria-live="polite">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
          </span>
          {speech.state === "recording" ? (
            <span>
              Đang nghe <span className="font-mono tabular-nums">{formatRecordingTime(speech.elapsedMs)}</span>
              <span className="text-slate-400"> · Nhấn </span>
              <kbd className="rounded border border-slate-300 px-1 font-sans text-[10px] dark:border-slate-600">Enter</kbd>
              <span className="text-slate-400"> để dừng, </span>
              <kbd className="rounded border border-slate-300 px-1 font-sans text-[10px] dark:border-slate-600">Esc</kbd>
              <span className="text-slate-400"> để huỷ</span>
            </span>
          ) : (
            <span>Đang chuyển giọng nói thành chữ…</span>
          )}
        </div>
      )}

      {/* Main Composer Box */}
      <div className="relative flex items-center gap-2 rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] focus-within:border-[#0866F5] focus-within:ring-2 focus-within:ring-[#0866F5]/15 transition-all px-3 py-2 shadow-2xs">
        {/* Attachment paperclip */}
        <button
          type="button"
          onClick={showAttachmentNotice}
          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0866F5] dark:hover:text-white transition-colors shrink-0"
          title="Đính kèm tệp tin"
          aria-label="Đính kèm tệp tin"
        >
          <Paperclip className="w-5 h-5 -rotate-45" />
        </button>

        {/* Input Textarea */}
        <textarea
          ref={textareaRef}
          value={shownText}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          readOnly={isListening}
          placeholder={isListening ? "Mời bạn nói…" : placeholder}
          rows={1}
          disabled={disabled || isLoading}
          className="flex-1 resize-none bg-transparent text-xs sm:text-sm text-[#07164F] dark:text-white placeholder-[#94A3B8] focus:outline-none min-h-[36px] max-h-[120px] leading-relaxed py-1.5"
        />

        {/* Voice input: mic → square while recording */}
        <button
          type="button"
          onClick={() => (speech.state === "recording" ? speech.stop() : speech.start())}
          disabled={isLoading || disabled || speech.state === "finishing"}
          aria-pressed={speech.state === "recording"}
          className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all active:scale-95 shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
            speech.state === "recording"
              ? "bg-rose-500 text-white hover:bg-rose-600"
              : "text-slate-500 hover:bg-slate-100 hover:text-[#0866F5] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          }`}
          title={
            !speech.supported
              ? "Trình duyệt chưa hỗ trợ nhập bằng giọng nói (dùng Chrome hoặc Edge)"
              : speech.state === "recording"
                ? "Dừng ghi âm (Enter)"
                : "Nhập bằng giọng nói"
          }
          aria-label={speech.state === "recording" ? "Dừng ghi âm" : "Nhập bằng giọng nói"}
        >
          {speech.state === "recording" && (
            <span className="absolute inset-0 rounded-xl bg-rose-500/40 animate-ping" aria-hidden />
          )}
          {speech.state === "finishing" ? (
            <Loader2 className="relative w-4 h-4 animate-spin" />
          ) : speech.state === "recording" ? (
            <Square className="relative w-3.5 h-3.5 fill-current" />
          ) : (
            <Mic className="relative w-[18px] h-[18px]" />
          )}
        </button>

        {/* Send Button */}
        <button
          type="button"
          onClick={handleSend}
          disabled={!text.trim() || isLoading || disabled || isListening}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 shadow-xs hover:shadow-md transition-all active:scale-95 disabled:cursor-not-allowed shrink-0"
          title="Gửi câu hỏi"
          aria-label="Gửi câu hỏi"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <SendHorizonal className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Helper Disclaimer Subtext */}
      <div className="mt-2 text-center">
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          Câu trả lời được trích dẫn từ tài liệu học vụ chính thức. Vui lòng kiểm tra nguồn trước khi áp dụng.
        </p>
      </div>
    </div>
  );
}
