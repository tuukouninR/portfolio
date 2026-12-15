// @ts-nocheck
// ============================================================
// キャラクターシート一覧（trpg.html）
//   ・キャラのデータは plugin/trpg.json
//   ・絞り込み・並び替え・ページはURLに書く（再読み込みしても同じ表示）
//
//   ▼もくじ
//     0. 設定・共通 …………………… buildUrl() / render()（絞り込みは trpg-common.js）
//     1. システムのタブ …………… trpgSystem()
//     2. 絞り込み・並び替え ………… trpgFilter()
//     3. キャラ一覧 ……………………… renderCards()
//     4. ページネーション ………… renderPagination()
// ============================================================


// ▼読み込み時
document.addEventListener('DOMContentLoaded', async function () {
  const response = await fetch('plugin/trpg.json');
  const data = await response.json();
  allChars = data.characters;

  trpgSystem(data.systems);  // 1. システムのタブを作る
  trpgFilter();              // 2. 絞り込み・並び替えの準備 → 一覧とページ送りを作る（3・4）
});


// ============================================================
// 0. 設定・共通
// ============================================================

// ▼このページのファイル名
const PAGE_FILE = 'trpg.html';

// ▼ページ送りで、今のページの左右に出す番号の数
const PAGE_SIDE = 1;

// ▼全キャラと、絞り込み・並び替えをしたあとのキャラ
let allChars = [];
let currentList = [];

// ▼URLを作る
function buildUrl(state) {
  const parts = [];
  ['system', 'job', 'gender', 'detail'].forEach(function (key) {
    if (state[key]) parts.push(key + '=' + encodeURIComponent(state[key]));
  });
  ['height', 'age'].forEach(function (key) {
    if (state[key]) parts.push(key + '=' + state[key].min + '-' + state[key].max);
  });
  if (state.sort) parts.push('sort=' + (state.dir === 'desc' ? '-' : '') + encodeURIComponent(state.sort));
  if (state.page > 1) parts.push('page=' + state.page);
  return PAGE_FILE + (parts.length ? '?' + parts.join('&') : '');
}

// ▼URLの状態で一覧とページ送りを作り直す（絞り込み・並び替えは trpg-common.js）
function render() {
  const state = getState();
  currentList = filterChars(allChars, state);

  // ページ番号が範囲外なら1ページ目
  const lastPage = Math.max(1, Math.ceil(currentList.length / PER_PAGE));
  const page = state.page >= 1 && state.page <= lastPage ? state.page : 1;

  renderCards(currentList, page, state.system);
  renderPagination(currentList.length, page);
}

// ============================================================
// 1. システムのタブ
// ============================================================

// ▼「全て」＋ systems からタブを作る
function trpgSystem(systems) {
  const box = document.querySelector('.system');
  const state = getState();

  [{ class: '', name: '全て' }].concat(systems).forEach(function (system) {
    const label = document.createElement('label');
    if (system.color) {
      label.dataset.color = system.color;
    }

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'system';
    input.value = system.class;
    input.checked = state.system === system.class;

    const span = document.createElement('span');
    span.textContent = system.name;

    label.append(input, span);
    box.append(label);
  });

  // タブ切り替え後、他の絞り込みはそのままで1ページ目に戻る
  box.addEventListener('change', function (event) {
    const now = getState();
    now.system = event.target.value;
    now.page = 1;
    if (now.sort && !(SORT_BUTTONS[now.system] || {})[now.sort]) {
      now.sort = '';
      now.dir = 'asc';
    }
    history.replaceState(null, '', buildUrl(now));
    render();
  });
}


// ============================================================
// 2. 絞り込み・並び替え
// ============================================================

// ▼スライダー・セレクト・並び替えボタンを準備して、変わったら一覧を作り直す
function trpgFilter() {
  const form = document.querySelector('.filter');
  const sortBox = form.querySelector('.sort');
  const state = getState();

  // 並び替えの向き
  let sortDir = state.dir;
  let lastSort = state.sort;

  // スライダーの準備
  form.querySelectorAll('.slider').forEach(function (slider) {
    const key = slider.dataset.key;
    const bounds = getBounds(key);
    const [minInput, maxInput] = slider.querySelectorAll('input');
    const range = state[key] || bounds;

    [minInput, maxInput].forEach(function (input) {
      input.min = bounds.min;
      input.max = bounds.max;
      input.step = 1;
    });

    minInput.defaultValue = bounds.min;
    maxInput.defaultValue = bounds.max;
    minInput.value = range.min;
    maxInput.value = range.max;
    minInput.addEventListener('input', function () {
      if (Number(minInput.value) > Number(maxInput.value)) minInput.value = maxInput.value;
      paintSlider(slider);
    });
    maxInput.addEventListener('input', function () {
      if (Number(maxInput.value) < Number(minInput.value)) maxInput.value = minInput.value;
      paintSlider(slider);
    });

    paintSlider(slider);
  });

  // セレクトの選択肢をデータから作る
  ['job'].forEach(function (key) {
    const select = form.querySelector('select[name="' + key + '"]');
    const values = Array.from(new Set(allChars.map(function (c) { return c[key]; }).filter(Boolean)));
    values.sort(function (a, b) { return a.localeCompare(b, 'ja'); });
    values.forEach(function (value) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.append(option);
    });
    select.value = state[key];
  });

  form.gender.value = state.gender;
  form.detail.value = state.detail;

  // 並び替えボタン
  renderSortButtons(state.system);

  sortBox.addEventListener('click', function (event) {
    const input = event.target.closest('input[name="sort"]');
    if (!input) return;
    if (input.value === lastSort) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      apply();
    } else {
      sortDir = 'asc';
    }
    lastSort = input.value;
  });
  sortBox.dataset.dir = sortDir;

  // システムのタブを切り替えたら、能力値のボタンを作り直す
  document.querySelector('.system').addEventListener('change', function () {
    const now = getState();
    lastSort = now.sort;
    sortDir = now.dir;
    sortBox.dataset.dir = sortDir;
    renderSortButtons(now.system);
  });

  form.addEventListener('change', apply);
  form.addEventListener('reset', function () {
    sortDir = 'asc';
    lastSort = '';
    setTimeout(function () { 
      form.querySelectorAll('.slider').forEach(paintSlider);
      apply();
    }, 0);
  });
  form.addEventListener('submit', function (event) {
    event.preventDefault();
  });

  render();  // 最初の一覧を作る


  // フォームの状態をURLに書いて、一覧を作り直す
  function apply() {
    const checked = sortBox.querySelector('input:checked');
    const now = {
      system: getState().system,  
      job: form.job.value,
      gender: form.gender.value,
      detail: form.detail.value,
      height: readSlider('height'),
      age: readSlider('age'),
      sort: checked ? checked.value : '',
      dir: sortDir,
      page: 1
    };
    sortBox.dataset.dir = sortDir;
    history.replaceState(null, '', buildUrl(now));
    render();
  }

  // 並び替えボタンを、タブに合わせて作り直す
  function renderSortButtons(system) {
    const sort = getState().sort;
    sortBox.querySelectorAll('input, label').forEach(function (el) { el.remove(); });

    Object.entries(SORT_BUTTONS[system] || {}).forEach(function ([value, text], i) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'sort';
      input.value = value;
      input.id = 'sort-' + i;
      input.checked = value === sort;

      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.textContent = text;

      sortBox.append(input, label);
    });
  }

  // スライダーの値
  function readSlider(key) {
    const slider = form.querySelector('.slider[data-key="' + key + '"]');
    const [minInput, maxInput] = slider.querySelectorAll('input');
    const min = Number(minInput.value);
    const max = Number(maxInput.value);
    if (min === Number(minInput.min) && max === Number(maxInput.max)) return null;
    return { min: min, max: max };
  }


  function getBounds(key) {
    const values = allChars.map(function (c) { return c[key]; }).filter(function (v) { return v != null; });
    return {
      min: Math.min.apply(null, [RANGE[key].min].concat(values)),
      max: RANGE[key].orMore ? RANGE[key].max : Math.max.apply(null, [RANGE[key].max].concat(values))
    };
  }

  // つまみの間の色と、数字の表示を更新する
  function paintSlider(slider) {
    const key = slider.dataset.key;
    const [minInput, maxInput] = slider.querySelectorAll('input');
    const lo = Number(minInput.min);
    const hi = Number(minInput.max);
    slider.style.setProperty('--min', (minInput.value - lo) / (hi - lo));
    slider.style.setProperty('--max', (maxInput.value - lo) / (hi - lo));

    const output = slider.parentElement.querySelector('output');
    const full = Number(minInput.value) === lo && Number(maxInput.value) === hi;
    const orMore = RANGE[key].orMore && Number(maxInput.value) === hi ? '以上' : '';
    output.textContent = full ? '' : minInput.value + '〜' + maxInput.value + RANGE[key].unit + orMore;
  }
}


// ============================================================
// 3. キャラ一覧
// ============================================================

// ▼キャラのカードを作る
function renderCards(chars, page, system) {
  const list = document.querySelector('.list_works');
  const start = (page - 1) * PER_PAGE;

  list.replaceChildren(); 

  chars.slice(start, start + PER_PAGE).forEach(function (c) {
    const li = document.createElement('li');
    li.dataset.id = c.id;

    // カード全体をリンクにする
    const a = document.createElement('a');
    // カードを押したら詳細ページへ
    const query = location.search ? '&' + location.search.slice(1) : '';
    a.href = 'trpg-character.html?id=' + encodeURIComponent(c.id) + query;


    // 画像の枠
    const frame = document.createElement('div');
    frame.className = 'image';
    const group = c.image && c.image[0];
    const first = group && group.items && group.items[0];
    if (first) {
      const img = document.createElement('img');
      img.src = first.src;
      img.alt = c.name + '（' + first.alt + '）';
      img.loading = 'lazy';
      frame.append(img);
    } else {
      frame.textContent = 'NO IMAGE';
    }
    a.append(frame);

    const scenario = document.createElement('p');
    scenario.textContent = c.scenario || '未通過';
    scenario.title = scenario.textContent;  // 省略されたときも、マウスを乗せると全文を表示

    const name = document.createElement('h2');
    if (c.kana) {
      const ruby = document.createElement('ruby');
      const rt = document.createElement('rt');
      ruby.textContent = c.name;
      rt.textContent = c.kana;
      ruby.append(rt);
      name.append(ruby);
    } else {
      name.textContent = c.name;
    }

    a.append(scenario, name);
    li.append(a);
    list.append(li);
  });

}


// ============================================================
// 4. ページネーション（作品一覧と同じ作り）
// ============================================================

// ▼ページ送りを作る（前へ・番号・次へ）
function renderPagination(total, page) {
  const nav = document.querySelector('.pagenation');
  const ul = nav.querySelector('ul');
  const lastPage = Math.ceil(total / PER_PAGE);

  // 1ページで収まるときはページ送りを出さない
  nav.hidden = lastPage <= 1;
  ul.replaceChildren();
  if (nav.hidden) return;

  nav.setAttribute('aria-label', 'ページ送り');

  if (page > 1) {
    ul.append(createPageLink(page - 1, '<', '前のページ'));
  }

  getPageItems().forEach(function (item) {
    if (item === '…') {
      ul.append(createEllipsis());
      return;
    }
    const li = createPageLink(item, String(item));
    if (item === page) {
      li.querySelector('a').setAttribute('aria-current', 'page');
    }
    ul.append(li);
  });

  if (page < lastPage) {
    ul.append(createPageLink(page + 1, '>', '次のページ'));
  }


  // 表示する番号の並びを作る
  function getPageItems() {
    const side = PAGE_SIDE;
    const slots = side * 2 + 5;
    const pages = [];

    if (lastPage <= slots) {
      for (let i = 1; i <= lastPage; i++) pages.push(i);
      return pages;
    }
    if (page <= side + 3) {
      for (let i = 1; i <= slots - 2; i++) pages.push(i);
      pages.push('…', lastPage);
      return pages;
    }
    if (page >= lastPage - side - 2) {
      pages.push(1, '…');
      for (let i = lastPage - (slots - 3); i <= lastPage; i++) pages.push(i);
      return pages;
    }
    pages.push(1, '…');
    for (let i = page - side; i <= page + side; i++) pages.push(i);
    pages.push('…', lastPage);
    return pages;
  }

  // ページ送りのリンクを1つ作る（今の絞り込み・並び替えはそのまま）
  function createPageLink(num, text, label) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    const state = getState();
    state.page = num;
    a.href = buildUrl(state);
    a.textContent = text;
    if (label) {
      a.setAttribute('aria-label', label);
    }
    li.append(a);
    return li;
  }

  // 省略の「…」
  function createEllipsis() {
    const li = document.createElement('li');
    li.className = 'ellipsis';
    li.textContent = '…';
    li.setAttribute('aria-hidden', 'true');
    return li;
  }
}