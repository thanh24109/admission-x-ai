/**
 * Chat Panel Resize Utilities & State Management
 * Cổng thông tin tuyển sinh – Trường Đại học Điện lực (EPU)
 *
 * Provides width boundaries, drag math, keyboard adjustments,
 * and persistence for the 3-column chat layout:
 * [1. Hội thoại mới] <splitter> [2. Cuộc trò chuyện] <splitter> [3. Câu hỏi thường gặp]
 */

export const DEFAULT_LEFT_WIDTH = 300;
export const MIN_LEFT_WIDTH = 220;
export const MAX_LEFT_WIDTH = 460;

export const DEFAULT_RIGHT_WIDTH = 360;
export const MIN_RIGHT_WIDTH = 260;
export const MAX_RIGHT_WIDTH = 500;

export const MIN_CENTER_WIDTH = 380;

export const STORAGE_KEY_LEFT_WIDTH = "epu_chat_left_pane_width";
export const STORAGE_KEY_RIGHT_WIDTH = "epu_chat_right_pane_width";

export const KEYBOARD_STEP_DEFAULT = 10;
export const KEYBOARD_STEP_LARGE = 30;

/**
 * Clamp target left width within min/max bounds and preserve minimum center space.
 */
export function clampLeftWidth(
  targetWidth: number,
  containerWidth?: number,
  rightWidth: number = DEFAULT_RIGHT_WIDTH,
  isRightVisible: boolean = true
): number {
  let clamped = Math.max(MIN_LEFT_WIDTH, Math.min(MAX_LEFT_WIDTH, Math.round(targetWidth)));

  if (typeof containerWidth === "number" && containerWidth > 0) {
    const activeRight = isRightVisible ? rightWidth : 0;
    const maxAllowedByCenter = containerWidth - activeRight - MIN_CENTER_WIDTH;
    if (maxAllowedByCenter >= MIN_LEFT_WIDTH) {
      clamped = Math.min(clamped, maxAllowedByCenter);
    }
  }

  return clamped;
}

/**
 * Clamp target right width within min/max bounds and preserve minimum center space.
 */
export function clampRightWidth(
  targetWidth: number,
  containerWidth?: number,
  leftWidth: number = DEFAULT_LEFT_WIDTH,
  isLeftVisible: boolean = true
): number {
  let clamped = Math.max(MIN_RIGHT_WIDTH, Math.min(MAX_RIGHT_WIDTH, Math.round(targetWidth)));

  if (typeof containerWidth === "number" && containerWidth > 0) {
    const activeLeft = isLeftVisible ? leftWidth : 0;
    const maxAllowedByCenter = containerWidth - activeLeft - MIN_CENTER_WIDTH;
    if (maxAllowedByCenter >= MIN_RIGHT_WIDTH) {
      clamped = Math.min(clamped, maxAllowedByCenter);
    }
  }

  return clamped;
}

/**
 * Calculate new width for dragging left splitter (moving right increases left width).
 */
export function calculateLeftDragWidth(
  startWidth: number,
  deltaX: number,
  containerWidth?: number,
  rightWidth: number = DEFAULT_RIGHT_WIDTH,
  isRightVisible: boolean = true
): number {
  return clampLeftWidth(startWidth + deltaX, containerWidth, rightWidth, isRightVisible);
}

/**
 * Calculate new width for dragging right splitter (moving left increases right width).
 */
export function calculateRightDragWidth(
  startWidth: number,
  deltaX: number,
  containerWidth?: number,
  leftWidth: number = DEFAULT_LEFT_WIDTH,
  isLeftVisible: boolean = true
): number {
  return clampRightWidth(startWidth - deltaX, containerWidth, leftWidth, isLeftVisible);
}

/**
 * Handle keyboard arrow adjustment for left panel.
 * - ArrowLeft shrinks left panel
 * - ArrowRight expands left panel
 */
export function adjustLeftWidthByKey(
  currentWidth: number,
  key: string,
  shiftKey: boolean = false
): number | null {
  const step = shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP_DEFAULT;
  switch (key) {
    case "ArrowLeft":
      return Math.max(MIN_LEFT_WIDTH, currentWidth - step);
    case "ArrowRight":
      return Math.min(MAX_LEFT_WIDTH, currentWidth + step);
    case "Home":
      return MIN_LEFT_WIDTH;
    case "End":
      return MAX_LEFT_WIDTH;
    case "Enter":
    case " ":
      return DEFAULT_LEFT_WIDTH;
    default:
      return null;
  }
}

/**
 * Handle keyboard arrow adjustment for right panel.
 * - ArrowLeft expands right panel (moves border to the left)
 * - ArrowRight shrinks right panel (moves border to the right)
 */
export function adjustRightWidthByKey(
  currentWidth: number,
  key: string,
  shiftKey: boolean = false
): number | null {
  const step = shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP_DEFAULT;
  switch (key) {
    case "ArrowLeft":
      return Math.min(MAX_RIGHT_WIDTH, currentWidth + step);
    case "ArrowRight":
      return Math.max(MIN_RIGHT_WIDTH, currentWidth - step);
    case "Home":
      return MIN_RIGHT_WIDTH;
    case "End":
      return MAX_RIGHT_WIDTH;
    case "Enter":
    case " ":
      return DEFAULT_RIGHT_WIDTH;
    default:
      return null;
  }
}

/**
 * Parse a stored width from localStorage safely, falling back to default if invalid or out of bounds.
 */
export function parseStoredWidth(
  value: string | null | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!value) return fallback;
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

/**
 * Safe localStorage writer (handles SSR / Incognito / disabled storage).
 */
export function saveStoredWidth(key: string, value: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(Math.round(value)));
  } catch {
    // Ignore storage quota or permission errors
  }
}
