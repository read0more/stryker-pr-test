# stryker-pr-test

뮤테이션 테스트(Stryker) 점수를 **GitHub Actions Job Summary**로 PR에 띄우는 게 실제로 보이는지 확인하는 최소 실증 레포. 프로덕션 목적이 아니라 "PR 열면 Actions 요약에 뮤테이션 점수 표가 뜬다"를 재현하는 게 전부다.

## 구성

- `src/math.ts` — 순수 함수(`clamp`, `formatPrice`) + `src/math.test.ts` (vitest)
- `stryker.config.mjs` — `src/math.ts`만 변형, JSON 리포트 출력, **점수 임계값 미설정 = 비차단**
- `scripts/mutation-summary.mjs` — `reports/mutation/mutation.json`을 읽어 마크다운 요약을 stdout으로
- `.github/workflows/mutation.yml` — `pull_request`에서 Stryker 실행 → 요약을 `$GITHUB_STEP_SUMMARY`에 기록

## 로컬에서 돌려보기

```bash
pnpm install
pnpm test            # 단위 테스트
pnpm test:mutation   # 뮤테이션 테스트 (수 초)
node scripts/mutation-summary.mjs   # 요약 마크다운 미리보기
```

## PR에서 어디를 보나

Job Summary는 **PR 대화창이 아니라 워크플로 실행 요약 페이지**에 뜬다.

1. PR을 연다.
2. PR의 **Checks** 탭(또는 Actions 실행) → `mutation (advisory)` job 클릭.
3. job 실행 페이지 **상단 Summary**에 점수·살아남은 변형 표가 렌더된다.

## 왜 비차단인가

Stryker `thresholds.break`를 설정하지 않아(기본 `null`) 점수가 낮아도 job이 실패하지 않는다. 워크플로 스텝에도 `continue-on-error: true`를 걸어 이중으로 머지를 막지 않는다. 뮤테이션 점수는 참고용 판단 재료이지 머지 게이트가 아니다 — 통과시키려 구현 세부에 붙는 테스트를 쓰게 되는 안티패턴을 피한다.
