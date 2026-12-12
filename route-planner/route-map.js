// 旅行プランの地図(段階2・3): 出発地・立ち寄り先・休憩・行き先と、選択中の出発時刻の経路を Google マップに表示し、
// 経路沿いの中継地候補(ドッグラン・カフェ・公園・SA・PA・道の駅など)を印で出して、複数選んで立ち寄り先に入れられる。
// 経路は Google Routes API の結果(planner.js が各区間に保存した polyline)なので、規約上 Google マップに重ねる。
// 地図の操作・候補の選択では Routes API を呼ばない。再計算は「立ち寄りに入れて再計算」を押したときだけ(planner.js の onApply)。
// 印の形: 経路に入っている地点 = しずく形のピン(立ち寄りは白い丸の番号 ①②③)、候補 = 色付きの丸(下に種類の短い札)、候補のまとまり = 濃い丸に白い数字「N件」。
// 絵柄はこのファイルの自作(SVG、1 モチーフの太い塗り)。地図・種類のチップ・地図の見方・選んだ一覧で同じものを使う。
(() => {
  const CFG = window.PLANNER_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLOR = { origin: "#2e7d4f", dest: "#b3261e", via: "#c0612b", rest: "#6f665d", go: "#c0612b", back: "#1f5fa8" };
  // 候補の種類: 色・絵柄・表示名(planner.js の candCategory と対応。種類は増やさない)
  const CAT = {
    run: { color: "#2e7d4f", icon: "run", label: "ドッグラン", tag: "ラン" },
    cafe: { color: "#c8500a", icon: "cafe", label: "カフェ・食事", tag: "カフェ" },
    park: { color: "#1f6fb5", icon: "park", label: "公園・観光", tag: "公園" },
    animal: { color: "#9a7400", icon: "animal", label: "動物・牧場", tag: "動物" },
    shopping: { color: "#8e3f9e", icon: "shopping", label: "買い物", tag: "買い物" },
    rest: { color: "#37506b", icon: "rest", label: "SA・PA・道の駅", tag: "休憩" },
    other: { color: "#6b6560", icon: "other", label: "その他", tag: "ほか" },
  };
  // 自作の絵柄(24×24)。白で描き、くり抜く部分は下地の色 bg で塗る
  const W = '#fff';
  const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="${W}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const SVG = {
    run: () => `<path d="M12 12c-3.1 0-5.8 2.7-5.8 5.5 0 1.9 1.5 3 3.2 3 1 0 1.7-.4 2.6-.4s1.6.4 2.6.4c1.7 0 3.2-1.1 3.2-3 0-2.8-2.7-5.5-5.8-5.5z" fill="${W}"/>`
      + `<ellipse cx="5.4" cy="10.6" rx="2" ry="2.5" fill="${W}"/><ellipse cx="9.4" cy="6.2" rx="2" ry="2.6" fill="${W}"/><ellipse cx="14.6" cy="6.2" rx="2" ry="2.6" fill="${W}"/><ellipse cx="18.6" cy="10.6" rx="2" ry="2.5" fill="${W}"/>`,
    cafe: () => `<path d="M3.6 7h12.8v6a6 6 0 0 1-6 6h-.8a6 6 0 0 1-6-6z" fill="${W}"/>` + line("M16.4 9.2h1.2a2.9 2.9 0 0 1 0 5.8h-1.6", 2.3) + line("M4 21.6h12", 2.2),
    park: () => `<path d="M12 1.8 18.4 10h-2.7l4.5 6.5H3.8L8.3 10H5.6z" fill="${W}"/><rect x="10.5" y="16.5" width="3" height="5.7" rx=".6" fill="${W}"/>`,
    animal: (bg) => line("M8.2 7C7.3 5.3 7.8 3.8 9.2 3M15.8 7c.9-1.7.4-3.2-1-4", 2.1)
      + `<path d="M7.2 8.4 2.2 7.5l1.4 3.9h3.6zM16.8 8.4l5-.9-1.4 3.9h-3.6z" fill="${W}"/><path d="M6.8 7.2h10.4v7.9a5.2 5.2 0 0 1-10.4 0z" fill="${W}"/>`
      + `<circle cx="9.6" cy="10.8" r="1.2" fill="${bg}"/><circle cx="14.4" cy="10.8" r="1.2" fill="${bg}"/><ellipse cx="12" cy="16.4" rx="3.5" ry="2.4" fill="${bg}"/><circle cx="10.7" cy="16.4" r=".8" fill="${W}"/><circle cx="13.3" cy="16.4" r=".8" fill="${W}"/>`,
    shopping: (bg) => `<path d="M4.6 8.6h14.8l-1.3 13H5.9z" fill="${W}"/>` + line("M8.6 11V7.2a3.4 3.4 0 0 1 6.8 0V11", 2.2) + `<circle cx="8.6" cy="11.4" r="1.1" fill="${bg}"/><circle cx="15.4" cy="11.4" r="1.1" fill="${bg}"/>`,
    rest: () => `<text x="12.4" y="19.4" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="20" font-weight="900" fill="${W}">P</text>`,
    other: () => `<circle cx="5.2" cy="12" r="2.5" fill="${W}"/><circle cx="12" cy="12" r="2.5" fill="${W}"/><circle cx="18.8" cy="12" r="2.5" fill="${W}"/>`,
    info: (bg) => `<path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7z" fill="${W}"/><circle cx="12" cy="6.3" r="1.3" fill="${bg}"/><rect x="10.9" y="8.5" width="2.2" height="5.2" rx=".8" fill="${bg}"/>`,
    bed: () => line("M3 6v14M3 15.8h18V20M21 15.8v-3.3a2.4 2.4 0 0 0-2.4-2.4H11v5.7", 2) + `<circle cx="7" cy="12.6" r="2" fill="${W}"/>`,
    car: (bg) => `<path d="M2.4 16.6v-4.2L5 7.5h10.6l4.4 4.4h1a1.5 1.5 0 0 1 1.5 1.5v3.2z" fill="${W}"/><path d="M6.3 9.2h3.8v3H5.1zM11.7 9.2h3.3l2.9 3h-6.2z" fill="${bg}"/>`
      + `<circle cx="7" cy="17" r="2.5" fill="${W}" stroke="${bg}" stroke-width="1.4"/><circle cx="17" cy="17" r="2.5" fill="${W}" stroke="${bg}" stroke-width="1.4"/>`,
    flag: () => line("M5.6 21.6V3", 2.2) + `<path d="M6.6 3.8h12.2l-3 4.2 3 4.2H6.6z" fill="${W}"/>`,
    check: () => line("M5 12.6l4.5 4.5L19 7.5", 3.2),
  };
  const svgIcon = (name, bg = "#000") => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${(SVG[name] || SVG.info)(bg)}</svg>`;
  const circled = (n) => (n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : `(${n})`);
  const shortName = (name, n = 14) => (name.length > n ? name.slice(0, n - 1) + "…" : name);
  const APPROX_NOTE = "位置は地域の目安(市町村などの代表点)です。地図の場所と実際の施設の場所は違います。";
  const narrow = () => window.matchMedia("(max-width: 719px)").matches;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let apiPromise = null;   // Maps JavaScript API の読み込み(1 回だけ)
  let map = null;          // google.maps.Map(1 ページ 1 回だけ作る = Dynamic Maps の課金は 1 回)
  let info = null;
  let layers = [];         // 今描いているマーカー・経路(描き直すときに消す)
  let candMarkers = new Map(); // 候補 id → マーカー
  let clusterer = null;        // MarkerClusterer(密集した候補をまとめる)。読み込めなければ null のまま
  let clusterLib = null;       // 読み込みの Promise
  let routeBounds = null;      // 経路全体の範囲(「ルート全体」ボタンで戻る先)
  let activeMarker = null;     // いま押している印(名前ラベルを出す・強調する)
  let detailFor = null;        // 地図の下の詳細欄に出している候補 id(スマホ)
  const CLUSTER_SRC = "https://unpkg.com/@googlemaps/markerclusterer@2.5.3/dist/index.min.js";
  function loadClusterer() {
    if (clusterLib) return clusterLib;
    clusterLib = new Promise((resolve) => {
      if (window.markerClusterer?.MarkerClusterer) return resolve(true);
      const sc = document.createElement("script"); sc.src = CLUSTER_SRC; sc.async = true;
      sc.onload = () => resolve(Boolean(window.markerClusterer?.MarkerClusterer)); sc.onerror = () => resolve(false);
      document.head.appendChild(sc);
    });
    return clusterLib;
  }
  // 候補のまとまりの印: 濃い丸に白い数字「N件」(番号ピンと形も色も別)。押すとその範囲へ拡大し、地図の下に出すときは、その辺りの候補の一覧も出す(onCluster)
  const clusterHtml = (count) => `<div class="mk-i"><b>${count}</b><small>件</small></div>`;
  const clusterRenderer = { render: ({ count, position }) => {
    const el = document.createElement("div"); el.className = "mk mk-dot mk-cluster";
    el.innerHTML = clusterHtml(count);
    return new google.maps.marker.AdvancedMarkerElement({ position, content: el, zIndex: 2, title: `候補のまとまり ${count}件(押すと拡大)` });
  } };
  let pending = null;      // 最新の表示データ(地図がまだ無いときに取っておく)
  let shown = false;
  let failed = false;
  const picks = new Map(); // 選んだ候補 id → { cand, stayMin }(再描画・絞り込みでは消えない)
  let activeId = null;     // リストで注目中の候補

  const enabled = () => Boolean(CFG.mapEnabled && CFG.mapsApiKey && CFG.mapId && $("map"));
  const note = (text) => { const n = $("map-note"); if (n) n.textContent = text; };
  // 種類の絞り込み: 最初は全部。全部のときに 1 つ押すと「その種類だけ」、そのあとは押すたびに足す・外す。空になったら全部に戻す
  const ALL_CATS = Object.keys(CAT);
  let selCats = new Set(ALL_CATS);
  const filters = () => selCats;
  const allCats = () => selCats.size === ALL_CATS.length;
  function renderChips() {
    const all = allCats();
    document.querySelectorAll("#map-filters button[data-cat]").forEach((b) => {
      const v = b.dataset.cat;
      b.setAttribute("aria-pressed", String(v === "all" ? all : !all && selCats.has(v)));
      b.classList.toggle("is-dim", v !== "all" && !all && !selCats.has(v));
    });
  }
  function toggleCat(v) {
    if (v === "all") selCats = new Set(ALL_CATS);
    else if (allCats()) selCats = new Set([v]);
    else { if (selCats.has(v)) selCats.delete(v); else selCats.add(v); if (!selCats.size) selCats = new Set(ALL_CATS); }
    renderChips();
    if (map && shown && !failed) drawCandidates();
  }
  // 詳細を地図の下に出すか(狭い画面と、大きい表示のとき)。そうでなければ地図の上の吹き出し
  const stage = () => $("map-stage");
  const isFull = () => Boolean(stage()?.classList.contains("is-full"));
  const below = () => narrow() || isFull();
  // 下は、行き先の名前と、その近くの候補の札が切れない分だけ広めに空ける
  const fitPad = () => (narrow() ? { top: 64, right: 30, bottom: 64, left: 30 } : { top: 60, right: 48, bottom: 76, left: 48 });
  const stayChoices = () => pending?.stayChoices || [15, 30, 45, 60, 90, 120, 180, 240];
  const fmtStay = (min) => (min < 60 ? `${min}分` : `${min / 60}時間`.replace(".5時間", "時間30分"));
  const distText = (d) => (d < 1 ? "1km未満" : `約${Math.round(d)}km`);
  // 寄り道の目安(分): 経路からの直線距離を往復し、道のりは直線の 1.3 倍・平均 40km/h とした概算。実際の差は再計算で出す
  const detourMin = (d) => Math.max(2, Math.round(d * 2 * 1.3 / 40 * 60));
  const STALE_TEXT = "条件を変えたか再計算中のため、適用は新しい結果が出てから行えます。";
  let applying = 0;  // 立ち寄りに入れて再計算している途中の件数(終わるまで「まだ選んでいません」と出さない)

  // Google 公式の動的ローダー(https://developers.google.com/maps/documentation/javascript/load-maps-js-api)
  function loadApi() {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      window.gm_authFailure = () => { failed = true; reject(new Error("auth")); $("map").classList.add("hidden"); stage()?.classList.add("hidden"); note("地図の認証に失敗しました(キーの制限か設定の問題)。行程表と候補の一覧はそのまま使えます。"); };
      ((g) => { var h, a, k, p = "The Google Maps JavaScript API", c = "google", l = "importLibrary", q = "__ib__", m = document, b = window; b = b[c] || (b[c] = {}); var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(), u = () => h || (h = new Promise(async (f, n) => { await (a = m.createElement("script")); e.set("libraries", [...r] + ""); for (k in g) e.set(k.replace(/[A-Z]/g, (t) => "_" + t[0].toLowerCase()), g[k]); e.set("callback", c + ".maps." + q); a.src = `https://maps.${c}apis.com/maps/api/js?` + e; d[q] = f; a.onerror = () => h = n(Error(p + " could not load.")); a.nonce = m.querySelector("script[nonce]")?.nonce || ""; m.head.append(a); })); d[l] ? console.warn(p + " only loads once. Ignoring:", g) : d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n)); })({ key: CFG.mapsApiKey, v: "weekly", language: "ja", region: "JP" });
      Promise.all([google.maps.importLibrary("maps"), google.maps.importLibrary("marker")]).then(resolve, reject);
    });
    return apiPromise;
  }

  async function ensureMap() {
    await loadApi();
    if (!map) {
      map = new google.maps.Map($("map"), {
        mapId: CFG.mapId, center: { lat: 36.2, lng: 138.8 }, zoom: 7,
        fullscreenControl: false, mapTypeControl: false, streetViewControl: false, clickableIcons: false,
        zoomControl: true, cameraControl: false,
      });
      info = new google.maps.InfoWindow();
      info.addListener("closeclick", () => setActiveMarker(null));
      // 候補を見て回ったあとでも、ボタン 1 つで経路全体に戻れる
      const fit = document.createElement("button");
      fit.type = "button"; fit.className = "map-fit"; fit.textContent = "ルート全体";
      fit.setAttribute("aria-label", "ルート全体が見える縮尺に戻す");
      fit.addEventListener("click", fitRoute);
      map.controls[google.maps.ControlPosition.LEFT_TOP].push(fit);
      // 画面いっぱいに広げるボタン(Google の全画面ボタンは iPhone に出ないので、ページの中で広げる)
      const big = document.createElement("button");
      big.type = "button"; big.className = "map-fit map-big"; big.id = "map-big"; big.textContent = "大きく見る";
      big.setAttribute("aria-pressed", "false");
      big.addEventListener("click", () => setFull(!isFull()));
      map.controls[google.maps.ControlPosition.RIGHT_TOP].push(big);
      map.addListener("idle", () => setTimeout(updateNameMode, 80));
      // 作った直後の合わせは、地図の準備が終わる前で 1 段広くなることがある。地図の絵が出そろった時点で 1 回だけ合わせ直す
      google.maps.event.addListenerOnce(map, "tilesloaded", () => { mapReady = true; fitRoute(); });
    }
    return map;
  }
  // ルート全体を出すとき、上の余白を FIT_TOP_CLEAR まで広げると、出発地・行き先のピン(高さ 50px)が上のボタン(下端 54px)の下に入らない。
  // ただし広げると縮尺が 1 段落ちて経路が小さくなることがあるので、落ちないときだけ広げる(ベクター地図でも、準備が終わる前の合わせは整数の縮尺になる。12/06 に実測)
  const FIT_TOP_CLEAR = 108;
  let mapReady = false;    // 地図の絵が出そろった(このあとのベクター地図は、小数の縮尺で合わせられる)
  function roomyFit(pad) {
    try {
      if (mapReady && google.maps.RenderingType && map.getRenderingType?.() === google.maps.RenderingType.VECTOR) return true;   // 小数の縮尺で合う(少し小さくなるだけ)
      const pr = map.getProjection(), el = $("map"); if (!pr || !el) return false;
      const a = pr.fromLatLngToPoint(routeBounds.getNorthEast()), b = pr.fromLatLngToPoint(routeBounds.getSouthWest());
      const dx = Math.abs(a.x - b.x) || 1e-9, dy = Math.abs(a.y - b.y) || 1e-9, w = el.clientWidth - pad.left - pad.right;
      const z = (top) => Math.floor(Math.log2(Math.min(w / dx, (el.clientHeight - top - pad.bottom) / dy)));
      return z(FIT_TOP_CLEAR) >= z(pad.top);
    } catch (e) { return false; }
  }
  function fitRoute() {
    if (!(map && routeBounds && !routeBounds.isEmpty())) return;
    const pad = fitPad(); if (roomyFit(pad)) pad.top = FIT_TOP_CLEAR;
    map.fitBounds(routeBounds, pad);
  }
  // 地図を画面いっぱいに広げる・戻す。広げている間は指 1 本で動かせる(ページは動かさない)
  function setFull(on) {
    const st = stage(); if (!st || !map) return;
    const center = map.getCenter();
    st.classList.toggle("is-full", on);
    document.documentElement.classList.toggle("map-lock", on);
    const b = $("map-big"); if (b) { b.textContent = on ? "地図を縮める" : "大きく見る"; b.setAttribute("aria-pressed", String(on)); }
    map.setOptions({ gestureHandling: on ? "greedy" : "auto" });
    requestAnimationFrame(() => { if (center) map.setCenter(center); if (!on) st.scrollIntoView({ block: "nearest" }); });
  }
  // 拡大して候補がばらけ、画面の中の印が少ないときは、種類の札の代わりに名前を出す
  function updateNameMode() {
    const el = $("map"); if (!el || !map) return;
    const b = map.getBounds(); if (!b) return;
    let n = 0;
    for (const m of candMarkers.values()) if (m.map && b.contains(m.position)) n++;
    const far = (map.getZoom() || 0) < 11;
    el.classList.toggle("far", far);
    // 広い範囲を見ているときは出さない(ピンの名前と重なるため)。町の大きさまで寄ってから
    el.classList.toggle("show-names", (map.getZoom() || 0) >= 11 && n > 0 && n <= (narrow() && !isFull() ? 5 : 10));
    declutter();
  }
  // 印の重なりをほどく: 候補の丸・まとまりの丸(下の名前の札・種類の札まで含めた四角)が、主要地点のピン(と名前の札)・地図のボタン・Google のロゴ・ほかの丸に
  // 重なるときは、画面の上で少しずらす。押せることを優先する(押し合いは最大 NUDGE_MAX px、詰まったときの置き直しは最大 NUDGE_FAR px、最後の手だけ +32px。地図が止まるたびに、元の位置から計算し直す)。ピンは正確な位置のまま動かさない。
  // 大きくずらした丸には、元の位置への細い線を出す(.mk-moved。候補の丸は 14px 以上、まとまりの丸は 32px 以上)。
  // NUDGE_FAR を超えてずれる候補の丸は、ずらさずに近くのまとまり(無ければ近くの丸)へ「n件」としてまとめる(.mk-folded / .mk-host。押すと拡大して一覧が出る)。
  // 広い範囲(#map.far)では、自動で入る休憩のピンは小さな丸「休」(.mk-mini)になり、丸と同じようにずらす(押すと元のピンに戻る)
  const NUDGE_MAX = 60, NUDGE_FAR = 88, NUDGE_STEP = 8, NUDGE_GAP = 3, NUDGE_HALF = 21, NUDGE_LINE = 14, NUDGE_LINE_CLUSTER = 32, FOLD_NEAR = 170;
  function declutter() {
    const host = $("map"); if (!host || !map || !host.getClientRects().length) return;
    const mb = host.getBoundingClientRect();
    const shown = (el) => Boolean(el && el.getClientRects().length);
    const near = (r) => r.right > mb.left - 80 && r.left < mb.right + 80 && r.bottom > mb.top - 80 && r.top < mb.bottom + 80;
    const far = host.classList.contains("far");
    const isMini = (el) => far && el.classList.contains("mk-rest") && !el.classList.contains("is-active");
    const clear = (el) => { if (el._nudge) { el.style.translate = ""; el._nudge = null; } el.classList.remove("mk-moved"); };
    // 前回まとめた印を戻す(毎回、元の位置から計算し直す)
    for (const el of host.querySelectorAll(".mk-folded")) el.classList.remove("mk-folded");
    for (const el of host.querySelectorAll(".mk-host")) {
      el.classList.remove("mk-host"); el._fold = null;
      if (el._html != null) { el.innerHTML = el._html; el._html = null; el.classList.remove("mk-cluster"); }
      else if (el._count != null) { const n = el.querySelector(".mk-i b"); if (n) n.textContent = el._count; el._count = null; }
    }
    const obst = [];
    const add = (el, pad) => { if (!shown(el)) return; const r = el.getBoundingClientRect(); if (r.width > 0 && near(r) && r.width < 240) obst.push({ L: r.left - pad, T: r.top - pad, R: r.right + pad, B: r.bottom + pad }); };
    for (const el of host.querySelectorAll(".mk-pin")) {
      if (isMini(el)) continue;
      clear(el);
      const sh = el.querySelector(".mk-shape"); add(shown(sh) ? sh : el, 0); add(el.querySelector(".mk-l"), 0);
    }
    for (const el of host.querySelectorAll(".map-fit, button.gm-control-active, img[alt='Google'], .gm-style-cc")) add(el, 2);
    let mov = [];
    for (const el of host.querySelectorAll(".mk-dot, .mk-pin.mk-rest")) {
      const mini = el.classList.contains("mk-pin");
      if (mini && !isMini(el)) continue;
      const body = el.querySelector(mini ? ".mk-mini" : ".mk-i") || el;
      if (!shown(body)) continue;
      const r = body.getBoundingClientRect(), p = el._nudge || [0, 0], half = mini ? 16 : NUDGE_HALF;
      if (!near(r)) { clear(el); continue; }
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let l = Math.min(r.left - cx, -half), t = Math.min(r.top - cy, -half), rr = Math.max(r.right - cx, half), b = Math.max(r.bottom - cy, half);
      const core = { l, t, r: rr, b };   // 丸だけの四角(札を含めない)
      if (!mini) for (const s of [".mk-l", ".mk-c"]) { const x = el.querySelector(s); if (shown(x)) { const q = x.getBoundingClientRect(); l = Math.min(l, q.left - cx); rr = Math.max(rr, q.right - cx); b = Math.max(b, q.bottom - cy); } }
      const x0 = cx - p[0], y0 = cy - p[1];
      mov.push({ el, x0, y0, x: x0, y: y0, l, t, r: rr, b, core, mini, cluster: el.classList.contains("mk-cluster"), cand: el._cand || null });
    }
    const all = mov;
    const at = (q, x, y) => ({ L: x + q.l, T: y + q.t, R: x + q.r, B: y + q.b });
    const hit = (A, o, g) => A.L < o.R + g && A.R > o.L - g && A.T < o.B + g && A.B > o.T - g;
    // 地図の枠の外へは、元の位置より先には出さない
    const inside = (q, x, y) => x >= Math.min(q.x0, mb.left + NUDGE_HALF + 2) && x <= Math.max(q.x0, mb.right - NUDGE_HALF - 2) && y >= Math.min(q.y0, mb.top + NUDGE_HALF + 2) && y <= Math.max(q.y0, mb.bottom - NUDGE_HALF - 2);
    // A の四角が o の四角に(すき間込みで)重なるとき、いちばん短い向きへ抜けるための移動量を返す
    const exit = (A, o) => {
      const c = [[o.R - A.L + NUDGE_GAP, 1, 0], [A.R - o.L + NUDGE_GAP, -1, 0], [o.B - A.T + NUDGE_GAP, 0, 1], [A.B - o.T + NUDGE_GAP, 0, -1]];
      if (c.some((v) => v[0] <= 0)) return null;
      const s = c.sort((p, q) => p[0] - q[0])[0];
      return [s[1] * s[0], s[2] * s[0]];
    };
    const solve = () => {
      // (1) 押し合い: ピン・ボタンからは丸ごと離れ、丸どうしは半分ずつ離れる。これを繰り返して全体を少しずつほどく
      for (let it = 0; it < 14; it++) {
        let any = false;
        for (const q of mov) for (const o of obst) { const v = exit(at(q, q.x, q.y), o); if (v) { q.x += v[0]; q.y += v[1]; any = true; } }
        for (let i = 0; i < mov.length; i++) for (let j = i + 1; j < mov.length; j++) {
          const p = mov[i], q = mov[j], v = exit(at(p, p.x, p.y), at(q, q.x, q.y)); if (!v) continue;
          p.x += v[0] / 2; p.y += v[1] / 2; q.x -= v[0] / 2; q.y -= v[1] / 2; any = true;
        }
        for (const q of mov) {
          const dx = q.x - q.x0, dy = q.y - q.y0, d = Math.hypot(dx, dy);
          if (d > NUDGE_MAX) { q.x = q.x0 + (dx / d) * NUDGE_MAX; q.y = q.y0 + (dy / d) * NUDGE_MAX; }
          q.x = Math.min(Math.max(q.x, Math.min(q.x0, mb.left + NUDGE_HALF + 2)), Math.max(q.x0, mb.right - NUDGE_HALF - 2));
          q.y = Math.min(Math.max(q.y, Math.min(q.y0, mb.top + NUDGE_HALF + 2)), Math.max(q.y0, mb.bottom - NUDGE_HALF - 2));
        }
        if (!any) break;
      }
      // (2) まだ何かに当たっている印(角で詰まった・押し合いが収まらなかった)だけ、元の位置を中心に輪を広げて、いちばん近い空き場所へ移す。
      // 札まで含めた四角で探す → 無ければ自分は丸だけの四角で → それでも無ければ相手も丸だけの四角で(札は重なってもよい。丸が押せることを優先)
      for (let pass = 0; pass < 2; pass++) for (const q of mov) {
        const others = mov.filter((p) => p !== q), full = others.map((p) => at(p, p.x, p.y));
        const ok = (x, y, self, rest) => { const A = at(self, x, y); return inside(q, x, y) && !obst.some((o) => hit(A, o, NUDGE_GAP - 1)) && !rest.some((o) => hit(A, o, NUDGE_GAP - 1)); };
        if (ok(q.x, q.y, q, full)) continue;
        const cores = others.map((p) => at(p.core, p.x, p.y));
        for (const [self, rest, lim] of [[q, full, NUDGE_FAR], [q.core, full, NUDGE_FAR], [q.core, cores, NUDGE_FAR + 32]]) {
          if (self !== q && ok(q.x, q.y, self, rest)) break;
          let done = false;
          for (let rad = 0; !done && rad <= lim; rad += NUDGE_STEP) {
            for (let k = 0; k < (rad ? 16 : 1) && !done; k++) {
              const ang = (k / 16) * 2 * Math.PI + (rad / NUDGE_STEP) * 0.2, x = q.x0 + rad * Math.cos(ang), y = q.y0 + rad * Math.sin(ang);
              if (ok(x, y, self, rest)) { q.x = x; q.y = y; done = true; }
            }
          }
          if (done) break;
        }
      }
    };
    solve();
    // (3) NUDGE_FAR を超えてずれた候補の丸は、ずらさずに近くのまとまり(無ければ近くの丸)へまとめて、残りを置き直す。選んだ候補・押して開いている候補はまとめない
    const plain = (q) => q.cand && !q.fold && !q.el.classList.contains("mk-picked") && !q.el.classList.contains("is-active");
    for (let round = 0; round < 2; round++) {
      const out = mov.filter((q) => plain(q) && Math.hypot(q.x - q.x0, q.y - q.y0) > NUDGE_FAR + 0.5);
      let n = 0;
      for (const q of out) {
        let best = null;
        for (const p of mov) {
          if (p === q || p.folded || p.mini || !(p.cluster || plain(p) || (p.cand && p.fold))) continue;
          const d = Math.hypot(p.x0 - q.x0, p.y0 - q.y0) - (p.cluster ? 24 : 0);   // まとまりを少し優先
          if (d <= FOLD_NEAR && (!best || d < best.d)) best = { p, d };
        }
        if (!best) continue;
        q.folded = true; (best.p.fold = best.p.fold || []).push(q); n++;
      }
      if (!n) break;
      mov = mov.filter((q) => !q.folded);
      for (const q of mov) { q.x = q.x0; q.y = q.y0; }
      solve();
    }
    for (const a of all) {
      if (a.folded) { a.el.classList.add("mk-folded"); clear(a.el); continue; }
      if (a.fold) {
        const cs = a.fold.map((f) => f.cand);
        a.el._fold = cs; a.el.classList.add("mk-host");
        if (a.cluster) { const n = a.el.querySelector(".mk-i b"); if (n) { a.el._count = n.textContent; n.textContent = String((Number(n.textContent) || 0) + cs.length); } }
        else { a.el._html = a.el.innerHTML; a.el.innerHTML = clusterHtml(1 + cs.length); a.el.classList.add("mk-cluster"); }
      }
      const dx = Math.round(a.x - a.x0), dy = Math.round(a.y - a.y0), p = a.el._nudge || [0, 0];
      const on = Boolean(dx || dy), len = Math.round(Math.hypot(dx, dy));
      if (dx !== p[0] || dy !== p[1]) { a.el.style.translate = on ? `${dx}px ${dy}px` : ""; a.el._nudge = on ? [dx, dy] : null; }
      const line = len >= (a.el.classList.contains("mk-cluster") ? NUDGE_LINE_CLUSTER : NUDGE_LINE);
      a.el.classList.toggle("mk-moved", line);
      if (line) { a.el.style.setProperty("--nl", `${len}px`); a.el.style.setProperty("--na", `${Math.atan2(-dy, -dx).toFixed(3)}rad`); a.el.style.setProperty("--nx", `${-dx}px`); a.el.style.setProperty("--ny", `${-dy}px`); }
    }
  }

  function clearLayers() {
    for (const l of layers) { if (l instanceof google.maps.marker.AdvancedMarkerElement) l.map = null; else l.setMap(null); }
    layers = [];
    candMarkers = new Map();
    activeMarker = null;
  }

  // 経路に入っている地点のピン(しずく形)。中は絵柄、立ち寄りは白い丸に番号(①②③)。位置が地域の目安なら点線の縁と「目安」の札
  function pinHtml({ color, icon, num, approx }) {
    return `<svg class="mk-shape" viewBox="0 0 32 42" aria-hidden="true" focusable="false"><path d="M16 1.6C8 1.6 1.6 7.9 1.6 15.8 1.6 26.4 16 40.4 16 40.4S30.4 26.4 30.4 15.8C30.4 7.9 24 1.6 16 1.6z" fill="${color}" stroke="#fff" stroke-width="2.6"${approx ? ' stroke-dasharray="4 2.6"' : ""}/></svg>`
      + `<span class="mk-g">${num ? `<span class="mk-no" style="color:${color}">${num}</span>` : svgIcon(icon, color)}</span>`
      + (approx ? '<span class="mk-tag">目安</span>' : "");
  }
  // 候補の丸形の印(種類の絵柄)。選んだ候補(まだ経路に入っていない)は黒い縁とチェックの札
  function dotHtml({ cat, picked, tag = true }) {
    return `<span class="mk-i" style="background:${cat.color}">${svgIcon(cat.icon, cat.color)}</span>` + (picked ? `<span class="mk-chk">${svgIcon("check")}</span>` : "")
      + (tag ? `<span class="mk-c">${esc(cat.tag)}</span>` : "");
  }
  function markEl(cls, html, label) {
    const wrap = document.createElement("div");
    wrap.className = "mk " + cls;
    const sp = cls.includes("mk-pin") && label ? label.indexOf(" ") : -1;
    wrap.innerHTML = html + (!label ? "" : sp > 0
      ? `<span class="mk-l">${esc(label.slice(0, sp))}<span class="mk-ln">${esc(label.slice(sp))}</span></span>`
      : `<span class="mk-l">${esc(label)}</span>`);
    return wrap;
  }

  // title は読み上げ名・ホバーの名前。押すと詳細(PC は吹き出し、スマホは地図の下の詳細欄)
  function marker(p, { title, zIndex = 1, el, noMap, onPick }) {
    const m = new google.maps.marker.AdvancedMarkerElement({ map: noMap ? null : map, position: { lat: Number(p.lat), lng: Number(p.lon) }, title, content: el, zIndex, gmpClickable: true });
    m._z = zIndex;
    if (onPick) m.addEventListener("gmp-click", () => onPick(m));
    layers.push(m);
    return m;
  }

  // 押した印を強調し、その印の名前ラベルだけを出す(スマホは常時ラベルを出さない)
  function setActiveMarker(m) {
    if (activeMarker && activeMarker !== m) { activeMarker.content?.classList.remove("is-active"); activeMarker.zIndex = activeMarker._z; }
    activeMarker = m;
    if (m) { m.content?.classList.add("is-active"); m.zIndex = 20; }
  }

  function openInfo(m, html, content, name) {
    setActiveMarker(m);
    if (below()) { showDetail(content || Object.assign(document.createElement("div"), { className: "gm-pop", innerHTML: html })); return; }
    info.setOptions({ ariaLabel: name || "" });
    if (content) info.setContent(content);
    else info.setContent(`<div class="gm-pop">${html}</div>`);
    info.open({ anchor: m, map });
  }

  // スマホ: 押した印の名前・種類・寄り道時間・選ぶ操作を、地図をふさがないよう地図の下に大きく出す
  function showDetail(node, candId = null) {
    const box = $("map-detail"); if (!box) return;
    detailFor = candId;
    box.replaceChildren(node);
    const close = document.createElement("button");
    close.type = "button"; close.className = "sub md-close"; close.textContent = "閉じる";
    close.addEventListener("click", hideDetail);
    box.appendChild(close);
    const fresh = box.classList.contains("hidden");
    box.classList.remove("hidden");
    if (fresh && !reduced()) box.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
    const r = box.getBoundingClientRect();
    if (r.bottom > window.innerHeight) box.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  }
  function hideDetail() {
    const box = $("map-detail"); if (!box) return;
    box.classList.add("hidden"); box.replaceChildren(); detailFor = null;
    setActiveMarker(null);
  }

  // 経路の線: 白い縁取りを下に敷いて、道路や地名の上でも追えるようにする
  function polyline(points, color, dashed) {
    const path = points.map(([lat, lon]) => ({ lat, lng: lon }));
    layers.push(new google.maps.Polyline({ path, strokeColor: "#ffffff", strokeOpacity: dashed ? 0.8 : 0.95, strokeWeight: dashed ? 8 : 10, zIndex: dashed ? 1 : 0, map, clickable: false }));
    const opts = dashed
      ? { path, strokeOpacity: 0, zIndex: 3, icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: color, strokeWeight: 4, scale: 3.5 }, offset: "0", repeat: "15px" }] }
      : { path, strokeColor: color, strokeOpacity: 1, strokeWeight: 5, zIndex: 2 };
    const pl = new google.maps.Polyline({ ...opts, map, clickable: false });
    layers.push(pl);
    return pl;
  }

  // ---- 候補(段階3)

  const restKind = (c) => (c.cat === "rest" && c.kind ? `(${c.kind})` : "");
  function candBadges(c) {
    const cat = CAT[c.cat] || CAT.other;
    return [`<span class="badge"><span class="mk-i mk-inline" style="background:${cat.color}">${svgIcon(cat.icon, cat.color)}</span>${esc(cat.label)}${esc(restKind(c))}</span>`, c.dogRun ? '<span class="badge b-run">ドッグラン</span>' : "", c.cert ? '<span class="badge">証明書</span>' : ""].join("");
  }

  // 候補の詳細(DOM で作ってボタンに処理を付ける)。PC は吹き出し、スマホは地図の下の詳細欄に出す
  function candPopup(c) {
    const picked = picks.has(c.id);
    const wrap = document.createElement("div");
    wrap.className = "gm-pop";
    wrap.innerHTML = `<b class="gm-name">${esc(c.name)}</b>${picked ? '<span class="gm-state">選択中</span>' : ""}<br>${candBadges(c)}
      <p class="gm-detour">寄り道の目安 <b>+${detourMin(c.distance)}分</b>(移動だけの概算)・ルートから直線${esc(distText(c.distance))}</p>
      <div class="gm-act"><label>滞在 <select class="gm-stay">${stayChoices().map((m) => `<option value="${m}"${m === (picks.get(c.id)?.stayMin || 60) ? " selected" : ""}>${fmtStay(m)}</option>`).join("")}</select></label>
      <button type="button" class="gm-btn gm-pick${picked ? " gm-off" : ""}">${picked ? "候補から外す" : "立ち寄り候補に入れる"}</button></div>
      ${picked ? `<div class="gm-next"><p><b>立ち寄り候補に入れました(いま ${picks.size}件)。</b>まだ行程には入っていません。</p><button type="button" class="gm-btn gm-apply">立ち寄りに入れて再計算</button><span class="gm-note">続けてほかの印も選べます(最大${pending?.maxWaypoints || 3}か所)。</span></div>` : ""}
      ${c.url ? `<a class="gm-link" href="${esc(c.url)}" target="_blank" rel="noopener">施設情報を開く</a>` : ""}
      <span class="gm-note">${esc(c.area || "")}${c.theme ? "<br>" + esc(c.theme) : ""}${c.checkedAt ? `<br>掲載情報の確認日 ${esc(c.checkedAt)}` : ""}</span>`;
    wrap.querySelector(".gm-pick").addEventListener("click", () => {
      if (picks.has(c.id)) unpick(c.id); else pick(c, Number(wrap.querySelector(".gm-stay").value));
      if (below()) { const m = candMarkers.get(c.id); if (m) setActiveMarker(m); showDetail(candPopup(c), c.id); ($("map-detail")?.querySelector(".gm-apply") || $("map-detail")?.querySelector(".gm-pick"))?.focus(); }
      else { const m = candMarkers.get(c.id); if (m && picks.has(c.id)) openInfo(m, null, candPopup(c), c.name); else { info.close(); setActiveMarker(null); } }
    });
    // 入れた直後に、同じ枠の中から行程へ反映できる(地図の下の「立ち寄りに入れて再計算」と同じ働き)
    wrap.querySelector(".gm-apply")?.addEventListener("click", () => {
      const ap = $("map-apply"); if (!ap || ap.disabled) { const pn = $("map-pick-note"); if (pn && !pn.textContent) pn.textContent = STALE_TEXT; return; }
      if (isFull()) setFull(false);
      if (info) info.close();
      ap.click();
      { const me = wrap.querySelector(".gm-apply"); if (me) { me.textContent = "時刻を計算中…"; me.setAttribute("aria-busy", "true"); } }
      $("map-pick-note")?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    });
    wrap.querySelector(".gm-stay").addEventListener("change", (ev) => { const p = picks.get(c.id); if (p) { p.stayMin = Number(ev.target.value); renderPicks(); } });
    return wrap;
  }

  // 行程に入っている地点(休憩・立ち寄りのピン)と同じ場所の候補は、丸を出さない(同じ場所が 2 つに見えるため。休憩のピンの詳細に候補の情報を出す)
  const sameName = (s) => String(s || "").replace(/[\s\u3000()\uFF08\uFF09]/g, "");
  function samePlace(c, p) {
    const dy = (Number(c.lat) - Number(p.lat)) * 111320, dx = (Number(c.lon) - Number(p.lon)) * 111320 * Math.cos(Number(p.lat) * Math.PI / 180), d = Math.hypot(dx, dy);
    if (d <= 80) return true;
    const a = sameName(c.name), b = sameName(p.name);   // 上り・下りは名前が違うので別の場所のまま
    return d <= 400 && a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a));
  }
  const pinnedPlaces = (d) => (d ? [...(d.rests || []), ...(d.returnRests || []), ...(d.waypoints || []), ...(d.returnWaypoints || [])] : []);
  const candTitle = (c, picked) => `候補・${(CAT[c.cat] || CAT.other).label}${restKind(c)}: ${c.name}${picked ? "(選択中・まだ経路に入っていません)" : ""}`;
  function candMarker(c) {
    const cat = CAT[c.cat] || CAT.other;
    const picked = picks.has(c.id);
    const m = marker(c, { title: candTitle(c, picked), zIndex: picked ? 3 : 1, noMap: Boolean(clusterer) && !picked,
      el: markEl("mk-dot" + (picked ? " mk-picked" : ""), dotHtml({ cat, picked }), picked ? `✓ ${c.name}` : c.name),
      onPick: (mk) => { const f = mk.content?._fold; if (f && f.length) { openFold(c, f); return; } setActive(c.id, false); openCand(mk, c); } });
    m._cand = c; m.content._cand = c;
    candMarkers.set(c.id, m);
    return m;
  }
  function openCand(m, c) {
    setActiveMarker(m);
    // 地図の下に出すときは、押した印を地図の中央へ寄せる(端で名前が切れないように)
    if (below()) { showDetail(candPopup(c), c.id); requestAnimationFrame(() => { if (map && m.position) map.panTo(m.position); }); }
    else openInfo(m, null, candPopup(c), c.name);
  }
  // まとまりを押したとき: その範囲へ拡大する。地図の下に出すときは、その辺りの候補を名前の一覧でも出す(名前から選べる)。
  // 重なりをほどくときにまとめた候補(_fold)も、範囲と一覧に入れる
  function candList(cs) {
    setActiveMarker(null);
    const MAX = 8;
    const wrap = document.createElement("div"); wrap.className = "gm-pop";
    wrap.innerHTML = `<b class="gm-name">この辺りの候補 ${cs.length}件</b><ul class="cl-list">` + cs.slice(0, MAX).map((c) => {
      const cat = CAT[c.cat] || CAT.other;
      return `<li><button type="button" class="cl-item" data-id="${esc(c.id)}"><span class="mk-i mk-inline" style="background:${cat.color}">${svgIcon(cat.icon, cat.color)}</span><span class="cl-t"><b>${esc(c.name)}</b><small>${esc(cat.label)}${esc(restKind(c))}・寄り道 +${detourMin(c.distance)}分</small></span></button></li>`;
    }).join("") + "</ul>" + (cs.length > MAX ? `<span class="gm-note">ほか ${cs.length - MAX}件は、地図を拡大すると印で出ます。</span>` : "");
    wrap.querySelectorAll(".cl-item").forEach((b) => b.addEventListener("click", () => { const c = cs.find((x) => x.id === b.dataset.id); if (c) focusCand(c); }));
    showDetail(wrap);
  }
  const byAlong = (a, b) => a.along - b.along;
  function onCluster(ev, cluster, m) {
    const extra = cluster.marker?.content?._fold || [];
    let b = cluster.bounds;
    if (extra.length) { b = new google.maps.LatLngBounds(); if (cluster.bounds) b.union(cluster.bounds); for (const c of extra) b.extend({ lat: Number(c.lat), lng: Number(c.lon) }); }
    if (b) m.fitBounds(b, fitPad());
    if (!below()) return;
    const cs = [...(cluster.markers || []).map((mk) => mk._cand).filter(Boolean), ...extra].sort(byAlong);
    if (cs.length) candList(cs);
  }
  // 「n件」をまとめた候補の丸を押したとき: まとまりと同じ(拡大して、地図の下なら一覧も)。寄りすぎないよう縮尺は 16 まで
  function openFold(c, extra) {
    const b = new google.maps.LatLngBounds();
    for (const x of [c, ...extra]) b.extend({ lat: Number(x.lat), lng: Number(x.lon) });
    map.fitBounds(b, fitPad());
    google.maps.event.addListenerOnce(map, "idle", () => { if ((map.getZoom() || 0) > 16) map.setZoom(16); });
    if (below()) candList([c, ...extra].sort(byAlong));
  }
  function focusCand(c) {
    const m = candMarkers.get(c.id); if (!m || !map) return;
    if (map.getZoom() < 14) map.setZoom(14);
    map.panTo(m.position);
    openCand(m, c);
  }

  function drawCandidates() {
    for (const m of candMarkers.values()) { m.map = null; layers = layers.filter((l) => l !== m); }
    if (clusterer) clusterer.clearMarkers(true);
    candMarkers = new Map();
    const pins = pinnedPlaces(pending);
    const cands = (pending?.candidates || []).filter((c) => picks.has(c.id) || !pins.some((p) => samePlace(c, p)));
    const f = filters();
    let shownCount = 0;
    const counts = {};
    const clustered = [];
    for (const c of cands) {
      counts[c.cat] = (counts[c.cat] || 0) + 1;
      if (!f.has(c.cat) && !picks.has(c.id)) continue;  // 絞り込みで隠しても、選択済みは残す
      const m = candMarker(c); shownCount++;
      if (clusterer && !picks.has(c.id)) clustered.push(m);  // 選択済みはまとめず常に見える
      if (c.id === detailFor) setActiveMarker(m);
    }
    if (clusterer) { if (clustered.length) clusterer.addMarkers(clustered); else clusterer.render(); }
    const cn = $("map-cand-note");
    if (cn) {
      cn.classList.toggle("hidden", !cands.length && !pending);
      cn.textContent = cands.length
        ? (shownCount === cands.length
          ? `候補 ${cands.length}件を表示(ルートから直線${pending.candidateKm || 8}km以内)`
          : `候補 ${cands.length}件のうち ${shownCount}件を表示`)
        : "ルートから近い候補が見つかりませんでした(位置が施設まで分かる場所だけを出しています)。";
    }
    // チップに種類ごとの件数を出す。0 件の種類は並べない
    document.querySelectorAll("#map-filters button[data-cat]").forEach((b) => {
      const v = b.dataset.cat; if (v === "all") return;
      const n = counts[v] || 0, sp = b.querySelector(".chip-n");
      if (sp) sp.textContent = n ? String(n) : "";
      b.classList.toggle("hidden", !n);
    });
    setTimeout(updateNameMode, 80);
  }

  function pick(c, stayMin) {
    picks.set(c.id, { cand: c, stayMin: stayMin || 60 });
    activeId = c.id;
    refreshAfterPick();
  }
  function unpick(id) { picks.delete(id); if (activeId === id) activeId = null; refreshAfterPick(); }
  function refreshAfterPick() {
    if (map && !failed && shown) drawCandidates();
    renderPicks();
    document.dispatchEvent(new CustomEvent("routemap:picks"));
  }

  function setActive(id, pan) {
    activeId = id;
    document.querySelectorAll("#map-picks li").forEach((li) => li.classList.toggle("active", li.dataset.id === id));
    const m = candMarkers.get(id);
    if (pan && m && map) { map.panTo(m.position); if (map.getZoom() < 11) map.setZoom(11); openCand(m, picks.get(id)?.cand); }
  }

  // 選択済みリスト(複数)。行をタップで地図へ、滞在時間の変更、削除。立ち寄りに入れる順は経路に沿った順(planner.js が並べ替える)
  function renderPicks() {
    const wrap = $("map-picks-wrap"), list = $("map-picks");
    if (!wrap || !list) return;
    const items = [...picks.values()].sort((a, b) => a.cand.along - b.cand.along);
    wrap.classList.toggle("hidden", !items.length && !pending?.candidates?.length);
    const inPlan = (pending?.waypoints || []).length;
    $("map-picks-count").textContent = items.length ? `${items.length}件選択中(まだ行程に入っていません)`
      : applying ? `${applying}か所を行程に入れています(計算中…)`
      : inPlan ? `行程に立ち寄りが${inPlan}か所入っています(地図の番号のピン)`
      : "まだ選んでいません";
    $("map-apply").disabled = !items.length;
    $("map-apply").parentElement.classList.toggle("hidden", !items.length);
    const max = pending?.maxWaypoints || 3;
    list.innerHTML = items.map(({ cand: c, stayMin }, i) => `<li data-id="${esc(c.id)}"${c.id === activeId ? ' class="active"' : ""}>
      <span class="pk-chk" title="選択中">${svgIcon("check")}</span>
      <span class="pk-name"><b>${esc(c.name)}</b> ${candBadges(c)}<br><span class="note">${esc(c.area || "")}・ルートから${esc(distText(c.distance))}・寄り道の目安 +${detourMin(c.distance)}分${i >= max ? `・${max}か所の上限を超えるため立ち寄りには入りません` : ""}</span></span>
      <select class="pk-stay" aria-label="滞在時間">${stayChoices().map((m) => `<option value="${m}"${m === stayMin ? " selected" : ""}>滞在 ${fmtStay(m)}</option>`).join("")}</select>
      ${c.url ? `<a class="pk-link" href="${esc(c.url)}" target="_blank" rel="noopener">詳細</a>` : ""}
      <button type="button" class="sub pk-del" aria-label="${esc(c.name)} を候補から外す">外す</button></li>`).join("");
    list.querySelectorAll("li").forEach((li) => {
      const id = li.dataset.id;
      li.querySelector(".pk-name").addEventListener("click", () => { if (!shown) show(); setActive(id, true); });
      li.querySelector(".pk-stay").addEventListener("change", (ev) => { picks.get(id).stayMin = Number(ev.target.value); });
      li.querySelector(".pk-del").addEventListener("click", () => unpick(id));
    });
  }

  function applyPicks() {
    if (!pending?.onApply || !picks.size) return;
    const items = [...picks.values()].map(({ cand, stayMin }) => ({ label: cand.label, name: cand.name, stayMin, along: cand.along, id: cand.id }));
    const r = pending.onApply(items) || { used: [], over: [] };
    for (const u of r.used) { const hit = items.find((x) => x.label === u.label); if (hit) picks.delete(hit.id); }
    const pn = $("map-pick-note");
    applying = r.used.length; setTimeout(() => { if (applying) { applying = 0; renderPicks(); } }, 60000);
    if (pn) pn.textContent = `${r.used.length}か所を行程に入れて、時刻を計算し直しています…` + (r.over.length ? `${r.over.map((x) => x.name).join("・")} は立ち寄り${pending.maxWaypoints || 3}か所の上限で入れていません。着いてから回る場所は、一覧の「着いてから行く場所」で選べます。` : "");
    renderPicks();
    document.dispatchEvent(new CustomEvent("routemap:picks"));
  }

  // data: { origin, destination, waypoints, rests, legs:[{points, back}], returnWaypoints, returnRests, candidates, onApply, maxWaypoints, stayChoices, summary }
  // destination・waypoints・returnWaypoints の approx が true なら、位置は市町村などの代表点(座標は補わず、印と詳細に注意を出す)
  function draw(data) {
    clearLayers();
    hideDetail();
    if (!data) return;
    const bounds = new google.maps.LatLngBounds();
    const extend = (p) => bounds.extend({ lat: Number(p.lat), lng: Number(p.lon) });
    for (const leg of data.legs || []) {
      if (!leg.points || leg.points.length < 2) continue;
      polyline(leg.points, leg.back ? COLOR.back : COLOR.go, Boolean(leg.back));
      for (const pt of leg.points) bounds.extend({ lat: pt[0], lng: pt[1] });
    }
    const link = (url, label) => (url ? `<br><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>` : "");
    const approxHtml = (p) => (p.approx ? `<br><span class="gm-approx">${esc(APPROX_NOTE)}</span>` : "");
    const approxTitle = (p) => (p.approx ? "(位置は地域の目安)" : "");
    // 主要地点: 種類の名前・名前・詳細を 1 か所で組み立てる
    const place = (p, { kind, color, icon, num, z, big, label, body, rest }) => {
      const title = `${kind}: ${p.name}${approxTitle(p)}`;
      const twin = rest ? (data.candidates || []).find((c) => samePlace(c, p)) : null;   // 同じ場所の候補(丸は出さない)の情報を、ここに出す
      const more = twin ? `<br>${candBadges(twin)}${link(twin.url, "施設情報を開く")}${twin.checkedAt ? `<br><span class="gm-note">掲載情報の確認日 ${esc(twin.checkedAt)}</span>` : ""}` : "";
      const html = `<b class="gm-name">${esc(p.name)}</b><br><span class="gm-kind">${body}</span>${more}${approxHtml(p)}`;
      const mini = rest ? `<span class="mk-mini" style="background:${color}" aria-hidden="true">休</span>` : "";
      marker(p, { title, zIndex: z, el: markEl("mk-pin" + (big ? " mk-big" : "") + (rest ? " mk-rest" : ""), pinHtml({ color, icon, num, approx: p.approx }) + mini, label), onPick: (m) => openInfo(m, html, null, title) });
      extend(p);
    };
    (data.rests || []).forEach((r) => place(r, { kind: "行きの休憩", color: COLOR.rest, icon: "rest", z: 5, rest: true, label: `休憩 ${shortName(r.name)}`, body: `行きの休憩・${esc(r.kind || "")}${esc(r.note || "")}` }));
    (data.returnRests || []).forEach((r) => place(r, { kind: "帰りの休憩", color: COLOR.back, icon: "rest", z: 5, rest: true, label: `帰り休憩 ${shortName(r.name)}`, body: `帰りの休憩・${esc(r.kind || "")}${esc(r.note || "")}` }));
    (data.waypoints || []).forEach((w, i) => place(w, { kind: `行きの立ち寄り${circled(i + 1)}`, color: COLOR.via, num: i + 1, z: 7, label: `立ち寄り${circled(i + 1)} ${shortName(w.name)}`,
      body: `行きの立ち寄り${circled(i + 1)}${w.kind ? "・" + esc(w.kind) : ""}${w.stayMin ? `・滞在${esc(w.stayMin)}分` : ""}${link(w.url, "施設情報を開く")}` }));
    (data.returnWaypoints || []).forEach((w, i) => place(w, { kind: `帰りの立ち寄り${circled(i + 1)}`, color: COLOR.back, num: i + 1, z: 7, label: `帰り${circled(i + 1)} ${shortName(w.name)}`,
      body: `帰りの立ち寄り${circled(i + 1)}${w.kind ? "・" + esc(w.kind) : ""}${w.stayMin ? `・滞在${esc(w.stayMin)}分` : ""}${link(w.url, "施設情報を開く")}` }));
    if (data.origin) place(data.origin, { kind: "出発地", color: COLOR.origin, icon: "car", z: 6, big: true, label: `出発 ${shortName(data.origin.name)}`, body: "出発地" });
    if (data.destination) {
      const d = data.destination, inn = d.kind === "宿";
      place(d, { kind: `行き先${inn ? "(宿泊先)" : ""}`, color: COLOR.dest, icon: "flag", z: 6, big: true, label: `行き先 ${shortName(d.name)}`,
        body: `行き先${inn ? `<span class="gm-inn"><span class="mk-i mk-inline" style="background:${COLOR.dest}">${svgIcon("bed", COLOR.dest)}</span>宿泊先</span>` : d.kind ? "・" + esc(d.kind) : ""}${link(d.url, "条件を見る")}` });
    }
    routeBounds = bounds;
    fitRoute();
    drawCandidates();
    redrawIfHidden();
  }
  // 描いた直後に区画が閉じられると(再計算の完了時。planner.js が、地図を描いたのと同じ処理の中で区画を閉じる)、印は地図が 1 度も描かないうちに大きさ 0 になり、
  // 開き直しても地図の真ん中に重なったまま残る(縮尺を変えるまで直らない。2026-12-12 に 375px と 1280px で再現)。描いたあと、画面が 2 回描かれるまでに隠れていたら、開いたときに描き直す
  function redrawIfHidden() {
    requestAnimationFrame(() => requestAnimationFrame(() => { if (shown && map && !failed && !visible()) dirty = true; }));
  }

  // 地図の見方: 地図と同じ作り方で印を描く(ずれないように)
  function renderKey() {
    const body = $("map-key-body"); if (!body) return;
    const pin = (o) => `<span class="mk mk-pin mk-key">${pinHtml(o)}</span>`;
    const dot = (o) => `<span class="mk mk-dot mk-key${o.picked ? " mk-picked" : ""}">${dotHtml(o)}</span>`;
    const row = (icon, text) => `<li>${icon}<span>${text}</span></li>`;
    body.innerHTML = `<p class="key-h">経路に入っている地点(しずく形のピン)</p><ul>`
      + row(pin({ color: COLOR.origin, icon: "car" }), "<b>出発地</b>(車)")
      + row(pin({ color: COLOR.dest, icon: "flag" }), `<b>行き先</b>(旗)。宿は詳細に<span class="mk-i mk-inline key-bed" style="background:${COLOR.dest}">${svgIcon("bed", COLOR.dest)}</span>`)
      + row(pin({ color: COLOR.via, num: 1 }), "<b>行きの立ち寄り</b> ①②③(回る順)")
      + row(pin({ color: COLOR.rest, icon: "rest" }), "<b>行きの休憩</b>(SA・PA・道の駅)")
      + row(pin({ color: COLOR.back, num: 1 }), "<b>帰りの立ち寄り</b>(青)")
      + row(pin({ color: COLOR.back, icon: "rest" }), "<b>帰りの休憩</b>(青)")
      + row(`<span class="mk-mini mk-key" style="background:${COLOR.rest}">休</span>`, "<b>広い範囲のときの休憩</b>(小さな丸。押すと名前。拡大するとピンに戻る)")
      + `<li class="key-approx">${pin({ color: COLOR.via, num: 1, approx: true })}<span><b>位置は地域の目安</b>(点線の縁と「目安」の札)</span></li>`
      + `</ul><p class="key-h">経路の線と立ち寄りの候補(丸形)</p><ul>`
      + row('<i class="lg-line"></i>', "<b>行きの経路</b>(実線)")
      + row('<i class="lg-line lg-back"></i>', "<b>帰りの経路</b>(青の点線)")
      + row(dot({ cat: CAT.run, tag: false }), "<b>候補</b>(色付きの丸。下の札は種類)")
      + row(dot({ cat: CAT.run, picked: true, tag: false }), "<b>選んだ候補</b>(チェック付き・まだ行程の外)")
      + row(`<span class="mk mk-dot mk-cluster mk-key">${clusterHtml(19)}</span>`, "<b>候補のまとまり</b>(数字は件数。押すと拡大)。線が付いた丸は、重ならないよう少しずらした印(線の先が本当の位置)")
      + `</ul><p class="key-h">候補の種類(地図の上のチップと同じ色・絵)</p><ul>`
      + Object.values(CAT).map((cat) => row(dot({ cat, tag: false }), `<b>${esc(cat.label)}</b>(札は「${esc(cat.tag)}」)`)).join("")
      + `</ul><p class="key-foot">選んだ候補は「立ち寄りに入れて再計算」で番号のピン(①②③)に変わります。帰りの線と印は、帰りの時間を計算した後に出ます。</p>`;
  }
  // 種類のチップに、地図と同じ絵柄を入れる
  function renderChipIcons() {
    document.querySelectorAll("#map-filters button[data-cat]").forEach((b) => {
      const cat = CAT[b.dataset.cat]; const span = b.querySelector(".mk-i");
      if (cat && span) { span.style.background = cat.color; span.innerHTML = svgIcon(cat.icon, cat.color); }
    });
  }

  let dirty = false;  // 閉じている間に中身が変わった(開いたときに描き直す)
  const visible = () => { const el = $("map"); return Boolean(el && el.getClientRects().length); };
  async function show() {
    if (shown || failed) return;
    shown = true;
    stage()?.classList.remove("hidden");
    $("map").classList.remove("hidden");
    $("map-show")?.classList.add("hidden");
    $("map-filters")?.classList.remove("hidden");
    $("map-key")?.classList.remove("hidden");
    note("地図を読み込んでいます…");
    try {
      await ensureMap();
      if (await loadClusterer()) {
        try {
          // スマホは画面が狭いので、まとめる範囲を広げて印の重なりを減らす
          // まとめる範囲は、丸(幅 44px)どうしが重ならない広さにする(この数字は画面上でおよそ半分の px。小数の縮尺ではさらに 2〜3 割詰まる)。残った重なりは declutter がほどく
          const algorithm = window.markerClusterer.SuperClusterAlgorithm ? new markerClusterer.SuperClusterAlgorithm({ radius: narrow() ? 96 : 90, maxZoom: 13 }) : undefined;
          clusterer = new markerClusterer.MarkerClusterer({ map, markers: [], renderer: clusterRenderer, onClusterClick: onCluster, ...(algorithm ? { algorithm } : {}) });
          google.maps.event.addListener(clusterer, "clusteringend", () => setTimeout(updateNameMode, 0));
        } catch (e) { clusterer = null; }
      }
      if (visible()) draw(pending); else dirty = true;
      note(pending?.summary || "");
    } catch (e) {
      failed = true;
      $("map").classList.add("hidden"); stage()?.classList.add("hidden");
      if (!/auth/.test(String(e && e.message))) note("地図を読み込めませんでした。行程表と候補の一覧はそのまま使えます。");
    }
  }

  window.RouteMap = {
    // planner.js から、プランを描き直すたびに呼ぶ(通信なし)
    render(data) {
      pending = data;
      if (!enabled()) return;
      // 候補から消えた選択(立ち寄りに入れた・経路が変わった)は外す
      const ids = new Set((data?.candidates || []).map((c) => c.id));
      for (const id of [...picks.keys()]) if (!ids.has(id)) picks.delete(id);
      $("map-card").classList.remove("hidden");
      // 地図の区画が閉じている間は描かない(大きさ 0 だと表示範囲が合わない)。開いたときに opened() が描く
      if (shown && map && !failed) { if (visible()) draw(data); else dirty = true; note(data?.summary || ""); }
      else if (!shown) note(data?.summary || "");
      renderPicks();
    },
    hide() { pending = null; if (isFull()) setFull(false); $("map-card")?.classList.add("hidden"); if (map && !failed) { clearLayers(); hideDetail(); if (clusterer) clusterer.clearMarkers(); if (info) info.close(); } },
    // 前回の結果を表示中(条件変更・再計算中)は、候補の適用ボタンを止める。新しい結果が出たら注意を消す
    setStale(on) {
      const b = $("map-apply"); if (b) b.disabled = on || !picks.size;
      const n = $("map-pick-note"); if (!n) return;
      if (on) { if (!applying) n.textContent = STALE_TEXT; }
      else if (applying) { n.textContent = `${applying}か所を行きの行程に入れました。下の行程表に反映しています。`; applying = 0; }
      else if (n.textContent === STALE_TEXT) n.textContent = "";
    },
    // 立ち寄りの区画を開いたとき(planner.js から)。初回は地図を読み込み、閉じている間に変わっていれば描き直す
    opened() { if (failed) return; if (!shown) { show(); return; } if (dirty && map) { dirty = false; draw(pending); } },
    // まだ立ち寄りに入れていない選択(一覧の表示用)
    pendingPicks() { return [...picks.values()].map((p) => p.cand.name); },
  };
  renderChipIcons();
  renderKey();
  const key = $("map-key");
  if (key && window.matchMedia("(min-width: 720px)").matches) key.open = true;  // PC は開いた状態、スマホは見出しだけ
  $("map-show")?.addEventListener("click", show);
  $("map-apply")?.addEventListener("click", applyPicks);
  $("map-clear")?.addEventListener("click", () => { picks.clear(); activeId = null; refreshAfterPick(); if (detailFor) hideDetail(); });
  document.querySelectorAll("#map-filters button[data-cat]").forEach((b) => b.addEventListener("click", () => toggleCat(b.dataset.cat)));
  renderChips();
  $("map-close")?.addEventListener("click", () => setFull(false));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && isFull()) setFull(false); });
})();
