# Handoff — Stryker 결과를 GitHub Actions Job Summary로 PR에 띄우기 (실증)

## 왜 이걸 하나 (배경)

다른 프로젝트(week8 프런트엔드 테스트)에서 **뮤테이션 테스트(Stryker)를 상시로는 안 쓰되, 붙인다면 "CI에서 자동 실행하되 머지는 막지 않는 참고용 리포트"로 둔다**는 결론을 냈다. 그 방식 중 가장 싸고 권한 없이 되는 게 **GitHub Actions의 Job Summary**(`$GITHUB_STEP_SUMMARY`)에 점수 요약을 마크다운으로 렌더하는 것이다.

이 레포는 **그 Job Summary 노출이 실제로 PR에서 보이는지 눈으로 확인**하기 위한 최소 실증용 놀이터다. 프로덕션 코드가 목적이 아니다 — "PR 열면 Actions 요약에 뮤테이션 점수 표가 뜬다"를 재현하는 게 전부다.

## 목표 (완료 정의)

1. 순수 로직 파일 1~2개 + vitest 단위 테스트가 있는 최소 레포.
2. Stryker(vitest runner)가 그 파일만 변형하도록 설정, 로컬에서 `pnpm test:mutation`(또는 npm) 실행 → 16초 안팎에 끝남.
3. **GitHub Actions 워크플로**가 `pull_request`에서 Stryker를 돌리고, JSON 리포트를 파싱해 **점수·살아남은 변형 목록을 마크다운 표로 `$GITHUB_STEP_SUMMARY`에 write** → PR의 Checks/Actions 실행 화면 Summary에 렌더.
4. **비차단**: 뮤테이션 점수가 낮아도 job이 실패하지 않는다(머지 안 막음). 참고용.
5. 실제로 PR을 하나 열어 **Actions 실행 → Summary 탭에 표가 보이는 스크린샷/확인**까지.

## 산출물

- `package.json`, vitest 설정, Stryker 설정(`stryker.config.mjs`)
- 대상 소스 1~2파일(예: 순수 함수 `clamp`/`formatPrice`/`toIdArray` 류 — 뭐든 순수하고 경계 있는 것) + `*.test.ts`
- 요약 생성 스크립트(예: `scripts/mutation-summary.mjs` — `reports/mutation/mutation.json` 읽어 마크다운 출력)
- `.github/workflows/mutation.yml`
- 짧은 `README.md` — 어떻게 돌려보는지, PR에서 어디를 보는지

## 구현 노트 (핵심만)

- **Job Summary 메커니즘**: GitHub Actions 스텝에서 `echo "<markdown>" >> "$GITHUB_STEP_SUMMARY"`. 여러 줄이면 heredoc 또는 node 스크립트가 stdout으로 마크다운을 뱉게 하고 `node scripts/mutation-summary.mjs >> "$GITHUB_STEP_SUMMARY"`. Stryker에는 Job Summary 리포터가 없으니 **JSON 리포트를 직접 파싱**해 표를 만든다.
- **Stryker JSON 리포트**: `reporters: ["json", "clear-text"]`, 기본 경로 `reports/mutation/mutation.json`. 구조: `report.files[path].mutants[]`, 각 mutant에 `status`("Killed"/"Survived"/"NoCoverage"/"Timeout"), `location`, `mutatorName`, `replacement`, `static`. 점수 = killed / (killed + survived)(no-coverage 제외 계산은 Stryker 정의 참고).
- **요약 표에 넣을 것**: 파일별 점수, killed/survived/no-cov 개수, 그리고 살아남은 변형은 `파일:라인 mutatorName` 목록 몇 개. (week8 경험상 survived가 곧 "테스트 구멍"은 아니고 equivalent일 수 있으니, 표는 "판단 재료"로만.)
- **vitest runner 플러그인 명시**: pnpm이면 자동 탐색 실패(`Cannot find TestRunner plugin "vitest"`) 가능 → `plugins: ["@stryker-mutator/vitest-runner"]`.
- **비차단 만들기**: 뮤테이션 스텝에 `continue-on-error: true` 를 걸거나, Stryker의 점수 임계값(`thresholds.break`)을 **설정하지 않는다**(기본은 break=null이라 점수로 실패 안 함). 어느 쪽이든 "job이 red가 되어 머지를 막는 일"이 없게. **점수 임계값을 머지 차단 조건으로 걸지 말 것** — 통과시키려 구현 세부를 박는 테스트를 쓰게 되는 안티패턴.
- **스코프**: mutate를 그 순수 파일들로만 한정. 통합/컴포넌트 파일 넣지 말 것(느려짐).

## 워크플로 스케치 (참고, 그대로 안 써도 됨)

```yaml
name: mutation (advisory)
on: pull_request
jobs:
  mutation:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install
      - name: Run Stryker (non-blocking)
        continue-on-error: true
        run: pnpm test:mutation
      - name: Write Job Summary
        if: always()
        run: node scripts/mutation-summary.mjs >> "$GITHUB_STEP_SUMMARY"
      - name: Upload HTML report
        if: always()
        uses: actions/upload-artifact@v4
        with: { name: mutation-html, path: reports/mutation/**/*.html }
```

## 확인 방법

1. 이 레포를 GitHub에 push(원격 없으면 사용자에게 remote 물어보기 — `gh repo create` 제안 가능).
2. 브랜치 하나 파서 순수 파일에 사소한 변경 + PR 생성(`gh pr create`).
3. PR의 **Checks/Actions 실행 → 해당 job → 상단 Summary**에 마크다운 표가 렌더되는지 확인. (Job Summary는 PR 대화창이 아니라 **워크플로 실행 요약 페이지**에 뜬다. PR 대화창 인라인 코멘트를 원하면 그건 별도 — 이번 목표는 Job Summary다.)

## 제약 / 취향 (지켜라)

- 언어: 문서·커밋·응답 **한국어**.
- git hook 우회 금지(`--no-verify` 등). 이 레포엔 훅이 없을 수 있지만 원칙은 동일.
- `any` 금지, 의미 있는 네이밍, 매직 넘버 지양(작은 스크립트여도).
- 최소로 만든다. 프레임워크·과한 추상화 없이 파일 몇 개로 끝낸다.
- 커밋에 co-author 트레일러 넣지 말 것.
- 막히면(원격 없음, 권한 등) 2~3회 시도 후 사용자에게 물어라.

## 시작점 질문 (사용자에게 먼저 확인하면 좋은 것)

- 이 레포를 push할 GitHub 원격이 있나? 없으면 `gh repo create`로 만들까?
- 패키지 매니저 pnpm으로 갈까(위 스케치 기준)?
