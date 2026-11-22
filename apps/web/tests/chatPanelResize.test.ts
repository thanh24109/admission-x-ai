import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LEFT_WIDTH,
  MIN_LEFT_WIDTH,
  MAX_LEFT_WIDTH,
  DEFAULT_RIGHT_WIDTH,
  MIN_RIGHT_WIDTH,
  MAX_RIGHT_WIDTH,
  MIN_CENTER_WIDTH,
  clampLeftWidth,
  clampRightWidth,
  calculateLeftDragWidth,
  calculateRightDragWidth,
  adjustLeftWidthByKey,
  adjustRightWidthByKey,
  parseStoredWidth,
} from "../src/lib/chatPanelResize.ts";

describe("Chat Panel Resizing Logic & Math", () => {
  describe("Default Dimensions & Constraints", () => {
    it("has valid default boundaries satisfying min <= default <= max", () => {
      assert.ok(MIN_LEFT_WIDTH <= DEFAULT_LEFT_WIDTH);
      assert.ok(DEFAULT_LEFT_WIDTH <= MAX_LEFT_WIDTH);
      assert.ok(MIN_RIGHT_WIDTH <= DEFAULT_RIGHT_WIDTH);
      assert.ok(DEFAULT_RIGHT_WIDTH <= MAX_RIGHT_WIDTH);
      assert.ok(MIN_CENTER_WIDTH >= 360, "Center chat needs ample width for messages");
    });
  });

  describe("clampLeftWidth", () => {
    it("clamps values below MIN_LEFT_WIDTH", () => {
      assert.equal(clampLeftWidth(100), MIN_LEFT_WIDTH);
      assert.equal(clampLeftWidth(0), MIN_LEFT_WIDTH);
      assert.equal(clampLeftWidth(-50), MIN_LEFT_WIDTH);
    });

    it("clamps values above MAX_LEFT_WIDTH", () => {
      assert.equal(clampLeftWidth(600), MAX_LEFT_WIDTH);
      assert.equal(clampLeftWidth(1000), MAX_LEFT_WIDTH);
    });

    it("allows values within bounds when space is ample", () => {
      assert.equal(clampLeftWidth(320), 320);
      assert.equal(clampLeftWidth(285), 285);
    });

    it("preserves MIN_CENTER_WIDTH when container space is tight", () => {
      // Container 900px, Right panel 360px, Min Center 380px
      // Available for left: 900 - 360 - 380 = 160px (< MIN_LEFT_WIDTH)
      // When maxAllowed < MIN_LEFT_WIDTH, it does not crush below MIN_LEFT_WIDTH
      const clamped = clampLeftWidth(300, 1000, 360, true);
      // 1000 - 360 - 380 = 260px available
      assert.equal(clamped, 260);
    });

    it("does not constrain by right panel when right panel is hidden", () => {
      // Container 1000px, right is hidden
      // Available: 1000 - 0 - 380 = 620px
      // Clamped by MAX_LEFT_WIDTH (460px)
      const clamped = clampLeftWidth(400, 1000, 360, false);
      assert.equal(clamped, 400);
    });
  });

  describe("clampRightWidth", () => {
    it("clamps values below MIN_RIGHT_WIDTH", () => {
      assert.equal(clampRightWidth(150), MIN_RIGHT_WIDTH);
      assert.equal(clampRightWidth(-20), MIN_RIGHT_WIDTH);
    });

    it("clamps values above MAX_RIGHT_WIDTH", () => {
      assert.equal(clampRightWidth(650), MAX_RIGHT_WIDTH);
      assert.equal(clampRightWidth(1200), MAX_RIGHT_WIDTH);
    });

    it("preserves MIN_CENTER_WIDTH against left panel", () => {
      // Container 1000px, Left panel 300px, Min Center 380px
      // Available for right: 1000 - 300 - 380 = 320px
      const clamped = clampRightWidth(400, 1000, 300, true);
      assert.equal(clamped, 320);
    });
  });

  describe("Drag Calculations", () => {
    it("calculates left drag correctly (moving right increases width)", () => {
      const initial = 300;
      // Dragging right +50px
      const next = calculateLeftDragWidth(initial, 50, 1400, 360, true);
      assert.equal(next, 350);

      // Dragging left -40px
      const reduced = calculateLeftDragWidth(initial, -40, 1400, 360, true);
      assert.equal(reduced, 260);
    });

    it("calculates right drag correctly (moving left increases width)", () => {
      const initial = 360;
      // Dragging left -50px increases right panel width
      const next = calculateRightDragWidth(initial, -50, 1400, 300, true);
      assert.equal(next, 410);

      // Dragging right +50px decreases right panel width
      const reduced = calculateRightDragWidth(initial, 50, 1400, 300, true);
      assert.equal(reduced, 310);
    });
  });

  describe("Keyboard Step Adjustments", () => {
    it("adjusts left panel width via Arrow keys and Shift", () => {
      assert.equal(adjustLeftWidthByKey(300, "ArrowLeft", false), 290);
      assert.equal(adjustLeftWidthByKey(300, "ArrowRight", false), 310);
      assert.equal(adjustLeftWidthByKey(300, "ArrowLeft", true), 270);
      assert.equal(adjustLeftWidthByKey(300, "ArrowRight", true), 330);
    });

    it("supports Home, End, Enter reset for left panel", () => {
      assert.equal(adjustLeftWidthByKey(300, "Home"), MIN_LEFT_WIDTH);
      assert.equal(adjustLeftWidthByKey(300, "End"), MAX_LEFT_WIDTH);
      assert.equal(adjustLeftWidthByKey(250, "Enter"), DEFAULT_LEFT_WIDTH);
      assert.equal(adjustLeftWidthByKey(250, " "), DEFAULT_LEFT_WIDTH);
      assert.equal(adjustLeftWidthByKey(300, "Tab"), null);
    });

    it("adjusts right panel width with reversed directional arrows", () => {
      // ArrowLeft on right splitter moves border left => expands panel
      assert.equal(adjustRightWidthByKey(360, "ArrowLeft", false), 370);
      // ArrowRight moves border right => shrinks panel
      assert.equal(adjustRightWidthByKey(360, "ArrowRight", false), 350);
      assert.equal(adjustRightWidthByKey(360, "ArrowLeft", true), 390);
      assert.equal(adjustRightWidthByKey(360, "ArrowRight", true), 330);
    });

    it("supports Home, End, Enter reset for right panel", () => {
      assert.equal(adjustRightWidthByKey(360, "Home"), MIN_RIGHT_WIDTH);
      assert.equal(adjustRightWidthByKey(360, "End"), MAX_RIGHT_WIDTH);
      assert.equal(adjustRightWidthByKey(450, "Enter"), DEFAULT_RIGHT_WIDTH);
      assert.equal(adjustRightWidthByKey(450, " "), DEFAULT_RIGHT_WIDTH);
    });
  });

  describe("parseStoredWidth", () => {
    it("parses valid stored pixel values", () => {
      assert.equal(parseStoredWidth("320", 300, 220, 460), 320);
      assert.equal(parseStoredWidth("250", 300, 220, 460), 250);
    });

    it("falls back to default for null, undefined, or empty string", () => {
      assert.equal(parseStoredWidth(null, 300, 220, 460), 300);
      assert.equal(parseStoredWidth(undefined, 300, 220, 460), 300);
      assert.equal(parseStoredWidth("", 300, 220, 460), 300);
    });

    it("falls back to default for out-of-range values", () => {
      assert.equal(parseStoredWidth("100", 300, 220, 460), 300);
      assert.equal(parseStoredWidth("9999", 300, 220, 460), 300);
      assert.equal(parseStoredWidth("invalid", 300, 220, 460), 300);
    });
  });
});
