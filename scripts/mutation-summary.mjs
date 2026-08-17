#!/usr/bin/env node
/**
 * reports/mutation/mutation.json 을 읽어 "뭐가 살아남았고 뭐가 커버 안 됐나"를
 * 파일별로 보기 쉽게 마크다운으로 stdout 에 출력한다.
 * Job Summary + PR 코멘트 양쪽에서 같은 출력을 쓴다.
 *
 * 링크용 환경변수(있으면 라인이 GitHub 소스로 점프하는 링크가 됨):
 *   GH_SERVER, GH_REPO, GH_SHA  (CI 워크플로에서 주입)
 */
import { readFileSync } from "node:fs";

const REPORT_PATH = "reports/mutation/mutation.json";
const MAX_ROWS_PER_KIND = 50; // survived/no-cov 각각 이 개수까지만 나열

const link = {
  server: process.env.GH_SERVER,
  repo: process.env.GH_REPO,
  sha: process.env.GH_SHA,
};

function loadReport() {
  try {
    return JSON.parse(readFileSync(REPORT_PATH, "utf8"));
  } catch {
    return null;
  }
}

function tally(mutants) {
  const n = (status) => mutants.filter((m) => m.status === status).length;
  const killed = n("Killed");
  const timeout = n("Timeout");
  const survived = n("Survived");
  const noCoverage = n("NoCoverage");
  const detected = killed + timeout;
  const valid = detected + survived + noCoverage;
  const score = valid === 0 ? null : (detected / valid) * 100;
  return { killed, timeout, survived, noCoverage, score };
}

const fmtScore = (s) => (s === null ? "N/A" : `${s.toFixed(2)}%`);

/** location(1-indexed line/column) 로 원본 소스에서 변형 대상 코드를 잘라낸다. */
function originalSnippet(source, location) {
  const lines = source.split("\n");
  const { start, end } = location;
  if (start.line === end.line) {
    return lines[start.line - 1]?.slice(start.column - 1, end.column - 1) ?? "";
  }
  const first = lines[start.line - 1]?.slice(start.column - 1) ?? "";
  const last = lines[end.line - 1]?.slice(0, end.column - 1) ?? "";
  return `${first} … ${last}`;
}

const inlineCode = (s) =>
  "`" + String(s ?? "").replace(/\n/g, " ").replace(/`/g, "​`​") + "`";

/** path:line 을 GitHub 소스 링크로(환경변수 있을 때만), 없으면 그냥 텍스트. */
function locCell(path, line) {
  const label = `${path}:${line}`;
  if (link.server && link.repo && link.sha) {
    return `[\`${label}\`](${link.server}/${link.repo}/blob/${link.sha}/${path}#L${line})`;
  }
  return `\`${label}\``;
}

function mutantRows(source, mutants) {
  const rows = [];
  for (const m of mutants.slice(0, MAX_ROWS_PER_KIND)) {
    const line = m.location.start.line;
    const original = originalSnippet(source, m.location);
    rows.push(
      `| ${locCell("__PATH__", line)} | ${inlineCode(original)} → ${inlineCode(m.replacement)} | ${m.mutatorName} |`,
    );
  }
  return rows;
}

function render(report) {
  const files = report?.files ?? {};
  const paths = Object.keys(files);
  const out = ["## 🧬 뮤테이션 테스트 요약 (참고용, 비차단)", ""];

  if (paths.length === 0) {
    out.push("> 리포트를 찾지 못했다. Stryker 실행 로그를 확인하라.");
    return out.join("\n");
  }

  const all = paths.flatMap((p) => files[p].mutants);
  const t = tally(all);
  out.push(
    `**전체 점수: ${fmtScore(t.score)}** · ` +
      `✅ killed ${t.killed} · ⚠️ survived ${t.survived} · ` +
      `🚫 no-cov ${t.noCoverage} · ⏱ timeout ${t.timeout}`,
    "",
    "- **survived**: 그 코드를 바꿔도 테스트가 안 깨졌다 → 테스트가 약할 수 있음(equivalent mutant 예외).",
    "- **no-cov**: 그 코드에 도달하는 테스트가 아예 없다 → 커버리지 구멍.",
    "",
  );

  for (const path of paths) {
    const mutants = files[path].mutants;
    const survived = mutants.filter((m) => m.status === "Survived");
    const noCov = mutants.filter((m) => m.status === "NoCoverage");
    if (survived.length === 0 && noCov.length === 0) continue;

    const ft = tally(mutants);
    out.push(`### \`${path}\` — 점수 ${fmtScore(ft.score)}`, "");

    const section = (title, list) => {
      if (list.length === 0) return;
      out.push(
        `**${title} (${list.length})**`,
        "",
        "| 위치 | 원본 → 변형 | mutator |",
        "| --- | --- | --- |",
        ...mutantRows(files[path].source, list).map((r) =>
          r.replaceAll("__PATH__", path),
        ),
      );
      if (list.length > MAX_ROWS_PER_KIND) {
        out.push(`> …외 ${list.length - MAX_ROWS_PER_KIND}개 생략.`);
      }
      out.push("");
    };

    section("⚠️ 살아남은 변형 survived", survived);
    section("🚫 커버 안 됨 no-coverage", noCov);
  }

  if (out[out.length - 1] !== "") out.push("");
  out.push("<sub>클릭하면 해당 소스 라인으로 이동. survived≠버그일 수 있으니 판단 재료로만.</sub>");
  return out.join("\n");
}

process.stdout.write(render(loadReport()) + "\n");
