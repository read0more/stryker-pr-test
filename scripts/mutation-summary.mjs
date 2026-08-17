#!/usr/bin/env node
/**
 * reports/mutation/mutation.json 을 읽어 마크다운 요약을 stdout 으로 출력한다.
 * GitHub Actions: node scripts/mutation-summary.mjs >> "$GITHUB_STEP_SUMMARY"
 *
 * 점수 정의(Stryker): detected = Killed + Timeout, undetected = Survived + NoCoverage,
 * mutationScore = detected / (detected + undetected) * 100.
 */
import { readFileSync } from "node:fs";

const REPORT_PATH = "reports/mutation/mutation.json";
const MAX_SURVIVED_ROWS = 20; // 살아남은 변형은 이 개수까지만 나열

function loadReport() {
  try {
    return JSON.parse(readFileSync(REPORT_PATH, "utf8"));
  } catch {
    return null;
  }
}

function tally(mutants) {
  const count = (status) => mutants.filter((m) => m.status === status).length;
  const killed = count("Killed");
  const timeout = count("Timeout");
  const survived = count("Survived");
  const noCoverage = count("NoCoverage");
  const detected = killed + timeout;
  const valid = detected + survived + noCoverage;
  const score = valid === 0 ? null : (detected / valid) * 100;
  return { killed, timeout, survived, noCoverage, detected, valid, score };
}

function fmtScore(score) {
  return score === null ? "N/A" : `${score.toFixed(2)}%`;
}

function render(report) {
  const files = report?.files ?? {};
  const paths = Object.keys(files);

  const lines = ["## 🧬 뮤테이션 테스트 요약 (참고용, 비차단)", ""];

  if (paths.length === 0) {
    lines.push(
      "> 리포트를 찾지 못했다. Stryker 실행이 실패했을 수 있으니 로그를 확인하라.",
    );
    return lines.join("\n");
  }

  const allMutants = paths.flatMap((p) => files[p].mutants);
  const overall = tally(allMutants);

  lines.push(
    `**전체 점수: ${fmtScore(overall.score)}** ` +
      `(killed ${overall.killed} · survived ${overall.survived} · ` +
      `no-cov ${overall.noCoverage} · timeout ${overall.timeout})`,
    "",
    "| 파일 | 점수 | killed | survived | no-cov |",
    "| --- | ---: | ---: | ---: | ---: |",
  );

  for (const path of paths) {
    const t = tally(files[path].mutants);
    lines.push(
      `| \`${path}\` | ${fmtScore(t.score)} | ${t.killed} | ${t.survived} | ${t.noCoverage} |`,
    );
  }

  const survived = paths.flatMap((path) =>
    files[path].mutants
      .filter((m) => m.status === "Survived")
      .map((m) => ({ path, m })),
  );

  lines.push("", "### 살아남은 변형");
  if (survived.length === 0) {
    lines.push("없음. 🎉");
  } else {
    lines.push(
      "> survived 가 곧 테스트 구멍은 아니다(equivalent mutant 가능). 판단 재료로만.",
      "",
      "| 위치 | mutator | 변형 |",
      "| --- | --- | --- |",
    );
    for (const { path, m } of survived.slice(0, MAX_SURVIVED_ROWS)) {
      const loc = `${path}:${m.location.start.line}`;
      const replacement = (m.replacement ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
      lines.push(`| \`${loc}\` | ${m.mutatorName} | \`${replacement}\` |`);
    }
    if (survived.length > MAX_SURVIVED_ROWS) {
      lines.push("", `…외 ${survived.length - MAX_SURVIVED_ROWS}개.`);
    }
  }

  return lines.join("\n");
}

process.stdout.write(render(loadReport()) + "\n");
