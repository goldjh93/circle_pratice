# 응원소 (CheerEX) — 2026 월드컵 모의 투자 설계서

- 작성일: 2026-06-28 (rev.3 — 데이터 스파이크 PASS, 소스 KickoffAPI 확정)
- 위치: `vide_coding4/`
- 상태: 설계 확정안 (구현 전)
- **목표: 이번 2026 월드컵 기간에 친구들과 실제로 쓰는 제품. 결승(~7/19) 전에 출시.**

## 0. 제품 목표와 북극성 지표

- **목표**: 진행 중인 월드컵 녹아웃을, 실제 경기 성과로 가격이 움직이는 모의 투자로 즐긴다. 친구끼리 응원 점수로 경쟁.
- **북극성 지표**: **대회 기간 재방문율**(가입자가 결승까지 며칠 다시 오는가).
- 보조 지표: 1인당 거래 라운드 수, 친구 초대 수, 라운드별 활성 사용자.
- **제약(가장 중요)**: 대회가 이미 녹아웃 단계라 universe가 매 라운드 줄어든다. **출시가 늦으면 제품 가치가 0.** → 이번 주 출시 가능한 슬라이스부터.

## 1. 한 줄 콘셉트

2026 FIFA 월드컵 **녹아웃 단계**의 대표팀과 선수를, 실제 경기 스탯이 곧 주가가 되는 방식으로 거래하는 모의 투자. 돈 대신 **1인 1,000 응원 토큰**, 토너먼트 종료 시 총자산(응원 점수)으로 친구들과 랭킹 경쟁.

핵심 차별점: 가격이 **유저 수요가 아니라 실제 경기 성과**로 움직인다(인덱스형). 호가창 없음. "경기 결과·스탯"이 곧 투자 정보.

## 2. 범위 (Scope)

### 종목 universe
- **32강 진출 32개국 대표팀 + 각 팀 전체 출전 명단(스쿼드) 선수 전원** (≈ 26인 × 32팀 + 32팀 = 약 860 종목).
- 미출전·벤치 선수는 **저가 "복권형 종목"**(시드 낮음 + decay)으로 존재 → "교체로 터질 신예 찾기" 재미. 단 이 규모는 **탐색 UX가 1급 기능이어야** 성립(§5).
- 거래 시작: **32강(Round of 32)부터**. 조별리그 성과로 초기가 시드(미출전자는 낮은 기본 시드).
- 라운드: 32강 → 16강 → 8강 → 4강 → (3·4위전) → 결승.

### 데이터 (스파이크로 확정)
- **KickoffAPI로 진행 중인 실제 2026 월드컵 추적**(경기 종료 후 정산). §3-0 스파이크 PASS.
- base `https://api.kickoffapi.com/api/v1`, 인증 헤더 `x-api-key`, World Cup `leagueId=1` / `seasonYear=2026`.
- 현재 상태(스파이크 시점): 2026 81경기 중 72 종료·64 deep stats(조별리그 종료, 녹아웃 진입).
- ⚠️ API-Football 무료는 2026 시즌 미제공(2022~2024만) → KickoffAPI로 결정. football-data.org·Zafronix·BALLDONTLIE 무료는 경기별 선수 세부 스탯 없음으로 탈락.

### 제외 (YAGNI / 후순위)
- 조별리그 단계 거래(종료됨, 시드에만 사용).
- 공매도·레버리지·지정가·호가창.
- 다중 리그·다중 시즌.
- 실시간 라이브 가격(정산 시점에만 갱신).

## 3. 시세 엔진 (성과 연동, 포지션별)

### 3-0. ✅ 데이터 스파이크 결과 (Phase 0 — PASS)
2026-06-28 실측 검증 완료(KickoffAPI PRO 키):
- **2026 월드컵 라이브 제공**: `fixtures?league=1`에서 2026 81경기(72 FT, 64 deepStatsSynced) 확인.
- **`fixtures/:id/players`가 포지션별 세부 스탯 제공**: `games.{position,rating,minutes}`, `shots`, `goals.{total,assists,saves,conceded}`, `passes.{total,key,accuracy}`, `tackles.{total,blocks,interceptions}`, `duels`, `dribbles`, `fouls`, `cards`, `penalty`, `offsides`. 구조가 API-Football과 동일.
  - 예: 손흥민(한국 2-1 체코) F, rating 6.9, 슈팅3(유효1), 키패스1, 듀얼3(승2).
- **결측 처리 필요**: 일부 필드 `null`(예: 공격수 tackles, GK shots). 엔진은 결측 시 제외/0 처리(§3.3).
- **호출 예산 비제약**: PRO 100,000호출/일(스파이크 7 사용). 라운드 정산은 수십 호출 수준.
- 데이터 스키마 덤프: `vide_coding4/data/fixtures/*` 캐시로 저장해 재현·테스트에 사용.

### 3.1 가격 기본 규칙
- 1주 가격은 정수 토큰, 범위 **[1, 1000]** 클램프.
- 초기가(seed): 조별리그 실제 성과 → [1,1000] 스케일. 미출전 선수는 낮은 기본 시드.
  - 팀 시드: 조별리그 승점·득실차·(보조) FIFA 랭킹 블렌드.
  - 선수 시드: 조별리그 누적 포지션 성과 점수.

### 3.2 가격 갱신식 (라운드 정산 시)
```
perf_norm = 포지션 풀 내 정규화된 성과 점수   // 3.3
raw_next  = old_price × (1 + k·perf_norm) − decay + progression_bonus
new_price = clamp(round(raw_next), 1, 1000)
```
`k`(민감도), `decay`(저성과·미출전 하락), `progression_bonus`(진출 가산) 모두 `config.json`.

### 3.3 포지션별 성과 점수
포지션마다 가중치가 다르고 **같은 포지션 풀 안에서 정규화(z-score)** 한 뒤 가격에 반영 → 수비수·GK 구조적 저평가 방지.
```
raw_score(player) = Σ ( position_weight[stat] × stat_value )
perf_norm(player) = standardize(raw_score, 같은 포지션·같은 라운드 풀)
```

| 포지션 | 핵심 가점 스탯 | 감점 스탯 |
|---|---|---|
| GK | 세이브, 클린시트, PK 선방, 세이브% | 실점, 결정적 실수 |
| DF | 클린시트, 태클, 인터셉트, 클리어, 경합 승, (골·도움 보너스) | 실점, 자책골, 카드 |
| MF | 키패스, 패스 성공률, 도움, 골, 볼 탈취, 드리블 | 패스 미스, 카드 |
| FW | 골, 유효 슈팅, 도움, xG, 드리블 성공 | (오프사이드 소폭) |
| 공통 modifier | 출전 시간(크기 스케일), 팀 승리 보너스, 평점/MOTM | 결장(=decay), 경고·퇴장 |

- 팀 종목 성과: 승/무/패 + 득실차 + 클린시트(정규화).
- 누락 스탯은 가중치에서 제외하고 가용 스탯으로 정규화.

## 4. 거래 무결성 (단계적 도입)

### 4.1 정보 비대칭 차익 차단 — 거래정지/정산 (Phase 1 포함, 핵심)
종목 상태: `OPEN` → (킥오프) `HALTED` → (종료+정산) 새 가격으로 `OPEN`.
1. 라운드 시작: 종목 `OPEN`(거래 창).
2. 경기 킥오프: 해당 두 팀 + 소속 선수 `HALTED`.
3. 종료 → 정산: 최종 스탯으로 새 가격, 승자 진출/패자 탈락.
4. 승자 `OPEN`, 패자 강제 청산(4.4).
→ "결과 알고 갱신 전 매수" 무위험 차익 차단. **이건 MVP에 필수**(없으면 공정성 붕괴).

### 4.2 강제 청산 = 상장폐지 (Phase 1 포함)
- 녹아웃 패배 팀 → 팀 + 소속 선수 종목 `DELISTED`.
- 먼저 최종 정산가 산출(패배 반영 하락, 바닥은 아님) → 그 가격으로 보유분 자동 매도·현금 반환.
- 강제 청산은 비자발적 → **수수료 없음**. "이 팀 떨어지면?"이 핵심 투자 판단.

### 4.3 멱등 정산 (Phase 1 최소 → Phase 3 강화)
- `settlements.json`에 처리완료 fixtureId 기록, 중복 정산 스킵. 최초 1회 시드 백필.

### 4.4 원장 / 수수료 (Phase 3로 이연)
- **MVP는 거래 수수료 0** — 가격이 성과 연동 + 경기 중 거래정지라 차익거래가 거의 불가능하므로 수수료는 재미만 깎음.
- 복식부기 원장 + 토큰 보존 불변식(`발행 = Σ현금 + Σ소각`) 검증은 Phase 3에서 강화. MVP에선 단순 현금/보유 갱신 + 거래 로그.

### 4.5 체결 규칙
- 호가창 없음, **마크가격 시장가 체결**. 정수 주식, [1,1000] 클램프, 잔액·보유 부족 시 명확한 사유로 거부.

## 5. 탐색 UX (1급 기능 — 전 선수 포함의 전제)

860 종목을 감당하기 위한 핵심 설계:
- **검색**(이름/국가).
- **빠른 필터**: `오늘 출전`, `가치주(저가·고성과)`, `급등`, `내 보유`, 포지션, 국가.
- **팀 드릴다운**: 팀 → 그 팀 스쿼드 선수 목록.
- 기본 정렬은 "오늘 거래 가능 + 주목 종목" 우선, 죽은 벤치 종목은 하단/검색으로만.

## 6. 진입·리텐션·소셜 (실사용 제품의 생명)

- **게스트 우선**: 로그인 없이 마켓 열람 + 모의 매매 체험(localStorage 임시 세션 + 닉네임). 계좌 저장·랭킹 참가 시점에만 가입 유도 → 디자인 가이드의 "Value first, Cost later" 준수.
- **친구 리더보드**: 초대 링크/코드로 친구 리그 생성, 친구끼리 응원 점수 경쟁(핵심 바이럴 루프).
- **데일리 훅**: "오늘 경기 거래 마감 D-2h" 배지, 정산 후 "내 응원 수익률 +37%" **공유 카드**.

## 7. 기술 스택

기존 실습 스택 준수(`디자인_가이드.md`):
- **프론트**: 바닐라 HTML/CSS/JS, **외부 CDN 없음**, 가격 차트는 직접 그린 **SVG**.
- **백엔드**: 순수 Node.js `http` 서버(`vide_coding3/server.js` 패턴).
- **저장소**: `vide_coding4/data/` JSON 파일, 쓰기는 **순차 큐**로 직렬화.
- **설정**: `.env`로 `KICKOFF_API_KEY` 주입(키는 비밀, `.gitignore`로 커밋 제외). base/leagueId/season도 env 또는 `config.json`.
- **테스트**: Node 내장 `node:test`(npm 미사용).
- **배포**: 단순 호스팅(실사용 목표이므로 Phase 1 끝에 배포 — 방식은 구현 계획에서 확정).

## 8. 데이터 모델 (JSON 파일)

- `assets.json`: `{ id, type:"team"|"player", name, country, teamId?, position?, status, seedPrice, prevPrice, currentPrice }`
- `price_history.json`: append `{ assetId, round, ts, price }`
- `users.json`: `{ id, nickname, isGuest, passwordHash?, joinedAt }`
- `leagues.json`: `{ id, name, ownerId, memberIds, inviteCode }` (친구 리그)
- `holdings.json`: `{ userId, assetId, qty, avgCost }`
- `trades.json`: append `{ ts, userId, type, assetId, qty, price }` (Phase3에서 복식부기 ledger로 확장)
- `settlements.json`: `{ round, fixtureId, processedAt, inputs, results }`
- `tournament.json`: `{ currentRound, bracket, roundStates }`
- `config.json`: `{ k, decay, progression_bonus, fee_rate(=0), position_weights }`

## 9. API 엔드포인트

- `POST /api/guest` — 게스트 세션·닉네임 발급. `POST /api/auth/register|login` — 계좌 저장(Phase 2).
- `GET /api/market` — 종목 목록(검색·필터·정렬·상태).
- `GET /api/asset/:id` — 상세 + 가격 이력 + 최근 경기 스탯 + 다음 상대/탈락 리스크.
- `GET /api/portfolio` — 현금/보유/평가손익/거래·청산 내역.
- `POST /api/trade` — `{ assetId, side, qty }`.
- `GET /api/leaderboard` — 전체 + 친구 리그(`?leagueId`).
- `POST /api/leagues`, `POST /api/leagues/join` — 친구 리그 생성/참가(Phase 2).
- `GET /api/tournament` — 브래킷·라운드 상태.
- `POST /api/settle` — (관리자) 끝난 미정산 경기 정산. 스케줄 호출.
- `GET /api/status` — (운영) 마지막 정산·처리/실패 경기·종목 상태 분포·마지막 수집 시각.

## 10. 화면 (디자인 가이드 기준)

1. **대시보드(첫 화면, 게스트 진입)**: 가치 제안 + (게스트) 둘러보기 + 오늘의 급등/급락 + 거래 마감 임박 + 친구 리더보드 미리보기.
2. **마켓**: 검색·필터·팀 드릴다운(§5), 상태 배지(OPEN/HALTED/DELISTED).
3. **종목 상세**: SVG 가격 차트 + 최근 경기 스탯(투자 정보) + 매수/매도 + 다음 상대·탈락 리스크.
4. **포트폴리오**: 보유·평가손익·거래/강제청산 내역 + 공유 카드.
5. **랭킹**: 전체 + 친구 리그.
6. (Phase 3) **브래킷**: 토너먼트 진행 + 종목 상태 시각화.
7. 로그인/가입(Phase 2, 게스트→계좌 전환).

## 11. 단계별 출시 계획 (실사용 목표)

- **Phase 0 (완료 ✅)**: 데이터 스파이크 PASS — KickoffAPI 2026 라이브 + 포지션 스탯 확인(§3-0).
- **Phase 1 (핵심 루프, 출시 가능 최소)**: 게스트 세션 + 전 선수/팀 종목 시드 + 마켓·탐색 UX + 종목 상세 + 매수/매도(수수료0) + 1라운드 정산(포지션 엔진 + 거래정지 + 강제청산) + 전체 리더보드 + **배포**. → 결승 전 "쓸 수 있는" 제품.
- **Phase 2 (리텐션·소셜)**: 친구 리더보드/초대, 데일리 훅·공유 카드, 게스트→계좌 전환.
- **Phase 3 (무결성·운영)**: 복식부기 원장 + 토큰 보존 테스트, (선택)수수료, 브래킷 화면, 멱등 정산 강화, 상태 페이지, 자동 스케줄 정산.

## 12. 테스트 전략

핵심 로직을 순수 함수로 분리해 `node:test`로 검증(API는 픽스처 목킹):
- `computePerformanceScore(stats, position)`, `normalizeWithinPosition(scores)`
- `updatePrice(prev, perf_norm, cfg)` — 클램프·진출 보너스·감쇠
- `settleRound(...)` — 멱등성
- `forceLiquidate(holdings, finalPrice)`
- `portfolioValue(cash, holdings, prices)`
- (Phase 3) 토큰 보존 불변식

## 13. 주요 리스크 / 가정

1. **데이터(해소됨)**: §3-0 스파이크 PASS. 잔여 리스크 = KickoffAPI 단일 벤더 의존(소규모 제공자 안정성·키 정책 변동). 완화: 응답 캐시(`data/fixtures/*`)로 정산 재현 가능하게 보관, 장애 시 마지막 정산값 유지.
2. **시계**: 대회가 줄어드는 중(녹아웃 진입) → Phase 1을 이번 주에 출시하지 못하면 가치 급락.
3. **전 선수 규모(~860)**: 탐색 UX(§5)가 전제. 미출전자는 저가 복권형으로 처리.
4. **호출 예산(비제약)**: PRO 100k/일. 그래도 캐시·멱등으로 불필요 재조회 차단(비용·안정성).
5. **동시성**: JSON + 순차 쓰기 큐(실습/소규모 가정).
6. **중도 가입 형평**: 단일 1,000 토큰 + 친구 리그(상대 비교) + 수익률% 보조 랭킹으로 완화.
