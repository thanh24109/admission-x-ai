/** Ingestion jobs of the whole knowledge base, as shown on /admin/documents/queue. */

export interface QueueAttentionItem {
  kind: "error" | "awaiting_approval";
  /** "Lỗi · Trích xuất", "Chờ duyệt · 19 giờ" */
  label: string;
  title: string;
  detail: string;
  action: string;
  /** Detail page of the document, when it exists. */
  href?: string;
}

export interface RunningJob {
  title: string;
  subtitle: string;
  kind: string;
  step: string;
  percent: number;
  detail: string;
  startedAt: string;
  eta: string;
  /** Detail page of the document, when it exists. */
  href?: string;
}

export interface WaitingJob {
  title: string;
  subtitle: string;
  priority: "high" | "normal" | "low";
}

export interface RecentJob {
  outcome: "completed" | "failed" | "skipped" | "cancelled";
  label: string;
  title: string;
  detail: string;
  time: string;
}

export interface ProcessingQueueSnapshot {
  updatedAt: string;
  workers: { busy: number; total: number };
  waitingEta: string;
  completed24h: { count: number; average: string };
  attention: QueueAttentionItem[];
  running: RunningJob[];
  waiting: WaitingJob[];
  recent: RecentJob[];
}
