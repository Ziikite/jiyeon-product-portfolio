# 김지연 서비스 기획 포트폴리오

사용자 데이터와 맥락을 연결해 실행 가능한 경험을 설계하는 서비스 기획자 김지연의 포트폴리오입니다.

## 주요 구성

- 메인(히어로), 경력, 프로젝트 갤러리로 구성된 단일 홈
- 프로젝트 갤러리 카드를 클릭하면 `/projects/[slug]` 개별 케이스 스터디 페이지로 이동
- 실제 포트폴리오·이력서 PDF 내용을 그대로 반영한 5개 프로젝트(GLN FAQ, CLAS 전환율 개선, 클라우드 신사업, GM 음성 UX, GM 전기차 충전)
- Pretendard 기반 미니멀 타이포그래피, 경력·학력·스킬·수상 요약
- 반응형 레이아웃과 키보드 포커스 지원

## 로컬 실행

```bash
npm install
npm run dev
```

## 포트폴리오 AI 채팅

모든 페이지 오른쪽 아래의 플로팅 오브("지연PT에게 물어보기")는 `POST /api/chat`(`app/api/chat/route.ts`)을 부릅니다.
서버가 OpenAI Responses API에 `app/lib/knowledge/*.md`(검토를 마친 공개 문서)만 참고 자료로 넘기고,
답변과 관련 프로젝트 ID를 JSON 스키마로 받아 검증합니다. 서버에 등록된 ID(`app/lib/chat/projects.ts`)만
공개 링크로 바뀌고, 답변 속 HTML·URL은 지운 뒤 일반 텍스트로만 보여 줍니다.

### 질문 기록

방문자 질문은 익명으로 Upstash Redis에 90일 동안 남습니다(`app/lib/chat/questionLog.ts`).
저장하는 것: 질문(이메일·전화번호·9자리 이상 숫자는 가림), 시각, 언어, 답변 성공 여부, 답에 붙은 프로젝트 ID.
저장하지 않는 것: IP·방문자 식별값, 대화 이력, AI 답변. 서버 로그에도 질문 원문은 남기지 않습니다.
저장은 응답을 보낸 뒤(`after`) 처리해 응답 속도에 영향이 없고, Redis 변수가 없으면 기록하지 않습니다.

```bash
npm run chat:log              # 최근 7일
npm run chat:log -- 30        # 최근 30일
npm run chat:log -- 30 csv > questions.csv
```

### 환경변수

`.env.example`을 `.env.local`로 복사해 채웁니다(로컬). Vercel에서는 Project → Settings → Environment Variables에 같은 이름으로 넣습니다.
`NEXT_PUBLIC_` 접두사를 붙이지 마세요. 붙이면 키가 브라우저 번들에 들어갑니다.

| 변수 | 필수 | 설명 |
|---|---|---|
| `OPENAI_API_KEY` | 예 | 없으면 채팅 패널에 "AI 답변을 준비 중" 안내가 뜹니다(503). |
| `OPENAI_MODEL` | 아니오 | 기본값 `gpt-6-luna`. OpenAI 문서 기준 가장 효율적인 소형 텍스트 모델이고 Responses API와 Structured Outputs를 지원합니다. |
| `OPENAI_REASONING_EFFORT` | 아니오 | `none`·`low`(기본)·`medium`·`high`, 또는 `off`(파라미터를 보내지 않음). 추론 파라미터가 없는 모델로 바꿀 때는 `off`. |
| `CHAT_RATE_LIMIT_PER_MINUTE` | 아니오 | 방문자(IP 해시)당 분당 질문 수. 기본 6. |
| `CHAT_RATE_LIMIT_PER_DAY` | 아니오 | 방문자당 하루 질문 수. 기본 60. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | 아니오 | 서버리스 인스턴스끼리 호출 횟수를 공유할 Redis. Vercel Marketplace 연동이 넣는 `KV_REST_API_URL` / `KV_REST_API_TOKEN`도 읽습니다. |

### 공개 호출 횟수 제한 (Vercel)

1. **Vercel WAF 레이트 리밋(1차 방어)** — 모든 요금제에서 쓸 수 있습니다(Hobby는 프로젝트당 규칙 1개, 고정 윈도 10초~10분, IP 기준).
   Project → Firewall → Configure → + New Rule → If `Request Path` `Equals` `/api/chat` → Then `Rate Limit` → Fixed Window, 예: 60초에 10회, 키 IP → 429 → Save → Review Changes → Publish.
   막힌 요청은 함수까지 오지 않아 OpenAI 비용이 생기지 않습니다.
2. **코드 안 방문자별 제한(2차)** — `app/lib/chat/rateLimit.ts`. Redis 변수가 없으면 인스턴스별 메모리로 셉니다(인스턴스가 여러 개면 느슨함).
   정확히 세려면 Vercel Marketplace에서 Upstash Redis(무료 플랜 있음)를 프로젝트에 연결하면 변수가 자동으로 들어갑니다.
3. OpenAI 대시보드에서 프로젝트 월 사용 한도(budget)도 걸어 두기를 권합니다.

### 모의 응답 테스트

실제 키 없이 서버 검증 로직을 확인합니다. 가짜 OpenAI 서버를 띄우고 `OPENAI_BASE_URL`로 연결해 빌드본을 실행합니다.

```bash
npm run build
npm run test:chat
```

## 배포

`main` 브랜치가 Vercel 프로덕션 배포 기준입니다.

- Production: https://jiyeon-product-portfolio.vercel.app
