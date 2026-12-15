// @ts-nocheck
// ============================================================
// キャラクター詳細（trpg-character.html）
//   ・URLの id でキャラを選ぶ。id 以外は一覧の条件（戻る・前後の移動に使う）
//
//   ▼もくじ
//     0. 設定 …………………………… STATE_LABEL / ARTIST
//     1. 名前・state ………………… renderTitle()
//     2. プロフィール ………………… renderProfile()
//     3. キャラシボタン ……………… renderSheets()
//     4. 描いた人 ……………………… renderCredit()
//     5. 衣装・差分 ……………………… setupImages()
//     6. 色・背景 ………………………… applyTheme()
//     7. 前へ・一覧へ・次へ ………… setupNav()
// ============================================================


// ▼読み込み時
document.addEventListener('DOMContentLoaded', async function () {
  const response = await fetch('plugin/trpg.json');
  const data = await response.json();

  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const c = data.characters.find(function (chara) { return chara.id === id; });

   params.delete('id');  // 残りは一覧の条件

  // キャラが見つからないとき（一覧へだけ使えるようにする）
  if (!c) {
    document.querySelector('.chara_name').textContent = 'キャラが見つかりませんでした';
    document.querySelector('.chara_nav .back').href = 'trpg.html' + (params.toString() ? '?' + params : '');
    return;
  }

  setupNav(c, data.characters, params);  // 7. 前へ・一覧へ・次へ

  document.title = c.name + '｜' + document.title;

  renderTitle(c);                  // 1. 名前・state
  renderProfile(c);                // 2. プロフィール
  renderSheets(c, data.systems);   // 3. キャラシボタン
  setupImages(c);                  // 5. 衣装・差分（描いた人もここで切り替え）
});


// ============================================================
// 0. 設定
// ============================================================

// ▼state の表示名（JSONは英語、画面は日本語）
const STATE_LABEL = { alive: '生存', lost: 'ロスト' };

// ▼自分で描いた絵（origin: "self"）のときの名前
const ARTIST = '飽き口';

// ▼色が null のときに使う色（main.css の --color_main・白と合わせる）
const DEFAULT_FRAME = '#797E3F';
const DEFAULT_INNER = '#FFFFFF';

// ▼自動で選ぶ文字色（main.css の --color_text・白と合わせる）
const TEXT_DARK = '#301F09';
const TEXT_LIGHT = '#FFFFFF';


// ============================================================
// 1. 名前・state
// ============================================================

function renderTitle(c) {
  // 名前（ふりがながあればルビを付ける）
  const name = document.querySelector('.chara_name');
  if (c.kana) {
    const ruby = document.createElement('ruby');
    const rt = document.createElement('rt');
    ruby.textContent = c.name;
    rt.textContent = c.kana;
    ruby.append(rt);
    name.replaceChildren(ruby);
  } else {
    name.textContent = c.name;
  }

  // state のアイコン（文字は読み上げ用。見た目はCSSのアイコン）
  const state = document.querySelector('.chara_state');
  state.dataset.state = c.state;
  state.textContent = STATE_LABEL[c.state] || '';

  // シナリオ名（縦書きのあしらい）
  document.querySelector('.chara_scenario').textContent = c.scenario || '';
}


// ============================================================
// 2. プロフィール
// ============================================================

// ▼値がない項目（null）は出さない
function renderProfile(c) {
  const items = [
    ['性別', c.gender],
    ['身長', c.height != null ? c.height + 'cm' : null],
    ['体重', c.weight != null ? c.weight + 'kg' : null],
    ['誕生日', c.birthday ? c.birthday.replace('-', '/') : null],
    ['年齢', c.ageNote || (c.age != null ? c.age + '歳' : null)],
    ['出身', c.country],
    ['職業', c.job]
  ];

  const dl = document.querySelector('.chara_profile');
  items.forEach(function ([label, value]) {
    if (value == null || value === '') return;
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    div.append(dt, dd);
    dl.append(div);
  });
}


// ============================================================
// 3. キャラシボタン
// ============================================================

// ▼システムの表示名は systems から引く（coc6 → CoC6）
function renderSheets(c, systems) {
  const ul = document.querySelector('.chara_sheets');
  c.sheets.forEach(function (sheet) {
    if (!sheet.url) return;
    const system = systems.find(function (s) { return s.class === sheet.system; });

    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = sheet.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = system ? system.name : sheet.system;
    li.append(a);
    ul.append(li);
  });
}


// ============================================================
// 4. 描いた人
// ============================================================

// ▼衣装ごとに変わるので、衣装を切り替えたときにも呼ぶ（ステップ3）
//   self：飽き口 / ai：credit の文字 / material：credit の名前とリンク
function renderCredit(group) {
  const p = document.querySelector('.chara_credit');
  p.replaceChildren();
  if (!group) return;

  const label = document.createElement('span');
  label.textContent = group.origin === 'ai' ? 'AI生成' : 'Artist';
  p.append(label);

  const credit = group.origin === 'self' ? ARTIST : group.credit;
  if (!credit) return;

  // credit が {name, url} のときはリンクにする
  if (typeof credit === 'object') {
    const a = document.createElement('a');
    a.href = credit.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = credit.name;
    p.append(a);
  } else {
    const name = document.createElement('span');
    name.textContent = credit;
    p.append(name);
  }
}

// ============================================================
// 5. 衣装・差分
// ============================================================

// ▼衣装サムネ・差分ドット・キャラのタップで画像を切り替える
function setupImages(c) {
  const groups = c.image || [];
  const visual = document.querySelector('.chara_visual');
  const button = document.querySelector('.chara_image');
  const img = button.querySelector('img');
  const costumeList = document.querySelector('.chara_costumes');
  const diffBox = document.querySelector('.chara_diff');
  const dots = document.querySelector('.chara_dots');

  // 画像がないキャラは、画像まわりを全部隠す
  if (!groups.length) {
    visual.hidden = true;
    costumeList.hidden = true;
    diffBox.hidden = true;
    applyTheme({ background: { color: c.color }, inner: null });
    return;
  }

  let costume = 0;  // 今の衣装の番号
  let diff = 0;     // 今の差分の番号

  // 衣装サムネを作る（衣装が1つなら出さない）
  costumeList.hidden = groups.length <= 1;
  groups.forEach(function (group, i) {
    const li = document.createElement('li');
    const thumb = document.createElement('button');
    thumb.type = 'button';

    const thumbImg = document.createElement('img');
    thumbImg.src = group.items[0].src;
    thumbImg.alt = '';
    thumbImg.loading = 'lazy';

    const label = document.createElement('span');
    label.textContent = group.label;

    thumb.append(thumbImg, label);
    thumb.addEventListener('click', function () { showCostume(i); });
    li.append(thumb);
    costumeList.append(li);
  });

  // キャラを押したら次の差分（最後まで行ったら最初に戻る）
  button.addEventListener('click', function () {
    const items = groups[costume].items;
    showDiff((diff + 1) % items.length);
  });

  showCostume(0);


  // ▼衣装を切り替える
  function showCostume(i) {
    costume = i;
    const items = groups[i].items;

    // 選択中のサムネに印を付ける
    costumeList.querySelectorAll('button').forEach(function (thumb, n) {
      thumb.setAttribute('aria-pressed', n === i);
    });

    // 差分のドットを作り直す（差分が1枚なら出さない）
    dots.replaceChildren();
    diffBox.hidden = items.length <= 1;
    button.disabled = items.length <= 1;
    items.forEach(function (item, n) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', item.alt);
      dot.addEventListener('click', function () { showDiff(n); });
      dots.append(dot);

      // 差分を先に読み込んでおく（切り替えたときにチラつかないように）
      new Image().src = item.src;
    });

    renderCredit(groups[i]);
    applyTheme(groups[i]);
    showDiff(0);
  }

  // ▼差分を切り替える
  function showDiff(n) {
    diff = n;
    const item = groups[costume].items[n];
    img.src = item.src;
    img.alt = c.name + '（' + groups[costume].label + '・' + item.alt + '）';

    dots.querySelectorAll('button').forEach(function (dot, m) {
      dot.setAttribute('aria-pressed', m === n);
    });
  }
}

// ============================================================
// 6. 色・背景
// ============================================================

// ▼衣装の background（外枠）と inner（内側）を塗って、文字色を決める
function applyTheme(group) {
  const page = document.querySelector('.chara');
  const card = document.querySelector('.chara_card');

  const frameFill = group.background || {};
  const innerFill = group.inner || {};
  const frame = frameFill.color || DEFAULT_FRAME;
  const inner = innerFill.color || DEFAULT_INNER;

  // 色と画像を塗る（画像は色の上に重なる）
  paint(page, frame, frameFill.image);
  paint(card, inner, innerFill.image);

  // CSSで使う色（main.css の var(--chara-…) で読む）
  page.style.setProperty('--chara-frame', frame);
  page.style.setProperty('--chara-inner', inner);
  page.style.setProperty('--chara-on-frame', textOn(frame));
  page.style.setProperty('--chara-on-inner', textOn(inner));

  // キャラ色の文字やアイコン：内側の上で読めるなら外枠の色、読めないなら濃い文字色
  //   （3 は大きい文字・アイコンの読みやすさの目安）
  const accent = contrast(frame, inner) >= 3 ? frame : textOn(inner);
  page.style.setProperty('--chara-accent', accent);


  // ▼色と画像を1つの要素に塗る
  function paint(el, color, image) {
    el.style.backgroundColor = color;
    el.style.backgroundImage = image ? 'url("' + image + '")' : '';
  }
}

// ▼背景色の上で読みやすい文字色（白か濃い色）を返す
function textOn(bg) {
  return contrast(bg, TEXT_LIGHT) >= contrast(bg, TEXT_DARK) ? TEXT_LIGHT : TEXT_DARK;
}

// ▼2色のコントラスト比（1〜21。大きいほど読みやすい）
function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ▼色の明るさ（"#FFCB3F" → 0〜1）
function luminance(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(function (x) { return x + x; }).join('');
  const weights = [0.2126, 0.7152, 0.0722];
  return [0, 2, 4].reduce(function (sum, start, i) {
    const v = parseInt(h.slice(start, start + 2), 16) / 255;
    const linear = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    return sum + linear * weights[i];
  }, 0);
}

// ============================================================
// 7. 前へ・一覧へ・次へ
// ============================================================

// ▼一覧と同じ絞り込み・並び替えの順で、前後のキャラへのリンクを作る
function setupNav(c, chars, params) {
  // 今のキャラが並びにいなければ（条件が合わないURLなど）、全キャラの順にする
  let list = filterChars(chars, getState());
  if (!list.includes(c)) list = chars;
  const index = list.indexOf(c);

  // 一覧へ：今のキャラが載っているページに戻る
  document.querySelector('.chara_nav .back').href = 'trpg.html' + buildQuery(index);

  setLink('.chara_nav .prev', list[index - 1], index - 1);
  setLink('.chara_nav .next', list[index + 1], index + 1);


  // ▼前後のリンク（端でキャラがいなければ、リンクを外して隠す）
  function setLink(selector, target, i) {
    const a = document.querySelector(selector);
    if (!target) {
      a.removeAttribute('href');
      a.setAttribute('aria-hidden', 'true');
      return;
    }
    const query = buildQuery(i);
    a.href = 'trpg-character.html?id=' + encodeURIComponent(target.id) + (query ? '&' + query.slice(1) : '');
  }

  // ▼一覧の条件に、i 番目のキャラが載っているページ番号を入れる
  function buildQuery(i) {
    const p = new URLSearchParams(params);
    const page = Math.floor(i / PER_PAGE) + 1;
    if (page > 1) {
      p.set('page', page);
    } else {
      p.delete('page');
    }
    const text = p.toString();
    return text ? '?' + text : '';
  }
}