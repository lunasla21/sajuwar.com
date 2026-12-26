# 사주전쟁 로그인·결제 연결

기본 전장 분석 1,900원, 궁합 2,900원, 연간 전략서 9,900원. 인생 전장 마스터북은 9,900원. 강의는 가격 유지. 기존 주문의 금액과 구매 권한은 유지한다.

## PG (토스페이먼츠 결제창 SDK v2)

운영자가 직접 토스페이먼츠에서 사업자 이용 신청과 심사를 진행한다. 실판매 내용은 사주 기반 AI 디지털 리포트로 정확히 기재하고, 사업자정보·실제 운영 주소·상품 제공 방식·환불정책을 확인한다. 코드 작업만으로 계약/심사가 완료되지 않는다.

Render 환경변수:

- `SAJUWAR_PUBLIC_URL`: 실제 사용하는 HTTPS 대표 주소 (예: `https://www.sajuwar.com`). OAuth 리다이렉트 주소와 동일한 호스트 사용.
- `SAJUWAR_TOSS_CLIENT_KEY`: 결제창형 API 클라이언트 키 (`test_ck_` / `live_ck_`)
- `SAJUWAR_TOSS_SECRET_KEY`: 같은 상점의 결제창형 시크릿 키 (`test_sk_` / `live_sk_`)
- `SAJUWAR_TOSS_LIVE_ENABLED`: 운영 심사 완료 및 실제 결제 검증 후에만 `true`

키는 Render 대시보드에 직접 저장한다. 시크릿 키를 HTML, Git, 대화, 스크린샷에 공개하지 않는다. 결제위젯 전용 `gck/gsk` 키는 이 결제창형 코드와 호환되지 않는다.

테스트 키는 실제 청구/운영 이용권을 만들지 않는다. 승인 결과의 주문번호·금액·상태·결제키를 서버에서 확인하고, 운영 키일 때만 리포트 권한을 지급한다. 중복 승인 요청은 주문별 멱등성 키로 처리한다. 테스트가 끝난 주문은 취소 상태로 기록한다. 설정이 없으면 카드 버튼은 준비 중으로 표시한다.

카드/간편결제는 PG 통합 결제창에서 선택한다. 간편결제 제공 범위는 상점 계약 및 PG 환경에 따른다. 해외카드 및 계좌이체는 이번 연동 범위에 포함하지 않는다.

환불은 PG 관리자에서 실제 환불을 처리한 후 기존 관리자 주문 권한 회수 기능으로 접근을 회수해야 한다. PG 관리자에서만 환불하면 사이트 권한이 자동 회수되는 웹훅은 아직 구현하지 않았다. 출시 전 취소/환불 운영 절차를 검증한다.

## 간편로그인

각 개발자센터에서 서비스 앱 생성, 로그인 사용 설정/동의항목 설정/필요한 검수를 진행한다.

- `SAJUWAR_KAKAO_CLIENT_ID`: 카카오 REST API 키
- `SAJUWAR_KAKAO_CLIENT_SECRET`: 카카오 클라이언트 시크릿 (보안 설정에서 활성화한 경우 필수)
- `SAJUWAR_NAVER_CLIENT_ID`, `SAJUWAR_NAVER_CLIENT_SECRET`
- `SAJUWAR_GOOGLE_CLIENT_ID`, `SAJUWAR_GOOGLE_CLIENT_SECRET`

각 서비스의 리다이렉트 URI:

- `{SAJUWAR_PUBLIC_URL}/api/auth/kakao/callback`
- `{SAJUWAR_PUBLIC_URL}/api/auth/naver/callback`
- `{SAJUWAR_PUBLIC_URL}/api/auth/google/callback`

설정한 서비스만 로그인 버튼이 활성화된다. 이메일 로그인은 계속 이용 가능하다. 소셜 식별자는 제공자별로 분리한다. 이메일이 같아도 기존 구매 계정과 자동 통합하지 않는다. 기존 구매자는 기존 이메일 계정으로 로그인해야 한다.

OAuth 임시 상태는 서버 메모리에 보관한다. 단일 서버 인스턴스를 전제로 하며, 다중 인스턴스 운영 시 공유 세션 저장소로 이전한다. 현재의 사용자/주문 JSON 저장 방식도 단일 인스턴스 및 영속 디스크를 전제로 한다.

## 출시 점검

- 실제 대표 도메인에서 결제 후 되돌아오기, 로그인 후 상품 복원, 실패/취소 재시도.
- 임의 금액/다른 사용자의 주문으로 승인할 수 없는지, 중복 승인이 중복 권한을 만들지 않는지.
- 토스 운영 키 전환 전에 테스트 결제 검증. 실제 OAuth 공급자별 검증.
- 현재 사이트 사업자정보가 실제 사업자등록정보/주소와 일치하는지 운영자 확인.

공식 가이드: https://docs.tosspayments.com/en/integration


## KG이니시스 신용카드 결제 (2026-12-25)

공식 일반결제 PC/모바일 및 취소 매뉴얼을 기준으로 토스 결제와 별도 라우트를 등록했다. 실제 계약 유형 및 심사 조건, 모바일 인코딩, PC SDK 및 IDC 응답은 발급된 상점 정보로 검증해야 한다.

- 기존 토스 경로는 변경하지 않는다.
- 관리자 결제사 선택: /admin-pg.html. 설정 및 활성화 조건이 충족되지 않으면 기존 결제 경로로 유지.
- 테스트 전용 설정: SAJUWAR_INICIS_MODE=test, SAJUWAR_INICIS_TEST_ENABLED=true, SAJUWAR_INICIS_TEST_MID, SAJUWAR_INICIS_TEST_SIGN_KEY, SAJUWAR_INICIS_TEST_MOBILE_HASH_KEY. 실제 카드 청구/운영 구매권 지급 금지. 테스트 MID와 운영 MID 혼용 금지.
- 운영 전용 설정: SAJUWAR_INICIS_MODE=live, SAJUWAR_INICIS_MID, SAJUWAR_INICIS_SIGN_KEY, SAJUWAR_INICIS_MOBILE_HASH_KEY, SAJUWAR_INICIS_API_KEY, SAJUWAR_INICIS_CLIENT_IP. SAJUWAR_INICIS_LIVE_ENABLED는 계약·테스트·운영 승인 검증 후 운영자가 true로 설정. SAJUWAR_INICIS_REFUND_ENABLED는 전체 취소 검증 후에만 true.
- SECRET 키는 Render 환경변수에만 입력. 이메일, 채팅, Git, 브라우저 JS에 입력하지 않는다.
- 인증결과: /api/inicis/return/pc 및 /api/inicis/return/mobile (POST form). 원래 도메인, 주문번호, 인증 state, 저장 가격, MID, IDC 호스트, 승인 응답의 금액/주문번호/카드 수단을 검증. 승인 시도 상태를 저장하고 불확실 이벤트는 재시도 대신 거래조회 및 관리자 대조.
- 전체 환불: 관리자 주문 화면의 KG 전체 환불. 부분취소, 별도 거래조회 API 및 자동 웹훅은 미구현. PG에서 직접 취소한 건은 별도 대조가 필요. 상태 미확정 시 재요청 금지.
- 신규 리포트 이용권(3개월)과 기존 주문·구매내역은 공통 저장 구조 유지.

공식 가이드:
https://manual.inicis.com/pay/stdpay_pc.html
https://manual.inicis.com/pay/stdpay_m.html
https://manual.inicis.com/pay/cancel.html
