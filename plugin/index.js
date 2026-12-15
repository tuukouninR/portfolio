// ▼読み込み時
document.addEventListener("DOMContentLoaded", function () {
  heroComment();
  headerNavLink();
  contentsNavVisual();
});

// ▼ヒーロー要素のアニメーション
function heroComment() {
  const hero = document.querySelector("#hero");
  if (!hero) return;

  const comments = hero.querySelectorAll(".news-comment");
  const triggers = hero.querySelectorAll("img, .text_logo");
  if (!comments.length || !triggers.length) return;

  let lastIndex = -1; // 直前に出したコメント
  let hideTimer = null; // 自動で消すためのタイマー

  function fire() {
    // 直前と違うコメントをランダムに選ぶ
    let index = 0;
    if (comments.length > 1) {
      do {
        index = Math.floor(Math.random() * comments.length);
      } while (index === lastIndex);
    }
    lastIndex = index;

    // いったん全部消して、選んだ1つだけ発火
    comments.forEach((c) => c.classList.remove("active"));
    comments[index].classList.add("active");

    // 2秒後に自動で消す
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      comments[index].classList.remove("active");
    }, 2000);
  }

  triggers.forEach((el) => {
    el.style.cursor = "pointer";
    el.addEventListener("click", fire);
  });
}

// ▼ヘッダーのアンカーリンクナビ処理
function headerNavLink() {
  // 監視する要素（各 article）
  const anchors = document.querySelectorAll("article");

  const options = {
    root: null, // ビューポートをルートとして使用

    rootMargin: "-50% 0px -50% 0px",
    threshold: 0,
  };

  // 監視を開始する
  const observer = new IntersectionObserver(ObserverAPI, options);

  // 各 article が画面の中央に来たら発動。複数あるので forEach で登録する
  anchors.forEach((anchor) => {
    observer.observe(anchor);
  });

  // 画面の中央に入ったら .active を付け、出たら外す
  function ObserverAPI(elements) {
    elements.forEach((element) => {
      if (element.isIntersecting) {
        element.target.classList.add("active");
      } else {
        element.target.classList.remove("active");
      }
    });
  }
}

// ▼コンテンツナビ：素材レイヤーを生成する（同じ素材は1枚にまとめる）
function contentsNavLayers(visual, links) {
  visual.innerHTML = "";
  const layers = new Map();

  // 拡張子で判断
  function isVideo(src) {
    return /\.(mp4|webm)$/i.test(src || "");
  }

  function getLayer(src, video, hover, position) {
    if (!src) return null;
    if (layers.has(src)) return layers.get(src);

    const el = document.createElement(video ? "video" : "img");
    el.className = hover ? "img-hover" : "img-layer";
    if (position) el.classList.add(position);
    el.dataset.src = src;
    if (video) {
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      el.preload = "auto";
    } else {
      el.alt = "";
      el.decoding = "async";
    }
    visual.appendChild(el);
    layers.set(src, el);
    return el;
  }

  function load(el) {
    if (el && !el.getAttribute("src")) el.src = el.dataset.src;
  }

  const items = links.map((a) => ({
    a,
    front: getLayer(a.dataset.visual, false, false, a.dataset.position),
    hover: getLayer(
      a.dataset.action,
      isVideo(a.dataset.action),
      true,
      a.dataset.position,
    ),
  }));

  // 通常画像は最初に全部読み込む
  items.forEach((it) => load(it.front));

  return { items, layers, load };
}

// ▼コンテンツナビ：50vhスクロールごとに .visual と .links a が連動して切り替わる
function contentsNavVisual() {
  const nav = document.querySelector("#contents-nav");
  if (!nav) return;

  const visual = nav.querySelector(".slidsr .visual");
  const links = Array.from(nav.querySelectorAll(".links a"));
  if (!visual || !links.length) return;

  const STEP_VH = 50; // 1項目あたりのスクロール量
  const canHover = window.matchMedia("(hover: hover) and (width > 900px)");

  let index = -1; // 今アクティブな項目番号
  let hoveredLink = null; // マウスが乗っている a
  let hoveredVisual = false; // マウスが .visual に乗っているか

  // スクロール枠
  const frame = nav.closest(".site-frame");
  function scrollPort() {
    if (!frame) return null;
    const oy = getComputedStyle(frame).overflowY;
    return oy === "scroll" || oy === "auto" ? frame : null;
  }

  // 高さ ＝ 枠1画面分 ＋ 項目数 × 50vh
  nav.style.height = "calc(var(--frame-h) + " + links.length * STEP_VH + "vh)";

  // レイヤー作成
  const { items, layers, load } = contentsNavLayers(visual, links);

  // ホバー素材
  function preloadHover(i) {
    if (!canHover.matches) return;
    [i - 1, i, i + 1].forEach((n) => {
      if (items[n]) load(items[n].hover);
    });
  }

  // 表示の反映
  function render() {
    const cur = items[index];
    if (!cur) return;

    const showHover =
      canHover.matches && (hoveredLink === cur.a || hoveredVisual)
        ? cur.hover
        : null;

    layers.forEach((el) => {
      const show = el === cur.front || el === showHover;
      el.classList.toggle("is-show", show);

      if (el.tagName === "VIDEO") {
        if (el === showHover) {
          if (el.paused) {
            const p = el.play();
            if (p && p.catch) p.catch(() => {}); // 自動再生ブロックは無視
          }
        } else if (!el.paused) {
          el.pause();
          el.currentTime = 0; // 次のホバーは頭から
        }
      }
    });
  }

  function activate(i) {
    if (i === index) return;
    index = i;
    links.forEach((a, n) => a.classList.toggle("is-active", n === i));
    preloadHover(i);
    render();
  }

  // ホバー：アクティブな a に乗っている間だけホバー素材を重ねる
  links.forEach((a) => {
    a.addEventListener("mouseenter", () => {
      hoveredLink = a;
      const it = items[links.indexOf(a)];
      if (canHover.matches && it) load(it.hover);
      render();
    });
    a.addEventListener("mouseleave", () => {
      if (hoveredLink === a) hoveredLink = null;
      render();
    });
  });

  // ホバーで今の項目のホバー素材を重ね、クリックで今の項目のリンク先へ移動
  visual.addEventListener("mouseenter", () => {
    hoveredVisual = true;
    if (canHover.matches && items[index]) load(items[index].hover);
    render();
  });
  visual.addEventListener("mouseleave", () => {
    hoveredVisual = false;
    render();
  });
  visual.addEventListener("click", () => {
    if (links[index]) links[index].click();
  });

  // スクロール枠の上端を基準に、何px進んだかで何番目かを決める
  function update() {
    const step = window.innerHeight * (STEP_VH / 100);
    const port = scrollPort();
    const portTop = port ? port.getBoundingClientRect().top : 0;
    const scrolled = portTop - nav.getBoundingClientRect().top;
    const i = Math.min(
      links.length - 1,
      Math.max(0, Math.floor(scrolled / step)),
    );
    activate(i);
  }

  // scroll はバブリングしないので、実際にスクロールする要素に直接付ける
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      update();
      ticking = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  if (frame) frame.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", update);
  canHover.addEventListener("change", () => {
    preloadHover(index);
    render();
  });

  update();
}
