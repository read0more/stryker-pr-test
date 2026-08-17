/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  reporters: ["json", "clear-text"],
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  mutate: ["src/math.ts"],
  // ponytail: thresholds.break 미설정 = 점수로 job 실패 안 함(참고용, 비차단)
};
