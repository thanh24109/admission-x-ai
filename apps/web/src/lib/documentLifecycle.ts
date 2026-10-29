/**
 * Lifecycle strip of a document from the API, which only knows its processing status.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */
import type { KnowledgeDocument } from "../types/knowledgeDocument.ts";
import type { LifecycleStep } from "../types/documentPipeline.ts";

export function lifecycleFromStatus(
  document: Pick<KnowledgeDocument, "status" | "uploadedAt">
): LifecycleStep[] {
  const uploaded: LifecycleStep = { label: "Đã tải lên", detail: document.uploadedAt, state: "done" };
  switch (document.status) {
    case "pending":
      return [uploaded, { label: "Chờ xử lý", state: "current" }, { label: "Đã index", state: "upcoming" }];
    case "processing":
      return [uploaded, { label: "Đang xử lý", state: "current" }, { label: "Đã index", state: "upcoming" }];
    case "failed":
      return [uploaded, { label: "Lỗi xử lý", state: "failed" }, { label: "Đã index", state: "upcoming" }];
    case "indexed":
      return [uploaded, { label: "Đã xử lý", state: "done" }, { label: "Đã index", state: "current" }];
  }
}
