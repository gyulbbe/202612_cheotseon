// 자주 바뀌는 값만 모아 둔 곳

/** 사이트 맨 위 주소(끝에 /) */
export const BASE = new URL('..', import.meta.url).href;

/** 첫선의 우리 작품 페이지. 뒤에 붙은 값은 첫선이 정한 제작자용 링크 형식이다. */
export const BOOTH_URL = 'https://cheotseon.com/expo/booth/entry-my295lb7-skjpw?ref=creator-1093&utm_source=creator&utm_medium=share';
/** 방문자 투표가 끝나는 때. 지나면 투표 안내가 사라진다. */
export const VOTE_UNTIL = Date.parse('2027-01-31T23:59:59+09:00');

export const REPO_URL = 'https://github.com/gyulbbe/202612_cheotseon';
