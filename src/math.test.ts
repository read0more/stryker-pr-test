import { describe, expect, it } from "vitest";
import { clamp } from "./math";

// 일부러 허술하게: 경계도 formatPrice도 안 건드린다 → mutant 대거 생존/무커버리지.
describe("clamp", () => {
  it("범위 안 값은 그대로", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });
});
