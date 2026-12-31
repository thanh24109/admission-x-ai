import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BOT_COMMANDS } from "../src/data/communityBotCommandsMock.ts";
import {
  applyDraft,
  isChanged,
  nameError,
  newCommand,
  toDraft,
  usesDefault,
  validateDraft,
} from "../src/lib/communityBotCommands.ts";

describe("community bot commands", () => {
  it("checks a new command's name", () => {
    assert.equal(nameError("/Lich_Thi ", BOT_COMMANDS), null);
    for (const bad of ["", "/", "lịch thi", "lich thi", "help", "/EVENT", "a".repeat(33)]) {
      assert.ok(nameError(bad, BOT_COMMANDS), bad);
    }
    assert.equal(newCommand("/Lich_Thi ").name, "lich_thi");
  });

  it("flags commands that still answer with the default text", () => {
    assert.deepEqual(BOT_COMMANDS.filter(usesDefault).map((c) => c.name), ["event", "weekly", "resources"]);
    const saved = applyDraft(BOT_COMMANDS[0], { ...toDraft(BOT_COMMANDS[0]), content: " Hội thảo thứ Sáu " });
    assert.equal(saved.content, "Hội thảo thứ Sáu");
    assert.equal(usesDefault(saved), false);
  });

  it("detects changes regardless of platform order, and refuses empty drafts", () => {
    const draft = toDraft(BOT_COMMANDS[0]);
    assert.equal(isChanged(BOT_COMMANDS[0], { ...draft, platforms: ["discord", "telegram"] }), false);
    assert.equal(isChanged(BOT_COMMANDS[0], { ...draft, platforms: ["discord"] }), true);
    assert.deepEqual(Object.keys(validateDraft({ ...draft, content: " ", platforms: [] })), ["content", "platforms"]);
  });
});
