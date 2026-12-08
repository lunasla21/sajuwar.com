const WEAPONS = {
  甲: {
    title: '길 없는 지도의 개척자',
    hook: '막막한 일에 첫발을 떼면, 뒤따라올 길이 생깁니다.',
    mission: { title: '지도에 첫 칸 그리기', body: '미뤄온 일 하나를 고르세요. 오늘 10분 안에 끝낼 첫 행동을 한 줄로 적고 바로 해보세요.' },
    next: '새 길을 열 때와 한 길을 깊게 팔 때, 내 원국은 어디에 힘을 실을까?',
  },
  乙: {
    title: '막다른 길의 우회 설계자',
    hook: '정면이 막히면 길, 사람, 순서를 다시 연결합니다.',
    mission: { title: '우회로 한 개 찾기', body: '막힌 작업 하나를 떠올리세요. 도와줄 사람 한 명이나 바꿔볼 순서 하나를 골라 시도해 보세요.' },
    next: '어떤 역할에서는 유연함이 무기가 되고, 어디에서는 내 기준을 세워야 할까?',
  },
  丙: {
    title: '판을 밝히는 봉화',
    hook: '흩어진 생각을 모아, 사람들이 움직일 이유를 보여주는 무기.',
    mission: { title: '10초짜리 봉화 올리기', body: '미뤄둔 제안 하나를 골라 10초만 녹음해 보세요. 다시 듣고 가장 먼저 꺼내고 싶은 한 문장을 남겨보세요.' },
    next: '내 봉화는 사람을 모을 때 밝을까, 혼자 만든 결과물을 세상에 내놓을 때 밝을까?',
  },
  丁: {
    title: '안갯속의 한 점 등불',
    hook: '복잡한 판에서 딱 한 곳을 비추면, 다음에 손댈 곳이 보입니다.',
    mission: { title: '딱 한 곳만 비추기', body: '신경 쓰이는 일에서 작은 걸림돌 하나를 골라보세요. 그 부분만 고치고 전후를 비교해 보세요.' },
    next: '작은 신호를 읽는 힘이 어떤 일에서 성과로 이어질까?',
  },
  戊: {
    title: '흔들리는 판의 거점',
    hook: '일이 흔들릴 때, 모두가 돌아올 기준을 세우는 무기.',
    mission: { title: '돌아올 기준 하나 세우기', body: '흐트러지기 쉬운 일 하나를 고르세요. 바쁜 날에도 지킬 최소 기준을 한 줄로 정해보세요.' },
    next: '버티는 힘을 어디에 쓰고, 어떤 기준은 바꿔야 내 일이 풀릴까?',
  },
  己: {
    title: '뒤엉킨 판을 짜는 작업대',
    hook: '사람과 시간, 재료가 흩어져 있을 때 손에 잡히는 순서를 만듭니다.',
    mission: { title: '복잡한 일 세 칸으로 나누기', body: '엉킨 일 하나를 ‘지금 할 일’, ‘도움받을 일’, ‘나중에 할 일’로 나눠 적어보세요.' },
    next: '정리하는 힘을 어떤 일에 써야 관리가 성과로 돌아올까?',
  },
  庚: {
    title: '갈림길을 정리하는 칼날',
    hook: '선택지가 쌓일수록, 남길 것부터 고르는 힘이 드러납니다.',
    mission: { title: '선택지를 한 칸 비우기', body: '미뤄둔 결정 하나에 꼭 필요한 기준을 정해보세요. 그 기준에 맞지 않는 선택지 하나를 지워보세요.' },
    next: '내 결단력은 어떤 역할에서 힘을 쓰고, 어디서 한 번 더 검토해야 할까?',
  },
  辛: {
    title: '한 끗을 잡는 정밀 렌즈',
    hook: '비슷해 보이는 두 가지 사이에서, 완성도를 가르는 차이를 찾아냅니다.',
    mission: { title: '한 끗만 고치기', body: '이미 만든 결과물 하나를 열어보세요. 읽는 사람이 가장 먼저 볼 한 줄만 골라 다듬어보세요.' },
    next: '정밀함이 내 경쟁력이 되는 일과 속도를 우선할 일을 어떻게 구분할까?',
  },
  壬: {
    title: '지도 밖을 읽는 나침반',
    hook: '사람과 정보의 흐름을 잇고, 눈앞에 없던 선택지를 찾습니다.',
    mission: { title: '두 항로를 나란히 놓기', body: '선택지 두 개에 필요한 시간과 도움받을 사람을 적어보세요. 더 쉽게 확인할 수 있는 쪽부터 알아보세요.' },
    next: '넓게 탐색할 때와 한 방향에 자원을 모을 때, 내 원국에는 어떤 차이가 있을까?',
  },
  癸: {
    title: '작은 신호를 줍는 정찰병',
    hook: '흘려듣기 쉬운 말 한마디에서, 아직 드러나지 않은 맥락을 읽습니다.',
    mission: { title: '작은 신호 하나 확인하기', body: '요즘 자꾸 눈에 밟히는 단서 하나를 적고, 그 해석이 맞는지 확인할 질문을 만들어보세요.' },
    next: '내가 읽은 단서를 돈과 일에서 검증 가능한 강점으로 바꾸려면?',
  },
};

const BATTLEFIELDS = {
  寅: '길이 열리는 초봄', 卯: '새순이 번지는 봄', 辰: '바람이 바뀌는 늦봄',
  巳: '지면이 달아오르는 초여름', 午: '열기가 정점인 한여름', 未: '흙에 열이 남은 늦여름',
  申: '판을 정리하기 시작하는 초가을', 酉: '거둘 것을 고르는 가을', 戌: '마른 바람이 부는 늦가을',
  亥: '물길이 열리는 초겨울', 子: '차가운 물길의 한겨울', 丑: '땅이 아직 차가운 늦겨울',
};

const TERRAIN_MOVES = [
  '내 기준을 정하고 비슷한 속도의 동료를 찾는 방식이 어울립니다.',
  '아이디어를 작은 결과물로 먼저 보여주는 방식이 어울립니다.',
  '시간과 자원을 어디에 쓸지 먼저 고르는 방식이 어울립니다.',
  '역할과 마감선을 분명히 하고 움직이는 방식이 어울립니다.',
  '자료와 조언을 모아 준비한 뒤 움직이는 방식이 어울립니다.',
];

const FIELD_TOOLS = [
  { title: '나와 보조 맞출 한 사람', body: '일이 멈췄다면 함께할 사람과 서로 지킬 기준을 맞춰보세요.' },
  { title: '말보다 먼저 꺼낸 샘플', body: '생각이 엉키면 다 설명하기 전에, 보여줄 수 있는 조각 하나를 만들어보세요.' },
  { title: '시간표와 배낭 점검', body: '선택이 어렵다면 지금 쓸 수 있는 시간과 자원을 적어보세요. 바로 움직일 수 있는 길이 보입니다.' },
  { title: '흩어진 책임을 모은 체크리스트', body: '기대가 엇갈리면 누가, 어디까지, 언제 맡을지 한 줄씩 정해보세요.' },
  { title: '필요한 순간에 펼치는 참고 노트', body: '막힌다면 예전에 효과를 본 방법이나 받은 조언을 하나 꺼내보세요.' },
];

function buildFreeDossier({ stem, branch, season, monthRole, dayBranch, dayRole, counts, total, leaders }) {
  const weapon = WEAPONS[stem];
  const field = BATTLEFIELDS[branch];
  const tool = FIELD_TOOLS[dayRole];
  if (!weapon || !field || !tool || !total) return undefined;

  const leadingCount = counts[leaders[0]];
  const leadersLabel = leaders.join('·');
  const distribution = leaders.length > 1
    ? `${leadersLabel}, 나란히 ${leadingCount}개`
    : `${leadersLabel} 기운이 ${total}개 중 ${leadingCount}개`;

  return {
    title: weapon.title,
    hook: weapon.hook,
    cards: [
      { label: '내가 선 전장', title: field, body: TERRAIN_MOVES[monthRole], source: `월지 ${branch} · ${season}` },
      { label: '막힐 때 꺼낼 카드', ...tool, source: `일지 ${dayBranch}` },
      { label: '겉에 드러난 배치', title: distribution, body: '겉글자 집계예요. 실제 세력은 계절과 숨은 글자까지 함께 읽어요.', source: `겉글자 ${total}개` },
    ],
    mission: weapon.mission,
    next: {
      title: weapon.next,
      body: `${season}에 태어난 내 원국을 바탕으로 돈·일·관계에 쓸 강점과 올해·다음 해의 흐름을 읽어요.`,
    },
  };
}

module.exports = { buildFreeDossier };
