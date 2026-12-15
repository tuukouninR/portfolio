// @ts-nocheck
// ============================================================
// TRPG 共通（trpg.html と trpg-character.html の両方で使う）
//   ・一覧の絞り込み・並び替えの決まりをここにまとめる
//   ・詳細ページの「前へ／次へ」も、この並びで移動する
// ============================================================

// ▼1ページに表示するキャラ数
const PER_PAGE = 12;

// ▼スライダーの範囲（データにもっと外側の値があれば自動で広がる）
//   orMore: true のときは上限を広げず、上限のつまみを「〇〇以上」として扱う
const RANGE = {
  height: { min: 140, max: 200, unit: 'cm' },
  age: { min: 10, max: 100, unit: '歳', orMore: true }
};

// ▼タブごとに出す並び替えボタン
const SORT_BUTTONS = {
  '': { height: '身長', age: '年齢', birthday: '誕生日' },  // 全て
  coc6: { 'status:STR': 'STR', 'status:CON': 'CON', 'status:POW': 'POW', 'status:INT': 'INT' },
  coc7: { 'status:STR': 'STR', 'status:CON': 'CON', 'status:POW': 'POW', 'status:INT': 'INT' },
  emoklore: { 'status:身体': '身体', 'status:精神': '精神', 'status:知力': '知力', 'status:魅力': '魅力' }
};

// ▼今の状態をURLから読む
function getState() {
  const params = new URLSearchParams(location.search);
  const system = params.get('system') || '';
  const sort = params.get('sort') || '';
  const sortKey = sort.replace('-', '');
  return {
    system: system,
    job: params.get('job') || '',
    gender: params.get('gender') || '',
    detail: params.get('detail') || '',
    height: readRange(params.get('height')),
    age: readRange(params.get('age')),
    sort: (SORT_BUTTONS[system] || {})[sortKey] ? sortKey : '',
    dir: sort.startsWith('-') ? 'desc' : 'asc',
    page: parseInt(params.get('page'), 10) || 1
  };

  function readRange(text) {
    if (!text) return null;
    const [min, max] = text.split('-').map(Number);
    return isNaN(min) || isNaN(max) ? null : { min: min, max: max };
  }
}

// ▼誕生日（"10-27"）から季節を返す
function getSeason(birthday) {
  if (!birthday) return '';
  const m = Number(birthday.split('-')[0]);
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

// ▼詳細条件（"種類:値"）に合うか
function matchDetail(c, detail) {
  if (!detail) return true;
  const [type, value] = detail.split(':');
  if (type === 'state') return c.state === value;
  if (type === 'origin') {
    if (!c.country) return false;
    return value === 'japan' ? c.country === '日本' : c.country !== '日本';
  }
  if (type === 'season') return getSeason(c.birthday) === value;
  return true;
}

// ▼状態に合わせて、キャラを絞り込み・並び替えた新しい配列を返す
function filterChars(chars, state) {
  const list = chars.filter(function (c) {
    if (state.system && !c.sheets.some(function (s) { return s.system === state.system; })) return false;
    if (state.job && c.job !== state.job) return false;
    if (state.gender && c.gender !== state.gender) return false;
    if (!matchDetail(c, state.detail)) return false;
    if (!inRange(c.height, state.height, 'height')) return false;
    if (!inRange(c.age, state.age, 'age')) return false;
    return true;
  });

  if (state.sort) {
    list.sort(function (a, b) {
      const va = getSortValue(a);
      const vb = getSortValue(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const diff = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return state.dir === 'desc' ? -diff : diff;
    });
  }

  return list;

  // 並び替えに使う値
  function getSortValue(c) {
    if (!state.sort.startsWith('status:')) return c[state.sort];
    const key = state.sort.slice('status:'.length);
    const sheet = c.sheets.find(function (s) { return s.system === state.system; });
    return sheet && sheet.status ? sheet.status[key] : null;
  }

  // スライダー利用時、値がないキャラは非表示
  //   orMore の項目で上限のつまみが右端にあるときは、上限なし（例：100歳以上も含む）
  function inRange(value, range, key) {
    if (!range) return true;
    if (value == null) return false;
    if (value < range.min) return false;
    if (RANGE[key].orMore && range.max >= RANGE[key].max) return true;
    return value <= range.max;
  }
}