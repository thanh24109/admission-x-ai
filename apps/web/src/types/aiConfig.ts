export type ProviderType =
  | "openai"
  | "google"
  | "meta"
  | "anthropic"
  | "mistral"
  | "other";

export interface SupportedModelFeatures {
  streaming: boolean;
  jsonMode: boolean;
  seed: boolean;
  systemOverride: boolean;
  frequencyPenalty: boolean;
  presencePenalty: boolean;
}

export interface InferenceParams {
  temperature: number; // 0.0 - 2.0 (default 0.3)
  topP: number; // 0.0 - 1.0 (default 0.9)
  maxOutputTokens: number; // default 2048
  frequencyPenalty: number; // -2.0 - 2.0 (default 0)
  presencePenalty: number; // -2.0 - 2.0 (default 0)
}

export interface LimitsAndPerformance {
  requestTimeoutSec: number; // default 60s
  maxRetries: number; // default 3
  maxConcurrentRequests: number; // default 5
  streaming: boolean; // default true
  maxInputTokens: number; // default 8192
}

export interface AdvancedOptions {
  responseFormat: "text" | "json_object" | "markdown";
  seed?: number | null;
  stopSequences: string[];
  systemInstructionOverride: boolean;
  fallbackModelId?: string | null;
}

export interface AIModel {
  id: string;
  name: string;
  provider: ProviderType;
  providerLabel: string;
  modelId: string;
  description: string;
  isDefault: boolean;
  isActive: boolean;
  contextWindow: number;
  maxOutputTokensLimit: number;
  supportedFeatures: SupportedModelFeatures;
  inferenceParams: InferenceParams;
  limitsAndPerformance: LimitsAndPerformance;
  advancedOptions: AdvancedOptions;
  updatedAt: string;
}

export type KnowledgeSourceType = "rag" | "cms" | "faq" | "policy";

export interface KnowledgeSource {
  id: string;
  name: string;
  type: KnowledgeSourceType;
  typeLabel: string;
  description: string;
  priority: number; // 1, 2, 3, 4
  isEnabled: boolean;
  status: "active" | "inactive";
  itemCount?: number;
  lastIndexedAt?: string;
  updatedAt: string;
}

export interface RetrievalRules {
  prioritizeIndexedDocs: boolean;
  requireCitations: boolean;
  preventHallucination: boolean;
  allowFaqFallback: boolean;
  notifyWhenNoDocFound: boolean;
}

export interface RetrievalConfig {
  similarityThreshold: number; // 0.0 - 1.0 (default 0.75)
  topK: number; // 1 - 20 (default 5)
  retrievalMode: "hybrid" | "semantic" | "keyword";
  minEvidenceScore: number; // 0.0 - 1.0 (default 0.6)
  rules: RetrievalRules;
  updatedAt: string;
}

export type PromptType =
  | "system"
  | "academic_qa"
  | "admissions"
  | "citation_format"
  | "custom";

export interface PromptVersion {
  id: string;
  version: string;
  updatedAt: string;
  author: string;
  changeSummary: string;
  content: string;
}

export interface AIPrompt {
  id: string;
  name: string;
  type: PromptType;
  typeLabel: string;
  description: string;
  isDefault: boolean;
  isApplied: boolean;
  content: string;
  defaultContent: string;
  versions: PromptVersion[];
  updatedAt: string;
}

export interface PromptTestMock {
  question: string;
  mockResponse: string;
  citation?: string;
  score?: number;
}

