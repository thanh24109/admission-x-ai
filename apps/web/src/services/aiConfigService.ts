import type {
  AIModel,
  KnowledgeSource,
  RetrievalConfig,
  AIPrompt,
  PromptVersion,
  PromptTestMock,
} from "../types/aiConfig.ts";
import {
  MOCK_AI_MODELS,
  MOCK_KNOWLEDGE_SOURCES,
  MOCK_RETRIEVAL_CONFIG,
  MOCK_AI_PROMPTS,
  MOCK_PROMPT_TEST_CASES,
} from "../data/aiConfigMockData.ts";

const STORAGE_KEYS = {
  MODELS: "epu_ai_config_models_v1",
  SOURCES: "epu_ai_config_sources_v1",
  RETRIEVAL: "epu_ai_config_retrieval_v1",
  PROMPTS: "epu_ai_config_prompts_v1",
};

class AIConfigService {
  private models: AIModel[] | null = null;
  private sources: KnowledgeSource[] | null = null;
  private retrievalConfig: RetrievalConfig | null = null;
  private prompts: AIPrompt[] | null = null;

  // Helper to read from localStorage safely
  private getStoredItem<T>(key: string, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch {
      return fallback;
    }
  }

  // Helper to write to localStorage safely
  private setStoredItem<T>(key: string, value: T): void {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in mock
    }
  }

  // --- MODELS ---

  async getModels(): Promise<AIModel[]> {
    if (!this.models) {
      this.models = this.getStoredItem(STORAGE_KEYS.MODELS, [...MOCK_AI_MODELS]);
    }
    return JSON.parse(JSON.stringify(this.models));
  }

  async getModelById(id: string): Promise<AIModel | null> {
    const list = await this.getModels();
    return list.find((m) => m.id === id) || null;
  }

  async createModel(data: Partial<AIModel>): Promise<AIModel> {
    const list = await this.getModels();
    const newId = `model-${Date.now().toString(36)}`;
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const newModel: AIModel = {
      id: newId,
      name: data.name?.trim() || "Mô hình mới",
      provider: data.provider || "other",
      providerLabel: data.providerLabel || "Tùy chỉnh",
      modelId: data.modelId?.trim() || `custom-model-${Date.now().toString().slice(-4)}`,
      description: data.description?.trim() || "Mô hình ngôn ngữ tùy chỉnh cấu hình cho EPU.",
      isDefault: false,
      isActive: data.isActive ?? true,
      contextWindow: data.contextWindow || 32000,
      maxOutputTokensLimit: data.maxOutputTokensLimit || 4096,
      supportedFeatures: data.supportedFeatures || {
        streaming: true,
        jsonMode: true,
        seed: true,
        systemOverride: true,
        frequencyPenalty: true,
        presencePenalty: true,
      },
      inferenceParams: data.inferenceParams || {
        temperature: 0.3,
        topP: 0.9,
        maxOutputTokens: 2048,
        frequencyPenalty: 0.0,
        presencePenalty: 0.0,
      },
      limitsAndPerformance: data.limitsAndPerformance || {
        requestTimeoutSec: 60,
        maxRetries: 3,
        maxConcurrentRequests: 5,
        streaming: true,
        maxInputTokens: 8192,
      },
      advancedOptions: data.advancedOptions || {
        responseFormat: "text",
        seed: null,
        stopSequences: [],
        systemInstructionOverride: true,
        fallbackModelId: null,
      },
      updatedAt: dateStr,
    };

    list.push(newModel);
    this.models = list;
    this.setStoredItem(STORAGE_KEYS.MODELS, this.models);
    return newModel;
  }

  async updateModel(id: string, updates: Partial<AIModel>): Promise<AIModel> {
    const list = await this.getModels();
    const index = list.findIndex((m) => m.id === id);
    if (index === -1) {
      throw new Error(`Không tìm thấy mô hình với id: ${id}`);
    }

    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const current = list[index];
    const updated: AIModel = {
      ...current,
      ...updates,
      inferenceParams: {
        ...current.inferenceParams,
        ...(updates.inferenceParams || {}),
      },
      limitsAndPerformance: {
        ...current.limitsAndPerformance,
        ...(updates.limitsAndPerformance || {}),
      },
      advancedOptions: {
        ...current.advancedOptions,
        ...(updates.advancedOptions || {}),
      },
      updatedAt: dateStr,
    };

    list[index] = updated;
    this.models = list;
    this.setStoredItem(STORAGE_KEYS.MODELS, this.models);
    return updated;
  }

  async deleteModel(id: string): Promise<{ success: boolean; message?: string }> {
    const list = await this.getModels();
    const target = list.find((m) => m.id === id);
    if (!target) {
      return { success: false, message: "Không tìm thấy mô hình cần xóa." };
    }
    if (target.isDefault) {
      return {
        success: false,
        message: "Không thể xóa mô hình mặc định. Vui lòng đặt một mô hình khác làm mặc định trước.",
      };
    }
    if (list.length <= 1) {
      return {
        success: false,
        message: "Hệ thống phải duy trì ít nhất một mô hình AI khả dụng.",
      };
    }

    this.models = list.filter((m) => m.id !== id);
    this.setStoredItem(STORAGE_KEYS.MODELS, this.models);
    return { success: true };
  }

  async setDefaultModel(id: string): Promise<AIModel> {
    const list = await this.getModels();
    const targetIndex = list.findIndex((m) => m.id === id);
    if (targetIndex === -1) {
      throw new Error("Không tìm thấy mô hình được chỉ định.");
    }

    const updatedList = list.map((m) => ({
      ...m,
      isDefault: m.id === id,
      isActive: m.id === id ? true : m.isActive, // default model must be active
    }));

    this.models = updatedList;
    this.setStoredItem(STORAGE_KEYS.MODELS, this.models);
    return updatedList[targetIndex];
  }

  async resetModels(): Promise<AIModel[]> {
    this.models = [...MOCK_AI_MODELS];
    this.setStoredItem(STORAGE_KEYS.MODELS, this.models);
    return JSON.parse(JSON.stringify(this.models));
  }

  // --- SOURCES & RETRIEVAL ---

  async getSources(): Promise<KnowledgeSource[]> {
    if (!this.sources) {
      this.sources = this.getStoredItem(STORAGE_KEYS.SOURCES, [
        ...MOCK_KNOWLEDGE_SOURCES,
      ]);
    }
    // Sort by priority ascending
    return JSON.parse(
      JSON.stringify(
        [...this.sources].sort((a, b) => a.priority - b.priority)
      )
    );
  }

  async updateSources(newSources: KnowledgeSource[]): Promise<KnowledgeSource[]> {
    this.sources = newSources;
    this.setStoredItem(STORAGE_KEYS.SOURCES, this.sources);
    return this.getSources();
  }

  async reorderSources(orderedIds: string[]): Promise<KnowledgeSource[]> {
    const current = await this.getSources();
    const updated = current.map((src) => {
      const newIndex = orderedIds.indexOf(src.id);
      return {
        ...src,
        priority: newIndex !== -1 ? newIndex + 1 : src.priority,
      };
    });
    return this.updateSources(updated);
  }

  async toggleSource(id: string, isEnabled: boolean): Promise<KnowledgeSource> {
    const list = await this.getSources();
    const targetIndex = list.findIndex((s) => s.id === id);
    if (targetIndex === -1) {
      throw new Error(`Không tìm thấy nguồn tri thức id: ${id}`);
    }

    list[targetIndex] = {
      ...list[targetIndex],
      isEnabled,
      status: isEnabled ? "active" : "inactive",
    };

    this.sources = list;
    this.setStoredItem(STORAGE_KEYS.SOURCES, this.sources);
    return list[targetIndex];
  }

  async createSource(data: Partial<KnowledgeSource>): Promise<KnowledgeSource> {
    const list = await this.getSources();
    const newId = `source-${Date.now().toString(36)}`;
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const typeLabels: Record<string, string> = {
      rag: "Tài liệu RAG",
      cms: "Tin bài CMS",
      faq: "Thư viện FAQ",
      policy: "Chính sách & Quy định",
    };

    const newSource: KnowledgeSource = {
      id: newId,
      name: data.name?.trim() || "Nguồn tri thức mới",
      type: data.type || "rag",
      typeLabel: typeLabels[data.type || "rag"] || "Nguồn tùy chỉnh",
      description: data.description?.trim() || "Nguồn tri thức phục vụ chatbot EPU.",
      priority: data.priority || list.length + 1,
      isEnabled: data.isEnabled ?? true,
      status: data.isEnabled ?? true ? "active" : "inactive",
      itemCount: 0,
      updatedAt: dateStr,
    };

    list.push(newSource);
    return this.updateSources(list).then((res) => res.find((s) => s.id === newId)!);
  }

  async deleteSource(id: string): Promise<boolean> {
    const list = await this.getSources();
    if (list.length <= 1) {
      throw new Error("Phải duy trì ít nhất một nguồn tri thức.");
    }
    const filtered = list.filter((s) => s.id !== id);
    // re-assign priorities
    filtered.forEach((s, idx) => {
      s.priority = idx + 1;
    });
    await this.updateSources(filtered);
    return true;
  }

  async getRetrievalConfig(): Promise<RetrievalConfig> {
    if (!this.retrievalConfig) {
      this.retrievalConfig = this.getStoredItem(STORAGE_KEYS.RETRIEVAL, {
        ...MOCK_RETRIEVAL_CONFIG,
      });
    }
    return JSON.parse(JSON.stringify(this.retrievalConfig));
  }

  async updateRetrievalConfig(
    updates: Partial<RetrievalConfig>
  ): Promise<RetrievalConfig> {
    const current = await this.getRetrievalConfig();
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const updated: RetrievalConfig = {
      ...current,
      ...updates,
      rules: {
        ...current.rules,
        ...(updates.rules || {}),
      },
      updatedAt: dateStr,
    };

    this.retrievalConfig = updated;
    this.setStoredItem(STORAGE_KEYS.RETRIEVAL, this.retrievalConfig);
    return updated;
  }

  async resetSources(): Promise<{
    sources: KnowledgeSource[];
    config: RetrievalConfig;
  }> {
    this.sources = [...MOCK_KNOWLEDGE_SOURCES];
    this.retrievalConfig = { ...MOCK_RETRIEVAL_CONFIG };
    this.setStoredItem(STORAGE_KEYS.SOURCES, this.sources);
    this.setStoredItem(STORAGE_KEYS.RETRIEVAL, this.retrievalConfig);
    return {
      sources: JSON.parse(JSON.stringify(this.sources)),
      config: JSON.parse(JSON.stringify(this.retrievalConfig)),
    };
  }

  // --- PROMPTS ---

  async getPrompts(): Promise<AIPrompt[]> {
    if (!this.prompts) {
      this.prompts = this.getStoredItem(STORAGE_KEYS.PROMPTS, [
        ...MOCK_AI_PROMPTS,
      ]);
    }
    return JSON.parse(JSON.stringify(this.prompts));
  }

  async getPromptById(id: string): Promise<AIPrompt | null> {
    const list = await this.getPrompts();
    return list.find((p) => p.id === id) || null;
  }

  async createPrompt(data: Partial<AIPrompt>): Promise<AIPrompt> {
    const list = await this.getPrompts();
    const newId = `prompt-${Date.now().toString(36)}`;
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const typeLabels: Record<string, string> = {
      system: "Chỉ thị hệ thống",
      academic_qa: "Tư vấn học vụ",
      admissions: "Tuyển sinh",
      citation_format: "Định dạng trích dẫn",
      custom: "Mẫu tùy chỉnh",
    };

    const content = data.content?.trim() || "Nhập hướng dẫn prompt tại đây...";
    const initialVersion: PromptVersion = {
      id: `ver-${Date.now().toString(36)}`,
      version: "v1.0",
      updatedAt: dateStr,
      author: "Admin",
      changeSummary: "Khởi tạo prompt mới",
      content,
    };

    const newPrompt: AIPrompt = {
      id: newId,
      name: data.name?.trim() || "Prompt mới",
      type: data.type || "custom",
      typeLabel: typeLabels[data.type || "custom"] || "Mẫu tùy chỉnh",
      description: data.description?.trim() || "Mẫu prompt hướng dẫn hành vi chatbot EPU.",
      isDefault: false,
      isApplied: data.isApplied ?? true,
      content,
      defaultContent: content,
      versions: [initialVersion],
      updatedAt: dateStr,
    };

    list.push(newPrompt);
    this.prompts = list;
    this.setStoredItem(STORAGE_KEYS.PROMPTS, this.prompts);
    return newPrompt;
  }

  async updatePrompt(
    id: string,
    updates: Partial<AIPrompt>,
    changeSummary?: string
  ): Promise<AIPrompt> {
    const list = await this.getPrompts();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) {
      throw new Error(`Không tìm thấy prompt với id: ${id}`);
    }

    const current = list[index];
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    let updatedVersions = [...current.versions];

    // If content changed meaningfully, push a new version
    if (updates.content && updates.content !== current.content) {
      const nextMajor = current.versions.length + 1;
      const newVersion: PromptVersion = {
        id: `ver-${Date.now().toString(36)}`,
        version: `v1.${nextMajor}`,
        updatedAt: dateStr,
        author: "Admin",
        changeSummary: changeSummary || "Cập nhật nội dung prompt",
        content: updates.content,
      };
      updatedVersions = [newVersion, ...updatedVersions];
    }

    const updated: AIPrompt = {
      ...current,
      ...updates,
      versions: updatedVersions,
      updatedAt: dateStr,
    };

    list[index] = updated;
    this.prompts = list;
    this.setStoredItem(STORAGE_KEYS.PROMPTS, this.prompts);
    return updated;
  }

  async deletePrompt(id: string): Promise<{ success: boolean; message?: string }> {
    const list = await this.getPrompts();
    const target = list.find((p) => p.id === id);
    if (!target) {
      return { success: false, message: "Không tìm thấy prompt cần xóa." };
    }
    if (target.isDefault) {
      return {
        success: false,
        message: "Không thể xóa prompt mặc định. Vui lòng thiết lập prompt mặc định thay thế trước.",
      };
    }
    if (list.length <= 1) {
      return {
        success: false,
        message: "Phải duy trì ít nhất một prompt trong hệ thống.",
      };
    }

    this.prompts = list.filter((p) => p.id !== id);
    this.setStoredItem(STORAGE_KEYS.PROMPTS, this.prompts);
    return { success: true };
  }

  async setDefaultPrompt(id: string): Promise<AIPrompt> {
    const list = await this.getPrompts();
    const targetIndex = list.findIndex((p) => p.id === id);
    if (targetIndex === -1) {
      throw new Error("Không tìm thấy prompt được chỉ định.");
    }

    const updatedList = list.map((p) => ({
      ...p,
      isDefault: p.id === id,
      isApplied: p.id === id ? true : p.isApplied,
    }));

    this.prompts = updatedList;
    this.setStoredItem(STORAGE_KEYS.PROMPTS, this.prompts);
    return updatedList[targetIndex];
  }

  async clonePrompt(id: string): Promise<AIPrompt> {
    const source = await this.getPromptById(id);
    if (!source) {
      throw new Error("Không tìm thấy prompt nguồn để nhân bản.");
    }
    return this.createPrompt({
      name: `Bản sao - ${source.name}`,
      type: "custom",
      description: `Bản sao nhân bản từ ${source.name}.`,
      content: source.content,
      isApplied: false,
    });
  }

  async getPromptVersions(promptId: string): Promise<PromptVersion[]> {
    const prompt = await this.getPromptById(promptId);
    return prompt ? prompt.versions : [];
  }

  async restorePromptVersion(
    promptId: string,
    versionId: string
  ): Promise<AIPrompt> {
    const prompt = await this.getPromptById(promptId);
    if (!prompt) {
      throw new Error("Không tìm thấy prompt.");
    }
    const version = prompt.versions.find((v) => v.id === versionId);
    if (!version) {
      throw new Error("Không tìm thấy phiên bản prompt này.");
    }

    return this.updatePrompt(
      promptId,
      { content: version.content },
      `Khôi phục về phiên bản ${version.version}`
    );
  }

  async resetPrompts(): Promise<AIPrompt[]> {
    this.prompts = [...MOCK_AI_PROMPTS];
    this.setStoredItem(STORAGE_KEYS.PROMPTS, this.prompts);
    return JSON.parse(JSON.stringify(this.prompts));
  }

  // --- MOCK PROMPT TEST RUNNER ---

  async testPrompt(
    _promptId: string,
    question: string
  ): Promise<PromptTestMock> {
    // Artificial small delay for realistic UI responsiveness
    await new Promise((resolve) => setTimeout(resolve, 300));

    const trimmed = question.trim();
    if (MOCK_PROMPT_TEST_CASES[trimmed]) {
      return MOCK_PROMPT_TEST_CASES[trimmed];
    }

    // Default simulated response for custom questions
    return {
      question: trimmed || "Câu hỏi thử nghiệm",
      mockResponse: `[Mô phỏng phản hồi từ Trợ lý AI EPU]
Dựa trên các tài liệu quy chế và dữ liệu tuyển sinh của Trường Đại học Điện lực (EPU):
Đối với thắc mắc "${trimmed || "của bạn"}", hệ thống ghi nhận đây là yêu cầu tra cứu thông tin học vụ chuẩn. Bạn vui lòng đối chiếu trực tiếp với các quyết định ban hành và hướng dẫn đào tạo tương ứng hoặc liên hệ Phòng Đào tạo (P.102 - Nhà A1) để được hướng dẫn chi tiết.`,
      citation: "Tài liệu học vụ EPU tổng hợp, Quy chế đào tạo tín chỉ (Căn cứ RAG mock).",
      score: 0.89,
    };
  }
}

export const aiConfigService = new AIConfigService();
