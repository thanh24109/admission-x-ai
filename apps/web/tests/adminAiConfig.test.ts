import test from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_AI_MODELS,
  MOCK_KNOWLEDGE_SOURCES,
  MOCK_RETRIEVAL_CONFIG,
  MOCK_AI_PROMPTS,
  MOCK_PROMPT_TEST_CASES,
} from "../src/data/aiConfigMockData.ts";
import { aiConfigService } from "../src/services/aiConfigService.ts";

test("Admin AI Configuration - Unit Tests & Mock Data Integrity", async (t) => {
  await t.test("1. Models: Pre-seeded models match EPU specifications", async () => {
    const models = await aiConfigService.getModels();
    assert.equal(models.length >= 4, true);

    const modelIds = models.map((m) => m.modelId);
    assert.ok(modelIds.includes("gpt-4o"));
    assert.ok(modelIds.includes("gpt-4o-mini"));
    assert.ok(modelIds.includes("gemini-1.5-pro-latest"));
    assert.ok(modelIds.includes("meta/llama-3.1-70b-instruct"));

    // Exactly one default model
    const defaultModels = models.filter((m) => m.isDefault);
    assert.equal(defaultModels.length, 1);
    assert.equal(defaultModels[0].modelId, "gpt-4o");
    assert.equal(defaultModels[0].isActive, true);

    // Gemini context window check
    const gemini = models.find((m) => m.modelId === "gemini-1.5-pro-latest");
    assert.ok(gemini);
    assert.equal(gemini.contextWindow, 1000000);
  });

  await t.test("2. Models: Inference parameters stay within valid mathematical ranges", async () => {
    const models = await aiConfigService.getModels();
    for (const model of models) {
      const p = model.inferenceParams;
      assert.ok(p.temperature >= 0 && p.temperature <= 2, `Invalid temperature in ${model.name}`);
      assert.ok(p.topP >= 0 && p.topP <= 1, `Invalid topP in ${model.name}`);
      assert.ok(p.maxOutputTokens > 0, `Invalid maxOutputTokens in ${model.name}`);
      assert.ok(p.frequencyPenalty >= -2 && p.frequencyPenalty <= 2);
      assert.ok(p.presencePenalty >= -2 && p.presencePenalty <= 2);
    }
  });

  await t.test("3. Models: Protection against deleting default model", async () => {
    const models = await aiConfigService.getModels();
    const defaultModel = models.find((m) => m.isDefault)!;
    const res = await aiConfigService.deleteModel(defaultModel.id);
    assert.equal(res.success, false);
    assert.match(res.message || "", /không thể xóa/i);
  });

  await t.test("4. Models: Setting new default model switches flags atomically", async () => {
    const models = await aiConfigService.getModels();
    const mini = models.find((m) => m.modelId === "gpt-4o-mini")!;
    await aiConfigService.setDefaultModel(mini.id);

    const updatedModels = await aiConfigService.getModels();
    const newDefault = updatedModels.find((m) => m.isDefault)!;
    assert.equal(newDefault.id, mini.id);
    assert.equal(newDefault.isDefault, true);

    // Restore GPT-4o as default
    const gpt4o = updatedModels.find((m) => m.modelId === "gpt-4o")!;
    await aiConfigService.setDefaultModel(gpt4o.id);
  });

  await t.test("5. Knowledge Sources: Pre-seeded sources and default priorities", async () => {
    const sources = await aiConfigService.getSources();
    assert.equal(sources.length, 4);

    const ragSource = sources.find((s) => s.type === "rag");
    assert.ok(ragSource);
    assert.equal(ragSource.priority, 1);
    assert.equal(ragSource.isEnabled, true);

    const cmsSource = sources.find((s) => s.type === "cms");
    assert.ok(cmsSource);
    assert.equal(cmsSource.priority, 2);

    const faqSource = sources.find((s) => s.type === "faq");
    assert.ok(faqSource);
    assert.equal(faqSource.priority, 3);

    const policySource = sources.find((s) => s.type === "policy");
    assert.ok(policySource);
    assert.equal(policySource.priority, 4);
  });

  await t.test("6. Knowledge Sources: Reordering sources adjusts priorities correctly", async () => {
    const initialSources = await aiConfigService.getSources();
    const reversedIds = [...initialSources].reverse().map((s) => s.id);

    const reordered = await aiConfigService.reorderSources(reversedIds);
    assert.equal(reordered[0].id, reversedIds[0]);
    assert.equal(reordered[0].priority, 1);
    assert.equal(reordered[reordered.length - 1].priority, reordered.length);

    // Reset back to defaults
    await aiConfigService.resetSources();
  });

  await t.test("7. Retrieval Config: Guardrails and hybrid search defaults", async () => {
    const config = await aiConfigService.getRetrievalConfig();
    assert.equal(config.similarityThreshold, 0.75);
    assert.equal(config.topK, 5);
    assert.equal(config.retrievalMode, "hybrid");
    assert.equal(config.minEvidenceScore, 0.6);

    // All safety guardrails enabled
    assert.equal(config.rules.prioritizeIndexedDocs, true);
    assert.equal(config.rules.requireCitations, true);
    assert.equal(config.rules.preventHallucination, true);
    assert.equal(config.rules.allowFaqFallback, true);
    assert.equal(config.rules.notifyWhenNoDocFound, true);
  });

  await t.test("8. Prompts: System default prompt contains mandatory EPU guidelines", async () => {
    const prompts = await aiConfigService.getPrompts();
    assert.ok(prompts.length >= 4);

    const defaultPrompt = prompts.find((p) => p.isDefault)!;
    assert.ok(defaultPrompt);
    assert.equal(defaultPrompt.type, "system");
    assert.ok(defaultPrompt.content.includes("Trường Đại học Điện lực (EPU)"));
    assert.ok(defaultPrompt.content.includes("{context}"));
    assert.ok(defaultPrompt.content.includes("{question}"));
    assert.ok(defaultPrompt.content.includes("{chat_history}"));

    // Version history includes at least 3 versions
    assert.ok(defaultPrompt.versions.length >= 3);
    assert.equal(defaultPrompt.versions[0].version, "v1.3");
  });

  await t.test("9. Prompts: Updating prompt content registers a new version", async () => {
    const prompts = await aiConfigService.getPrompts();
    const systemPrompt = prompts.find((p) => p.isDefault)!;
    const initialVersionCount = systemPrompt.versions.length;

    const updatedContent = systemPrompt.content + "\n// Unit test edit";
    const updated = await aiConfigService.updatePrompt(
      systemPrompt.id,
      { content: updatedContent },
      "Unit test version update"
    );

    assert.equal(updated.versions.length, initialVersionCount + 1);
    assert.equal(updated.versions[0].changeSummary, "Unit test version update");

    // Reset prompts
    await aiConfigService.resetPrompts();
  });

  await t.test("10. Mock Prompt Test Runner: Returns simulated answer without external LLM call", async () => {
    const testCase = await aiConfigService.testPrompt(
      "prompt-system-default",
      "Sinh viên cần điều kiện gì để xét tốt nghiệp?"
    );

    assert.ok(testCase.mockResponse.length > 50);
    assert.ok(testCase.mockResponse.includes("tốt nghiệp"));
    assert.ok(testCase.citation?.includes("Quyết định số 1835"));
    assert.ok((testCase.score || 0) > 0.8);
  });
});

