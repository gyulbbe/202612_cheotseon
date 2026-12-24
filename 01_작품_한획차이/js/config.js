// 자주 바뀌는 값만 모아 둔 곳

/** 사이트 맨 위 주소(끝에 /) */
export const BASE = new URL('..', import.meta.url).href;

/** 공모전 부스 주소. 출품이 승인되면 https://cheotseon.com/expo/booth/<slug> 로 바꾼다. */
export const BOOTH_URL = 'https://cheotseon.com/expo';
/** 방문자 투표가 끝나는 때. 지나면 투표 안내가 사라진다. */
export const VOTE_UNTIL = Date.parse('2027-01-31T23:59:59+09:00');

export const REPO_URL = 'https://github.com/gyulbbe/202612_cheotseon';
