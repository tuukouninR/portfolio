// @ts-nocheck
// ============================================================
// 作品一覧（gallery.html）
//   ▼もくじ
//     0. 設定・共通 …………………… getState() / buildUrl() / render()
//     1. 絞り込み・並び替え ………… galleryFilter()
//     2. 作品一覧（画像生成） ……… renderWorks()
//     3. ページネーション ………… renderPagination()
//     4. 作品詳細を開く・閉じる …… galleryDetail()
// ============================================================

// ▼読み込み時
document.addEventListener("DOMContentLoaded", async function () {
  const response = await fetch("plugin/gallery.json");
  const data = await response.json();
  allWorks = data.works;

  galleryFilter(data.tags);
  galleryDetail();
});

// ============================================================
// 0. 設定・共通
// ============================================================

// ▼1ページに表示する作品数
const PER_PAGE = 24;

// ▼このページのファイル名（ページ送りやURLに使う）
const PAGE_FILE = "gallery.html";

// ▼ページ送りで、今のページの左右に出す番号の数
const PAGE_SIDE = 1;

// ▼全作品と、絞り込み・並び替えをしたあとの作品
let allWorks = [];
let currentList = [];

// ▼今の状態をURLから読む
function getState() {
  const params = new URLSearchParams(location.search);
  const tag = params.get("tag");
  let sort = params.get("sort");
  if (!["new", "old", "tag123", "tag321"].includes(sort)) {
    sort = "new";
  }
  return {
    tags: tag ? tag.split(",") : [],
    sort: sort,
    page: parseInt(params.get("page"), 10) || 1,
    id: params.get("id"),
    hasSort: params.has("sort"),
  };
}

// ▼URLを作る（初期値のもの＝タグなし・新しい順・1ページ目は付けない）
function buildUrl(page, id, tags, sort) {
  const state = getState();
  tags = tags || state.tags;
  sort = sort || state.sort;

  const parts = [];
  if (tags.length) parts.push("tag=" + tags.join(","));
  if (sort !== "new") parts.push("sort=" + sort);
  if (page > 1) parts.push("page=" + page);
  if (id) parts.push("id=" + id);
  return PAGE_FILE + (parts.length ? "?" + parts.join("&") : "");
}

// ▼今のページの作品一覧とページ送りを作り直す
function render() {
  const lastPage = Math.max(1, Math.ceil(currentList.length / PER_PAGE));
  let page = getState().page;
  if (page < 1 || page > lastPage) {
    page = 1;
  }

  renderWorks(currentList, page);
  renderPagination(currentList.length, page);
}

// ============================================================
// 1. 絞り込み・並び替え
// ============================================================

// ▼絞り込みボタンを作り、フォームが変わったら作品を絞り込み・並び替えて一覧を作り直す
function galleryFilter(tags) {
  const form = document.querySelector(".filter");
  const box = form.querySelector(".tags");
  const select = form.querySelector('select[name="sort"]');
  const state = getState();

  // タグ順で使う「グループ」の順番：イラスト ＞ デザイン ＞ 雑貨・ハンドメイド ＞ その他
  const TAG_GROUPS = ["illustration", "design", "handmade"];

  // 絞り込みボタン（チェックボックス＋ラベル）を作る
  tags.forEach(function (tag) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = "tag-" + tag.class;
    input.name = "tag";
    input.value = tag.class;
    input.checked = state.tags.includes(tag.class); // ?tag= 付きのURLを開いたとき用

    const label = document.createElement("label");
    label.className = "tag";
    label.htmlFor = input.id;
    label.textContent = tag.name;
    if (tag.color) {
      label.dataset.color = tag.color;
    }

    box.append(input, label);
  });

  // ?sort= がURLにあるときだけ反映（ないときはHTMLの「並び替え」のまま）
  if (state.hasSort) {
    select.value = state.sort;
  }

  form.addEventListener("change", apply);
  form.addEventListener("reset", function () {
    setTimeout(apply, 0); // リセットで値が戻ったあとに動かす
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
  });

  update();

  // フォームの状態をURLに書いて、一覧を作り直す
  function apply() {
    const checked = Array.from(form.querySelectorAll('input[name="tag"]:checked')).map(function (input) {
      return input.value;
    });
    const sort = select.value || "new";

    history.replaceState(null, "", buildUrl(1, null, checked, sort));
    update();
  }

  // URLの状態で作品を絞り込み・並び替えて、一覧を作り直す
  function update() {
    const now = getState();

    // 絞り込み
    currentList = allWorks.filter(function (work) {
      if (now.tags.length === 0) {
        return true;
      }
      return now.tags.some(function (tag) {
        return work.tags.includes(tag);
      });
    });

    // 並び替え
    currentList.sort(function (a, b) {
      if (now.sort === "old") {
        return a.date.localeCompare(b.date); // 古い順
      }
      if (now.sort === "tag123") {
        return compareTag(a, b) || b.date.localeCompare(a.date); // ▲タグ順
      }
      if (now.sort === "tag321") {
        return compareTag(b, a) || b.date.localeCompare(a.date); // ▼タグ順
      }
      return b.date.localeCompare(a.date); // 新しい順
    });

    render();
  }

  function getTagGroup(work) {
    const index = TAG_GROUPS.findIndex(function (tag) {
      return work.tags.includes(tag);
    });
    return index === -1 ? TAG_GROUPS.length : index;
  }

  // タグ順で2つの作品を比べる（a が先なら負の数、b が先なら正の数、同じなら0）
  function compareTag(a, b) {
    const groupA = getTagGroup(a);
    const groupB = getTagGroup(b);
    if (groupA !== groupB) {
      return groupA - groupB;
    }
    if (groupA === TAG_GROUPS.length) {
      return (a.tags[0] || "").localeCompare(b.tags[0] || "", "en");
    }
    return 0;
  }
}

// ============================================================
// 2. 作品一覧（画像生成）
// ============================================================

// ▼作品一覧を作る
function renderWorks(works, page) {
  const list = document.querySelector(".list_works");
  const start = (page - 1) * PER_PAGE;
  const pageWorks = works.slice(start, start + PER_PAGE);

  list.replaceChildren(); // 前の一覧を空にする

  pageWorks.forEach(function (work) {
    const li = document.createElement("li");
    li.dataset.id = work.id; // ?id= で開くときの目印

    // サムネイル（リンク先は ?id= 付きのURL）
    const a = document.createElement("a");
    a.href = buildUrl(page, work.id);
    a.append(createThumb(work));

    // 詳細
    li.append(a, createDetail(work));
    list.append(li);
  });

  // ファイルの種類を拡張子で見分ける
  function getType(src) {
    const ext = src.split(".").pop().toLowerCase();
    if (ext === "mp4" || ext === "webm") return "video";
    if (ext === "pdf") return "pdf";
    return "image";
  }

  // 一覧のサムネイルを作る
  function createThumb(work) {
    const firstImage = work.images.find(function (image) {
      return getType(image.src) === "image";
    });
    const first = firstImage || work.images[0];
    const type = getType(first.src);

    if (type === "video") {
      const video = document.createElement("video");
      video.src = first.src + "#t=0.1"; // 0.1秒目のコマを表示
      video.muted = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", work.title);
      return video;
    }

    if (type === "pdf") {
      const span = document.createElement("span");
      span.textContent = "PDF";
      span.setAttribute("aria-label", work.title);
      return span;
    }

    const img = document.createElement("img");
    img.src = first.src;
    img.alt = work.title;
    return img;
  }

  // 詳細の中身を1つ作る（画像・動画・PDFで出し分け）
  function createMedia(image) {
    const type = getType(image.src);

    if (type === "video") {
      const video = document.createElement("video");
      video.src = image.src;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.setAttribute("aria-label", image.alt);
      return video;
    }

    if (type === "pdf") {
      const a = document.createElement("a");
      a.href = image.src;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = image.alt + "（PDF）を開く";
      return a;
    }

    const img = document.createElement("img");
    img.alt = image.alt;
    img.decoding = "async";
    // 読み込めたらふわっと表示する（CSSの .is-loaded）
    img.addEventListener("load", function () {
      img.classList.add("is-loaded");
    });
    img.src = image.src;
    return img;
  }

  // 詳細の <dialog> を1つ作る
  function createDetail(work) {
    const dialog = document.createElement("dialog");
    dialog.className = "detail";

    // 閉じるボタン
    const form = document.createElement("form");
    form.method = "dialog";
    const close = document.createElement("button");
    close.className = "close";
    close.setAttribute("aria-label", "閉じる");
    form.append(close);

    // 画像
    const images = document.createElement("div");
    images.className = "images";
    work.images.forEach(function (image) {
      images.append(createMedia(image));
    });

    // タイトルと日付（日付は 2026-09-15 → 2026/09/15 で表示）
    const head = document.createElement("div");
    head.className = "title";

    const title = document.createElement("h2");
    title.textContent = work.title;

    const date = document.createElement("p");
    date.className = "date";
    date.textContent = work.date.replaceAll("-", "/");

    head.append(title, date);

    // 説明文とリンクはグレー地の箱（.info）にまとめる
    const info = document.createElement("div");
    info.className = "info";

    // 説明文（1項目 = 1段落）
    work.description.forEach(function (line) {
      const p = document.createElement("p");
      p.textContent = line;
      info.append(p);
    });

    // リンク（あるときだけ）
    if (work.links && work.links.length) {
      const links = document.createElement("ul");
      links.className = "links";
      work.links.forEach(function (link) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = link.url;
        a.textContent = link.label;
        if (link.url.startsWith("http")) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        li.append(a);
        links.append(li);
      });
      info.append(links);
    }

    dialog.append(form, images, head, info);
    return dialog;
  }
}

// ============================================================
// 3. ページネーション
// ============================================================

// ▼ページ送りを作る（前へ・番号・次へ）
function renderPagination(total, page) {
  const nav = document.querySelector(".pagenation");
  const ul = nav.querySelector("ul");
  const lastPage = Math.ceil(total / PER_PAGE);

  // 1ページで収まるときはページ送りを出さない
  nav.hidden = lastPage <= 1;
  ul.replaceChildren(); // 前の中身を空にする
  if (nav.hidden) return;

  nav.setAttribute("aria-label", "ページ送り");

  // 前へ
  if (page > 1) {
    ul.append(createPageLink(page - 1, "<", "前のページ"));
  }

  // 番号（数字と「…」の並びを作ってから、順に追加）
  getPageItems().forEach(function (item) {
    if (item === "…") {
      ul.append(createEllipsis());
      return;
    }
    const li = createPageLink(item, String(item));
    if (item === page) {
      li.querySelector("a").setAttribute("aria-current", "page");
    }
    ul.append(li);
  });

  // 次へ
  if (page < lastPage) {
    ul.append(createPageLink(page + 1, ">", "次のページ"));
  }

  // 表示する番号の並びを作る（例：PAGE_SIDE=1 なら [1, '…', 6, 7, 8, '…', 12]）
  function getPageItems() {
    const side = PAGE_SIDE;
    const slots = side * 2 + 5;
    const pages = [];

    // 全部入るときは全部出す
    if (lastPage <= slots) {
      for (let i = 1; i <= lastPage; i++) {
        pages.push(i);
      }
      return pages;
    }

    // 最初の方：左側に「…」がいらない
    if (page <= side + 3) {
      for (let i = 1; i <= slots - 2; i++) {
        pages.push(i);
      }
      pages.push("…", lastPage);
      return pages;
    }

    // 最後の方：右側に「…」がいらない
    if (page >= lastPage - side - 2) {
      pages.push(1, "…");
      for (let i = lastPage - (slots - 3); i <= lastPage; i++) {
        pages.push(i);
      }
      return pages;
    }

    // 真ん中：両側に「…」
    pages.push(1, "…");
    for (let i = page - side; i <= page + side; i++) {
      pages.push(i);
    }
    pages.push("…", lastPage);
    return pages;
  }

  // ページ送りのリンクを1つ作る
  function createPageLink(num, text, label) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = buildUrl(num);
    a.textContent = text;
    if (label) {
      a.setAttribute("aria-label", label);
    }
    li.append(a);
    return li;
  }

  // 省略の「…」を作る（リンクではないただの文字）
  function createEllipsis() {
    const li = document.createElement("li");
    li.className = "ellipsis";
    li.textContent = "…";
    li.setAttribute("aria-hidden", "true");
    return li;
  }
}

// ============================================================
// 4. 作品詳細を開く・閉じる
// ============================================================

// ▼作品のクリック・詳細を閉じる・ブラウザの戻る/進むをまとめて受け取る
function galleryDetail() {
  const list = document.querySelector(".list_works");

  // 作品をクリックして開いたかどうか
  let openedByClick = false;

  // 作品をクリックしたら、li の中の詳細を開くだけ
  list.addEventListener("click", function (event) {
    const a = event.target.closest("a");
    if (!a || a.parentElement.parentElement !== list) return; // 一覧のサムネイル（.list_works > li > a）だけ
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    history.pushState(null, "", a.href); // URLだけ ?id= 付きに変える
    openedByClick = true;
    openDialog(a.parentElement.querySelector(".detail"));
  });

  // 詳細を閉じたとき（close は伝わってこないイベントなので、第3引数 true で受け取る）
  list.addEventListener(
    "close",
    function (event) {
      const dialog = event.target;
      if (!dialog.classList.contains("detail")) return;

      // 再生中の動画を止める
      dialog.querySelectorAll("video").forEach(function (video) {
        video.pause();
      });

      const state = getState();
      if (openedByClick) {
        // クリックで開いたとき：「戻る」と同じ動きで一覧のURLに戻す
        openedByClick = false;
        if (state.id) {
          history.back();
        }
      } else if (state.id) {
        // URLを直接開いたとき：見ていたページのURLに書きかえる
        history.replaceState(null, "", buildUrl(state.page));
      }
    },
    true,
  );

  // ブラウザの「戻る」「進む」を押したとき
  window.addEventListener("popstate", function () {
    const opened = list.querySelector(".detail[open]");

    if (getState().id) {
      openedByClick = true;
      openFromUrl();
    } else if (opened) {
      openedByClick = false;
      opened.close();
    }
  });

  openFromUrl(); // 最初に ?id= があれば開く

  // 詳細を開く
  function openDialog(dialog) {
    if (!dialog.open) {
      dialog.showModal();
    }
    dialog.scrollTop = 0;
  }

  // URLに ?id= があれば、その作品の詳細を開く
  function openFromUrl() {
    const id = getState().id;
    if (!id) return;

    const li = list.querySelector(':scope > li[data-id="' + CSS.escape(id) + '"]');
    if (li) {
      openDialog(li.querySelector(".detail"));
      return;
    }

    // このページに無い作品なら、その作品があるページに移動して開く
    const index = currentList.findIndex(function (w) {
      return w.id === id;
    });
    if (index !== -1) {
      const page = Math.floor(index / PER_PAGE) + 1;
      location.replace(buildUrl(page, id));
    }
  }
}
