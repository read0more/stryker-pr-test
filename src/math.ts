/** 순수 로직 모음 — 뮤테이션 테스트 실증용. 경계가 있는 함수만 둔다. */

/** value 를 [min, max] 범위로 자른다. min > max 는 호출부 실수이므로 던진다. */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) throw new RangeError("min must be <= max");
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/** 원 단위 정수를 천 단위 콤마 문자열로. 음수는 앞에 - 를 붙인다. */
export function formatPrice(won: number): string {
  if (!Number.isInteger(won)) throw new TypeError("won must be an integer");
  const sign = won < 0 ? "-" : "";
  const digits = Math.abs(won).toString();
  const withCommas = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${withCommas}원`;
}
