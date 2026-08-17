import { describe, expect, it } from "vitest";
import { clamp, formatPrice } from "./math";

describe("clamp", () => {
  it("범위 안 값은 그대로", () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });
  it("아래로 자른다", () => {
    expect(clamp(-3, 0, 10)).toBe(0);
  });
  it("위로 자른다", () => {
    expect(clamp(42, 0, 10)).toBe(10);
  });
  it("min > max 는 던진다", () => {
    expect(() => clamp(1, 10, 0)).toThrow(RangeError);
  });
  it("min == max 는 그 값으로 고정", () => {
    expect(clamp(7, 5, 5)).toBe(5);
  });
});

describe("formatPrice", () => {
  it("천 단위 콤마", () => {
    expect(formatPrice(1234567)).toBe("1,234,567원");
  });
  it("세 자리 미만은 콤마 없음", () => {
    expect(formatPrice(42)).toBe("42원");
  });
  it("음수", () => {
    expect(formatPrice(-1000)).toBe("-1,000원");
  });
  it("정수 아니면 던진다", () => {
    expect(() => formatPrice(1.5)).toThrow(TypeError);
  });
});
