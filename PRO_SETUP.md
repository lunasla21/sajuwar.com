# SAJU WAR PRO 시범판

## Eight-Document Review
- Brand Bible / Master Plan: 저장소의 Master Plan이 Brand Bible을 포함한다. Find Your Weapon과 전문가 학습·지식 축적 방향에 맞춘다.
- Product Bible: 검정·금색, 작전실, 모바일 우선.
- AI Constitution: 미래 단정 금지, 사용자 자율성, 고위험 판단 금지.
- Knowledge Bible: 명리 근거와 현대적 번역.
- Experience Bible: 명식 입력 → 근거 확인 → 질문과 연구 → 다음 행동.
- Lore Bible: 연구 작전실의 세계관.
- SAJUWAR METHOD: 구조 중심, 대안과 선택, 공포 금지.
- Conflict level: 1 (전문가 연구 화면은 소비자용보다 기술적 표현을 허용하되 인간 가치·운명 순위는 금지).
- Decision: 관리자 한정 MVP. 기존 상품·결제·사용자 구조 유지. 전체 문서의 세부 UX 항목과 운영 보안은 출시 전 추가 검토.

## 실행
npm ci
node --test tests/pro-routes.test.js
npm start

/pro.html 에 접속하여 기존 SAJUWAR_ADMIN_KEY로 인증한다.
OPENAI_API_KEY가 있어야 연구 AI 호출이 된다.
SAJUWAR_PRO_KNOWLEDGE_PATH는 Render 영구 디스크 내 비공개 절대경로(예: /var/data/pro-knowledge.json)로 설정한다. 웹 정적 서비스 경로 밖이어야 한다. 미설정 시 임시 저장소이므로 중요한 이론 등록 금지.
기존 관리자 키를 URL 또는 채팅에 입력하지 않는다. 고객 개인정보는 지식 저장소에 등록하지 않는다.

## 제한 및 출시 전 체크
- 현재 관리자만 이용 가능. 일반 회원 구독/결제/권한 및 사용량 관리는 구현하지 않음.
- 기존 계산기 재사용. 한국 출생 현지시각, 음력 평달, 자정 기준. 윤달/해외 보정/월운 미지원.
- 연구는 등록 지식의 단순 키워드 매칭과 기존 계산값을 사용. 기존 Golden Dataset 전체 검색 연동은 별도 검증 필요.
- 지식 CRUD는 단일 서버 프로세스의 파일 저장 방식. 다중 인스턴스에서는 DB로 이전.
- API 실제 호출, 기존 기능 회귀 테스트, 영구 저장소, 보안 및 브라우저 확인 전 main 병합 및 운영 배포 금지.
