// cta-sweep: 実際のリンク先から予約サイト名を決める（通信なし）。
function wankoStayCta(url) {
  let u = new URL(url, location.href);
  for (let i = 0; i < 4; i++) {
    const inner = ["vc_url", "pc", "url", "a8ejpredirect"].map(k => u.searchParams.get(k)).find(Boolean);
    if (!inner) break;
    try { u = new URL(inner); } catch { break; }
  }
  const h = u.hostname.toLowerCase();
  const is = domain => h === domain || h.endsWith('.' + domain);
  const site = is('rakuten.co.jp') ? '楽天トラベル'
    : is('travel.yahoo.co.jp') ? 'Yahoo!トラベル'
    : is('ikyu.com') ? '一休.com' : is('jalan.net') ? 'じゃらん'
    : is('jtb.co.jp') || is('rurubu.travel') ? 'JTB' : h;
  return '広告｜' + site + 'で空室・条件を確認';
}
(() => {
  const CFG = window.PLANNER_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TYPE_LABEL = { lodging: "宿", spot: "おでかけ", trip_plan: "モデルコース" };
  // 多頭連れの体格(2026-10-25)。2頭目以降は trip-check.js の欄。制限の判定はいちばん大きい子で、宿の照合は全員で
  const SIZE_JP = { small: "小型犬", medium: "中型犬", large: "大型犬" };
  const SIZE_RANK = { small: 0, medium: 1, large: 2 };
  const dogSizesNow = () => { const a = window.WANKO_DOG_SIZES ? window.WANKO_DOG_SIZES() : []; return a.length ? a : [document.getElementById("size").value]; };
  const biggestSize = (a) => a.slice().sort((x, y) => (SIZE_RANK[y] ?? 0) - (SIZE_RANK[x] ?? 0))[0];
  const bookingDog = () => { const sizes = dogSizesNow(); return { size: biggestSize(sizes), sizes, dogs: Number(document.getElementById("dogs").value) || 1 }; };
  const DESTINATION_COLLATOR = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });
  // 確認済みの読みを名前全体に適用。未知の英字表記には推測の読みを付けない。
  const DESTINATION_READINGS = [
    ["愛犬お宿", "あいけんおやど"], ["伊香保温泉", "いかほおんせん"], ["伊豆", "いず"], ["下田", "しもだ"],
    ["亀の井", "かめのい"], ["玉響", "たまゆら"], ["軽井沢", "かるいざわ"], ["小谷流", "こやる"],
    ["浄土ヶ浜", "じょうどがはま"], ["青森屋", "あおもりや"], ["草津", "くさつ"], ["蔵王", "ざおう"],
    ["大洗", "おおあらい"], ["鶴雅", "つるが"], ["定山渓", "じょうざんけい"], ["天然温泉", "てんねんおんせん"],
    ["洞爺湖", "とうやこ"], ["熱川", "あたがわ"], ["白馬", "はくば"], ["八ヶ岳", "やつがたけ"],
    ["別邸", "べってい"], ["北天", "ほくてん"], ["蓼科", "たてしな"], ["鋸山", "のこぎりやま"],
    ["駒沢", "こまざわ"], ["原村", "はらむら"], ["五色沼", "ごしきぬま"], ["高尾山", "たかおさん"],
    ["国営", "こくえい"], ["佐野", "さの"], ["犀川", "さいかわ"], ["三井", "みつい"], ["三石", "みついし"],
    ["市原", "いちはら"], ["紫雲寺", "しうんじ"], ["鹿野山", "かのうざん"], ["篠崎", "しのざき"],
    ["舎人", "とねり"], ["車山", "くるまやま"], ["修善寺", "しゅぜんじ"], ["小岩井", "こいわい"],
    ["小金井", "こがねい"], ["神代", "じんだい"], ["水元", "みずもと"], ["清水", "しみず"],
    ["青葉", "あおば"], ["千葉", "ちば"], ["泉", "いずみ"], ["代々木", "よよぎ"],
    ["笛吹川", "ふえふきがわ"], ["島見", "しまみ"], ["東京", "とうきょう"], ["那須", "なす"],
    ["苗場", "なえば"], ["富士見", "ふじみ"], ["富士", "ふじ"], ["宝登山", "ほどさん"],
    ["霧降", "きりふり"], ["木場", "きば"], ["蘆花", "ろか"], ["箱根", "はこね"],
    ["海辺", "うみべ"], ["山梨", "やまなし"], ["成田", "なりた"], ["柏の葉", "かしわのは"],
    ["&WAN", "あんどわん"], ["Bowmu", "ばうむ"], ["Dear Wan Spa Garden", "でぃあわんすぱがーでん"],
    ["CARO FORESTA", "かーろふぉれすた"], ["Cuore", "くおーれ"],
    ["Rakuten STAY VILLA", "らくてんすていゔぃら"], ["Rakuten STAY", "らくてんすてい"],
    ["VIALA", "ゔぃあら"], ["1HOTEL", "わんほてる"], ["withDOG", "うぃずどっぐ"], ["with DOG", "うぃずどっぐ"],
    ["旧軽井沢", "きゅうかるいざわ"], ["北軽井沢", "きたかるいざわ"], ["元箱根", "もとはこね"],
    ["鴨川", "かもがわ"], ["九十九里", "くじゅうくり"], ["喜連川", "きつれがわ"], ["筑波山", "つくばさん"],
    ["山中湖", "やまなかこ"], ["館山", "たてやま"], ["城ヶ島", "じょうがしま"], ["城ヶ崎", "じょうがさき"],
    ["鬼怒川", "きぬがわ"], ["日光", "にっこう"]
  ].sort((a, b) => b[0].length - a[0].length);
  const READING_PARTS = new Map(DESTINATION_READINGS);
  const READING_PATTERN = new RegExp(DESTINATION_READINGS.map(([part]) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
  const sortNameCache = new Map();
  const destinationSortName = (name) => {
    if (sortNameCache.has(name)) return sortNameCache.get(name);
    const key = destinationSortNameRaw(name); sortNameCache.set(name, key); return key;
  };
  const destinationSortNameRaw = (name) => {
    const source = name.normalize("NFKC").replace(READING_PATTERN, (part) => READING_PARTS.get(part)).replace(/\s+/g, "");
    return Array.from(source, (char) => {
      const code = char.charCodeAt(0);
      return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : char;
    }).join("");
  };
  const compareDestinations = (a, b) => {
    const left = destinationSortName(a.reading || a.name), right = destinationSortName(b.reading || b.name);
    // 読み未登録の英字名は末尾の表記順。ブランド名の読みを推測しない。
    return Number(!/^[ぁ-ゖ]/.test(left)) - Number(!/^[ぁ-ゖ]/.test(right))
      || DESTINATION_COLLATOR.compare(left, right) || DESTINATION_COLLATOR.compare(a.area || "", b.area || "") || a.id.localeCompare(b.id);
  };
  const STOP_NEAR_KM = 0.35;      // ルートからこの距離以内のSA/PAを候補にする(OSMの位置は施設の中心なので少し広め)
  const SIDE_AMBIGUOUS_KM = 0.04; // これより近い施設は上下線どちら側か判定しない(上下一体の施設など)
  // 休憩の目標時刻より何分前までを候補にするか。広めにとって、少し早くてもドッグランのあるSAを優先できるようにする
  // (例: 東京→那須で、2時間目安だと上河内SAより手前の佐野SA(ドッグラン24時間)を選べるように)
  const WINDOW_MIN = 60;
  const MIN_GAP_MIN = 20;         // 前の休憩から最低これだけは空ける
  const EDGE_START_MIN = 15, EDGE_END_MIN = 10; // 出発直後・到着直前の休憩は提案しない
  const MAX_WAYPOINTS = 3;
  const WP_RADIUS_KM = 30;        // 立ち寄り先の候補は、立ち寄り前のルートから直線でこの距離以内に固定
  // 1回の計算でGoogleに問い合わせる上限(出発時刻の数 × 区間の数)。立ち寄り先が多いときは比べる出発時刻を減らす
  const MAX_ROUTE_CALLS = 16;
  const STAY_CHOICES = [15, 30, 45, 60, 90, 120, 180, 240];
  const REST_RESET_MIN = 15; // 立ち寄り先でこれ以上過ごせば、犬の休憩をとったことにする
  const REST_SLACK_MIN = 10; // 目安の間隔をこれ以下しか超えない区間は「長い区間」にしない(休憩候補を出さない)

  let PLACES = [];
  let DESTINATIONS = [];
  let STOPS = [];
  // DOG-014: 棟と販売先を照合中。施設・地図の原票は残し、旅程では旧リンクも含めて除外する。
  const heldLodgings = new Set(["c-tabinotei-zao", "c7-00052017", "c8-00051432", "c8-00051613"]);
  const holdMessage = "この宿は予約先を確認中です。別の行き先を選んでください。";
  const byId = new Map();
  const wpByLabel = new Map(); // 立ち寄り先の候補(位置のある掲載先 + SA・PA・道の駅)
  let destinationSummary = "";
  let lastState = null;
  let waypointRoute = null; // 立ち寄り前の出発地→行き先。距離フィルター専用。
  let waypointRequest = 0;
  let waypointMessage = "";

  // ---------------------------------------------------------------- データ

  function textBeforeElement(root, endElement) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) {
      if (endElement.contains(walker.currentNode)) break;
      parts.push(walker.currentNode.nodeValue);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  // 掲載ページ(宿の全件・おでかけ)と、そこから読むカードの決まり
  const PAGE_SPECS = [
    { file: "dog-lodging-all.html", link: "dog-lodging-guide.html", type: "lodging", selector: "article[data-lodging-id]" },  // split-20261104: 宿は県のページ(areas/)に分けたので全件ページを読む
    { file: "east-japan-dog-trips.html", type: "spot", selector: "article[id]" },
  ];

  // 掲載ページ 1 枚から、カードごとに [id, 名前, 住所, data-sleep, data-cage, 予約リンク [[予約先, URL]], 写真] を読む。
  // 掲載カードの索引(data/published.json)も、この関数の結果をそのまま保存したもの(tools/build_planner_index.js)。
  // ここを変えたら索引を作り直す(作り直さなくても、ページの大きさが合わない索引は使われないので、表示は古くならない)
  function readCards(doc, spec) {
    const cards = [];
    for (const article of doc.querySelectorAll(spec.selector)) {
      const id = article.id.trim() || article.dataset.lodgingId?.trim();
      const heading = article.querySelector("h1, h2, h3, h4");
      if (!id || !heading || heldLodgings.has(id)) continue;
      const beforeHeading = textBeforeElement(article, heading);
      const address = article.querySelector(".stay-head p")?.textContent.trim()
        || beforeHeading.match(/(?:北海道|東京都|(?:京都|大阪)府|[\p{Script=Han}]{2,3}県)[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}0-9・ー\-]{0,18}/u)?.[0]
        || "";
      cards.push([id, heading.textContent.replace(/\s+/g, " ").trim(), address, article.dataset.sleep || "", article.dataset.cage || "",
        reserveLinks(article).map((r) => [r.label, r.url]), article.querySelector(".stay-photo img")?.getAttribute("src") || ""]);
    }
    return cards;
  }
  window.PlannerCards = { specs: PAGE_SPECS, read: (html, spec) => readCards(new DOMParser().parseFromString(html, "text/html"), spec) };  // 索引を作る道具と点検が使う

  // 掲載カードの索引(kaizen-1230)。掲載ページ(合わせて約 6MB、圧縮後 約 0.9MB)を開くたびに丸ごと読む代わりに使う。
  // 索引が今の掲載ページと同じ版かは、ページの大きさ(バイト数)で確かめる。サーバーが返す ETag の末尾がファイルの大きさ(16 進)なので、
  // 中身を読まない問い合わせ(HEAD)だけで分かる。索引が無い・大きさが合わない・確かめられないページは、これまでどおりページを読む。
  async function loadCardIndex(specs) {
    const out = {};
    try {
      const r = await fetch(`${CFG.dataBase}published.json`, { cache: "no-cache" });
      if (!r.ok) return out;
      const idx = await r.json();
      if (!idx || idx.schema !== 1 || !idx.pages) return out;
      await Promise.all(specs.map(async (spec) => {
        try {
          const page = idx.pages[spec.file];
          if (!page || !Number.isInteger(page.bytes) || !Array.isArray(page.cards)) return;
          const head = await fetch(new URL(`../${spec.file}`, location.href), { method: "HEAD", cache: "no-cache" });
          const m = head.ok && /-([0-9a-f]+)"$/i.exec(head.headers.get("etag") || "");
          if (m && parseInt(m[1], 16) === page.bytes) out[spec.file] = page.cards;
        } catch (e) { /* 確かめられないページは、ページそのものを読む */ }
      }));
    } catch (e) { /* 索引なしで続ける */ }
    return out;
  }

  async function loadData() {
    const [p, s, dt, lt, oh, cardIndex] = await Promise.all([
      fetch(`${CFG.dataBase}places.json`).then((r) => r.json()),
      fetch(`${CFG.dataBase}rest_stops.json`).then((r) => r.json()),
      fetch(`${CFG.dataBase}drive_times.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${CFG.dataBase}lodging_times.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${CFG.dataBase}outing_hours.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),  // 公式で確認した営業時間(2026-10-05〜。無くても動く)
      loadCardIndex(PAGE_SPECS),  // kaizen-1230: 掲載カードの索引(同じ版と確かめられたページの分だけ入る)
    ]);
    STOPS = s.stops;
    TIMES = lt && typeof lt === "object" ? lt : {};
    HOURS = oh && oh.places && typeof oh.places === "object" ? oh.places : {};
    setDriveTimes(dt);

    // 掲載ページのarticle[id]を読み取り、施設カードの増減を選択肢へ自動反映する。
    // 既存の場所データに位置がない掲載先も情報ページへのリンク付きで表示する。
    const pageSpecs = PAGE_SPECS;
    const SPLIT_IDS = await fetch(new URL("../assets/split-map.json", location.href)).then((r) => (r.ok ? r.json() : {})).then((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.ids]))).catch(() => ({}));  // split-20261104
    const byPlaceId = new Map(p.places.map((place) => [place.id, place]));
    const published = [];
    const pageErrors = [];
    for (const spec of pageSpecs) {
      await new Promise((r) => setTimeout(r, 0));  // 2 ページの読み取りの間で一度手を離す(長いタスクを分ける)
      try {
        let cards = cardIndex[spec.file];  // kaizen-1230: 索引が掲載ページと同じ版なら、ページは読まない
        if (!cards) {
          const pageUrl = new URL(`../${spec.file}`, location.href);
          const response = await fetch(pageUrl);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const html = await response.text();
          cards = readCards(new DOMParser().parseFromString(html, "text/html"), spec);
        }
        for (const [id, name, address, sleep, cage, reserve, photo] of cards) {
          const existing = byPlaceId.get(id) || {};
          const detailUrl = new URL(`../${(spec.link && SPLIT_IDS[spec.link]?.[id]) || spec.link || spec.file}`, location.href);
          detailUrl.hash = id;
          published.push({
            ...existing,
            id,
            name,
            area: address || existing.area || "掲載ページで確認",
            type: spec.type,
            page_url: detailUrl.href,
            sleep: sleep || existing.sleep || "",
            cage: cage || existing.cage || "",
            reserve: reserve.map(([label, url]) => ({ label, url })),
            photo: photo || existing.photo || "",
          });
        }
      } catch (error) {
        pageErrors.push(spec.file);
      }
    }

    // モデルコース(trip_plan)は 2026-10-03 にオーナー指示で廃止(分かりにくい)。places.json にも入れない
    DESTINATIONS = published.filter((place) => place.type !== "trip_plan" && !heldLodgings.has(place.id));
    for (const place of DESTINATIONS) {
      if (!holdDomains.has(place.id)) continue;
      const host = holdDomains.get(place.id);
      place.links = (place.links || []).filter(link => {
        try {
          const u = new URL(link.url);
          return !!host && !link.affiliate && u.protocol === "https:" && u.hostname === host;
        } catch { return false; }
      });
      place.reserve = [];
      place.photo = "";
      delete TIMES[place.id];
    }
    byId.clear();
    for (const place of DESTINATIONS) byId.set(place.id, place);
    PLACES = DESTINATIONS.filter((place) =>
      place.type !== "trip_plan" && hasRouteCoordinates(place));

    const select = $("dest-q");
    // 選択肢は renderDestOptions が作る(種類・都県・名前の絞り込みに合うものだけ)
    destKw.clear();
    for (const place of DESTINATIONS) destKw.set(place.id, normDestKw(`${place.name} ${place.area || ""} ${place.theme || ""}`));
    for (const [type] of DEST_GROUPS) destSorted[type] = DESTINATIONS.filter((place) => place.type === type).sort(compareDestinations);
    setupDestFilter();
    renderDestOptions();
    const withRoute = DESTINATIONS.filter(hasRouteCoordinates).length;
    const withoutRoute = DESTINATIONS.length - withRoute;
    destinationSummary = pageErrors.length
      ? `掲載ページの一部が読み込めませんでした。移動時間を計算できる場所 ${withRoute}件／施設紹介のみ確認できる場所 ${withoutRoute}件。`
      : `掲載している行き先は全部で ${DESTINATIONS.length}件（移動時間を計算できる場所 ${withRoute}件・施設紹介のみ確認できる場所 ${withoutRoute}件）。`;
    $("dest-hint").textContent = destinationSummary;
    applyCertFilter();
    $("vaccine")?.addEventListener("change", () => { applyCertFilter(); if (lastState) { renderNearby(lastState.place); if (returnState || returnBusy) invalidateReturn("証明書の条件を変えたので、帰りのプランを再計算してください。"); if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(lastState); refreshChecklist(); } });

    // 立ち寄り先の候補: 位置のある掲載先(宿・おでかけ)と、SA・PA・道の駅
    wpByLabel.clear();
    const addWp = (label, v) => {
      if (wpByLabel.has(label)) return;
      wpByLabel.set(label, v);
    };
    for (const pl of PLACES.slice().sort(compareDestinations)) {
      addWp(`${pl.name}（${TYPE_LABEL[pl.type]}・${pl.area || "地域未登録"}）`, {
        name: pl.name, lat: Number(pl.geocode.lat), lon: Number(pl.geocode.lon), kind: TYPE_LABEL[pl.type], place: pl,
        approx: pl.geocode.precision !== "facility" });
    }
    for (const s of STOPS) {
      const road = (s.facilities || []).map((f) => f.road).find(Boolean);
      const run = s.dog_run ? "・ドッグランあり" : "";
      addWp(`${s.name}（${s.kind}${road ? "・" + road : ""}${run}）`, { name: s.name, lat: s.lat, lon: s.lon, kind: s.kind, stop: s });
    }

    // サイトの各カードから「?dest=<id>」付きで開かれたら、行き先を選んだ状態にする
    // 統合して外したカードの古いIDは、残したカードのIDに読み替える(外部から古いリンクで来た人のため)
    const DEST_ALIASES = { "add60-ishinoie": "izu-ishinoie", "c2-haiji-no-mura": "c-heidi-village", "c4-komagatake-ropeway": "c2-komagatake-ropeway", "c5-aiken-no-eki-izukogen": "c3-aiken-no-eki-izukogen", "c6-00002930": "c2-kizuna-kinugawa", "c5-tansen-hotel-akayu": "c3-tansen-hotel", "c5-haramura-cafe": "haramura-cafe-dogfield", "c5-shimami-ryokuchi-dogrun": "niigata-shimami-dogrun", "c4-saigawa-2-ryokuchi-dogrun": "nagano-saigawa-second-dogrun", "c5-oinusama-park-fukushima": "fukushima-oinusama-park", "c5-aoba-no-mori-dogrun": "add60-aoba", "c5-jindai-botanical-park-dogrun": "add60-jindai", "c5-rokakoshunen-dogrun": "add60-rokakoshun-en", "c5-johoku-chuo-park-dogrun": "c3-johoku-chuo-dogrun", "c5-tokyo-doitsumura-wanchan-land": "n0924-doitsumura-wanland", "c5-zao-wanwan-land": "c-zao-wanwanland", "c5-meiken-bokujo-maebashi": "c-meiken-bokujo", "c5-myoko-skycable-dogrun": "c-myoko-skycable", "c5-showa-kinen-park-dogrun": "c2-showakinen", "c2-yatsugatake-wanko-niwa": "c-yatsugatake-shizen", "c5-makiba-park-yatsugatake": "c2-makiba-park", "c5-spa-dogsrun-chichibu": "c2-spa-dogsrun-chichibu", "c6-soleil-park-jp": "c2-soleil-no-oka", "c5-chichibu-muse-park": "c-chichibu-muse-park", "c5-tokorozawa-kokukinen-dogrun": "c3-tokorozawa-kokuu-dogrun", "c5-dog-cafe-moi-moi-odawara": "c3-dogcafe-moimoi", "c5-pet-wizard-cafe-ueda": "c3-pet-wizard-cafe-ueda", "c5-rich-field-kanuma": "c3-richfield-kanuma", "c5-doglle-house-hamamatsu": "c4-doglle-house", "c5-dog-park-runrunrun": "c4-dogpark-runrunrun", "c5-dogdept-garden-gotemba": "c4-dogdept-garden-gotemba", "c5-kashiwanoha-park-dogrun": "add60-kashiwanoha", "c5-fuefukigawa-fruit-park-dogrun": "fuefukigawa-fruit-park-dogrun", "c5-mothers-cafe-kamakura": "c3-mothers-cafe-kamakura", "c5-cafe-famille-izukogen": "c3-cafe-famille-izu", "c7-tateshina-times-jp-p-11324": "c7-web-komachi-com-p-229205", "c11-surfsnow-jp-green-g0077-htm": "c3-ryuoo-sora-terrace" };
    const rawDest = new URLSearchParams(location.search).get("dest");
    const destId = DEST_ALIASES[rawDest] || rawDest;
    if (heldLodgings.has(destId)) {
      select.value = "";
      $("dest-hint").textContent = holdMessage;
    } else if (destId && byId.has(destId)) select.value = destId;
    const shared = destId && byId.has(destId) ? await applySharedPlan(new URLSearchParams(location.search)) : null;  // kaizen-1230: 家族から送られてきたリンク
    updateDestinationLink();
    refreshWaypointChoices();
    // 空室逆算(vacancy.js)などの別スクリプトへ、行き先データと所要時間データを渡す
    window.PlannerData = {
      byId: (id) => byId.get(id),
      ensureDest: (id) => ensureDest(id),
      drive: () => DRIVE,
      // 主要駅(drive_times の hub)の id から出発地プルダウンを合わせる(駅名で一致)
      originForHub: (hubId) => {
        const m = /^st:([\d.\-]+),([\d.\-]+)\|(.*)$/.exec(hubId || "");  // 空室逆算で駅名から選んだ出発地 → 行程の出発地にも同じ駅を入れる
        if (m) {
          // 一覧にある駅(「本厚木駅」など)はその選択肢をそのまま選ぶ。駅名検索の駅だけ「検索した駅」に足す(「本厚木駅駅()」になっていた。Codex 実地テスト 2026-10-04)
          const same = [...$("origin").options].find((o) => o.value === `${m[1]},${m[2]}`);
          if (same) { $("origin").value = same.value; $("origin").dispatchEvent(new Event("change", { bubbles: true })); return; }
          pickStation({ name: m[3].replace(/\(.*\)$/, "").replace(/駅$/, ""), pref: (m[3].match(/\((.*)\)$/) || [])[1] || "", lat: Number(m[1]), lon: Number(m[2]), lines: [] }); return;
        }
        const hub = DRIVE && DRIVE.hubs.find((h) => h.id === hubId); const opt = hub && [...$("origin").options].find((o) => o.textContent.trim() === hub.name); if (opt) { $("origin").value = opt.value; $("origin").dispatchEvent(new Event("change", { bubbles: true })); } },
      stations: { load: () => loadStations(), search: (q) => searchStations(q) },
      hotelTimes: (place) => hotelTimes(place),
      shared,  // 送られてきたリンクで入れた条件(ux.js が案内文に使う)。無ければ null
    };
    document.dispatchEvent(new CustomEvent("planner:data"));
  }

  // ワクチン・狂犬病の証明書: 「持っていく」のチェックを外すと、証明書の提示・持参が条件の宿・おでかけ先は選べなくする
  const hasCert = () => !$("vaccine") || $("vaccine").checked;
  function applyCertFilter() {
    const has = hasCert();
    // 件数は全体から数える(選択欄は絞り込みで一部しか並んでいないことがある)
    const n = DESTINATIONS.filter((place) => place.dog_hints?.cert_required).length;
    for (const o of $("dest-q").options) if (o.dataset.cert) o.disabled = !has;
    const sel = $("dest-q").selectedOptions[0];
    if (sel && sel.disabled) { $("dest-q").value = ""; updateDestinationLink(); }
    const hint = $("cert-hint");
    if (hint) hint.textContent = has ? "" : `ワクチン・狂犬病の証明書の提示・持参が条件の宿・おでかけ先(${n}件、【証明書】印)は、持っていない場合は選べません。持っていくならチェックを入れてください。`;
  }

  // ---------------------------------------------------------------- 行き先の絞り込み(種類・都県・名前)
  // select はそのまま残し、条件に合う選択肢だけに作り直す(iPhone は option を隠せないため)。ほかのスクリプトは今までどおり $("dest-q").value を読む
  const DEST_GROUPS = [["lodging", "宿泊先｜犬と泊まる場所"], ["spot", "おでかけ先｜日帰り・立ち寄り"]];
  const PREF_ORDER = ["東京都", "神奈川県", "千葉県", "埼玉県", "茨城県", "栃木県", "群馬県", "山梨県", "長野県", "新潟県", "静岡県", "福島県", "宮城県", "山形県"];
  const destFilter = { type: "", pref: "", kw: "" };
  const destSorted = { lodging: [], spot: [] };
  const destKw = new Map();
  let destFilterReady = false;
  // ひらがな・カタカナ、全角・半角、大文字・小文字の違いを無視して比べる
  const normDestKw = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/\s+/g, "");
  const prefOf = (place) => (/^(北海道|東京都|(?:京都|大阪)府|[\p{Script=Han}]{2,3}?県)/u.exec(place.area || "") || [])[1] || "";
  const destFilterOn = () => Boolean(destFilter.type || destFilter.pref || destFilter.kw.trim());

  function renderDestOptions() {
    const select = $("dest-q"); if (!select) return;
    const keep = select.value, on = destFilterOn();
    const tokens = destFilter.kw.split(/[\s、,]+/).map(normDestKw).filter(Boolean);
    const match = (place) => (!destFilter.type || place.type === destFilter.type)
      && (!destFilter.pref || prefOf(place) === destFilter.pref)
      && tokens.every((t) => (destKw.get(place.id) || "").includes(t));
    select.querySelectorAll("optgroup").forEach((g) => g.remove());
    const counts = { lodging: 0, spot: 0 };
    for (const [type, label] of DEST_GROUPS) {
      // いま選んでいる行き先は、条件から外れても残す(黙って選択が消えないように)
      const options = destSorted[type].filter((place) => match(place) || place.id === keep);
      counts[type] = options.length;
      if (!options.length) continue;
      const group = document.createElement("optgroup");
      group.label = `${label}（${options.length}件・50音順）`;
      for (const place of options) {
        const option = document.createElement("option");
        option.value = place.id;
        const hints = place.dog_hints || {};
        if (hints.cert_required) option.dataset.cert = "1";
        option.textContent = `${place.name}（${place.area || "地域未登録"}）${hints.cert_required ? "【証明書】" : ""}`;
        group.appendChild(option);
      }
      select.appendChild(group);
    }
    if (keep) select.value = keep;
    const total = counts.lodging + counts.spot;
    if (select.options[0]) select.options[0].textContent = !on ? "宿泊先・おでかけ先から選択" : total ? `条件に合う ${total}件から選択` : "条件に合う行き先がありません";
    const count = $("dest-count");
    const cond = [destFilter.type === "lodging" ? "宿泊先だけ" : destFilter.type === "spot" ? "おでかけ先だけ" : "", destFilter.pref, destFilter.kw.trim() ? `「${destFilter.kw.trim()}」` : ""].filter(Boolean).join("・");
    if (count) count.textContent = !on ? "種類・都県・名前で絞れます。"
      : total ? `${cond} に合う行き先は ${total}件です${destFilter.type ? "" : `(宿泊先 ${counts.lodging}件・おでかけ先 ${counts.spot}件)`}。すぐ下の欄から選んでください。`
      : `${cond} に合う行き先がありません。ことばを短くするか、都県を「すべて」に戻してください。`;
    if (count) count.parentElement.classList.toggle("on", on && total > 0);
    $("dest-filter-reset")?.classList.toggle("hidden", !on);
    document.querySelectorAll("#dest-filter [data-dest-type]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.destType === destFilter.type)));
    applyCertFilter();
  }

  function setupDestFilter() {
    const pref = $("dest-pref"), kw = $("dest-kw");
    if (!pref || !kw) return;
    const n = new Map();
    for (const place of DESTINATIONS) { const p = prefOf(place); if (p) n.set(p, (n.get(p) || 0) + 1); }
    const names = [...PREF_ORDER.filter((p) => n.has(p)), ...[...n.keys()].filter((p) => !PREF_ORDER.includes(p)).sort()];
    pref.replaceChildren(new Option("すべて", ""), ...names.map((p) => new Option(`${p}（${n.get(p)}件）`, p)));
    pref.value = destFilter.pref;
    if (destFilterReady) return;
    destFilterReady = true;
    let timer = 0;
    const applyKw = () => { clearTimeout(timer); destFilter.kw = kw.value; renderDestOptions(); };
    pref.addEventListener("change", () => { destFilter.pref = pref.value; renderDestOptions(); });
    kw.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(applyKw, 150); });
    // Enter でフォームを送らない(プランの計算が始まってしまう)。絞った結果の選択欄へ移る
    kw.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyKw(); $("dest-q").focus(); } });
    document.querySelectorAll("#dest-filter [data-dest-type]").forEach((b) => b.addEventListener("click", () => {
      destFilter.type = destFilter.type === b.dataset.destType ? "" : b.dataset.destType;
      renderDestOptions();
    }));
    $("dest-filter-reset")?.addEventListener("click", () => resetDestFilter());
  }

  function resetDestFilter() {
    destFilter.type = ""; destFilter.pref = ""; destFilter.kw = "";
    if ($("dest-pref")) $("dest-pref").value = "";
    if ($("dest-kw")) $("dest-kw").value = "";
    renderDestOptions();
  }

  // ほかの場所(空室からの逆算など)から行き先を入れるとき、絞り込みで外れていたら解除してから入れる
  function ensureDest(id) {
    if (id && byId.has(id) && ![...$("dest-q").options].some((o) => o.value === id)) resetDestFilter();
  }

  // 掲載カードの予約サイトへのリンク(rel=sponsored)を予約先ごとに 1 本ずつ。楽天の空室データとは独立した「掲載情報」由来のリンク
  // 施設の取り違え、または棟の販売条件を照合中。旧データとの混在時も適用。
  const holdDomains = new Map([
    ["c-tabinotei-zao", "www.tabinoteitaku.jp"], ["c7-00052017", "www.amaovilla.com"],
    ["c8-00051432", ""], ["c8-00051613", ""]
  ]);
  function heldBooking(place, box) {
    if (!holdDomains.has(place.id)) return false;
    const note = place.id === "c-tabinotei-zao" ? "WithDog棟の販売条件を確認中です。" :
      place.id === "c7-00052017" ? "城ヶ崎の対象施設と販売条件を確認中です。" : "犬の同伴条件を確認中です。";
    box.replaceChildren(document.createTextNode(note + " 予約前に宿に直接ご確認ください。"));
    for (const link of (place.links || []).slice(0, 1)) {
      const a = document.createElement("a");
      a.href = link.url; a.rel = "noopener noreferrer"; a.target = "_blank";
      a.textContent = " 宿の公式案内を確認";
      box.append(a);
    }
    return true;
  }

  function reserveLinks(article) {
    const out = new Map();
    for (const a of article.querySelectorAll('a[rel~="sponsored"]')) {
      const href = a.getAttribute("href") || "";
      const url = href.startsWith("//") ? "https:" + href : href;
      let target = url;
      try { const u = new URL(url); const inner = u.searchParams.get("vc_url") || u.searchParams.get("pc") || u.searchParams.get("url"); if (inner) target = decodeURIComponent(inner); } catch { continue; }
      const label = /rakuten\.co\.jp/.test(target) ? "楽天トラベル" : /travel\.yahoo\.co\.jp/.test(target) ? "Yahoo!トラベル" : /ikyu\.com/.test(target) ? "一休.com" : /jalan\.net/.test(target) ? "じゃらん" : /rurubu|jtb\.co\.jp/.test(target) ? "JTB" : "";
      if (!label || out.has(label)) continue;
      out.set(label, { label, url });
    }
    return [...out.values()];
  }

  function hasRouteCoordinates(place) {
    // 公式所在地は都留市。旧データの大月市代表点は移動時間に使わない。
    if (place?.id === "santo" && place.geocode?.matched === "山梨県大月市") return false;
    return Boolean(place?.geocode && place.geocode.precision !== "prefecture"
      && place.geocode.lat != null && place.geocode.lon != null && place.geocode.lat !== "" && place.geocode.lon !== ""
      && Number.isFinite(Number(place.geocode.lat)) && Math.abs(Number(place.geocode.lat)) <= 90
      && Number.isFinite(Number(place.geocode.lon)) && Math.abs(Number(place.geocode.lon)) <= 180);
  }

  function updateDestinationLink() {
    const place = byId.get($("dest-q").value);
    const link = $("dest-details-link");
    if (!place?.page_url) {
      link.classList.add("hidden");
      link.removeAttribute("href");
      return;
    }
    link.href = place.page_url;
    link.classList.remove("hidden");
    $("dest-hint").textContent = hasRouteCoordinates(place)
      ? destinationSummary
      : "この行き先は施設紹介のみ確認できます（移動時間の計算用位置情報は未登録です）。";
  }

  // ---------------------------------------------------------------- 地理計算

  function decodePolyline(str) {
    const pts = [];
    let i = 0, lat = 0, lon = 0;
    while (i < str.length) {
      for (const which of [0, 1]) {
        let shift = 0, result = 0, b;
        do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
        const d = result & 1 ? ~(result >> 1) : result >> 1;
        if (which === 0) lat += d; else lon += d;
      }
      pts.push([lat / 1e5, lon / 1e5]);
    }
    return pts;
  }

  function km(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function cumulative(points) {
    const cum = [0];
    for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + km(points[i - 1], points[i]));
    return cum;
  }

  // 各頂点だけでなく線分への最短距離を測る。距離は道路上の走行距離ではない。
  function distanceToRoute(point, points) {
    let best = Infinity;
    const scale = Math.cos(point[0] * Math.PI / 180);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const ax = (a[1] - point[1]) * scale, ay = a[0] - point[0];
      const dx = (b[1] - a[1]) * scale, dy = b[0] - a[0];
      const length = dx * dx + dy * dy;
      const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
      best = Math.min(best, km(point, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]));
    }
    return best;
  }

  // 休憩に使えない地点(チェーン着脱場など)は立ち寄り候補に出さない
  const NOT_REST = /チェーン着脱|着脱場|ポンプ場|トラック|駐輪場|Smoking|ラウンジ|検定待合所|インターチェンジ|駅舎|図書館|健康館|百貨店|イベントスペース|ウォークインゲート|歩行者|コインパーキング|駐車場$|駐車帯/;  // OSM 由来の名前で休憩地点でないもの

  const baseName = (name) => name.replace(/\s*[（(]\s*[上下]り?\s*[)）]\s*/g, "").replace(/サービスエリア/g, "SA").replace(/パーキングエリア/g, "PA").replace(/\s+/g, "").trim();

  // 東京から放射状に延びる高速道路(東北道・関越道・常磐道・東名・中央道など)は、東京から離れる向きが「下り」。
  // OSMで上下線の施設が同じ側に登録されていて左右で判定できない場合に、進行方向から上り/下りを決める。
  // 東京との距離がほとんど変わらない区間(圏央道など環状の道路)では判定しない(null)
  const TOKYO = [35.6812, 139.7671];
  function travelDirection(points, idx) {
    const a = points[Math.max(0, idx - 8)], b = points[Math.min(points.length - 1, idx + 8)];
    const delta = km(TOKYO, b) - km(TOKYO, a);
    if (Math.abs(delta) < 0.3) return null;
    return delta > 0 ? "下" : "上";
  }

  // 日本は左側通行なので、進行方向で使えるSA/PAはルートの左側にある
  function isLeftOfRoute(points, idx, stop) {
    const a = points[Math.max(0, idx - 3)], b = points[Math.min(points.length - 1, idx + 3)];
    const cosLat = Math.cos(points[idx][0] * Math.PI / 180);
    const dx = (b[1] - a[1]) * cosLat, dy = b[0] - a[0];
    const vx = (stop.lon - points[idx][1]) * cosLat, vy = stop.lat - points[idx][0];
    return dx * vy - dy * vx > 0;
  }

  function stopsAlongRoute(points, cum, driveSec, date) {
    const total = cum[cum.length - 1];
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [la, lo] of points) {
      minLat = Math.min(minLat, la); maxLat = Math.max(maxLat, la);
      minLon = Math.min(minLon, lo); maxLon = Math.max(maxLon, lo);
    }
    const m = 0.02;
    const near = STOPS.filter((s) => s.lat > minLat - m && s.lat < maxLat + m && s.lon > minLon - m && s.lon < maxLon + m);

    const best = new Map();
    for (const s of near) {
      let d = Infinity, idx = -1;
      for (let i = 0; i < points.length; i++) {
        const di = km(points[i], [s.lat, s.lon]);
        if (di < d) { d = di; idx = i; }
      }
      if (d > STOP_NEAR_KM) continue;
      // 上下線が別施設として登録されているSA/PAだけ左右を判定する。
      // 海ほたるPAのような上下共用の施設や道の駅は、道路の中心付近にあり左右の判定が意味をなさない
      if (s.direction && d > SIDE_AMBIGUOUS_KM && !isLeftOfRoute(points, idx, s)) continue;
      if (s.direction) {
        const dir = travelDirection(points, idx);
        if (dir && dir !== s.direction) continue;
      }
      const key = baseName(s.name);
      const prev = best.get(key);
      if (!prev || d < prev.d) best.set(key, { stop: s, idx, d });
    }

    return [...best.values()]
      .map(({ stop, idx, d }) => {
        const tSec = (cum[idx] / total) * driveSec;
        const closure = dogRunClosure(stop, date);
        const dogRun = stop.dog_run && !closure;
        // 休憩はSA・PAを優先(道の駅は高速を降りることが多いので最後)
        const walk = Boolean((stop.dog_walk || {}).available), dine = Boolean((stop.dog_dining || {}).available);
        const score = dogRun ? 3 : dine ? 2.5 : stop.pet_facility ? 2 : walk ? 1.5 : stop.kind === "SA" ? 1 : stop.kind === "道の駅" ? 0.3 : 0.5;
        return { stop, tSec, d, closure, dogRun, score };
      })
      .filter((c) => c.tSec > EDGE_START_MIN * 60 && c.tSec < driveSec - EDGE_END_MIN * 60)
      .sort((a, b) => a.tSec - b.tSec);
  }

  // NEXCOの注意書きから、その日にドッグランが閉鎖されているかを判定する(閉鎖でもSA自体は休憩に使える)
  function dogRunClosure(stop, date) {
    for (const f of stop.facilities || []) {
      if (f.facility !== "dog_run") continue;
      const n = f.note || "";
      const m = n.match(/(\d{1,2})\/(\d{1,2})\s*[～〜~\-－]\s*(\d{1,2})\/(\d{1,2})[^。]*閉鎖/);
      if (m) {
        const md = jst(date).mo * 100 + jst(date).d;
        const from = +m[1] * 100 + +m[2], to = +m[3] * 100 + +m[4];
        const inRange = from <= to ? md >= from && md <= to : md >= from || md <= to;
        if (inRange) return `ドッグラン閉鎖期間(${m[1]}/${m[2]}〜${m[3]}/${m[4]})`;
      }
      if (/冬季/.test(n) && /閉鎖/.test(n)) {
        const mo = jst(date).mo;
        if (mo === 12 || mo <= 4) return "冬季はドッグラン閉鎖の可能性";
      }
    }
    return null;
  }

  // sinceRestSec: この区間の出発時点で、前の休憩から何秒運転しているか(立ち寄り先をまたいで引き継ぐ)
  function planRests(cands, driveSec, intervalMin, sinceRestSec = 0, avoid = null) {
    // avoid: 避けたい休憩(行きで選んだSA・PAの名前)。同じ時間帯に別の候補があればそちらを優先し、無ければ従来どおり選ぶ
    const I = intervalMin * 60, W = WINDOW_MIN * 60;
    const pen = (c) => (avoid && avoid.has(baseName(c.stop.name)) ? 1 : 0);
    if (avoid) cands = cands.filter((c) => !pen(c));  // 帰りは行きで選んだ休憩を自動では選ばない(候補一覧には残す。別の候補が無ければ空)
    const pickBest = (arr) => arr.slice().sort((a, b) => pen(a) - pen(b) || b.score - a.score || b.tSec - a.tSec)[0];
    const lastPreferred = (arr) => { const ok = arr.filter((c) => !pen(c)); return (ok.length ? ok : arr)[(ok.length ? ok : arr).length - 1]; };
    const plan = [];
    let last = -sinceRestSec;
    while (driveSec - last > I) {
      let pick = pickBest(cands.filter((c) => c.tSec > last + I - W && c.tSec <= last + I));
      let late = false;
      if (!pick) {
        const early = cands.filter((c) => c.tSec > last + MIN_GAP_MIN * 60 && c.tSec <= last + I - W);
        pick = lastPreferred(early);
      }
      if (!pick) {
        const after = cands.filter((c) => c.tSec > last + I);
        pick = after.find((c) => !pen(c)) || after[0];
        late = Boolean(pick);
      }
      if (!pick) break;
      plan.push({ ...pick, late });
      last = pick.tSec;
    }
    return plan;
  }

  function restInterval(profile, date) {
    let minutes = 120;
    const reasons = [];
    if (profile.age === "puppy" || profile.age === "senior") {
      minutes = Math.min(minutes, 60);
      reasons.push(profile.age === "puppy" ? "子犬" : "シニア");
    }
    if (profile.carsick) { minutes = Math.min(minutes, 60); reasons.push("車酔い"); }
    const mo = jst(date).mo;
    if (profile.heat && mo >= 6 && mo <= 9) { minutes = Math.min(minutes, 90); reasons.push(profile.brachy ? "短頭種(夏季)" : "暑さに弱い(夏季)"); }
    if (profile.toilet && profile.toilet < minutes) { minutes = profile.toilet; reasons.push("トイレの間隔"); }
    return { minutes, reasons };
  }

  // ---------------------------------------------------------------- 表示

  const fmtDur = (sec) => {
    const m = Math.round(sec / 60);
    return m >= 60 ? `${Math.floor(m / 60)}時間${String(m % 60).padStart(2, "0")}分` : `${m}分`;
  };
  // 時刻・日付は日本時間(JST)に固定する。ブラウザのタイムゾーンに依存させない
  // (海外やクラウドの端末で 08:00 出発が 16:00 と表示され、復路の日付もずれていた不具合の対策)
  const JST_MS = 9 * 3600 * 1000;
  const jst = (d) => { const t = new Date(d.getTime() + JST_MS); return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), wd: t.getUTCDay() }; };
  const jstMidnight = (d) => { const j = jst(d); return new Date(Date.UTC(j.y, j.mo - 1, j.d) - JST_MS); };
  const jstYmd = (d) => { const j = jst(d); return `${j.y}-${String(j.mo).padStart(2, "0")}-${String(j.d).padStart(2, "0")}`; };
  const jstMd = (d) => { const j = jst(d); return `${j.mo}/${j.d}(${"日月火水木金土"[j.wd]})`; };
  const fmtClock = (d) => { const j = jst(d); return `${j.h}:${String(j.mi).padStart(2, "0")}`; };
  const addSec = (d, s) => new Date(d.getTime() + s * 1000);

  // 誤りの知らせ: ボタンのすぐ下に出し、直す欄(なければ知らせ自体)へフォーカスを移す
  function showError(msg, fieldId) {
    const box = $("error");
    box.textContent = msg;
    box.classList.remove("hidden");
    setGoStatus("");
    const field = fieldId && $(fieldId);
    document.querySelectorAll("#form .field-error").forEach((e) => e.remove());
    if (field) {
      const fe = document.createElement("p"); fe.className = "field-error"; fe.id = `${fieldId}-error`; fe.textContent = msg;
      field.after(fe); field.setAttribute("aria-errormessage", fe.id);
      field.setAttribute("aria-invalid", "true"); field.focus({ preventScroll: true }); field.scrollIntoView({ block: "center" }); }
    else { box.focus({ preventScroll: true }); box.scrollIntoView({ block: "nearest" }); }
  }
  // 「プランを作る」の下の待ち表示。何を・どれくらい待つかを書き、経過秒は読み上げない
  let goTimer = null;
  function setGoStatus(html, busy = false) {
    clearInterval(goTimer); goTimer = null;
    const el = $("go-status"); if (!el) return;
    el.innerHTML = html;
    if (!busy) return;
    const t0 = Date.now();
    goTimer = setInterval(() => {
      const sec = Math.round((Date.now() - t0) / 1000);
      const e = el.querySelector(".go-elapsed"); if (e) e.textContent = `(${sec} 秒)`;
      if (sec >= 20) el.querySelector(".go-slow")?.classList.remove("hidden");
    }, 1000);
  }

  // 位置が施設まで分かっていない地点を含み、しかも1km以内の区間(市区町村の中心どうしなど)は、移動時間が正しく出ない
  const isApproxLeg = (l) =>
    (l.from.approx || l.to.approx) && km([l.from.lat, l.from.lon], [l.to.lat, l.to.lon]) < 1;
  const fmtStay = (min) => (min < 60 ? `${min}分` : `${min / 60}時間`.replace(".5時間", "時間30分"));
  const delayText = (sec) => {
    const m = Math.round(sec / 60);
    return m >= 10 ? `+${m}分` : "ほぼなし";
  };

  // 出発時刻の比較表(行程の区画の中の折りたたみ)。到着は、選んである休憩を入れた時刻(上のプラン・最終行程表と同じ withChosenRests で出す)
  function arriveWithRests(state, o) {
    const legs = withChosenRests(state, o);
    return { arrive: legs[legs.length - 1].arrive, rests: legs.reduce((s, l) => s + l.rests.length, 0) };
  }
  function renderCompare(state) {
    const multi = state.waypoints.length > 0;
    const okN = state.options.filter((o) => !o.error).length;
    const curO = state.options[state.current];
    const curA = curO && !curO.error ? arriveWithRests(state, curO) : null;
    { const cs = $("compare-sum"); if (cs) cs.textContent = okN > 1 ? `出発時刻を変える(${okN}通りを比べた結果)` : "この出発時刻の予想時間を見る"; }
    {  // 1 通りのとき = 比べるボタン。比べたあと = 表(折りたたみ)
      const ask = $("compare-ask"), fold = $("compare-card");
      if (ask && fold) { ask.classList.toggle("hidden", okN > 1); fold.classList.toggle("hidden", okN <= 1); }
      const b = $("compare-go"); if (b && !compareBusy) { b.disabled = false; b.textContent = COMPARE_LABEL; }
      const an = $("compare-ask-note"); if (an && curO && !curO.error) an.textContent = `${state.redo ? "行程を作り直したので、前に比べた結果は消しました。" : ""}今は ${fmtClock(curO.dep)} 発です。出発を前後に 1 時間ずらすと、渋滞で運転時間と到着がどう変わるかを比べられます。`;
    }
    $("compare-title").textContent = multi ? `出発時刻ごとの予想時間(立ち寄り${state.waypoints.length}か所・滞在込み)` : "出発時刻ごとの予想時間";
    { const now = $("compare-now"); if (now) now.textContent = curA ? `今は ${fmtClock(curO.dep)}発 → ${fmtClock(curA.arrive)}ごろ着` : ""; }
    $("compare-head").innerHTML = `<th>出発</th><th>運転${multi ? "(合計)" : ""}</th><th>到着</th><th>渋滞</th>`;
    // 宿の受付終了を過ぎる到着の行には印(dot 指摘 2026-12-05)。受付終了の時刻が分からない宿は、日付をまたぐときだけ
    let lateSeen = "";
    const lateTag = (o, a) => {
      const ht = state.place.type === "lodging" ? hotelTimes(state.place) : null; if (!ht) return "";
      if (jstYmd(a.arrive) !== jstYmd(o.dep)) return '<br><span class="note warn-text">翌日の到着</span>';
      const lc = minutesOf(ht.last_checkin);
      if (lc != null && jstMinutes(a.arrive) > lc) { lateSeen = ht.last_checkin; return '<br><span class="note warn-text">受付後</span>'; }
      return "";
    };
    const rows = state.options.map((o, i) => {
      if (o.error) {
        return `<tr><td class="num">${fmtClock(o.dep)}</td><td colspan="3" class="note">計算できませんでした</td></tr>`;
      }
      const t = o.totals; const a = arriveWithRests(state, o); const cur = i === state.current;
      return `<tr data-i="${i}" class="${[okN > 1 && i === state.bestIndex ? "best" : "", cur ? "cur" : ""].filter(Boolean).join(" ")}"${okN > 1 ? ' tabindex="0" style="cursor:pointer"' : ""}>
        <td class="num">${okN > 1 ? '<span class="cmp-radio" aria-hidden="true"></span>' : ""}${fmtClock(o.dep)}${cur || (okN > 1 && i === state.bestIndex) ? "<br>" : ""}${cur ? '<span class="cmp-tag">表示中</span>' : ""}${okN > 1 && i === state.bestIndex ? '<span class="cmp-tag">運転が最短</span>' : ""}</td>
        <td class="num">${fmtDur(t.driveSec)}</td>
        <td class="num">${fmtClock(a.arrive)}${lateTag(o, a)}</td>
        <td class="num">${delayText(t.driveSec - t.staticSec)}</td></tr>`;
    }).join("");
    $("compare").innerHTML = rows;
    const pick = (i) => {
      showOption(state, i);
      { const st = $("start"); if (st) { st.value = isoJST(state.options[i].dep).slice(11, 16); document.dispatchEvent(new Event("planner:start-set")); } }  // 入力欄の出発時刻も合わせる(作り直しても選んだ時刻のまま)。value の代入では change が出ないので、注記(ux.js)と「選択中の検索条件」(search-context.js)に合図を送る
      const o = state.options[i]; const a = arriveWithRests(state, o);
      const fb = $("compare-fb"); if (fb) fb.textContent = `${fmtClock(o.dep)} 出発に切り替えました。到着は ${fmtClock(a.arrive)} ごろです${a.rests ? `(休憩${a.rests}回込み)` : ""}。上の行程も変わっています。`;
      $("compare").querySelector(`tr[data-i="${i}"]`)?.focus({ preventScroll: true });
    };
    if (okN > 1) $("compare").querySelectorAll("tr[data-i]").forEach((tr) => {
      tr.addEventListener("click", () => pick(Number(tr.dataset.i)));
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(Number(tr.dataset.i)); } });
    });
    const n = curA ? curA.rests : 0;
    const notes = [
      n ? `到着は、選んである休憩(${n}回・1回${CFG.restMinutes}分)${multi ? "と立ち寄り先の滞在" : ""}を入れた時刻です(上の行程と同じ)。` : `到着は休憩なしの時刻です${multi ? "(立ち寄り先の滞在は入っています)" : ""}。休憩は、一覧の「運転の休憩」で入れられます。`,
      okN > 1 ? "「運転が最短」は、比べた中で運転時間がいちばん短い出発時刻です(到着時刻も見て選んでください)。" : "",
      "渋滞 = 過去の傾向を含む予測時間と、渋滞がない場合との差。",
      multi ? "立ち寄り先を出る時刻の混み具合で、次の区間を計算し直しています。" : "",
      state.reduced ? `立ち寄り先が多いため、比べる出発時刻を${state.options.length}つに減らしました。` : "",
      lateSeen ? `「受付後」は、宿のチェックイン受付(〜${lateSeen})を過ぎる到着です。` : "",
    ];
    $("compare-note").textContent = notes.filter(Boolean).join("");
    { const how = $("compare-how"); if (how) how.hidden = !(okN > 1); }  // 表のすぐ上の「行を押すと切り替わります」(選べる行があるときだけ)
  }

  // 前後 1 時間の出発と比べる。表示中の 1 通りは使い回し、足りない 2 通りだけを計算する(立ち寄りがあれば区間の数だけ掛かる)。
  // 行程は勝手に変えない(表に「運転が最短」の札を出すだけ。変えるのは行を押したとき)。失敗しても表示中の行程は残す
  const COMPARE_LABEL = "出発を前後 1 時間ずらして比べる";
  let compareBusy = false;
  async function compareDepartures() {
    const state = lastState; const btn = $("compare-go"), fb = $("compare-ask-fb");
    if (!state || state.stale || compareBusy || !state.compute || !btn) return;
    const cur = state.options[state.current]; if (!cur || cur.error) return;
    const have = new Set(state.options.map((o) => o.dep.getTime())); const day = jstYmd(cur.dep);
    const usable = (d) => jstYmd(d) === day && d.getTime() > Date.now() + 2 * 60 * 1000 && !have.has(d.getTime());
    // 前後 1 時間。過ぎた時刻や日付をまたぐ時刻は使えないので、そのときは 2 時間後(それも無理なら 2 時間前)で埋める
    const cand = [];
    for (const m of [-60, 60, 120, -120]) { if (cand.length >= 2) break; const d = addSec(cur.dep, m * 60); if (usable(d)) cand.push(d); }
    cand.sort((a, b) => a - b);
    if (!cand.length) { if (fb) fb.textContent = "この日のうちに比べられる出発時刻がありません。"; return; }
    compareBusy = true; btn.disabled = true; btn.textContent = "比べています…";
    if (fb) fb.textContent = `${cand.map((d) => fmtClock(d)).join("・")} 発の渋滞予測を調べています。表示中の行程はそのままです。`;
    const seq = planSeq;
    try {
      const got = await state.compute(cand.map(isoJST), () => seq === planSeq && lastState === state && !state.stale);
      if (!got) return;
      const add = got.options.filter((o) => !o.error); const bad = got.options.filter((o) => o.error);
      if (!add.length) throw new Error("no_route");
      if (got.mock) $("mock").style.display = "block";
      state.options = [...state.options, ...add].sort((a, b) => a.dep - b.dep);
      state.current = state.options.indexOf(cur); state.bestIndex = bestOf(state.options, state.place); state.compared = true;
      showOption(state, state.current);
      const fold = $("compare-card"); if (fold) fold.open = true;
      const best = state.options[state.bestIndex]; const diff = Math.round((cur.totals.driveSec - best.totals.driveSec) / 60);
      const cf = $("compare-fb");
      if (cf) cf.textContent = state.bestIndex === state.current || diff <= 0
        ? `${add.map((o) => fmtClock(o.dep)).join("・")} 発と比べました。今の ${fmtClock(cur.dep)} 発が、運転時間のいちばん短い出発時刻です。`
        : `${add.map((o) => fmtClock(o.dep)).join("・")} 発と比べました。運転がいちばん短いのは ${fmtClock(best.dep)} 発(今の ${fmtClock(cur.dep)} 発より約${diff}分短い)です。行程は変えていません。変えるときは、下の行を押してください。`;
      if (fb) fb.textContent = "";
      if (cf && bad.length) cf.textContent += ` ${bad.map((o) => fmtClock(o.dep)).join("・")} 発は計算できませんでした。`;
      fold?.querySelector("summary")?.focus({ preventScroll: true });
    } catch (e) {
      if (fb) fb.textContent = e && e.message === ROUTE_ERRORS.daily ? "今日の経路の計算回数が上限に達したため、比べられませんでした。表示中の行程はそのまま使えます(日付が変わると、また比べられます)。"
        : "ほかの出発時刻を計算できませんでした。表示中の行程はそのまま使えます。少し待ってから、もう一度押してください。";
    } finally {
      compareBusy = false;
      if (lastState === state && state.options.filter((o) => !o.error).length <= 1) { btn.disabled = false; btn.textContent = COMPARE_LABEL; }
    }
  }
  $("compare-go")?.addEventListener("click", compareDepartures);

  const restKey = (c) => baseName(c.stop.name);

  function restBadges(r) {
    return [
      r.stop.kind === "道の駅" ? '<span class="badge">道の駅</span>' : `<span class="badge">${esc(r.stop.kind)}</span>`,
      r.dogRun ? '<span class="badge b-run">ドッグラン</span>' : "",
      r.stop.pet_facility ? '<span class="badge b-pet">ペット施設</span>' : "",
      (r.stop.dog_walk || {}).available ? '<span class="badge b-pet">散歩できる</span>' : "",
      (r.stop.dog_dining || {}).available ? '<span class="badge b-rec">犬同伴で食事</span>' : "",
      r.closure ? `<span class="badge b-closed">${esc(r.closure)}</span>` : "",
    ].join("");
  }

  function restItem(r, at) {
    const fac = (r.stop.facilities || [])[0];
    const notes = (r.stop.facilities || []).map((f) => f.note).filter(Boolean).join(" / ");
    return `<li><span class="time">${fmtClock(at)}</span><span>
      <span class="badge">休憩${CFG.restMinutes}分</span> <b>${esc(r.stop.name)}</b> ${restBadges(r)}<br>
      <span class="note">この区間の運転${fmtDur(r.tSec)}の地点${fac ? ` / ${esc(fac.road)}` : ""}${notes ? ` / ${esc(notes)}` : ""}</span>
      ${fac ? `<br><a href="${esc(fac.url)}" target="_blank" rel="noopener">${esc(fac.operator)}の施設情報</a>` : ""}
    </span></li>`;
  }

  // 選んだ休憩を入れて時刻を組み直す(休憩の分だけ後ろにずらす。ずらした後の混み具合は計算し直さない)
  function withChosenRests(state, o) {
    let cursor = o.dep;
    const legs = o.legs.map((l, k) => {
      const rests = l.cands.filter((c) => state.selected[k]?.has(restKey(c))).sort((a, b) => a.tSec - b.tSec);
      const dep = cursor;
      const arrive = addSec(dep, l.durationSec + rests.length * CFG.restMinutes * 60);
      cursor = k < state.waypoints.length ? addSec(arrive, state.waypoints[k].stayMin * 60) : arrive;
      return { ...l, dep, arrive, rests };
    });
    return legs;
  }

  function showOption(state, i) {
    const changed = state.current !== i;
    { const pd = $("plan-diff"); if (pd) pd.innerHTML = ""; }
    state.current = i;
    renderPlan(state, i);
    renderRestPicker(state, i);
    renderCompare(state); refreshNearbyFb();
    if (changed && (returnState || returnBusy)) invalidateReturn("行きの出発時刻を変えたので、帰りのプランを再計算してください。");
    if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(state);
    refreshChecklist();
  }

  const intervalText = (m) => (m >= 60 ? `${m / 60}時間`.replace(".5時間", "時間30分") : `${m}分`);

  function renderPlan(state, i) {
    const o = state.options[i];
    if (!o || o.error) return;
    const { interval } = state;
    const multi = state.waypoints.length > 0;
    const legs = withChosenRests(state, o);
    const restCount = legs.reduce((s, l) => s + l.rests.length, 0);
    $("plan-title").textContent = `行きの時刻表(${fmtClock(o.dep)}出発${restCount ? `・休憩${restCount}回込み` : ""})`;

    const warns = [];
    legs.forEach((l) => {
      if (!l.needsRest || l.rests.length) return;
      warns.push(l.cands.length
        ? `${l.from.name} → ${l.to.name} は、休憩なしだと前の休憩から約${fmtDur(l.sinceRestAtEnd)}運転します(目安は${intervalText(interval.minutes)}ごと)。一覧の「運転の休憩」から選べます。`
        : `${l.from.name} → ${l.to.name} は運転が長めですが、ルート沿いに休憩できるSA・PA・道の駅が見つかりませんでした(一般道中心のルートの可能性)。途中の道の駅やコンビニ駐車場での休憩を計画してください。`);
    });
    for (const l of legs.filter(isApproxLeg)) {
      warns.push(`${l.from.name} → ${l.to.name} は、位置が地区や市区町村の中心までしか分からないため、この区間の移動時間は正しく計算できていません。実際の位置と移動時間を地図で確認してください。`);
    }
    const last = legs[legs.length - 1];
    const h = jst(last.arrive).h;
    const ht = state.place.type === "lodging" ? hotelTimes(state.place) : null;
    if (ht) {
      const am = jstMinutes(last.arrive), ci = minutesOf(ht.checkin), lc = minutesOf(ht.last_checkin);
      const overnight = jstYmd(last.arrive) !== jstYmd(o.dep);  // 日付をまたいで深夜に着く(翌日の 2 時など)は「早い」ではなく「受付終了後」(dot 指摘 2026-10-03)
      if (overnight) warns.push(`宿への到着が翌日 ${fmtClock(last.arrive)} の深夜になる計算です。チェックイン受付${ht.last_checkin ? `(〜${ht.last_checkin})` : ""}を過ぎるので、出発時刻か日程を見直すか、宿に深夜到着の可否を確認してください。`);
      else if (ci != null && am < ci) warns.push(`宿への到着が${fmtClock(last.arrive)}で、チェックイン開始(${ht.checkin})より${fmtDur((ci - am) * 60)}早い計算です。荷物を預けられるか宿に確認するか、立ち寄り先や近くの場所で時間を調整してください。`);
      else if (lc != null && am > lc) warns.push(`宿への到着が${fmtClock(last.arrive)}で、最終チェックイン(${ht.last_checkin})を過ぎる計算です。出発を早めるか、遅れる旨を宿に連絡してください。`);
      else if (h >= 20 || h < 5) warns.push(`宿への到着が${fmtClock(last.arrive)}になります。チェックインの受付時間を宿に確認してください。`);
    } else if (state.place.type === "lodging" && (h >= 20 || h < 5)) warns.push(`宿への到着が${fmtClock(last.arrive)}になります。チェックインの受付時間を宿に確認してください。`);
    else if (state.place.type !== "lodging") { const hw = hoursWarn(state.place, last.arrive, last.arrive); if (hw) warns.push(hw); else { const lw = loWarn(state.place, last.arrive); if (lw) warns.push(lw.text); } }  // 行き先の営業時間(dot 実地テスト 2026-10-04: 22 時着の公園に注意が出ない)・ラストオーダー(2026-10-25)
    $("plan-warn").innerHTML = warns.map((w) => `<div class="warnbox">${esc(w)}</div>`).join("") + (restCount ? '<p class="note">休憩の分だけ、後ろの時刻をずらしています(ずれた後の渋滞の変化は計算し直していません)。</p>' : "");

    const items = [`<li class="stop"><span class="time">${fmtClock(o.dep)}</span><span><span class="badge b-go">出発</span> <b>${esc(state.origin.name)}</b></span></li>`];
    legs.forEach((l, k) => {
      items.push(`<li class="leg"><span class="time"></span><span class="note">${multi ? `区間${k + 1}: ` : ""}${isApproxLeg(l)
        ? "近くへの移動(位置が大まかなため時間は計算できていません)"
        : `運転${fmtDur(l.durationSec)}(渋滞の影響 ${delayText(l.durationSec - l.staticDurationSec)})`}</span></li>`);
      let restAcc = 0;
      for (const r of l.rests) {
        items.push(restItem(r, addSec(l.dep, r.tSec + restAcc)));
        restAcc += CFG.restMinutes * 60;
      }
      if (k < state.waypoints.length) {
        const w = state.waypoints[k];
        const leave = addSec(l.arrive, w.stayMin * 60);
        items.push(`<li class="stop"><span class="time">${fmtClock(l.arrive)}</span><span>
          <span class="badge b-via">立ち寄り${k + 1}</span> <b>${esc(w.name)}</b> <span class="badge">${esc(w.kind || "地点")}</span><br>
          <span class="note">滞在${fmtStay(w.stayMin)} → ${fmtClock(leave)}発${w.stayMin >= REST_RESET_MIN ? "(ここで休憩した扱い)" : ""}</span>
          ${w.place?.page_url ? `<br><a href="${esc(w.place.page_url)}">施設情報を開く</a>` : ""}
        </span></li>`);
      }
    });
    items.push(`<li class="stop"><span class="time">${fmtClock(last.arrive)}</span><span><span class="badge b-go">到着</span> <b>${esc(state.place.name)}</b></span></li>`);
    $("plan").innerHTML = items.join("");

    // Googleマップ: 立ち寄り先は必ず入れ、選んだ休憩地点は入りきる分だけ(経由地は9か所まで)
    const via = [];
    const restSlots = 9 - state.waypoints.length;
    let restUsed = 0;
    legs.forEach((l, k) => {
      for (const r of l.rests) if (restUsed < restSlots) { via.push(`${r.stop.lat},${r.stop.lon}`); restUsed++; }
      if (k < state.waypoints.length) via.push(`${state.waypoints[k].lat},${state.waypoints[k].lon}`);
    });
    const nav = new URL("https://www.google.com/maps/dir/");
    nav.searchParams.set("api", "1");
    // 現在地から出発する場合は origin を付けない(Googleマップが端末の現在地を使うので、位置をURLに残さない)
    if (!state.origin.isCurrentLocation) nav.searchParams.set("origin", `${state.origin.lat},${state.origin.lon}`);
    nav.searchParams.set("destination", `${state.place.name} ${state.place.area}`);
    nav.searchParams.set("travelmode", "driving");
    if (via.length) nav.searchParams.set("waypoints", via.join("|"));
    const label = [multi ? "立ち寄り先" : "", restCount ? "休憩地点" : ""].filter(Boolean).join("・");
    $("plan-actions").innerHTML = `<a href="${esc(nav.toString())}" target="_blank" rel="noopener">${label ? label + "つきで" : ""}Googleマップを開く</a>`;
    renderMap(state);
  }

  // 地図(route-map.js)に渡す表示データ。往路は選択中の出発時刻の各区間の経路、帰りは計算済みなら点線で
  function renderMap(state) {
    if (!window.RouteMap) return;
    const o = state.options[state.current];
    if (!o || o.error) { window.RouteMap.hide(); return; }
    const legs = withChosenRests(state, o);
    const rs = returnState && returnState.place && returnState.place.id === state.place.id ? returnState : null;
    const stopPt = (r) => ({ lat: r.stop.lat, lon: r.stop.lon, name: r.stop.name, kind: r.stop.kind, note: r.dogRun ? "・ドッグランあり" : "" });
    // approx: 位置が市町村などの代表点(地図の印と詳細に「位置は地域の目安」と出す。座標は補わない)
    const wpPt = (w) => ({ lat: w.lat, lon: w.lon, name: w.name, kind: w.kind, stayMin: w.stayMin, url: w.place?.page_url,
      approx: Boolean(w.approx ?? (w.place && w.place.geocode.precision !== "facility")) });
    const data = {
      origin: state.origin.isCurrentLocation ? { ...state.origin, name: "現在地(約100m単位)" } : state.origin,
      destination: { lat: state.place.geocode.lat, lon: state.place.geocode.lon, name: state.place.name, url: state.place.page_url,
        kind: TYPE_LABEL[state.place.type], approx: state.place.geocode.precision !== "facility" },
      waypoints: state.waypoints.map(wpPt),
      rests: legs.flatMap((l) => l.rests.map(stopPt)),
      legs: legs.map((l) => ({ points: l.points, back: false })),
    };
    if (rs) {
      const rl = returnLegsWithRests(rs);
      data.returnWaypoints = rs.waypoints.map(wpPt);
      data.returnRests = rl.flatMap((l) => l.rests.map(stopPt));
      data.legs.push(...rl.map((l) => ({ points: l.points, back: true })));
    }
    data.summary = `${fmtClock(o.dep)}出発の経路${state.waypoints.length ? `(立ち寄り${state.waypoints.length}か所)` : ""}${rs ? "・帰りは点線" : ""}。黒い丸(数字)を押すと、立ち寄りの候補が広がります。`;
    data.candidates = mapCandidates(state, legs);
    data.candidateKm = CAND_KM;
    data.maxWaypoints = MAX_WAYPOINTS;
    data.stayChoices = STAY_CHOICES;
    data.onApply = (picks) => applyMapPicks(state, picks);
    window.RouteMap.render(data);
  }

  // ---- 地図の中継地候補(段階3)
  // 選択中の出発時刻の経路(立ち寄りを含む全区間)から直線 CAND_KM 以内の、位置が施設まで分かるおでかけ先と、
  // 進行方向で使える SA・PA・道の駅(各区間の休憩候補と同じ判定)。宿・行き先・すでに立ち寄りに入れた場所は出さない。
  // 候補はこの経路に固定(追加後の経路から候補を取り直すと候補が際限なく広がるため)。再計算は「立ち寄りに入れて再計算」でだけ行う
  const CAND_KM = 8;
  const CAND_MAX = 200;
  const candCategory = (v) => {
    if (v.stop) return "rest";
    const ks = v.place?.kinds || [];
    for (const [k, c] of [["run", "run"], ["cafe", "cafe"], ["park", "park"], ["travel", "park"], ["animal", "animal"], ["shopping", "shopping"], ["rest-stop", "rest"]]) if (ks.includes(k)) return c;
    return "other";
  };
  // 経路上の最寄り頂点までの走行距離(km)。候補を経路に沿った順に並べるために使う
  function routeAlong(points, cum, p) {
    let best = Infinity, idx = 0;
    for (let i = 0; i < points.length; i++) { const d = km(points[i], p); if (d < best) { best = d; idx = i; } }
    return cum[idx];
  }
  function mapCandidates(state, legs) {
    const points = legs.flatMap((l) => l.points || []);
    if (points.length < 2) return [];
    const cum = cumulative(points);
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const [la, lo] of points) { minLat = Math.min(minLat, la); maxLat = Math.max(maxLat, la); minLon = Math.min(minLon, lo); maxLon = Math.max(maxLon, lo); }
    const m = CAND_KM / 80;  // 緯度 1 度 ≈ 111km。前絞りの箱は少し広めに
    const used = new Set(state.waypoints.map((w) => w.input));
    const restOK = new Set(legs.flatMap((l) => l.cands.map((c) => c.stop.name)));
    const out = [];
    for (const [label, v] of wpByLabel) {
      if (used.has(label)) continue;
      if (v.place ? (v.place.id === state.place.id || v.place.type === "lodging" || v.approx) : !restOK.has(v.name)) continue;
      if (v.lat < minLat - m || v.lat > maxLat + m || v.lon < minLon - m || v.lon > maxLon + m) continue;
      const distance = distanceToRoute([v.lat, v.lon], points);
      if (!(distance <= CAND_KM)) continue;
      const hints = v.place?.dog_hints || {};
      out.push({ id: v.place ? `place:${v.place.id}` : `stop:${v.name}|${Number(v.lat).toFixed(4)},${Number(v.lon).toFixed(4)}`, label, lat: v.lat, lon: v.lon, name: v.name, cat: candCategory(v),
        area: v.place ? v.place.area || "" : v.kind, kind: v.stop ? v.kind : "", url: v.place?.page_url, distance, along: routeAlong(points, cum, [v.lat, v.lon]),
        dogRun: Boolean(v.stop?.dog_run), checkedAt: v.place?.checked_at || "", cert: Boolean(hints.cert_required), theme: v.place?.theme || "" });
    }
    return out.sort((a, b) => a.distance - b.distance).slice(0, CAND_MAX).sort((a, b) => a.along - b.along);
  }
  // 地図から再計算する前のプラン(同じ出発時刻で、運転時間の差と滞在込み到着の差を出すため)
  let planBaseline = null;
  function renderPlanDiff(state) {
    const box = $("plan-diff"); if (!box) return;
    const b = planBaseline; planBaseline = null;
    if (!b) { box.innerHTML = ""; return; }
    const idx = state.options.findIndex((o) => !o.error && o.dep.getTime() === b.depMs);
    if (idx < 0) { box.innerHTML = `<p class="note">再計算前(${esc(b.label)}出発)と同じ出発時刻の結果が無いため、時間の差は出せません。</p>`; return; }
    if (state.current !== idx) showOption(state, idx);  // 差を見比べられるよう、同じ出発時刻のプランを表示する
    const o = state.options[idx];
    // 到着は、画面に出ている時刻(選んである休憩を入れた時刻)どうしで比べる。運転時間が減るのは、道順が変わるとき
    const legsNow = withChosenRests(state, o); const nowArr = legsNow[legsNow.length - 1].arrive; const restNamesNow = legsNow.flatMap((l) => l.rests.map((r) => r.stop.name));
    const dd = Math.round((o.totals.driveSec - b.driveSec) / 60), da = Math.floor(nowArr.getTime() / 60000) - Math.floor(b.shownMs / 60000);
    const sgn = (m) => (m > 0 ? `+${m}分` : m < 0 ? `−${-m}分` : "変わらず");
    const names = state.waypoints.map((w) => w.name).join("・");
    box.innerHTML = `<div class="diffbox"><b>${esc(names)} を行きの行程に入れました。</b><br>到着は <b>${fmtClock(new Date(b.shownMs))} → ${fmtClock(nowArr)}ごろ</b>(${sgn(da)}。立ち寄りの滞在を含む)。運転時間は ${sgn(dd)}${dd < 0 ? "(道順が変わるため)" : ""}。${restNamesNow.join("・") !== (b.restNames || []).join("・") ? `<br>休憩の場所が変わりました: ${esc((b.restNames || []).join("・") || "なし")} → <b>${esc(restNamesNow.join("・") || "なし")}</b>(「運転の休憩」で変えられます)。` : ""}<br><a href="#itinerary-card">行程表で見る ↓</a>${state.waypoints.length < 3 ? ` ・ <a href="#map-card">地図でもう1か所選ぶ</a>` : ""}</div>`;
  }
  // 地図で選んだ候補を立ち寄り行に入れて再計算する。既存の立ち寄りと合わせて経路に沿った順に並べ、MAX_WAYPOINTS を超える分は入れない
  function applyMapPicks(state, picks) {
    const o = state.options[state.current];
    const shown = withChosenRests(state, o);
    planBaseline = { depMs: o.dep.getTime(), driveSec: o.totals.driveSec, arriveMs: o.finalArrive.getTime(), shownMs: shown[shown.length - 1].arrive.getTime(), rests: shown.reduce((s, l) => s + l.rests.length, 0), restNames: shown.flatMap((l) => l.rests.map((r) => r.stop.name)), waypoints: state.waypoints.length, label: fmtClock(o.dep) };
    const points = o.legs.flatMap((l) => l.points || []); const cum = cumulative(points);
    const existing = [...$("wps").children]
      .map((row) => ({ label: row.querySelector(".wp-q").value, stayMin: Number(row.querySelector(".wp-stay").value) }))
      .filter((w) => w.label && wpByLabel.has(w.label))
      .map((w) => ({ ...w, name: wpByLabel.get(w.label).name, along: routeAlong(points, cum, [wpByLabel.get(w.label).lat, wpByLabel.get(w.label).lon]) }));
    const fresh = picks.filter((p) => wpByLabel.has(p.label) && !existing.some((e) => e.label === p.label)).sort((a, b) => a.along - b.along);
    const room = Math.max(0, MAX_WAYPOINTS - existing.length);
    const used = [...existing, ...fresh.slice(0, room)].sort((a, b) => a.along - b.along), over = fresh.slice(room);  // 既存の立ち寄りは残し、空き枠だけ足す
    singleDeparture = isoJST(o.dep);  // 再計算は選択中の出発時刻 1 本(比較条件を固定)
    $("wps").replaceChildren();
    for (const w of used) addWaypointRow(w.label, w.stayMin);
    renumberWaypoints();
    $("form").requestSubmit();
    return { used, over };
  }

  // 二本目: 運転が長い区間(前の休憩から目安の間隔を超える区間)だけ、ルート沿いのSA・PA・道の駅から休憩場所を選ぶ
  function renderRestPicker(state, i) {
    const o = state.options[i];
    const box = $("rest-pick");
    { const fb = $("rest-fb"); if (fb) fb.textContent = ""; }
    if (!o || o.error) { box.innerHTML = ""; return; }
    const { interval } = state;
    $("rest-intro").innerHTML = `運転が45分以上続く区間の SA・PA・道の駅です。おすすめは最初から入っています(外せます)。チェックした休憩は、1回${CFG.restMinutes}分ずつ到着時刻に入ります。<details class="rest-how"><summary>休憩の目安と「おすすめ」の決め方</summary><p>前の休憩から${esc(intervalText(interval.minutes))}を超える区間に「目安を超える区間」の印を付けています${interval.reasons.length ? `(${esc(interval.reasons.join("・"))}のため${esc(intervalText(interval.minutes))}ごと)` : "(成犬は2時間ごとが目安)"}。「おすすめ」は、目安の時間に近い場所から、ドッグラン・ペット施設・SA・PAを優先して選んだものです。</p></details>`;
    const long = o.legs.map((l, k) => [l, k]).filter(([l]) => l.needsRest || l.durationSec >= 45 * 60);
    if (!long.length) {
      box.innerHTML = `<p class="note">運転45分以上の区間がないので、休憩の候補は出しません。途中で休みたいときは、上の立ち寄り先にSA・PA・道の駅を入れてください。</p>`;
      return;
    }
    box.innerHTML = long.map(([l, k]) => {
      const rec = new Set(l.recommended.map(restKey));
      const rows = l.cands.map((c) => {
        const key = restKey(c), fac = (c.stop.facilities || [])[0];
        return `<label class="rest-opt"><input type="checkbox" data-leg="${k}" value="${esc(key)}"${state.selected[k]?.has(key) ? " checked" : ""}>
          <span><b>${esc(c.stop.name)}</b> ${restBadges(c)}${rec.has(key) ? '<span class="badge b-rec">おすすめ</span>' : ""}<br>
          <span class="note">この区間の運転${fmtDur(c.tSec)}の地点${fac?.road ? ` / ${esc(fac.road)}` : ""}</span></span></label>`;
      }).join("");
      return `<div class="rest-leg"><h3>${esc(l.from.name)} → ${esc(l.to.name)}${l.needsRest ? ' <span class="badge b-rec">目安を超える区間</span>' : ' <span class="badge">任意</span>'}</h3>
        <p class="note">運転${fmtDur(l.durationSec)}${l.sinceRestAtStart > 0 ? `(前の休憩から通算 約${fmtDur(l.sinceRestAtEnd)})` : ""}</p>
        ${rows ? `${rec.size ? `<button type="button" class="sub rest-rec" data-leg="${k}">おすすめを選ぶ</button>` : ""}<div class="rest-list">${rows}</div>`
          : '<p class="note">ルート沿いに休憩できるSA・PA・道の駅が見つかりませんでした。途中の道の駅やコンビニ駐車場での休憩を計画してください。</p>'}</div>`;
    }).join("");
    const update = () => {
      const key = restPrefKey(state.origin, state.place); const seen = new Set(o.legs.flatMap((l) => l.cands.map(restKey)));
      if (restPref && restPref.key === key && restPref.seen) for (const n of restPref.seen) seen.add(n);
      restPref = { key, names: new Set(state.selected.flatMap((s) => (s ? [...s] : []))), seen }; { const pd = $("plan-diff"); if (pd) pd.innerHTML = ""; } renderPlan(state, state.current); renderCompare(state); refreshNearbyFb(); if (returnState || returnBusy) invalidateReturn("行きの休憩を変えたので、帰りのプランを再計算してください。"); if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(state); refreshChecklist(); restFeedback(state);
    };
    box.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener("change", () => {
      const k = Number(cb.dataset.leg);
      const set = state.selected[k] || (state.selected[k] = new Set());
      if (cb.checked) set.add(cb.value); else set.delete(cb.value);
      update(); inlineFb(box, cb.closest("label"), "afterend", $("rest-fb")?.textContent);
    }));
    box.querySelectorAll(".rest-rec").forEach((btn) => btn.addEventListener("click", () => {
      const k = Number(btn.dataset.leg);
      const l = o.legs[k];
      state.selected[k] = new Set(l.recommended.map(restKey));
      box.querySelectorAll(`input[data-leg="${k}"]`).forEach((cb) => { cb.checked = state.selected[k].has(cb.value); });
      update(); inlineFb(box, btn, "afterend", $("rest-fb")?.textContent);
    }));
  }

  // 行きの休憩の初期値: おすすめを入れておく(外せる)。利用者が休憩を選び直したあとの再計算(地図で立ち寄りを足すなど)では、選んだ休憩を名前で引き継ぐ(外した休憩を勝手に戻さない)
  let restPref = null;  // { key, names, seen } 利用者が行きの休憩を変えたとき。seen = そのとき候補に出ていた休憩(見たうえで外したものと、まだ見ていないものを分ける)
  const restPrefKey = (origin, place) => `${place.id}|${Number(origin.lat).toFixed(3)},${Number(origin.lon).toFixed(3)}`;
  function initialRests(o, origin, place) {
    if (restPref && restPref.key === restPrefKey(origin, place)) return o.legs.map((l) => {
      const kept = l.cands.map(restKey).filter((n) => restPref.names.has(n));
      // 経路が変わって選んだ休憩が 1 つも残らない区間: まだ見ていないおすすめは入れておく(休憩ゼロのままにしない)。見たうえで外した休憩は戻さない
      const fresh = kept.length ? [] : l.recommended.map(restKey).filter((n) => !(restPref.seen && restPref.seen.has(n)));
      return new Set([...kept, ...fresh]);
    });
    restPref = null;
    return o.legs.map((l) => new Set(l.recommended.map(restKey)));
  }

  // 手応えの文を、操作した行のそばに 1 つだけ出す(区画の終わりの status と同じ文。読み上げは status 側に任せる)
  function inlineFb(box, at, where, text) {
    box.querySelectorAll(".fb-inline").forEach((e) => e.remove());
    if (!at || !text) return;
    const p = document.createElement("p"); p.className = "fb-inline"; p.setAttribute("aria-hidden", "true"); p.textContent = text;
    at.insertAdjacentElement(where, p);
  }
  // 休憩を選んだ手応え: その場で、回数と行き先に着く時刻を出す(上のプランまで戻らなくてよいように)
  function restFeedback(state) {
    const fb = $("rest-fb"); if (!fb) return;
    const o = state.options[state.current]; if (!o || o.error) { fb.textContent = ""; return; }
    const legs = withChosenRests(state, o); const n = legs.reduce((sum, l) => sum + l.rests.length, 0);
    const last = legs[legs.length - 1];
    fb.textContent = n ? `休憩${n}回(計${n * CFG.restMinutes}分)を行きの行程に入れました。${last ? `行き先に着くのは ${fmtClock(last.arrive)} ごろです。` : ""}` : "休憩は入っていません。";
  }

  // 行程表の到着の行に出す、宿の犬の大きさ・頭数(掲載情報の文をそのまま 1 文。書き換えない。前後を省いたら「…」を付け、全文は下の宿の欄)
  const DOG_LINE_MAX = 70;
  function dogLine(place) {
    if (!place || place.type !== "lodging") return "";
    const e = Object.entries(place.facts || {}).find(([k]) => /対象犬|頭数/.test(k)); if (!e) return "";
    const ss = String(e[1] || "").trim().split(/(?<=。)/).filter((s) => s.trim()); if (!ss.length) return "";
    const hit = (s) => /頭|匹|小型|中型|大型|kg|キロ|サイズ/i.test(s);
    let i = ss.findIndex(hit); const found = i >= 0; if (!found) i = 0;
    let j = i + 1, s = ss[i];
    while (j < ss.length && hit(ss[j]) && (s + ss[j]).trim().length <= DOG_LINE_MAX) s += ss[j++];  // 大きさ・頭数の文が続くときは、70 字までつなげる
    s = s.trim(); const cut = s.length > DOG_LINE_MAX; if (cut) s = s.slice(0, DOG_LINE_MAX);
    const more = cut || i > 0 || j < ss.length;
    return `<br><span class="note itin-dog"><b>${found ? "犬の大きさ・頭数" : "犬の条件"}(掲載情報${more ? "の一部" : ""}):</b> ${i > 0 ? "…" : ""}${esc(s)}${cut || j < ss.length ? "…" : ""} <span class="nw">(${more ? "全文と料金" : "料金など"}は下の宿の欄)</span></span>`;
  }

  // 宿・行き先の区画(行程の途中にあるので短く保つ)。見せるのは: 写真・名前・チェックイン・うちの子の条件との食い違い・予約の前に確かめる犬の条件・この日の空室と予約先。
  // 設備などの残りの項目・もしものときの施設・主要駅からの時間は折りたたみ。同じ行き先で作り直したときは、開けていた折りたたみを開けたままにする
  const DEST_KEY_FACTS = /対象犬|頭数|料金|予約前|犬の条件|同伴条件|証明/;
  // 公式リンクの名前: 押した先(公式サイト)と、そこで何をするかまで書く。元の名前に予約サイト名があるものはそのまま
  const officialLabel = (l, lodging) => {
    const s = String(l.label || "");
    if (/Yahoo|じゃらん|一休|楽天|JTB|予約/.test(s)) return s;
    const site = lodging ? "宿の公式サイト" : "公式サイト";
    if (/アクセス/.test(s)) return `${site}でアクセスを見る ↗`;
    if (/客室|設備/.test(s)) return `${site}で客室・設備を見る ↗`;
    if (/条件/.test(s)) return `${site}で条件を確かめる ↗`;
    return `${site}を開く ↗`;
  };
  // 公式リンク(2 つまで)の名前。同じ名前が並ぶときは、2 つ目を「別のページ」にする
  const officialLabels = (list, lodging) => { const ls = list.map((l) => officialLabel(l, lodging)); if (ls.length === 2 && ls[0] === ls[1]) ls[1] = ls[1].replace("公式サイト", "公式サイトの別のページ"); return ls; };
  function renderDestination(place, profile) {
    const card = $("dest-card"); const lodging = place.type === "lodging";
    const same = card.dataset.place === place.id;
    const wasOpen = (cls) => same && Boolean(card.querySelector(`details.${cls}`)?.open);
    const keep = { facts: wasOpen("dest-facts"), help: wasOpen("dest-help-fold"), drive: wasOpen("dest-drive-fold") };
    const all = Object.entries(place.facts || {});
    let key = all.filter(([k]) => DEST_KEY_FACTS.test(k)).slice(0, 4);
    if (!key.length) key = all.slice(0, 2);
    const rest = all.filter((e) => !key.includes(e));
    const fact = ([k, v]) => `<p class="dest-fact"><b>${esc(k)}:</b> ${esc(v)}</p>`;
    const warns = [];
    const h = place.dog_hints || {};
    if (profile.size !== "small" && (h.small_dog_only_mention || (h.weight_limit_kg_mentions || []).some((kg) => kg <= 10))) {
      warns.push("掲載情報に小型犬向け・体重制限の記載があります。うちの子が対象か、条件を確認してください。");
    }
    if (profile.heatCycle) warns.push("ヒート中(発情期)は受け入れない宿・ドッグランが多いです。予約前に施設へ確認してください。");
    if (h.cert_required) warns.push(profile.vaccine ? "ワクチン・狂犬病の証明書の提示・持参が条件です(公式の条件文を確認)。忘れずに持っていきましょう。" : "ワクチン・狂犬病の証明書の提示・持参が条件の行き先です。証明書がないと利用できません。");
    else if (h.vaccine_required) warns.push("ワクチン接種済みが掲載条件です。証明書について：この条件は自動照合できません。上の掲載条件を確認してください");
    const seen = new Set();
    const official = (place.links || []).filter((l) => !l.affiliate && l.url && !seen.has(l.url) && seen.add(l.url)).slice(0, 2);
    const labels = officialLabels(official, lodging);
    const aff = (place.links || []).filter((l) => l.affiliate).slice(0, 1);
    const affHtml = aff.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener sponsored">${esc(wankoStayCta(l.url))}</a>`).join("");
    const ht = hotelTimes(place);
    card.dataset.place = place.id; card.dataset.driveOpen = keep.drive ? "1" : "";
    card.innerHTML = `
      ${place.photo ? `<img class="dest-photo" src="${esc(place.photo)}" alt="${esc(place.name)}の写真(楽天トラベル提供)" loading="lazy">` : ""}
      <h2 id="dest-title" tabindex="-1">${esc(place.name)} <span class="badge">${esc(TYPE_LABEL[place.type])}</span></h2>
      <p class="note">${esc(place.area)}${place.theme ? " / " + esc(place.theme) : ""}${place.co_sleep ? " / " + esc(place.co_sleep) : ""}</p>
      ${ht ? `<p class="note"><b>チェックイン:</b> ${esc(ht.checkin || "—")}${ht.last_checkin ? `〜${esc(ht.last_checkin)}` : ""} ／ <b>チェックアウト:</b> ${esc(ht.checkout || "—")} <span class="note">(楽天トラベル掲載情報・${esc((ht.fetched_at || "").slice(0, 10))}時点。プランによって異なる場合があります)</span></p>` : ""}
      ${warns.map((w) => `<div class="warnbox">${esc(w)}</div>`).join("")}
      ${key.length ? `<div class="dest-key"><h3>${lodging ? "予約の前に確かめる犬の条件" : "行く前に確かめる犬の条件"} <span class="note">(掲載情報${place.checked_at ? `・${esc(place.checked_at)} 確認` : ""})</span></h3>${key.map(fact).join("")}</div>` : ""}
      ${lodging ? '<div id="dest-booking"></div>' : ""}
      ${lodging && affHtml ? `<div class="actions dest-book-alt" id="dest-aff">${affHtml}</div>` : ""}
      ${rest.length ? `<details class="fold dest-facts"${keep.facts ? " open" : ""}><summary>ほかの条件・設備を見る(${rest.length}項目)</summary>${rest.map(fact).join("")}</details>` : ""}
      <div class="actions">
        <a href="${esc(place.page_url)}" target="_blank" rel="noopener">わんことのじかんで条件を見る</a>
        ${official.map((l, i) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(labels[i])}</a>`).join("")}
        ${lodging ? "" : affHtml}
      </div>
      ${lodging ? "" : '<div id="dest-booking"></div>'}
      <details class="fold dest-help-fold hidden"${keep.help ? " open" : ""}><summary>近くの動物病院・薬局を見る</summary><div id="dest-help"></div></details>
      <div id="dest-drive"></div>
      ${place.checked_at ? `<p class="note photo-note">掲載情報の確認日: ${esc(place.checked_at)}${place.photo ? "・写真は楽天トラベル提供" : ""}</p>` : ""}`;
  }

  const KIND_JA = { run: "ドッグラン", cafe: "カフェ", park: "公園", travel: "観光", animal: "動物", shopping: "買い物", "rest-stop": "休憩" };
  const kindsJa = (p) => (p.kinds || []).map((k) => KIND_JA[k] || k).join("・");
  let nearbyOpen = false, nearbyOpenFor = "";  // 「ほか N 件も見る」を押したか(行き先ごと)
  function renderNearby(place) {
    if (nearbyOpenFor !== place.id) { nearbyOpenFor = place.id; nearbyOpen = false; const fb = $("nearby-fb"); if (fb) fb.textContent = ""; }
    const here = [place.geocode.lat, place.geocode.lon];
    // 宿は出さない(行き先の近くで犬と行けるおでかけ先だけ)
    const certOK = hasCert();
    let certHidden = 0;
    const list = PLACES.filter((p) => p.id !== place.id && p.page_url && p.type === "spot")
      .filter((p) => { if (!certOK && (p.dog_hints || {}).cert_required) { certHidden++; return false; } return true; })
      .map((p) => ({ p, d: km(here, [p.geocode.lat, p.geocode.lon]) }))
      .filter((x) => x.d <= CFG.nearbyKm && x.d >= 0.15)  // 同じ敷地(0km)の別カードは出さない
      .sort((a, b) => compareDestinations(a.p, b.p))
      .map(({ p, d }) => {
        try {
          const url = new URL(p.page_url, location.href);
          return ["http:", "https:"].includes(url.protocol) ? { p, d, href: url.href } : null;
        } catch { return null; }
      })
      .filter(Boolean);
    const select = $("nearby-select");
    select.replaceChildren(new Option("掲載先を選ぶと、ここに詳細が出ます", ""));
    for (const type of ["spot"]) {
      const group = document.createElement("optgroup");
      group.label = `${TYPE_LABEL[type]}（50音順）`;
      for (const { p, d, href } of list.filter((x) => x.p.type === type)) {
        group.appendChild(new Option(`${p.name}（直線 約${Math.round(d)}km・地域の目安）`, href));
      }
      if (group.children.length) select.appendChild(group);
    }
    $("nearby-select-hint").textContent = (certHidden ? `証明書が必要な${certHidden}件は非表示(「証明書を持っていく」にチェックすると出ます)。` : "") + `行き先から直線${CFG.nearbyKm}km以内のおでかけ先を50音順で表示（宿は除く。読み未登録の英字名は末尾）。地域の代表点を含む目安です。選ぶと、下に詳細と「この場所を行程に入れる」が出ます。`;
    // 選んだ掲載先の詳細をその場に出す(別タブはプルダウンからだとブラウザに止められるため、2026-10-04)
    const byHref = new Map(list.map((x) => [x.href, x]));
    select.onchange = () => {
      const box = $("nearby-detail"); if (!box) return;
      const x = byHref.get(select.value); if (!x) { box.innerHTML = ""; return; }
      const { p, d, href } = x; const t = nearbyMinutes(place.id, p, d);
      const facts = Object.entries(p.facts || {}).filter(([k]) => /犬の条件|同伴|証明|料金|営業|雨の日|持ち物|出発前/.test(k)).slice(0, 6);
      const inList = document.querySelector(`.nb-pick[value="${CSS.escape(p.id)}"]`);
      box.innerHTML = `<div class="nearby-detail-card"><h4>${esc(p.name)} <span class="badge">${esc(kindsJa(p) || TYPE_LABEL[p.type])}</span></h4>
        <p class="note">${esc(p.area || "")} ・ 車で約${t.min}分(${t.km}km${t.exact ? "" : "・直線からの目安"})${p.checked_at ? ` ・ 公式確認 ${esc(p.checked_at)}` : ""}</p>
        ${p.theme ? `<p>${esc(p.theme)}</p>` : ""}
        ${facts.length ? `<dl class="nearby-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        <div class="actions"><button type="button" class="primary nearby-add" data-id="${esc(p.id)}">${inList && inList.checked ? "行程に入っています" : "この場所を行程に入れる"}</button><a href="${esc(planHref(href))}" target="_blank" rel="noopener">施設ページで犬の条件を見る ↗</a></div></div>`;
      const add = box.querySelector(".nearby-add");
      if (add) add.onclick = () => { if (!document.querySelector(`.nb-pick[value="${CSS.escape(p.id)}"]`)) { forcedNearby.add(p.id); renderNearbyPicker(place, list); } const cb = document.querySelector(`.nb-pick[value="${CSS.escape(p.id)}"]`); if (cb && !cb.checked) { cb.checked = true; cb.dispatchEvent(new Event("change", { bubbles: true })); } add.textContent = `行程に入れました(${document.querySelector(`.nb-day[data-id="${CSS.escape(p.id)}"]`)?.value === "2" ? "帰る日" : "到着日"}・1時間)`; add.disabled = true; };
    };
    $("nearby-card").classList.toggle("hidden", !list.length);
    renderNearbyPicker(place, list);
    { const fn = $("nearby-find-n"); if (fn) fn.textContent = `(${list.length}件・50音順)`; }
  }


  // ---------------------------------------------------------------- 主要駅からの走行時間(OSRM 前計算)・近くの掲載先の行程

  let DRIVE = null; // drive_times.json
  let HOURS = {};   // outing_hours.json: おでかけ先の営業時間 {id: {open, close, closed_days, season, url}}(公式で確認したもの)
  let TIMES = {};   // lodging_times.json: 宿ごとのチェックイン・最終チェックイン・チェックアウト(楽天トラベル掲載情報)
  const hotelTimes = (place) => (place && TIMES[place.id] && (TIMES[place.id].checkin || TIMES[place.id].checkout)) ? TIMES[place.id] : null;
  const minutesOf = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const jstMinutes = (d) => { const j = jst(d); return j.h * 60 + j.mi; };
  // 宿に着いてからのチェックインの時間(手続き・荷物・犬の足ふきなどのおおよそ。2026-12-06 オーナー判断、4 者とも 30 分)。
  // 着いた時点でチェックインできる(開始以降の到着)ときだけ、到着日のおでかけの前に入れる。開始前の到着は、そのまま出かけて宿へ戻ったときに手続きをする
  const CHECKIN_MIN = 30;
  const checkinOnArrival = (state, arrive) => {
    if (state.place.type !== "lodging") return false;
    const o = state.options[state.current]; if (jstYmd(arrive) !== jstYmd(o.dep)) return false;  // 日付をまたいだ深夜は受付を過ぎた注意が出る場面。チェックインの時間は入れない
    const ht = hotelTimes(state.place); const ci = ht ? minutesOf(ht.checkin) : null;
    return jstMinutes(arrive) >= (ci != null ? ci : 15 * 60);
  };
  const afterCheckin = (state, arrive) => (checkinOnArrival(state, arrive) ? addSec(arrive, CHECKIN_MIN * 60) : arrive);
  // おでかけ先の営業時間(掲載情報に「営業時間 10:00〜17:00」などと書いてあるものだけ。季節や曜日の違いは見ないので目安)
  const HOURS_RE = /(?:営業時間|営業|開園|開館|利用時間)[^\d。]{0,8}(\d{1,2})[:：](\d{2})\s*[〜~～\-－ー]\s*(\d{1,2})[:：](\d{2})/;
  const placeHours = (p) => {
    if (!p || p.type === "lodging") return null;
    const hd = HOURS[p.id];  // 公式で確認した営業時間を優先(掲載情報の文より新しい)
    if (hd && /^\d{1,2}:\d{2}$/.test(hd.open || "") && /^\d{1,2}:\d{2}$/.test(hd.close || "")) {
      const [oh2, om] = hd.open.split(":").map(Number), [ch, cm] = hd.close.split(":").map(Number);
      return { open: oh2 * 60 + om, close: ch * 60 + cm, text: `営業時間 ${hd.open}〜${hd.close}${hd.closed_days ? `・定休 ${hd.closed_days}` : ""}`, src: "公式情報" };
    }
    const m = HOURS_RE.exec(Object.values(p.facts || {}).join(" "));
    return m ? { open: +m[1] * 60 + +m[2], close: +m[3] * 60 + +m[4], text: `営業時間 ${m[1]}:${m[2]}〜${m[3]}:${m[4]}` } : null;
  };
  const hoursText = (p) => (placeHours(p) || {}).text || "営業時間";
  // 2026-10-25 ランチのラストオーダー(Codex A09「到着＋注文＋食事がラストオーダーに収まるか」)。
  //  掲載情報に「LO15時」「L.O.13:30」「ラストオーダー 16:00」などと書いてある店だけ時刻で照合する。季節・曜日で時刻が違う店は全部の値を出し、早い方で注意する。
  //  書いていない店は推測しない(閉店の 1 時間前を過ぎた到着のときだけ「店に確認」と出す)。席に着いて注文するまでを 15 分とみる
  const LO_RE = /(?:L\.?\s?O\.?|ＬＯ|ラストオーダー|オーダーストップ)\s*[：:]?\s*(\d{1,2})(?:\s*[:：時]\s*(\d{2})?)?/g;
  const ORDER_MIN = 15;
  const isDining = (p) => !!p && p.type !== "lodging" && (((p.kinds || []).includes("cafe")) || ((p.dog_dining || {}).available === true));
  const placeLO = (p) => {
    if (!p || p.type === "lodging") return [];
    const t = Object.values(p.facts || {}).join(" ");
    const out = new Set();
    for (const m of t.matchAll(LO_RE)) { const h = +m[1], mi = m[2] ? +m[2] : 0; if (h >= 6 && h <= 23 && mi < 60) out.add(h * 60 + mi); }
    return [...out].sort((a, b) => a - b);
  };
  const loClock = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
  const loWarn = (p, arrive) => {
    const los = placeLO(p); const a = jstMinutes(arrive) + ORDER_MIN;
    if (los.length) {
      const txt = los.length > 1 ? `ラストオーダー ${los.map(loClock).join("・")}(時間帯・季節・曜日で違います)` : `ラストオーダー ${loClock(los[0])}`;
      if (a > los[los.length - 1]) return { short: "ラストオーダーに間に合わない計算", text: `${p.name}に${fmtClock(arrive)}に着くと、席に着いて注文するまで約${ORDER_MIN}分として、${txt}(掲載情報)に間に合わない計算です。食事をするなら到着を早めるか、別の店を選んでください。` };
      if (a > los[0]) return { short: "早い方のラストオーダーは過ぎる", text: `${p.name}は${txt}(掲載情報)。${fmtClock(arrive)}着だと早い方のラストオーダーは過ぎます。時間帯(ランチとディナーなど)・季節・曜日のどれで分かれているか、行く日のラストオーダーを店に確認してください。` };
      return null;
    }
    const h = placeHours(p);
    if (isDining(p) && h && h.close > h.open) {
      const arr = jstMinutes(arrive);
      if (arr < h.close && arr + 60 > h.close) return { short: "閉店1時間前を過ぎての到着", text: `${p.name}は${h.text}で、${fmtClock(arrive)}着は閉店の1時間前を過ぎています。ラストオーダーの時刻は掲載情報に無いため、食事の注文に間に合うか店に確認してください。` };
    }
    return null;
  };
  const hoursWarn = (p, arrive, leave) => {
    const h = placeHours(p); if (!h || h.close <= h.open) return "";
    const a = jstMinutes(arrive), l = jstMinutes(leave);
    if (a < h.open) return `${p.name}に${fmtClock(arrive)}に着く計算ですが、${h.text}(${h.src || "掲載情報"})より前です。時刻をずらすか、別の場所を選んでください。`;
    if (a >= h.close || (jstYmd(leave) === jstYmd(arrive) && l > h.close)) return `${p.name}の滞在(${fmtClock(arrive)}〜${fmtClock(leave)})が${h.text}(${h.src || "掲載情報"})を過ぎます。滞在を短くするか、時刻をずらしてください。`;
    return "";
  };
  function setDriveTimes(d) { DRIVE = d && d.places ? d : null; }
  function renderDriveFrom(place) {
    const box = $("dest-drive"); if (!box) return;
    if (!DRIVE || !DRIVE.places[place.id] || !DRIVE.places[place.id].from) return;
    const from = DRIVE.places[place.id].from;
    const rows = DRIVE.hubs.map((h) => [h, from[h.id]]).filter(([, v]) => v && v[0] > 0).sort((a, b) => a[1][0] - b[1][0]).slice(0, 8)
      .map(([h, v]) => `<span class="badge">${esc(h.name)} 約${fmtDur(v[0] * 60)}・${v[1]}km</span>`).join(" ");
    if (rows) box.innerHTML = `<details class="fold dest-drive-fold"${$("dest-card").dataset.driveOpen ? " open" : ""}><summary>主要駅から車での時間を見る</summary><p class="note">目安・渋滞なし: ${rows}</p></details>`;
  }
  // 行き先→近くの掲載先の所要時間(分)。前計算があればそれ、無ければ直線距離×1.3 を 35km/h で
  function nearbyMinutes(placeId, spot, straightKm) {
    const v = DRIVE && DRIVE.places[placeId] && DRIVE.places[placeId].nearby && DRIVE.places[placeId].nearby[spot.id];
    if (v) return { min: v[0], km: v[1], exact: true };
    return { min: Math.max(5, Math.round(straightKm * 1.3 / 35 * 60)), km: Math.round(straightKm * 1.3 * 10) / 10, exact: false };
  }
  const NEARBY_STAY = [30, 60, 90, 120, 180];
  const forcedNearby = new Set();  // プルダウンの詳細から「行程に入れる」で足した場所
  // 施設ページを「旅行プランから来た」印(plan=1)つきで開く。施設ページの「旅行プランに入れる」が localStorage で知らせてくる
  function planHref(href) { try { const u = new URL(href, location.href); u.searchParams.set("plan", "1"); return u.href; } catch (e) { return href; } }
  window.addEventListener("storage", (e) => {
    if (e.key !== "wanko:plan-add" || !e.newValue) return;
    let msg; try { msg = JSON.parse(e.newValue); } catch (err) { return; }
    if (heldLodgings.has(msg?.id)) return;
    const cb = msg && msg.id && document.querySelector(`.nb-pick[value="${CSS.escape(msg.id)}"]`);
    const out = $("nearby-actions");
    if (!cb) { if (out) out.insertAdjacentHTML("afterbegin", `<p class="warnbox">「${esc(msg.name || "")}」は今の行き先の近くの候補に入っていないため、行程に入れられませんでした。立ち寄り先として追加してください。</p>`); return; }
    if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event("change", { bubbles: true })); }
    if (out) out.insertAdjacentHTML("afterbegin", `<p class="note">「${esc(msg.name || "")}」を行程に入れました。滞在時間と行く日は上の一覧で変えられます。</p>`);
  });
  // 宿へ戻る時刻がチェックイン受付の終わりを過ぎるか。確認できている受付終了(楽天トラベル掲載情報)だけで「過ぎる」と言い、不明なら 19 時以降に確認を促す
  function lateCheckinNote(state, end) {
    const o = state.options[state.current]; const ht = hotelTimes(state.place); const lc = ht ? minutesOf(ht.last_checkin) : null;
    const nextDay = jstYmd(end) !== jstYmd(o.dep);
    if (lc != null) return (nextDay || jstMinutes(end) > lc) ? { over: true, text: `チェックイン受付(〜${ht.last_checkin})を過ぎる計算です。` } : null;
    return (nextDay || jst(end).h >= 19) ? { over: false, text: "チェックインの受付と夕食の時刻を宿に確認してください。" } : null;
  }
  // 着いてから行く場所を選んだ手応え: 件数と、到着日の分を回ったあとの時刻(宿なら宿へ戻る時刻)。最終行程表と同じ式(estimateVisitEnd)で、選んだ場所の合計で出す
  function nearbyFeedbackText(moved = "") {
    const pk = pickedNearby(); if (!pk.length) return "行程に入れた場所はありません。";
    const d1 = pk.filter((x) => x.day === 1), d2 = pk.length - d1.length;
    let t = `${pk.length}か所を行程に入れました(到着日 ${d1.length}件・帰る日 ${d2}件)。${moved}`;
    const state = lastState; const o = state && !state.stale ? state.options[state.current] : null;
    if (d1.length && o && !o.error) {
      const legs = withChosenRests(state, o); const end = estimateVisitEnd(state, legs[legs.length - 1].arrive, d1);
      const lodging = state.place.type === "lodging";
      t += lodging ? `到着日の${d1.length}か所を回ると、宿に戻るのは ${fmtClock(end)} ごろです${checkinOnArrival(state, legs[legs.length - 1].arrive) ? `(着いてからのチェックイン約${CHECKIN_MIN}分を含む)` : ""}。` : `到着日の${d1.length}か所を回り終わるのは ${fmtClock(end)} ごろです。`;
      const late = lodging ? lateCheckinNote(state, end) : null;
      if (late) t += late.over ? `${late.text}行く日を「帰る日」にするか、出発を早めてください。` : late.text;
    }
    return t + "回る時刻は下の行程表に出ます。";
  }
  // 出発時刻や休憩を変えたとき: 出ている手応えの文の時刻を今の行程に合わせる(行く日は変えない)
  function refreshNearbyFb() {
    const fb = $("nearby-fb"); if (!fb || !fb.textContent) return;
    fb.textContent = nearbyFeedbackText();
    const il = $("nearby-pick")?.querySelector(".fb-inline"); if (il) il.textContent = fb.textContent;
  }
  $("nearby-pick")?.addEventListener("change", (e) => {
    const fb = $("nearby-fb"); if (!fb) return;
    const el = e.target; let moved = "";
    if (el.classList && el.classList.contains("nb-day")) el.dataset.touched = "1";  // 利用者が選んだ日は、このあと自動では変えない
    if (el.classList && el.classList.contains("nb-pick") && el.checked && lastState && !lastState.stale && lastState.place.type === "lodging") {
      // チェックした瞬間だけ: 到着日に回ると、確認できている受付終了を過ぎるなら、行く日の初期値を「帰る日」にする
      const dy = document.querySelector(`.nb-day[data-id="${CSS.escape(el.value)}"]`);
      const o = lastState.options[lastState.current];
      if (dy && !dy.dataset.touched && dy.value === "1" && o && !o.error) {
        const legs = withChosenRests(lastState, o);
        const end = estimateVisitEnd(lastState, legs[legs.length - 1].arrive, pickedNearby().filter((x) => x.day === 1));
        const late = lateCheckinNote(lastState, end);
        if (late && late.over) { dy.value = "2"; moved = `到着日に回ると宿に戻るのが ${fmtClock(end)} ごろになり、${late.text}この場所は「帰る日」にしてあります(行く日は変えられます)。`; }
      }
    }
    fb.textContent = nearbyFeedbackText(moved);
    inlineFb($("nearby-pick"), el.closest ? el.closest(".nb-row") : null, "beforeend", fb.textContent);
  });
  function renderNearbyPicker(place, list) {
    const box = $("nearby-pick");
    if (!list.length) { box.innerHTML = ""; $("nearby-actions").innerHTML = ""; refreshChecklist(); return; }
    // 前の選択(チェック・滞在時間・日)を残して作り直す。プルダウンから足した場所(forcedNearby)は 20 か所の外でも出す
    const prev = {}; document.querySelectorAll(".nb-pick").forEach((cb) => { prev[cb.value] = { on: cb.checked, stay: document.querySelector(`.nb-stay[data-id="${CSS.escape(cb.value)}"]`)?.value, day: document.querySelector(`.nb-day[data-id="${CSS.escape(cb.value)}"]`)?.value, touched: document.querySelector(`.nb-day[data-id="${CSS.escape(cb.value)}"]`)?.dataset.touched }; });
    const sorted = list.slice().sort((a, b) => a.d - b.d); const top = sorted.slice(0, 20);
    for (const x of sorted.slice(20)) if (forcedNearby.has(x.p.id)) top.push(x);
    // 一覧は 1 つ。初めは近い 5 件、チェックした場所は畳んでいても出す。滞在時間と行く日は、チェックした行にだけ出す
    const FIRST = 5;
    const rows = top.map(({ p, d }, i) => {
      const t = nearbyMinutes(place.id, p, d);
      return `<div class="nb-row${i >= FIRST ? " nb-extra" : ""}"><label class="rest-opt nb-opt"><input type="checkbox" class="nb-pick" value="${esc(p.id)}"><span><b>${esc(p.name)}</b> <span class="badge">${esc(kindsJa(p) || TYPE_LABEL[p.type])}</span><br>
        <span class="note">${esc(p.area)} ・ 車で約${t.min}分(${t.km}km${t.exact ? "" : "・直線からの目安"})</span>${p.theme ? `<span class="note nb-theme">${esc(p.theme)}</span>` : ""}</span></label>
        <div class="nb-set"><label>滞在 <select class="nb-stay" data-id="${esc(p.id)}">${NEARBY_STAY.map((m) => `<option value="${m}"${m === 60 ? " selected" : ""}>${fmtStay(m)}</option>`).join("")}</select></label>
        <label>行く日 <select class="nb-day" data-id="${esc(p.id)}"><option value="1">到着日(着いたあと)</option><option value="2">帰る日(帰り道に経由)</option></select></label></div>
        ${p.page_url ? `<a class="nb-more" href="${esc(planHref(p.page_url))}" target="_blank" rel="noopener">施設ページで犬の条件を見る ↗</a>` : ""}</div>`;
    }).join("");
    const more = Math.max(0, top.length - FIRST);
    box.innerHTML = `<div class="rest-list nb-list${nearbyOpen ? " open" : ""}">${rows}</div>${more ? `<button type="button" class="sub nb-all"${nearbyOpen ? " hidden" : ""}>ほか${more}件も見る(近い順)</button>` : ""}`;
    box.querySelector(".nb-all")?.addEventListener("click", (e) => { nearbyOpen = true; box.querySelector(".nb-list")?.classList.add("open"); e.currentTarget.hidden = true; });
    $("nearby-actions").innerHTML = "";
    for (const [id, v] of Object.entries(prev)) { const cb = box.querySelector(`.nb-pick[value="${CSS.escape(id)}"]`); if (!cb) continue; cb.checked = v.on; const st = box.querySelector(`.nb-stay[data-id="${CSS.escape(id)}"]`); if (st && v.stay) st.value = v.stay; const dy = box.querySelector(`.nb-day[data-id="${CSS.escape(id)}"]`); if (dy && v.day) dy.value = v.day; if (dy && v.touched) dy.dataset.touched = "1"; }
    refreshChecklist();
  }
  function pickedNearby() {
    return [...document.querySelectorAll(".nb-pick:checked")].map((cb) => {
      const id = cb.value, p = byId.get(id);
      const stay = Number(document.querySelector(`.nb-stay[data-id="${CSS.escape(id)}"]`)?.value || 60);
      const day = Number(document.querySelector(`.nb-day[data-id="${CSS.escape(id)}"]`)?.value || 1);
      return p ? { p, stay, day } : null;
    }).filter(Boolean);
  }
  // d と同じ日本時間の日付で hh:mm の時刻を作る
  const clockOf = (d, hhmm) => { const [h, m] = hhmm.split(":").map(Number); return new Date(jstMidnight(d).getTime() + (h * 60 + m) * 60000); };
  // 出発日を 1 日目として i 日目の実日付(例: 10/5(日))
  const dayDate = (state, i) => jstMd(new Date(jstMidnight(state.options[state.current].dep).getTime() + (i - 1) * 86400000));
  function renderItinerary(state) {
    const o = state.options[state.current]; if (!o || o.error) return;
    const profile = state.profile || {};
    const legs = withChosenRests(state, o);
    const picks = pickedNearby();
    const dayItems = {};
    const warns = [];
    const add = (day0, time, cls, html) => { const day = time ? tripDayIndex(state, time) : day0; (dayItems[day] || (dayItems[day] = [])).push({ time, html: `<li class="${cls}"><span class="time">${time ? fmtClock(time) : ""}</span><span>${html}</span></li>` }); };
    // 到着日: 出発→休憩→立ち寄り→到着
    add(1, o.dep, "stop", `<span class="badge b-go">出発</span> <b>${esc(state.origin.name)}</b>`);
    let cursor = o.dep;
    legs.forEach((l, k) => {
      let restAcc = 0;
      for (const r of l.rests) { const t = addSec(l.dep, r.tSec + restAcc); add(1, t, "stop", `<span class="badge">休憩</span> ${esc(r.stop.name)} ${restBadges(r)}<br><span class="note">${CFG.restMinutes}分</span>`); restAcc += CFG.restMinutes * 60; }
      if (k < state.waypoints.length) { const w = state.waypoints[k]; const hw = w.place ? hoursWarn(w.place, l.arrive, addSec(l.arrive, w.stayMin * 60)) : ""; if (hw) warns.push(hw);
        const lw = w.place && !hw ? loWarn(w.place, l.arrive) : null; if (lw) warns.push(lw.text);
        add(1, l.arrive, "stop", `<span class="badge b-via">立ち寄り</span> <b>${esc(w.name)}</b><br><span class="note">滞在${fmtStay(w.stayMin)}</span>${hw ? `<br><span class="note warn-text">${esc(hoursText(w.place))}の時間外です</span>` : ""}${lw ? `<br><span class="note warn-text">${esc(lw.short)}</span>` : ""}`); }
      cursor = l.arrive;
    });
    const last = legs[legs.length - 1];
    const htA = state.place.type === "lodging" ? hotelTimes(state.place) : null;
    const overnightA = jstYmd(last.arrive) !== jstYmd(o.dep);  // 日付をまたいだ深夜着は「早い」ではなく受付終了後(往路の警告と同じ判定にそろえる)
    const earlyNote = state.place.type === "lodging" && overnightA ? ` <span class="note warn-text">(翌日 ${fmtClock(last.arrive)} の深夜着。チェックイン受付${htA && htA.last_checkin ? `(〜${esc(htA.last_checkin)})` : ""}を過ぎるので宿に確認を)</span>`
      : htA && minutesOf(htA.checkin) != null && jstMinutes(last.arrive) < minutesOf(htA.checkin) ? ` <span class="note">(チェックイン開始 ${esc(htA.checkin)} より前)</span>` : "";
    if (state.place.type === "lodging" && overnightA) warns.push(`宿への到着が翌日 ${fmtClock(last.arrive)} の深夜になる計算です。チェックイン受付${htA && htA.last_checkin ? `(〜${htA.last_checkin})` : ""}を過ぎるので、出発時刻か日程を見直すか、宿に深夜到着の可否を確認してください。`);
    const ciNow = checkinOnArrival(state, last.arrive);  // 着いた時点でチェックインできる(開始以降の到着)
    const destHw = state.place.type !== "lodging" ? hoursWarn(state.place, last.arrive, last.arrive) : ""; if (destHw) warns.push(destHw);
    const destLw = state.place.type !== "lodging" && !destHw ? loWarn(state.place, last.arrive) : null; if (destLw) warns.push(destLw.text);
    add(1, last.arrive, "stop", `<span class="badge b-go">到着</span> <b>${esc(state.place.name)}</b>${earlyNote}${destHw ? ` <span class="note warn-text">(${esc(hoursText(state.place))}の時間外)</span>` : ""}${destLw ? ` <span class="note warn-text">(${esc(destLw.short)})</span>` : ""}${ciNow && !overnightA ? `<br><span class="note itin-checkin">チェックイン・荷物を置く(約${CHECKIN_MIN}分・目安)</span>` : ""}${dogLine(state.place)}${state.place.type === "lodging" ? `<br><a class="itin-link nw" href="#itin-booking">空室と予約先を見る ↓</a>` : ""}`);
    // 到着日の近くの掲載先(到着後に順番に回り、宿へ戻る)
    let t = afterCheckin(state, last.arrive); let here = { lat: state.place.geocode.lat, lon: state.place.geocode.lon };  // 到着日のおでかけは、チェックインの時間のあとから
    const visit = (day, startTime, items, backToLodging = true) => {
      let tt = startTime; let prev = { lat: Number(state.place.geocode.lat), lon: Number(state.place.geocode.lon) };
      for (const { p, stay } of items) {
        const straight = km([prev.lat, prev.lon], [Number(p.geocode.lat), Number(p.geocode.lon)]);
        const mv = (prev === state.place.geocode || (prev.lat === Number(state.place.geocode.lat) && prev.lon === Number(state.place.geocode.lon))) ? nearbyMinutes(state.place.id, p, straight) : { min: Math.max(5, Math.round(straight * 1.3 / 35 * 60)), km: Math.round(straight * 13) / 10, exact: false };
        tt = addSec(tt, mv.min * 60);
        const hw = hoursWarn(p, tt, addSec(tt, stay * 60)); if (hw) warns.push(hw);
        const lw = !hw ? loWarn(p, tt) : null; if (lw) warns.push(lw.text);
        add(day, tt, "stop", `<span class="badge b-via">${esc(TYPE_LABEL[p.type])}</span> <b>${esc(p.name)}</b> <span class="note">(車で約${mv.min}分${mv.exact ? "" : "・目安"})</span><br><span class="note">滞在${fmtStay(stay)} → ${fmtClock(addSec(tt, stay * 60))}発${p.page_url ? ` ・ <a href="${esc(p.page_url)}">施設情報</a>` : ""}</span>${hw ? `<br><span class="note warn-text">${esc(hoursText(p))}の時間外です</span>` : ""}${lw ? `<br><span class="note warn-text">${esc(lw.short)}</span>` : ""}`);
        tt = addSec(tt, stay * 60); prev = { lat: Number(p.geocode.lat), lon: Number(p.geocode.lon) };
      }
      if (items.length && day === 1 && backToLodging) {  // 到着日は最後に宿へ戻る(宿泊のとき)。翌日は最後の場所からそのまま帰路へ
        const back = km([prev.lat, prev.lon], [Number(state.place.geocode.lat), Number(state.place.geocode.lon)]);
        const bm = Math.max(5, Math.round(back * 1.3 / 35 * 60)); tt = addSec(tt, bm * 60);
        { const lt = lateCheckinNote(state, tt); const backCi = !ciNow && checkinOnArrival(state, tt);  // 開始前に着いて先に出かけたときは、戻った時点でチェックイン
          add(day, tt, "stop", `<span class="badge b-go">${backCi ? "宿へ戻る・チェックイン" : "宿へ戻る"}</span> <span class="note">(車で約${bm}分・目安)</span>${backCi ? `<br><span class="note itin-checkin">チェックイン・荷物を置く(約${CHECKIN_MIN}分・目安)</span>` : ""}${lt && lt.over ? `<br><span class="note warn-text">${esc(lt.text)}</span>` : ""}`); }
        const ciM = htA && minutesOf(htA.checkin);
        if (ciM != null && jstYmd(tt) === jstYmd(o.dep) && jstMinutes(tt) < ciM) {  // 宿へ戻ってもまだチェックイン前(早朝着の空白。Codex 実地テスト 2026-10-04)
          const gap = ciM - jstMinutes(tt);
          add(day, tt, "stop", `<span class="badge">待ち時間</span> <span class="note warn-text">チェックイン開始 ${esc(htA.checkin)} まで約${esc(fmtDur(gap * 60))}あります。出発を遅らせるか(上の「出発時刻」)、荷物の預け入れ・早めの入室を宿に確認してください。</span>`);
        }
      }
      return tt;
    };
    const day1 = picks.filter((x) => x.day === 1), day2 = picks.filter((x) => x.day === 2);
    const isLodging = state.place.type === "lodging";
    // 到着日に回って宿へ戻る時刻の注意。選んだ行のそばの文と同じ判定(lateCheckinNote)で、戻る時刻と受付終了を並べて出す
    const lateWarn = (end1) => {
      const late = lateCheckinNote(state, end1);
      if (late && late.over) warns.push(`到着日の予定を回ると、宿に戻るのは${fmtClock(end1)}ごろです。${late.text}行く日を「帰る日」にするか、出発を早めてください。`);
      else if (late || jst(end1).h >= 19) warns.push(`到着日の予定は${fmtClock(end1)}に宿へ戻る計算です。${late ? late.text : "宿の夕食・門限を確認してください。"}`);
    };
    const rs = returnState && returnState.place && returnState.place.id === state.place.id ? returnState : null;
    let lastDay = isLodging ? 2 : 1;
    if (rs) {
      // 帰りのプランが計算済み: 帰る日(到着日/翌日/翌々日)に実ルート・休憩込みで出す(未計算の目安とは排他)
      const rl = returnLegsWithRests(rs); const d = rs.day;
      if (d >= 2 || !rs.via) {  // 到着日の近くの場所は到着後に回る(日帰りで経由 ON のときは全部を帰り道に回すので省く)
        const end1 = visit(1, t, day1, isLodging);
        if (isLodging && day1.length) lateWarn(end1);
      }
      if (!rs.via && day2.length) {  // 帰路で経由しない設定のときは、帰る日の施設を帰路の出発前に回る(宿のチェックアウト時刻から)
        const ht0 = isLodging ? hotelTimes(state.place) : null; const startAt = d >= 2 ? clockOf(new Date(jstMidnight(o.dep).getTime() + (d - 1) * 86400000), (ht0 && ht0.checkout) || "10:00") : t;
        const endV = visit(d, startAt, day2, false);
        if (endV > rs.dep) warns.push(`「帰る日」に選んだ場所を回ると ${fmtClock(endV)} になり、帰りの出発(${fmtClock(rs.dep)})に間に合いません。帰りの出発を遅らせるか、「近くの場所を経由」をオンにしてください。`);
      }
      add(d, rs.dep, "stop", `<span class="badge b-go">${isLodging && d >= 2 ? "チェックアウト・出発" : "出発(帰路)"}</span> <b>${esc(state.place.name)}</b>`);
      rl.forEach((l, k) => {
        let acc = 0; for (const r of l.rests) { add(d, addSec(l.dep, r.tSec + acc), "stop", `<span class="badge">休憩</span> ${esc(r.stop.name)} ${restBadges(r)}<br><span class="note">${CFG.restMinutes}分</span>`); acc += CFG.restMinutes * 60; }
        if (k < rs.waypoints.length) { const w = rs.waypoints[k]; add(d, l.arrive, "stop", `<span class="badge b-via">${esc(w.kind)}</span> <b>${esc(w.name)}</b><br><span class="note">滞在${fmtStay(w.stayMin)} → ${fmtClock(addSec(l.arrive, w.stayMin * 60))}発${w.place?.page_url ? ` ・ <a href="${esc(w.place.page_url)}">施設情報</a>` : ""}</span>`); }
      });
      const home = rl[rl.length - 1].arrive; const hd = tripDayIndex(state, home); const nRest = rl.reduce((s, l) => s + l.rests.length, 0);
      add(d, home, "stop", `<span class="badge b-go">帰宅</span> <b>${esc(state.origin.name)}</b> <span class="note">(${hd !== d ? dayLabel(hd) + fmtClock(home) + "・" : ""}実ルート${nRest ? `・休憩${nRest}回込み` : ""})</span>`);
      if (jst(home).h >= 21 || hd > d) warns.push(`帰宅が${dayLabel(hd)}${fmtClock(home)}になる計算です。出発を早めるか、経由する場所や滞在時間を減らしてください。`);
      if (d === 1 && day2.length && rs.via) warns.push("帰る日が到着日のため、「帰る日」に選んだ場所も到着日の帰り道に回しています。");
      lastDay = Math.max(d, hd);
    } else {
      let end1 = visit(1, t, day1, isLodging);
      if (isLodging && day1.length) lateWarn(end1);
      if (!isLodging) {  // 日帰り(帰りが未計算): 「帰る日」に選んだ場所も同じ日の続きとして回ってから帰路(往路と同じ運転時間の目安)
        if (day2.length) { end1 = visit(1, end1, day2, false); warns.push("行き先が宿ではないため、「帰る日」に選んだ場所は到着日の続きとして回る計算です。"); }
        const home = addSec(end1, o.totals.driveSec);
        add(1, home, "stop", `<span class="badge b-go">帰宅(目安)</span> <b>${esc(state.origin.name)}</b> <span class="note">(行きと同じ運転${fmtDur(o.totals.driveSec)}の目安。休憩は別途。<a href="#return-card">帰りの時間を計算する</a>と、実際の道で出せます)</span>`);
        if (jst(home).h >= 21 || jstYmd(home) !== jstYmd(o.dep)) warns.push(`帰宅が${fmtClock(home)}になる計算です。滞在を短くするか、早めの出発を検討してください。`);
      }
      if (isLodging) {  // 翌日: 宿を出て近くの掲載先→帰路(往路と同じ運転時間の目安)
        const ht2 = hotelTimes(state.place); const coTime = (ht2 && ht2.checkout) || "10:00";
        const nightsN = Math.max(1, Number((state.booking || {}).nights) || 1);  // 復路未計算のときも泊数ぶんのチェックアウト日にする
        const checkout = clockOf(addSec(last.arrive, nightsN * 24 * 3600), coTime);
        add(2, checkout, "stop", `<span class="badge b-go">チェックアウト(${ht2 && ht2.checkout ? esc(coTime) : "目安10:00"})</span> <b>${esc(state.place.name)}</b>`);
        const end2 = visit(2, checkout, day2);
        const driveBack = o.totals.driveSec;
        const home = addSec(day2.length ? end2 : checkout, driveBack);
        add(2, home, "stop", `<span class="badge b-go">帰宅(目安)</span> <b>${esc(state.origin.name)}</b> <span class="note">(${day2.length ? "最後の場所から" : "宿から"}行きと同じ運転${fmtDur(driveBack)}の目安。休憩は別途。<a href="#return-card">帰りの時間を計算する</a>と、実際の道で出せます)</span>`);
        if (jst(home).h >= 21) warns.push(`帰宅が${fmtClock(home)}になる計算です。翌日の予定を減らすか、早めの出発を検討してください。`);
      }
    }
    // ごはん・薬の時刻
    for (const [label, hhmm] of [["ごはん", profile.mealTime], ["薬", profile.medTime]]) {
      if (!hhmm) continue;
      for (let day = 1; day <= lastDay; day++) {
        const base = new Date(jstMidnight(o.dep).getTime() + (day - 1) * 86400000);
        add(day, clockOf(base, hhmm), "leg", `<span class="badge">${label}</span> <span class="note">${hhmm} ${label}の時刻(車内や休憩地点で。移動中なら直前の休憩で)</span>`);
      }
    }
    // 連泊の中日(到着日と帰る日の間)は自動では組まないので、抜けて見えないように「滞在日」として出す(dot 実地テスト 2026-10-04)
    if (isLodging) {
      const nightsM = Math.max(1, Number((state.booking || {}).nights) || 1);
      for (let day = 2; day <= nightsM; day++) {
        if ((dayItems[day] || []).some((x) => !/class="leg"/.test(x.html))) continue;
        add(day, null, "stop", `<span class="badge">滞在日</span> <b>${esc(state.place.name)}</b> <span class="note">に連泊する日です(行程は自動では組みません)。周辺は「着いてから・帰る日に行く場所」から選べます。</span>`);
      }
    }
    const check = [];
    if (profile.vaccine) check.push("狂犬病・混合ワクチンの接種証明書(宿・ドッグランで提示を求められることが多い)");
    if (profile.heatCycle) check.push("ヒート中は受け入れ不可の宿・ドッグランが多い。予約前に施設へ確認");
    if (profile.brachy) check.push("短頭種: 夏は日中の移動と屋外の滞在を短く。車内の温度と水分に注意");
    if (profile.dogs && Number(profile.dogs) > 1) {
      const kinds = [...new Set(profile.sizes || [])];
      check.push(kinds.length > 1
        ? `犬${profile.dogs}頭(${kinds.map((k) => SIZE_JP[k]).join("・")}): 宿の1室あたりの頭数上限と、全員が大きさの条件に入るか(1頭が対象でも全員とは限りません)。ドッグランは小型犬エリアなどに分かれることがあります`
        : `犬${profile.dogs}頭: 宿の1室あたりの頭数上限を確認`);
    }
    if (profile.dogKg) check.push(`体重${profile.dogKg}kg: 宿の体重・大きさの上限を確認`);
    check.push("リード・マナーベルト・ペットシーツ・水と器・普段のフード・ケージ(持参が条件の宿)");
    const render = (day) => `<h3>${dayLabel(day)} <span class="note">${dayDate(state, day)}</span></h3><ol class="timeline">${dayItems[day].sort((a, b) => a.time - b.time).map((x) => x.html).join("")}</ol>`;
    const homeAt = rs ? returnHome(rs) : null;
    $("itinerary-title").textContent = `行程表(${fmtClock(o.dep)}出発・${state.origin.name} → ${state.place.name}${homeAt ? `・帰宅 ${dayLabel(tripDayIndex(state, homeAt))}${fmtClock(homeAt)}` : ""})`;
    $("itinerary-warn").innerHTML = warns.map((w) => `<div class="warnbox">${esc(w)}</div>`).join("");
    $("itinerary").innerHTML = Object.keys(dayItems).map(Number).sort((x, y) => x - y).map(render).join("") + `<div id="itin-booking"></div><div id="itin-help"></div><h3>持ち物・確認</h3><ul>${check.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`;
    renderBooking(state);
    renderNearbyHelp(state);
    $("itinerary-actions").innerHTML = `<button type="button" class="sub" id="itin-copy">行程表をコピー</button> <button type="button" class="sub" onclick="window.print()">印刷する</button> <button type="button" class="sub" id="itin-share">家族に送るリンクを作る</button><p class="note share-note" id="itin-share-note" role="status"></p>`;
    $("itin-share").addEventListener("click", () => sharePlan(state));
    $("itin-copy").addEventListener("click", () => {
      $("itinerary").classList.add("copying"); const text = $("itinerary").innerText; $("itinerary").classList.remove("copying");
      const btn = $("itin-copy");
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("clipboard"))).then(() => { if (btn.isConnected) { btn.textContent = "コピーしました"; setTimeout(() => { if (btn.isConnected) btn.textContent = "行程表をコピー"; }, 1500); } }).catch(() => { if (btn.isConnected) btn.textContent = "コピーできませんでした(選択してコピーしてください)"; });
    });
    $("itinerary-card").classList.remove("hidden");
  }


  // ---------------------------------------------------------------- 家族に送るリンク(kaizen-1230)
  // 形: ?dest=<行き先の id>&d=<出発日>&t=<出発時刻>&o=<出発駅の名前>&s=<犬の大きさ>&co=<チェックアウト日>
  // 入れるのは、画面で選んだこの 6 つだけ。現在地・年齢や体質・人数・立ち寄り先や休憩は入れない(現在地から出発した行程では o を付けない)。
  // 開いた側は欄に入るだけで、経路の計算は「プランを作る」を押してから(開いただけでは計算しない)。
  function sharePlanUrl(state) {
    const o = state.options[state.current];
    const u = new URL(location.pathname, location.origin);
    u.searchParams.set("dest", state.place.id);
    u.searchParams.set("d", jstYmd(o.dep));
    u.searchParams.set("t", isoJST(o.dep).slice(11, 16));
    const from = String(state.origin.name || "").trim();
    if (!state.origin.isCurrentLocation && /駅(\(.+\))?$/.test(from)) u.searchParams.set("o", from);
    const size = $("size").value;
    if (["small", "medium", "large"].includes(size)) u.searchParams.set("s", size);
    const co = $("checkout")?.value || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(co) && co > jstYmd(o.dep)) u.searchParams.set("co", co);
    return u.href;
  }

  async function sharePlan(state) {
    const note = $("itin-share-note"); if (!note) return;
    const o = state.options[state.current]; if (!o || o.error) return;
    const url = sharePlanUrl(state);
    const here = Boolean(state.origin.isCurrentLocation);
    const what = `リンクに入るのは、行き先・出発日・出発時刻・${here ? "" : "出発駅・"}犬の大きさ${url.includes("&co=") ? "・チェックアウト日" : ""}だけです(${here ? "現在地は入れていません。" : ""}立ち寄り先や休憩は入りません)。開いた人が「プランを作る」を押すと、そのときの道路状況で計算します。`;
    const text = `わんこ旅行プラン: ${jstMd(o.dep)} ${fmtClock(o.dep)} 発 → ${state.place.name}`;
    if (navigator.share) {
      try { await navigator.share({ title: "わんこ旅行プラン", text, url }); note.textContent = `送る先を選ぶ画面を開きました。${what}`; return; }
      catch (e) { if (e && e.name === "AbortError") { note.textContent = ""; return; } }  // 選ぶ画面を閉じただけ。それ以外の失敗はコピーへ
    }
    try {
      if (!navigator.clipboard) throw new Error("clipboard");
      await navigator.clipboard.writeText(url);
      note.textContent = `リンクをコピーしました。LINE やメールに貼って送れます。${what}`;
    } catch (e) {
      note.innerHTML = `下のリンクを選んでコピーしてください。${esc(what)}<input type="text" readonly class="share-url" aria-label="家族に送るリンク" value="${esc(url)}">`;
      const box = note.querySelector("input"); box.addEventListener("focus", () => box.select());
    }
  }

  // 送られてきたリンクの条件を欄に入れる。読めない値・過ぎた日付は入れずに、その旨を案内文に出す(戻り値は ux.js が読む)
  async function applySharedPlan(q) {
    const get = (k) => (q.get(k) || "").trim();
    const d = get("d"), t = get("t"), from = get("o"), size = get("s"), co = get("co");
    if (!d && !t && !from && !size && !co) return null;
    const applied = ["行き先"], notes = [];
    const fire = (el) => el.dispatchEvent(new Event("change", { bubbles: true }));
    const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T12:00:00+09:00`));
    if (d) {
      if (isYmd(d) && d >= $("date").min) { $("date").value = d; fire($("date")); applied.push("出発日"); }
      else notes.push("出発日は過ぎているか読み取れなかったので、選び直してください。");
    }
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) { $("start").value = t; document.dispatchEvent(new Event("planner:start-set")); applied.push("出発時刻"); }
    if (from) {
      const sel = $("origin");
      const opt = [...sel.options].find((x) => /^[\d.\-]+,[\d.\-]+$/.test(x.value) && x.textContent.trim() === from);
      const m = opt ? null : /^(.+?)駅\((.+)\)$/.exec(from);  // 駅名で探して選んだ駅は「○○駅(県名)」の形
      const hit = m ? ((await loadStations()) || []).find((x) => x.name === m[1] && x.pref === m[2]) : null;
      if (opt) { sel.value = opt.value; fire(sel); applied.push("出発地"); }
      else if (hit) { pickStation(hit); applied.push("出発地"); }
      else notes.push("出発地は読み取れなかったので、選び直してください。");
    }
    if (["small", "medium", "large"].includes(size)) { $("size").value = size; fire($("size")); applied.push("犬の大きさ"); }
    if (co && isYmd(co) && co > $("date").value && $("checkout")) { $("checkout").value = co; fire($("checkout")); applied.push("チェックアウト日"); }
    return { applied, notes };
  }

  // ---------------------------------------------------------------- 帰りのプラン(実ルート・休憩つき・帰宅時刻)

  let returnState = null;
  let returnBusy = false;  // 帰りの計算中(未計算と区別する)
  let returnStatusKind = "none";  // none / busy / done / failed / invalid(条件変更で無効)
  let returnSeq = 0;  // 通信の世代。条件が変わったら増やし、古い応答は捨てる
  const hhmm = (d) => { const j = jst(d); return `${String(j.h).padStart(2, "0")}:${String(j.mi).padStart(2, "0")}`; };
  const dayLabel = (i) => (i <= 1 ? "到着日" : i === 2 ? "翌日" : i === 3 ? "翌々日" : `${i - 1}日後`);
  function tripDayIndex(state, d) {  // 出発日を1日目として、その日付が何日目か(1=到着日/出発日)
    const o = state.options[state.current];
    return Math.round((jstMidnight(d) - jstMidnight(o.dep)) / 86400000) + 1;
  }

  function invalidateReturn(msg) {
    returnState = null; returnSeq++; returnBusy = false; returnStatusKind = msg ? "invalid" : "none";
    $("ret-plan").innerHTML = ""; $("ret-rest-pick").innerHTML = ""; $("ret-warn").innerHTML = "";
    $("ret-rest-title").classList.add("hidden"); $("ret-rest-intro").textContent = "";
    $("ret-status").textContent = msg || "";
    const btn = $("ret-go"); btn.disabled = false; btn.textContent = "帰りの時間を計算";
    if (lastState && !$("itinerary-card").classList.contains("hidden")) renderItinerary(lastState);
    if (lastState) renderMap(lastState);
    refreshChecklist();
  }

  function estimateVisitEnd(state, start, items) {  // 到着後に近くの場所を回って(宿なら)戻るまでの目安(renderItinerary の visit と同じ式)
    let tt = items.length ? afterCheckin(state, start) : start; let prev = { lat: Number(state.place.geocode.lat), lon: Number(state.place.geocode.lon) }; let first = true;  // 着いてすぐチェックインできるときは、その時間のあとから回る
    for (const { p, stay } of items) {
      const straight = km([prev.lat, prev.lon], [Number(p.geocode.lat), Number(p.geocode.lon)]);
      const mv = first ? nearbyMinutes(state.place.id, p, straight) : { min: Math.max(5, Math.round(straight * 1.3 / 35 * 60)) };
      tt = addSec(tt, (mv.min + stay) * 60); prev = { lat: Number(p.geocode.lat), lon: Number(p.geocode.lon) }; first = false;
    }
    if (items.length && state.place.type === "lodging") {
      const back = km([prev.lat, prev.lon], [Number(state.place.geocode.lat), Number(state.place.geocode.lon)]);
      tt = addSec(tt, Math.max(5, Math.round(back * 1.3 / 35 * 60)) * 60);
    }
    return tt;
  }

  function returnBaseTime(state) {
    // 帰る日と出発時刻から、帰りの出発時刻を決める。到着日は「到着(+経由 OFF なら近くの場所の訪問)」より前にはしない
    const o = state.options[state.current]; const legs = withChosenRests(state, o); const last = legs[legs.length - 1];
    const day = Number($("ret-day").value); const via = $("ret-via").checked;
    const base = new Date(jstMidnight(o.dep).getTime() + (day - 1) * 86400000);  // 出発日を 1 日目とした日付(到着が日をまたいでも dayLabel と一致)
    let dep = clockOf(base, $("ret-start").value || "10:00"); let adjusted = false;
    if (dep < last.arrive) { dep = clockOf(last.arrive, $("ret-start").value || "10:00"); if (dep < last.arrive) dep = addSec(last.arrive, 30 * 60); adjusted = true; }
    if (day === 1) {
      const floor = via ? addSec(last.arrive, 30 * 60) : estimateVisitEnd(state, last.arrive, pickedNearby().filter((x) => x.day === 1));
      if (dep < floor) { dep = floor; adjusted = true; }
    }
    return { dep, day, via, last, adjusted };
  }

  async function computeReturn(state) {
    const seq = ++returnSeq; const placeId = state.place.id; returnState = null; returnBusy = true; returnStatusKind = "busy"; refreshChecklist();
    const alive = () => seq === returnSeq && lastState && !lastState.stale && lastState.place.id === placeId;
    window.reserveSpace?.($("return-card"));  // 結果が届く前に高さを確保(配置ずれの予防)
    const btn = $("ret-go"); btn.disabled = true; btn.textContent = "計算中…"; $("ret-status").textContent = ""; $("ret-warn").innerHTML = ""; $("ret-plan").innerHTML = "";
    try {
      const { dep, day, via, adjusted } = returnBaseTime(state);
      if (adjusted) $("ret-start").value = hhmm(dep);
      // 日帰り(帰る日=到着日)で経由 ON は選んだ場所を全部、宿泊は「帰る日」に選んだ場所を帰り道に回す
      const picks = via ? pickedNearby().filter((x) => (day === 1 ? true : x.day === 2)) : [];
      const start = { lat: Number(state.place.geocode.lat), lon: Number(state.place.geocode.lon), name: state.place.name, approx: state.place.geocode.precision !== "facility" };
      const wps = picks.map(({ p, stay }) => ({ lat: Number(p.geocode.lat), lon: Number(p.geocode.lon), name: p.name, stayMin: stay, place: p, kind: TYPE_LABEL[p.type] }));
      const points = [start, ...wps, { ...state.origin, name: state.origin.name }];
      // 行きで選んだ休憩は帰りでは自動で選ばない(別の候補があれば)。上下線の別施設でも同じ場所なので名前(上り/下りを除く)で見る
      const avoid = new Set();
      for (const l of withChosenRests(state, state.options[state.current])) for (const r of l.rests) avoid.add(baseName(r.stop.name));
      const legs = []; let cursor = dep; let sinceRest = 0;
      for (let k = 0; k < points.length - 1; k++) {
        if (isApproxLeg({ from: points[k], to: points[k + 1] })) throw new Error(`${points[k].name} → ${points[k + 1].name} は位置が大まかなため計算できません。`);
        const data = await routeLeg(points[k], points[k + 1], [isoJST(cursor)]);
        if (!alive()) return;  // 行き先や条件が変わった: 古い応答は捨てる
        const r = data.results[0];
        if (!r || r.error || !r.polyline) throw new Error(routeFailText([r && r.error], "帰りのルートが見つかりませんでした。"));
        const pts = decodePolyline(r.polyline);
        const cands = stopsAlongRoute(pts, cumulative(pts), r.durationSec, cursor).filter((c) => !NOT_REST.test(c.stop.name));
        const sinceRestAtEnd = sinceRest + r.durationSec;
        const recommended = planRests(cands, r.durationSec, state.interval.minutes, sinceRest, avoid);
        legs.push({ from: points[k], to: points[k + 1], dep: cursor, arrive: addSec(cursor, r.durationSec), cands, recommended, sinceRestAtStart: sinceRest, sinceRestAtEnd,
          needsRest: sinceRestAtEnd > (state.interval.minutes + REST_SLACK_MIN) * 60, durationSec: r.durationSec, staticDurationSec: r.staticDurationSec, points: pts });
        cursor = addSec(cursor, r.durationSec + recommended.length * CFG.restMinutes * 60);  // 次の区間はおすすめ休憩込みの出発時刻で問い合わせる
        sinceRest = recommended.length ? 0 : sinceRestAtEnd;
        if (k < wps.length) { const stay = wps[k].stayMin; if (stay >= REST_RESET_MIN) sinceRest = 0; cursor = addSec(cursor, stay * 60); }
      }
      if (!alive()) return;
      returnState = { seq, dep, day, via, legs, waypoints: wps, selected: legs.map((l) => new Set(l.recommended.map(restKey))), interval: state.interval, origin: state.origin, place: state.place, avoid };
      returnStatusKind = "done";
      renderReturn(state);
      if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(state);
    } catch (e) {
      if (alive()) { returnState = null; returnStatusKind = "failed"; $("ret-status").textContent = (e.message || "帰りの計算に失敗しました。").replace("「プランを作る」", "「帰りの時間を計算」"); }
    } finally {
      if (seq === returnSeq) { btn.disabled = false; btn.textContent = "帰りの時間を計算"; returnBusy = false; refreshChecklist(); }
    }
  }

  function returnLegsWithRests(rs) {
    let cursor = rs.dep;
    return rs.legs.map((l, k) => {
      const rests = l.cands.filter((c) => rs.selected[k]?.has(restKey(c))).sort((a, b) => a.tSec - b.tSec);
      const dep = cursor; const arrive = addSec(dep, l.durationSec + rests.length * CFG.restMinutes * 60);
      cursor = k < rs.waypoints.length ? addSec(arrive, rs.waypoints[k].stayMin * 60) : arrive;
      return { ...l, dep, arrive, rests };
    });
  }

  function returnHome(rs) { const legs = returnLegsWithRests(rs); return legs[legs.length - 1].arrive; }

  function renderReturn(state) {
    const rs = returnState; if (!rs) return;
    const legs = returnLegsWithRests(rs); const home = legs[legs.length - 1].arrive; const restCount = legs.reduce((s, l) => s + l.rests.length, 0);
    const hd = tripDayIndex(state, home); const dl = dayLabel(rs.day);
    const warns = [];
    if (jst(home).h >= 21 || hd > rs.day) warns.push(`帰宅が${dayLabel(hd)}${fmtClock(home)}になる計算です。出発を早めるか、経由する場所や滞在時間を減らしてください。`);
    legs.forEach((l) => { if (l.needsRest && !l.rests.length) warns.push(`${l.from.name} → ${l.to.name} は前の休憩から約${fmtDur(l.sinceRestAtEnd)}運転します。下で休憩を選んでください。`); });
    $("ret-warn").innerHTML = warns.map((w) => `<div class="warnbox">${esc(w)}</div>`).join("");
    const items = [`<li class="stop"><span class="time">${fmtClock(rs.dep)}</span><span><span class="badge b-go">出発</span> <b>${esc(rs.place.name)}</b> <span class="note">(${dl})</span></span></li>`];
    legs.forEach((l, k) => {
      items.push(`<li class="leg"><span class="time"></span><span class="note">運転${fmtDur(l.durationSec)}(渋滞の影響 ${delayText(l.durationSec - l.staticDurationSec)})</span></li>`);
      let acc = 0; for (const r of l.rests) { items.push(restItem(r, addSec(l.dep, r.tSec + acc))); acc += CFG.restMinutes * 60; }
      if (k < rs.waypoints.length) { const w = rs.waypoints[k]; items.push(`<li class="stop"><span class="time">${fmtClock(l.arrive)}</span><span><span class="badge b-via">立ち寄り</span> <b>${esc(w.name)}</b> <span class="badge">${esc(w.kind)}</span><br><span class="note">滞在${fmtStay(w.stayMin)} → ${fmtClock(addSec(l.arrive, w.stayMin * 60))}発${w.stayMin >= REST_RESET_MIN ? "(ここで休憩した扱い)" : ""}</span>${w.place?.page_url ? `<br><a href="${esc(w.place.page_url)}">施設情報を開く</a>` : ""}</span></li>`); }
    });
    items.push(`<li class="stop"><span class="time">${fmtClock(home)}</span><span><span class="badge b-go">帰宅</span> <b>${esc(rs.origin.name)}</b>${hd !== rs.day ? ` <span class="note">(${dayLabel(hd)})</span>` : ""}${restCount ? ` <span class="note">(休憩${restCount}回込み)</span>` : ""}</span></li>`);
    $("ret-plan").innerHTML = items.join("");
    $("ret-status").innerHTML = `<b>帰宅 ${dayLabel(hd)} ${dayDate(state, hd)} ${fmtClock(home)}</b>(${dl} ${dayDate(state, rs.day)} ${fmtClock(rs.dep)}発・運転${fmtDur(legs.reduce((s, l) => s + l.durationSec, 0))}${restCount ? `・休憩${restCount}回` : ""}${rs.via ? "" : "・近くの場所は経由しない"}) <a class="ret-jump" href="#itinerary-card">行程表で見る ↓</a>`;
    // 休憩の選択(45分以上の区間)
    const long = legs.map((l, k) => [l, k]).filter(([l]) => l.needsRest || l.durationSec >= 45 * 60);
    $("ret-rest-title").classList.toggle("hidden", !long.length);
    $("ret-rest-intro").textContent = long.length ? `運転45分以上の区間ごとに、ルート沿いのSA・PA・道の駅を候補に出します(おすすめは選択済み。行きで選んだ休憩には「行きで休憩」の印を付け、帰りでは自動で選びません。同じ所にしたいときはチェックしてください。前の休憩から${intervalText(rs.interval.minutes)}を超える区間には印)。休憩を変えても渋滞は再計算しません。` : "";
    $("ret-rest-pick").innerHTML = long.map(([l, k]) => {
      const rec = new Set(l.recommended.map(restKey));
      const rows = l.cands.map((c) => { const key = restKey(c), fac = (c.stop.facilities || [])[0];
        return `<label class="rest-opt"><input type="checkbox" data-leg="${k}" value="${esc(key)}"${rs.selected[k]?.has(key) ? " checked" : ""}><span><b>${esc(c.stop.name)}</b> ${restBadges(c)}${rec.has(key) ? '<span class="badge b-rec">おすすめ</span>' : ""}${rs.avoid && rs.avoid.has(key) ? '<span class="badge">行きで休憩</span>' : ""}<br><span class="note">この区間の運転${fmtDur(c.tSec)}の地点${fac?.road ? ` / ${esc(fac.road)}` : ""}</span></span></label>`; }).join("");
      return `<div class="rest-leg"><h3>${esc(l.from.name)} → ${esc(l.to.name)}${l.needsRest ? ' <span class="badge b-rec">目安を超える区間</span>' : ' <span class="badge">任意</span>'}</h3><p class="note">運転${fmtDur(l.durationSec)}</p>${rows ? `<div class="rest-list">${rows}</div>` : '<p class="note">ルート沿いに休憩できるSA・PA・道の駅が見つかりませんでした。</p>'}</div>`;
    }).join("");
    renderMap(state);
    $("ret-rest-pick").querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener("change", () => {
      if (returnState !== rs) return;
      const k = Number(cb.dataset.leg); const set = rs.selected[k] || (rs.selected[k] = new Set());
      if (cb.checked) set.add(cb.value); else set.delete(cb.value);
      renderReturn(state); if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(state);
    }));
    $("return-card").classList.remove("hidden");
    refreshChecklist();
  }

  // ---------------------------------------------------------------- 変えたいところの一覧(結果の先頭)。状態の表示だけで、再計算・通信はしない
  // 区画(出発時刻・立ち寄り・休憩・着いてから行く場所・帰り)は閉じておき、一覧で押した 1 つだけ開く(2026-12-06 第 8 回)
  const HUB_SECS = ["plan-card", "map-card", "rest-card", "nearby-card", "return-card"];
  let hubOpen = "";
  const calmScroll = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  function paintHub() {
    for (const id of HUB_SECS) $(id)?.classList.toggle("open", id === hubOpen);
    for (const b of document.querySelectorAll("#hub .hub-row")) {
      const on = b.dataset.sec === hubOpen;
      b.setAttribute("aria-expanded", String(on));
      const a = b.querySelector(".ha"); if (a) a.textContent = on ? "閉じる" : b.dataset.act;
    }
  }
  function openSec(id) {
    const sec = $(id); if (!sec || sec.classList.contains("hidden")) return false;
    hubOpen = id; paintHub();
    if (id === "map-card") window.RouteMap?.opened?.();  // 地図は開いたときに読み込む
    const h = sec.querySelector("h2"); if (h) h.tabIndex = -1;
    sec.scrollIntoView({ behavior: calmScroll(), block: "start" });
    (h || sec).focus?.({ preventScroll: true });
    return true;
  }
  function closeSec(toHub) {
    const was = hubOpen; hubOpen = ""; paintHub();
    if (!toHub) return;
    $("next-card")?.scrollIntoView({ behavior: calmScroll(), block: "start" });
    const row = was && document.querySelector(`#hub .hub-row[data-sec="${was}"]`);
    (row || $("next-title"))?.focus?.({ preventScroll: true });
  }
  for (const id of HUB_SECS) {  // 開いた区画の右上と末尾に、一覧へ戻るボタン
    const sec = $(id); if (!sec) continue;
    sec.insertAdjacentHTML("afterbegin", '<button type="button" class="sec-x" data-back>× 閉じる</button>');
    sec.insertAdjacentHTML("beforeend", '<div class="sec-foot"><button type="button" class="sub" data-back>一覧に戻る ↑</button><a class="sec-itin" href="#itinerary-card">行程表を見る ↓</a></div>');
  }
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t || !t.closest) return;
    const row = t.closest(".hub-row");
    if (row) { if (row.disabled || !row.dataset.sec) return; if (hubOpen === row.dataset.sec) closeSec(false); else openSec(row.dataset.sec); return; }
    if (t.closest("[data-back]")) { closeSec(true); return; }
    const a = t.closest('a[href^="#"]'); const id = a ? a.getAttribute("href").slice(1) : "";
    if (id && HUB_SECS.includes(id)) { e.preventDefault(); openSec(id); }  // 行程表などの中の「#区画」へのリンクは、その区画を開く
  });

  function refreshChecklist() {
    const state = lastState; if (!state) return;
    const o = state.options[state.current]; const legs = o && !o.error ? withChosenRests(state, o) : [];
    if (!legs.length) return;
    const picks = pickedNearby();
    const goRests = legs.reduce((s, l) => s + l.rests.length, 0);
    const over = legs.filter((l) => l.needsRest && !l.rests.length).length;
    const rs = returnState && returnState.place && returnState.place.id === state.place.id ? returnState : null;
    const pend = window.RouteMap && window.RouteMap.pendingPicks ? window.RouteMap.pendingPicks() : [];
    renderHub(state, { o, legs, picks, goRests, over, rs, pend });
    renderNext(state, o, legs[legs.length - 1]);
  }

  // 計算中の仮の一覧。本物と同じ行数で高さをそろえ、結果が届いたときに下が動かないようにする(配置ずれの予防)
  function renderHubPlaceholder() {
    const box = $("hub"); if (!box || box.children.length) return;
    box.innerHTML = ["出発時刻", "途中の立ち寄り", "運転の休憩", "着いてから行く場所", "帰り"].map((l) => `<button type="button" class="hub-row" disabled><span class="hl">${l}</span><span class="hs">計算中…</span></button>`).join("");
  }
  // 到着が受付や営業の時間から外れるときの短い注意(一覧の「出発時刻」の行に出す。くわしい文は行きの時刻表の中)
  function arrivalIssue(state, o, last) {
    if (state.place.type !== "lodging") return hoursWarn(state.place, last.arrive, last.arrive) ? "営業時間の外に着く計算です" : "";
    const ht = hotelTimes(state.place);
    if (ht && jstYmd(last.arrive) !== jstYmd(o.dep)) return "到着が翌日の深夜になります";
    const lc = ht ? minutesOf(ht.last_checkin) : null;
    if (lc != null && jstMinutes(last.arrive) > lc) return `最終チェックイン ${ht.last_checkin} を過ぎます`;
    return "";
  }
  function renderHub(state, x) {
    const box = $("hub"); if (!box) return;
    const { o, legs } = x; const last = legs[legs.length - 1];
    const issue = arrivalIssue(state, o, last);
    const names = (list) => list.slice(0, 2).join("・") + (list.length > 2 ? ` ほか${list.length - 2}件` : "");
    const d1 = x.picks.filter((q) => q.day === 1).length, d2 = x.picks.length - d1;
    const nearbyCount = document.querySelectorAll(".nb-pick").length;
    const wp = state.waypoints.length;
    const wpOff = state.waypoints.some((w, k) => w.place && legs[k] && hoursWarn(w.place, legs[k].arrive, addSec(legs[k].arrive, w.stayMin * 60)));  // 行程表の注意と同じ式
    const kind = x.rs ? "done" : returnStatusKind;
    const home = x.rs ? returnHome(x.rs) : null;
    const rows = [
      { id: "plan-card", label: "出発時刻", cls: issue ? "todo" : "", act: "前後と比べる",
        text: issue ? `${fmtClock(o.dep)} 発 → ${fmtClock(last.arrive)} 着(${issue})` : `${fmtClock(o.dep)} 発 → ${fmtClock(last.arrive)} 着` },
      { id: "map-card", label: "途中の立ち寄り", cls: x.pend.length || wpOff ? "todo" : wp ? "done" : "", act: wp || x.pend.length ? "足す・変える" : "地図で足す",
        text: x.pend.length ? `候補${x.pend.length}件が、まだ行程に入っていません` : wp ? names(state.waypoints.map((w) => w.name)) + (wpOff ? "(営業時間の外に着きます)" : "") : "なし" },
      { id: "rest-card", label: "運転の休憩", cls: x.over ? "todo" : x.goRests ? "done" : "", act: "変える",
        text: x.over ? `長い区間に休憩なし(今 ${x.goRests}回)` : x.goRests ? `${restPref ? "選んだ" : "おすすめの"}${x.goRests}回(計${x.goRests * CFG.restMinutes}分)` : "なし" },
      { id: "nearby-card", label: "着いてから行く場所", cls: x.picks.length ? "done" : "", act: x.picks.length ? "変える" : "選ぶ",
        text: x.picks.length ? [d1 ? `到着日 ${d1}か所` : "", d2 ? `帰る日 ${d2}か所` : ""].filter(Boolean).join("・") : `なし(候補 ${nearbyCount}件)` },
      { id: "return-card", label: "帰り", cls: kind === "done" ? "done" : kind === "invalid" || kind === "failed" ? "todo" : "", act: kind === "done" ? "変える" : "計算する",
        text: { none: "未計算(目安の時刻で表示中)", busy: "計算中…", failed: "計算できず、目安で表示中", invalid: "条件が変わりました(要再計算)",
          done: home ? `${dayLabel(x.rs.day)} ${fmtClock(x.rs.dep)} 発 → ${fmtClock(home)} 帰宅` : "計算済み" }[kind] },
    ].filter((r) => { const sec = $(r.id); return sec && !sec.classList.contains("hidden"); });
    if (hubOpen && !rows.some((r) => r.id === hubOpen)) hubOpen = "";
    const act = document.activeElement; const keep = act && act.classList && act.classList.contains("hub-row") ? act.dataset.sec : "";
    box.innerHTML = rows.map((r) => `<button type="button" class="hub-row${r.cls ? " " + r.cls : ""}" data-sec="${r.id}" data-act="${esc(r.act)}" aria-controls="${r.id}" aria-expanded="false"><span class="hl">${esc(r.label)}</span><span class="hs">${esc(r.text)}</span><span class="ha">${esc(r.act)}</span></button>`).join("");
    paintHub();
    if (keep) box.querySelector(`.hub-row[data-sec="${keep}"]`)?.focus({ preventScroll: true });
  }

  // 結果の先頭: 何ができたかを 1 行で。主ボタンは「今の行程表を見る」、宿なら空室と犬の条件へのボタン
  function renderNext(state, o, last) {
    const sum = $("next-summary"); if (!sum) return;
    const lodging = state.place.type === "lodging";
    $("next-title").textContent = "行程表ができました";
    sum.innerHTML = `<span>${esc(`${jstMd(o.dep)} ${fmtClock(o.dep)} ${state.origin.name} 発`)}</span> <span>${esc(`→ ${fmtClock(last.arrive)}ごろ ${state.place.name} 着`)}</span>${state.compared && state.current === state.bestIndex ? " <span>(比べた中で運転が最短)</span>" : ""}`;
    $("next-cta").textContent = lodging ? "宿の空室・犬の条件を見る" : "行き先の情報と犬の条件を見る";
    if (!lodging) $("next-note").textContent = "";
  }

  // ---------------------------------------------------------------- 行程表の「予約する・準備する」
  let bookingGen = 0;
  // 犬可否の判定(pet / no / unknown)と 3 段階の表示文は vacancy-rules.js(window.VacancyRules)に一本化。ここで正規表現を持たない
  const yen = (n) => (n == null ? "—" : `${Number(n).toLocaleString("ja-JP")}円`);
  // 楽天トラベルの取得時点の空室(計算済み行程の出発日 = チェックイン・1 泊・人数)。行程表と行き先カードで共用。空室情報が無ければ短い注記を返す
  async function rakutenVacancy(place, o, booking) {
    const ci = jstYmd(o.dep);
    const bk = booking || {}; const adultsRaw = bk.adultsRaw || ""; const adults = adultsRaw === "4" ? 4 : 2;
    const mismatch = adultsRaw && !["2", "4"].includes(adultsRaw);
    const nights = bk.nights || 1;
    let rak = ""; let hasPlans = false; let petReady = false; let kind = "";
    try {
      if (!window.VacancyData || !window.VacancyRules) throw new Error("no-module");
      const R = window.VacancyRules;
      const data = await window.VacancyData.loadDate(ci, adults);
      {
        const h = data && data.hotels && data.hotels[place.id];
        const bad = window.VacancyData.validate(data, { checkin: ci, adults });
        const stale = Boolean(bad);
        const cond = `${jstMd(o.dep)}チェックイン・1泊・${adults}名`;
        kind = nights !== 1 ? "nights" : stale ? "stale" : !h ? "none" : "plans";
        if (nights !== 1) rak = `<p class="note">空室データは 1 泊・${adults}名の条件です。${nights}泊の予約は楽天トラベルの施設ページで日程を指定してください。</p>`;
        else if (stale) rak = `<p class="note">${esc(bad)}。予約サイトで最新の空室をご確認ください。</p>`;
        else if (!h) rak = `<p class="note">${esc(cond)}の条件では、取得時点(${esc(fmtWhen(data.scanned_at))})の楽天トラベルにこの宿の空室が見つかりませんでした(満室とは限りません)。</p>`;
        else {
          // 3 段階を混ぜない: 施設は犬同伴可(掲載条件を確認済み)、客室・プランは pet / unknown(no は出さない)、空室は取得時点
          const pc = R.planCounts(h.plans, bk.dog); const petPlans = pc.petPlans; const unknown = pc.unknownPlans;  // 犬の大きさ・頭数が合わないプランは出さない
          const status3 = `<ul class="vc-status3">${R.statusLines(pc, data.scanned_at, place).map((l) => `<li${l.warn ? ' class="warn"' : ""}><b>${esc(l.label)}:</b> ${esc(l.text)}</li>`).join("")}</ul>`;
          const row = (p, kind, i) => `<li class="vc-plan${kind === "pet" ? " vc-pet" : ""}">${kind === "pet" ? '<span class="badge b-run">犬対応プラン</span>' : '<span class="badge">一般客室(犬同伴の可否は未確認)</span>'} <b>${yen(p.total)}</b><span class="note">(${adults}名1泊・楽天表示)</span><br><span class="note">${esc(p.plan || "")}${p.room ? ` ／ ${esc(p.room)}` : ""}</span><br>${p.url ? (i === 0
            ? `<a class="book-main" href="${esc(p.url)}" target="_blank" rel="noopener sponsored"><span class="book-main-label">広告｜楽天トラベルで空室・条件を確認</span><span class="book-main-cond">${esc(cond)}</span></a>`
            : `<a class="vc-book-alt" href="${esc(p.url)}" target="_blank" rel="noopener sponsored">広告｜このプランを楽天トラベルで確認</a>`) : ""}</li>`;  // 主ボタンは先頭のプランだけ(押す所を 1 つに)
          hasPlans = petPlans.length > 0 || unknown.length > 0; petReady = petPlans.length > 0;
          rak = `<p class="note">楽天トラベルの取得時点(${esc(fmtWhen(data.scanned_at))} 日本時間)の空室情報(${esc(cond)}${mismatch ? `。入力の人数 ${esc(adultsRaw)}名とは条件が違います` : ""})。現在の空室・料金は予約先で確認してください。表示している料金は取得時点の楽天表示額です。</p>
            ${status3}
            ${pc.onlyUnknown ? `<div class="warnbox"><b>${esc(R.ONLY_UNKNOWN_WARN)}</b></div>` : ""}
            <ul class="vc-plans">${petPlans.map((p, i) => row(p, "pet", i)).join("")}${!petPlans.length ? unknown.slice(0, 2).map((p, i) => row(p, "unknown", i)).join("") : ""}</ul>
            ${!petPlans.length && !unknown.length ? '<p class="note">取得時点の空室はペット不可の客室だけでした。</p>' : ""}`;
        }
      }
    } catch (e) {
      kind = "error";
      rak = e && e.message === "no-module" ? "" : `<p class="note">この条件(${esc(jstMd(o.dep))}・${adults}名)の空室は未確認です(満室とは限りません)。予約サイトでご確認ください。</p>`;
    }
    const credit = `<p class="rakuten-credit note"><a href="https://developers.rakuten.com/" target="_blank">Supported by Rakuten Developers</a></p>`;
    return { html: rak ? rak + credit : "", hasPlans, petReady, kind };  // petReady: 犬対応プランの空室あり(一般客室だけなら false。犬対応とは呼ばない)
  }
  // 行き先カード(行程表を作らない人向け): 同じ空室判定で日付入りの予約ボタンを出す
  let destBookingGen = 0;
  async function renderDestBooking(state) {
    const box = $("dest-booking"); if (!box || state.place.type !== "lodging") return;
    const gen = ++destBookingGen;
    if (heldLodgings.has(state.place.id)) { box.textContent = holdMessage; return; }
    if (heldBooking(state.place, box)) {
      const next = $("next-note");
      if (next) next.textContent = "対象の宿・客室は確認中です。";
      return;
    }
    box.innerHTML = `<p class="note">この日の空室(楽天トラベル・取得時点)を確認しています…</p>`;
    const r = await rakutenVacancy(state.place, state.options[state.current], state.booking);
    if (gen !== destBookingGen) return;
    const note = $("next-note");
    if (note) note.textContent = r.petReady ? "楽天トラベルに、この日の犬対応プランの空室がありました(取得時点)。予約前に犬の条件を確かめてください。"
      : r.hasPlans ? "この日の空室はありますが、犬同伴の可否が未確認の一般客室です。予約先で犬の条件を確かめてください。"
      : r.kind === "none" ? "取得時点の楽天トラベルでは、この日の空室が見つかりませんでした(満室とは限りません)。ほかの予約サイトも見られます。"
      : r.kind === "stale" || r.kind === "error" ? "空室情報を確認できないため、空室は予約先で確かめてください。" : "";
    $("dest-aff")?.classList.toggle("is-main", !/class="book-main"/.test(r.html || ""));
    box.innerHTML = r.html ? `<div class="book-src"><h4>${r.petReady ? "取得時点の犬対応プランあり／現在は予約先で確認" : r.hasPlans ? "この日の空室(犬同伴の可否は未確認・楽天トラベル・取得時点)" : "この日の空室(楽天トラベル・取得時点)"}</h4>${r.html}</div>` : "";
  }
  // もしものときの近くの施設(動物病院・薬局)。OpenPOI API(無料・キー不要・CORS 可。2026-10-03 公開)を補助枠として使う。
  // 犬同伴条件は分からないので「犬と行ける場所」の候補には混ぜない。取れなければ枠ごと出さない(無くても壊れない)。24 時間はブラウザに記憶。
  const POI_API = "https://api.openpoiapi.com/v1/search";
  let helpGen = 0;
  const poiFlight = new Map();
  function poiSearch(q, lat, lon, radius, limit) {
    const k = `${q}:${lat.toFixed(3)},${lon.toFixed(3)}:${radius}:${limit}`;
    if (!poiFlight.has(k)) poiFlight.set(k, poiSearchRaw(q, lat, lon, radius, limit).finally(() => poiFlight.delete(k)));
    return poiFlight.get(k);
  }
  async function poiSearchRaw(q, lat, lon, radius, limit) {
    const key = `wanko_poi:${q}:${lat.toFixed(3)},${lon.toFixed(3)}:${radius}`;
    try { const c = JSON.parse(localStorage.getItem(key) || "null"); if (c && Date.now() - c.t < 24 * 3600 * 1000) return c.r; } catch (e) {}
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(`${POI_API}?q=${encodeURIComponent(q)}&center=${lon},${lat}&radius=${radius}&limit=${limit}`, { signal: ctl.signal });
      if (!res.ok) return [];
      const d = await res.json(); const r = Array.isArray(d.results) ? d.results : [];
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), r })); } catch (e) {}
      return r;
    } catch (e) { return []; } finally { clearTimeout(timer); }
  }
  function kmBetween(a1, o1, a2, o2) {
    const R = 6371, d2r = Math.PI / 180, dLat = (a2 - a1) * d2r, dLon = (o2 - o1) * d2r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a1 * d2r) * Math.cos(a2 * d2r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const helpGens = {};
  async function renderNearbyHelp(state, boxId = "itin-help") {  // 行程表と行き先カードの両方に出す(2026-10-04)
    const box = $(boxId); if (!box) return;
    const gen = helpGens[boxId] = (helpGens[boxId] || 0) + 1; const place = state.place;
    const g = place.geocode || {}; const lat = Number(g.lat ?? place.lat), lon = Number(g.lon ?? place.lon);
    if (!isFinite(lat) || !isFinite(lon)) { box.innerHTML = ""; return; }
    const [vets, drugs] = await Promise.all([poiSearch("動物病院", lat, lon, 10000, 10), poiSearch("薬局", lat, lon, 5000, 10)]);
    if (gen !== helpGens[boxId]) return;
    const pick = (rows, re, n) => rows.filter((r) => re.test(r.name || "") && isFinite(r.lat) && isFinite(r.lng))
      .map((r) => ({ ...r, km: kmBetween(lat, lon, r.lat, r.lng) })).sort((a, b) => a.km - b.km)
      .filter((r, i, arr) => arr.findIndex((x) => x.name === r.name) === i).slice(0, n);
    const v = pick(vets, /動物|ペット|獣医|アニマル/, 4).filter((r) => r.km <= 10), d = pick(drugs, /薬局|薬房|ドラッグ|薬店/, 4).filter((r) => r.km <= 5);  // 見出しの距離と同じ基準で切る
    if (!v.length && !d.length) { box.innerHTML = ""; return; }
    const li = (r) => `<li><a href="https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}" target="_blank" rel="noopener">${esc(r.name)}</a> <span class="note">直線 約${r.km < 10 ? r.km.toFixed(1) : Math.round(r.km)}km${r.city ? `・${esc(r.city)}` : ""}</span></li>`;
    box.innerHTML = `<div class="book-src"><h4>もしものときの近くの施設(${esc(place.name)}の周辺)</h4>
      ${v.length ? `<p class="note">動物病院(10km 以内)</p><ul>${v.map(li).join("")}</ul>` : ""}
      ${d.length ? `<p class="note">薬局・ドラッグストア(5km 以内)</p><ul>${d.map(li).join("")}</ul>` : ""}
      <p class="note">診療時間・休診日・犬の受け入れは各施設にご確認ください(閉業していることもあります)。出典: <a href="https://openpoiapi.com/attribution.html" target="_blank" rel="noopener">OpenPOI API</a>(Overture Maps Foundation, overturemaps.org / Japan Food Facilities: 各自治体・厚生労働省のオープンデータを加工して作成)</p></div>`;
  }

  async function renderBooking(state) {
    const box = $("itin-booking"); if (!box) return;
    const gen = ++bookingGen; const place = state.place;
    if (heldLodgings.has(place.id)) { box.textContent = holdMessage; return; }
    const o = state.options[state.current];
    const sections = [];
    if (heldBooking(place, box)) return;
    if (place.type === "lodging") {
      box.innerHTML = `<h3>予約する</h3><p class="note">楽天トラベルの取得時点の空室を確認しています…</p>`;
      const r = await rakutenVacancy(place, o, state.booking);
      if (gen !== bookingGen) return;
      sections.push(`<div class="book-src"><h4>楽天トラベルの空室情報</h4>${r.html || '<p class="note">空室データを読み込めませんでした。予約サイトでご確認ください。</p>'}</div>`);
      const others = (place.reserve || []).filter((l) => l.label !== "楽天トラベル").slice(0, 3);
      const rakutenPage = (place.reserve || []).find((l) => l.label === "楽天トラベル");
      const OTA = /rakuten\.co\.jp|travel\.yahoo\.co\.jp|ikyu\.com|jalan\.net|valuecommerce\.com|a8\.net|jtb\.co\.jp/;
      const official = [...new Map((place.links || []).filter((l) => !l.affiliate && /^https?:/.test(l.url || "") && !OTA.test(l.url)).map((l) => [l.url, l])).values()].slice(0, 2);
      sections.push(`<div class="book-src"><h4>他の予約サイト・公式で確認</h4><div class="actions">
        ${rakutenPage ? `<a href="${esc(rakutenPage.url)}" target="_blank" rel="noopener sponsored">広告｜楽天トラベルで空室・条件を確認</a><span class="note">(日付・人数は予約先で指定)</span>` : ""}
        ${others.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener sponsored">${esc(wankoStayCta(l.url))}</a>`).join("")}
        ${official.map((l, i) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(officialLabels(official, true)[i])}</a>`).join("")}
        ${place.page_url ? `<a href="${esc(place.page_url)}" target="_blank" rel="noopener">わんことのじかんで条件を見る</a>` : ""}
      </div><p class="note">予約前に、頭数・体重・証明書・添い寝など犬の条件を宿に確認してください。他の予約サイトの空室はこのページでは調べていません。</p></div>`);
    } else {
      sections.push(`<div class="book-src"><h4>行き先の情報</h4><div class="actions">${place.page_url ? `<a href="${esc(place.page_url)}" target="_blank" rel="noopener">わんことのじかんで条件を見る</a>` : ""}${((place.links || []).filter((l) => !l.affiliate).slice(0, 2)).map((l, i, arr) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(officialLabels(arr, false)[i])}</a>`).join("")}</div></div>`);
    }
    sections.push(`<div class="book-src"><h4>準備する</h4><div class="actions"><a href="../travel-gear.html">旅行の犬用品を見る</a><a href="../wear-all.html?entry=travel#shop">旅の服(雨・冷え・宿のマナー)を見る</a></div></div>`);
    if (gen !== bookingGen) return;
    box.innerHTML = `<h3>予約する・準備する</h3>${sections.join("")}`;
  }
  const fmtWhen = (iso) => (iso ? String(iso).replace("T", " ").slice(0, 16) : "");

  function setupReturnCard(state) {
    invalidateReturn("");
    const o = state.options[state.current]; const legs = withChosenRests(state, o); const last = legs[legs.length - 1];
    const isLodging = state.place.type === "lodging";
    // 帰る日はチェックアウト日(泊数)に連動。3 泊以上でも実日付で選べるように選択肢を作り直す(Codex 指摘 2026-10-03)
    const nightsSel = Math.max(1, Number((state.booking || {}).nights) || 1);
    const retSel = $("ret-day"); const maxDay = Math.max(4, nightsSel + 2);
    retSel.replaceChildren(...Array.from({ length: maxDay }, (_, k) => k + 1).map((d) => new Option(`${dayLabel(d)}${d === 1 ? "(日帰り)" : ""} ${dayDate(state, d)}`, String(d))));
    retSel.value = isLodging ? String(nightsSel + 1) : "1";
    const defaultStart = () => ($("ret-day").value === "1" ? hhmm(addSec(last.arrive, 2 * 3600)) : ((hotelTimes(state.place) || {}).checkout || "10:00"));
    $("ret-start").value = defaultStart();
    const changed = () => invalidateReturn("条件を変えたので「帰りの時間を計算」を押してください。");
    $("ret-go").onclick = () => computeReturn(state);
    $("ret-day").onchange = () => { $("ret-start").value = defaultStart(); changed(); };
    $("ret-start").onchange = changed; $("ret-via").onchange = changed;
    $("nearby-pick").onchange = () => { if (returnState || returnBusy) invalidateReturn("近くの場所の選択を変えたので、帰りのプランは再計算してください。"); else { if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(state); refreshChecklist(); } };
    $("return-card").classList.remove("hidden");
    refreshChecklist();
  }

  // ---------------------------------------------------------------- 実行

  // 出発地「駅名で探す」: data/stations.json(国土数値情報 N02 の駅を掲載範囲 14 都県分に絞ったもの)を初回入力時に読み、
  // この画面の中だけで前方一致→部分一致で絞る(外部へは送らない)。選ぶと #origin に「検索した駅」の選択肢を足して選択状態にする。
  let STATIONS = null, stationsLoading = null, sugIndex = -1;
  const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const normSt = (s) => toHira(String(s || "").normalize("NFKC")).replace(/\s+/g, "").replace(/(駅|えき)$/, "").toLowerCase();
  function loadStations() {
    if (STATIONS) return Promise.resolve(STATIONS);
    if (!stationsLoading) stationsLoading = fetch(`${CFG.dataBase}stations.json`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      STATIONS = (d && d.stations || []).map((r) => ({ name: r[0], pref: r[1], lat: r[2], lon: r[3], lines: r[4] || [], key: normSt(r[0]), kana: normSt(r[6] || "") }));
      return STATIONS;
    }).catch(() => (STATIONS = []));
    return stationsLoading;
  }
  function searchStations(q) {  // 漢字でも読み(ひらがな・カタカナ)でも探せる。前方一致を先に、2 文字以上なら部分一致も
    const k = normSt(q); if (!k || !STATIONS) return [];
    const hit = (s, f) => f(s.key) || (s.kana && f(s.kana));
    const starts = STATIONS.filter((s) => hit(s, (x) => x.startsWith(k)));
    const inside = k.length >= 2 ? STATIONS.filter((s) => !hit(s, (x) => x.startsWith(k)) && hit(s, (x) => x.includes(k))) : [];
    return [...starts, ...inside].slice(0, 8);
  }
  function pickStation(s) {
    const sel = $("origin"); const val = `${s.lat},${s.lon}`;
    let grp = sel.querySelector('optgroup[data-searched]');
    if (!grp) { grp = document.createElement("optgroup"); grp.label = "検索した駅"; grp.dataset.searched = "1"; sel.insertBefore(grp, sel.firstElementChild); }
    let opt = [...grp.querySelectorAll("option")].find((o) => o.value === val);
    if (!opt) { opt = document.createElement("option"); opt.value = val; opt.textContent = `${s.name}駅${s.pref ? `(${s.pref})` : ""}`; grp.appendChild(opt); }
    sel.value = val; sel.dispatchEvent(new Event("change", { bubbles: true }));
    $("origin-q").value = `${s.name}駅`; hideSug();
    const extra = [s.pref, ...(s.lines || []).slice(0, 3)].filter(Boolean).join("・");
    $("origin-hint").textContent = `出発地を ${s.name}駅${extra ? `(${extra})` : ""}にしました`;
  }
  function hideSug() { const b = $("origin-sug"); if (b) { b.classList.add("hidden"); b.innerHTML = ""; } $("origin-q")?.setAttribute("aria-expanded", "false"); sugIndex = -1; }
  function showSug(list) {
    const b = $("origin-sug"); if (!b) return;
    if (!list.length) { b.innerHTML = `<button type="button" disabled>見つかりません(掲載範囲の駅だけ検索できます)</button>`; b.classList.remove("hidden"); return; }
    b.innerHTML = list.map((s, i) => `<button type="button" role="option" data-i="${i}"><b>${esc(s.name)}駅</b> <span class="note">${esc(s.pref)}</span><span class="sub">${esc(s.lines.slice(0, 3).join("・"))}</span></button>`).join("");
    [...b.querySelectorAll("button")].forEach((btn, i) => btn.addEventListener("mousedown", (e) => { e.preventDefault(); pickStation(list[i]); }));
    b.classList.remove("hidden"); $("origin-q").setAttribute("aria-expanded", "true"); sugIndex = -1; b._list = list;
  }
  (function wireStationSearch() {
    const q = $("origin-q"); if (!q) return;
    let timer = null;
    q.addEventListener("focus", () => loadStations());
    q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => loadStations().then(() => { if (q.value.trim()) showSug(searchStations(q.value)); else hideSug(); }), 120); });
    q.addEventListener("keydown", (e) => {
      const b = $("origin-sug"); const btns = b ? [...b.querySelectorAll("button:not([disabled])")] : [];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!btns.length) return; e.preventDefault(); sugIndex = (sugIndex + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length; btns.forEach((x, i) => x.classList.toggle("active", i === sugIndex)); }
      else if (e.key === "Enter") { if (btns.length) { e.preventDefault(); pickStation(b._list[sugIndex >= 0 ? sugIndex : 0]); } }
      else if (e.key === "Escape") hideSug();
    });
    q.addEventListener("blur", () => setTimeout(hideSug, 150));
  })();

  function getOrigin() {
    const v = $("origin").value;
    const name = $("origin").selectedOptions[0]?.textContent || "出発地";
    if (v !== "here") {
      const [lat, lon] = v.split(",").map(Number);
      return Promise.resolve({ lat, lon, name });
    }
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("現在地を取得できません"));
      // 現在地は約100m単位に丸めてから送る(所要時間の計算には十分で、自宅などの正確な位置を外に出さない)
      const round3 = (v) => Math.round(v * 1000) / 1000;
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: round3(pos.coords.latitude), lon: round3(pos.coords.longitude), isCurrentLocation: true, name: "現在地" }),
        () => reject(new Error("現在地の利用が許可されませんでした。出発地を選んでください。")),
        { timeout: 10000 });
    });
  }

  // ---------------------------------------------------------------- 立ち寄り先

  const waypointRouteKey = () => ["origin", "dest-q", "date", "start"].map((id) => $(id).value).join("|");
  const waypointDistance = (d) => d < 1 ? "1km未満" : `約${Math.round(d)}km`;

  // 立ち寄り先の候補: 立ち寄り前のルート(出発地→行き先)から直線30km以内の、おでかけ先とSA・PA・道の駅(宿は入れない)。区分ごとに50音順
  function waypointCandidates() {
    const dest = byId.get($("dest-q").value);
    if (waypointRoute?.key !== waypointRouteKey()) return [];
    return [...wpByLabel].flatMap(([label, value]) => {
      if (value.place && value.place.id === dest?.id) return [];
      if (value.place?.type === "lodging") return [];
      if (value.stop && NOT_REST.test(value.name)) return [];
      const distance = distanceToRoute([value.lat, value.lon], waypointRoute.points);
      if (!Number.isFinite(distance) || distance > WP_RADIUS_KM) return [];
      return [{ label, value, distance }];
    }).sort((a, b) => compareDestinations(a.value.place || { name: a.value.name, id: a.label }, b.value.place || { name: b.value.name, id: b.label }));
  }

  function refreshWaypointChoices() {
    const candidates = waypointCandidates();
    const routeReady = waypointRoute?.key === waypointRouteKey();
    const count = (type) => candidates.filter((c) => (c.value.place?.type || "rest") === type).length;
    $("wp-route-status").textContent = !routeReady
      ? waypointMessage || "出発地・行き先・出発日時を選んでから「ルート沿いの候補を探す」を押してください（「＋ 立ち寄り先を追加」でも探します）。"
      : `ルートから直線${WP_RADIUS_KM}km以内の候補: おでかけ ${count("spot")}件・SA・PA・道の駅 ${count("rest")}件（区分ごとに50音順）。出発地・行き先・日時を変えたら探し直してください。`;
    const rows = [...$("wps").children];
    for (const row of rows) {
      const select = row.querySelector(".wp-q"), selected = select.value;
      const elsewhere = new Set(rows.filter((r) => r !== row).map((r) => r.querySelector(".wp-q").value).filter(Boolean));
      select.replaceChildren(new Option(!routeReady ? "先にルート沿いの候補を探してください" : candidates.length ? "立ち寄り先を選択（50音順）" : "ルートから30km以内に候補がありません", ""));
      for (const type of ["spot", "rest"]) {
        const group = document.createElement("optgroup");
        group.label = type === "rest" ? "SA・PA・道の駅" : TYPE_LABEL[type];
        for (const candidate of candidates.filter((c) => (c.value.place?.type || "rest") === type && !elsewhere.has(c.label))) {
          const { label, value, distance } = candidate;
          const info = `${value.place ? value.place.area || "地域未登録" : value.kind}・ルートから${waypointDistance(distance)}${value.approx ? "・地域の目安" : ""}`;
          group.appendChild(new Option(`${value.name}（${info}）`, label));
        }
        if (group.children.length) select.appendChild(group);
      }
      if (selected && ![...select.options].some((option) => option.value === selected)) {
        const retained = document.createElement("optgroup");
        retained.label = "選択中（現在の絞り込み対象外）";
        retained.appendChild(new Option(wpByLabel.get(selected)?.name || selected, selected));
        select.appendChild(retained);
      }
      select.value = selected;
      const summary = row.querySelector(".wp-summary");
      const selectedOption = [...select.options].find((option) => option.value === selected);
      summary.textContent = selected ? `${selectedOption?.textContent || selected}${selectedOption?.parentElement?.label === "選択中（現在の絞り込み対象外）" ? "（現在の絞り込み対象外・選択を保持しています）" : ""}` : "";
      summary.classList.toggle("hidden", !selected);
      const link = row.querySelector(".wp-details");
      const href = wpByLabel.get(selected)?.place?.page_url;
      link.classList.toggle("hidden", !href);
      if (href) link.href = href; else link.removeAttribute("href");
    }
  }

  function invalidateWaypointRoute() {
    waypointRequest++;
    const searched = Boolean(waypointRoute || waypointMessage);
    waypointRoute = null;
    waypointMessage = searched ? "条件を変更しました。ルート沿いの候補をもう一度探してください。" : "";
    $("find-wp-route").disabled = false;
    $("find-wp-route").textContent = "ルート沿いの候補を探す";
    refreshWaypointChoices();
  }

  async function findWaypointRoute() {
    const request = ++waypointRequest, key = waypointRouteKey();
    waypointRoute = null;
    waypointMessage = "ルートを確認しています…";
    $("find-wp-route").disabled = true;
    refreshWaypointChoices();
    try {
      const dest = byId.get($("dest-q").value);
      if (!hasRouteCoordinates(dest)) throw new Error("位置情報のある行き先を選んでください。");
      const departure = `${$("date").value}T${$("start").value}:00+09:00`;
      if (!(Date.parse(departure) > Date.now() + 120000)) throw new Error("これから出発する日付・時刻を選んでください。");
      const origin = await getOrigin();
      if (request !== waypointRequest || key !== waypointRouteKey()) return;
      const end = { lat: Number(dest.geocode.lat), lon: Number(dest.geocode.lon), approx: dest.geocode.precision !== "facility" };
      if (isApproxLeg({ from: origin, to: end })) throw new Error("出発地と行き先の位置が大まかで近いため、ルートを確認できません。出発地か行き先を変えてください。");
      const data = await routeLeg(origin, end, [departure]);
      if (request !== waypointRequest || key !== waypointRouteKey()) return;
      const result = data.results?.[0];
      const devHost = ["localhost", "127.0.0.1"].includes(location.hostname);  // 手元の開発サーバーでは仮データのルートでも絞り込みを試せる
      if ((data.mock && !devHost) || result?.error || !result?.polyline) throw new Error("ルートを取得できませんでした。時間をおいてもう一度お試しください。");
      const points = decodePolyline(result.polyline);
      if (points.length < 2 || points.some(([lat, lon]) => !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)) throw new Error("ルートの位置情報を確認できませんでした。");
      waypointRoute = { key, points };
      waypointMessage = "";
    } catch (error) {
      if (request === waypointRequest) waypointMessage = error.message || "ルートを取得できませんでした。";
    } finally {
      if (request === waypointRequest) {
        $("find-wp-route").disabled = false;
        refreshWaypointChoices();
        if (waypointRoute && !$("wps").children.length) addWaypointRow();
      }
    }
  }

  function renumberWaypoints() {
    const rows = [...$("wps").children];
    rows.forEach((row, k) => {
      row.querySelector(".wp-no").textContent = k + 1;
      row.querySelector(".wp-up").disabled = k === 0;
    });
    $("add-wp").disabled = rows.length >= MAX_WAYPOINTS;
    $("add-wp").textContent = rows.length >= MAX_WAYPOINTS ? `立ち寄り先は${MAX_WAYPOINTS}か所まで` : "＋ 立ち寄り先を追加";
  }

  function addWaypointRow(value = "", stay = 60) {
    if ($("wps").children.length >= MAX_WAYPOINTS) return;
    const row = document.createElement("div");
    row.className = "wp";
    row.innerHTML = `
      <span class="wp-no"></span>
      <select class="wp-q" aria-label="立ち寄り先"><option value="">立ち寄り先を選択</option></select>
      <p class="wp-summary hidden"></p>
      <div class="wp-ctrl">
        <select class="wp-stay" aria-label="滞在時間">${STAY_CHOICES.map((m) =>
          `<option value="${m}"${m === stay ? " selected" : ""}>滞在 ${fmtStay(m)}</option>`).join("")}</select>
        <button type="button" class="wp-up" aria-label="順番を1つ前へ">↑ 前へ</button>
        <button type="button" class="wp-del" aria-label="この立ち寄り先を削除">削除</button>
      </div>
      <a class="wp-details hidden" target="_blank" rel="noopener">選んだ施設の条件・詳細を見る ↗</a>`;
    if (value) row.querySelector(".wp-q").appendChild(new Option(value, value, true, true));
    row.querySelector(".wp-q").addEventListener("change", refreshWaypointChoices);
    row.querySelector(".wp-del").addEventListener("click", () => { row.remove(); renumberWaypoints(); refreshWaypointChoices(); });
    row.querySelector(".wp-up").addEventListener("click", () => {
      if (row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
      renumberWaypoints();
    });
    $("wps").appendChild(row);
    renumberWaypoints();
    refreshWaypointChoices();
    row.querySelector(".wp-q").focus();
  }

  async function readWaypoints() {
    const out = [];
    for (const [k, row] of [...$("wps").children].entries()) {
      const input = row.querySelector(".wp-q").value.trim();
      const stayMin = Number(row.querySelector(".wp-stay").value);
      if (!input) continue; // 空の行は無視
      const known = wpByLabel.get(input);
      if (known?.place?.id === $("dest-q").value || out.some((w) => w.input === input)) throw new Error(`立ち寄り先${k + 1}は行き先や他の立ち寄り先と重複しています。別の施設を選んでください。`);
      if (known) { out.push({ ...known, input, stayMin }); continue; }
      throw new Error(`立ち寄り先${k + 1}はプルダウンの候補から選んでください。`);
    }
    return out;
  }

  // Worker には日本時間(+09:00)の形で送る
  const isoJST = (d) => new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 19) + "+09:00";

  // 失敗の種類ごとに、次に何をすればよいかまで書く(「Failed to fetch」などの英語をそのまま出さない)
  const ROUTE_ERRORS = {
    network: "通信できませんでした。電波の届く場所で、もう一度「プランを作る」を押してください(入力した内容はそのまま残っています)。",
    400: "経路の計算が、この出発地・行き先・出発日時を受け付けませんでした。出発日を今日以降にして、もう一度お試しください。",
    429: "経路の計算が一時的に混み合っています。1分ほどおいてから、もう一度「プランを作る」を押してください。",
    daily: "今日の経路の計算回数が上限に達しました。日付が変わってから(0時以降)、もう一度「プランを作る」を押してください。",
    server: "経路の計算サービスが止まっているようです。出発地や行き先の入力に問題はありません。少し時間をおいて、もう一度お試しください(入力した内容はそのまま残っています)。",
  };
  // 応答は届いたが中の計算が失敗したとき(Worker の routes_api_<Google の状態>)。サービス側の都合なので「ルートが見つからない」とは言わない(2026-12-24)
  const routeFailText = (errors, notFound) => {
    const m = errors.map((e) => /^routes_api_(\d+)$/.exec(e || "")).find(Boolean);
    return m ? ROUTE_ERRORS[m[1]] || ROUTE_ERRORS.server : notFound;
  };
  async function routeLeg(from, to, departures) {
    let res;
    try {
      res = await fetch(`${CFG.apiBase}/routes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: { lat: from.lat, lon: from.lon },
          destination: { lat: to.lat, lon: to.lon },
          departures,
        }),
      });
    } catch (e) { throw new Error(ROUTE_ERRORS.network); }
    if (!res.ok) {
      let kind = res.status;
      if (res.status === 429) { try { if ((await res.json()).error === "daily_limit") kind = "daily"; } catch (e) { /* 本文が読めなければ一時的な混雑として案内 */ } }
      throw new Error(ROUTE_ERRORS[kind] || ROUTE_ERRORS.server);
    }
    try { return await res.json(); } catch (e) { throw new Error(ROUTE_ERRORS.server); }
  }

  // 最初に計算する出発時刻は 1 通り(入力欄の出発時刻)。前後の時刻との比較は、結果の「出発を前後 1 時間ずらして比べる」を押した人だけ(compareDepartures)。
  // 2026-12-05: 毎回 6 通り計算するのをやめた(閉じた比較表を開かない人の分まで、1 日の計算回数の上限を使っていたため。4 者とも同じ結論)
  function buildDepartures() {
    const iso = `${$("date").value}T${$("start").value || "09:00"}:00+09:00`;
    return Date.parse(iso) > Date.now() + 2 * 60 * 1000 ? [iso] : []; // 過去の出発時刻は計算できない
  }
  // 運転が最短 = 運転時間(合計)が一番短い出発時刻。立ち寄り先の滞在時間は同じなので比べない。
  // 宿のときは、その日のうちに受付終了(不明なら 20 時)までに着く出発時刻の中から選ぶ(深夜着を最短と呼ばない)
  function bestOf(options, place) {
    const valid = options.map((o, i) => [o, i]).filter(([o]) => !o.error);
    const htB = place.type === "lodging" ? hotelTimes(place) : null; const lastIn = (htB && minutesOf(htB.last_checkin)) || 20 * 60;
    const inTime = place.type === "lodging" ? valid.filter(([o]) => jstYmd(o.recArrive) === jstYmd(o.dep) && jstMinutes(o.recArrive) <= lastIn) : valid;
    const pool = inTime.length ? inTime : valid;
    return pool.reduce((b, cur) => (cur[0].totals.driveSec < b[0].totals.driveSec ? cur : b))[1];
  }

  let planSeq = 0;  // 往路の計算の世代。条件を変えて再計算したら増やし、古い応答は結果に使わない
  let singleDeparture = null;  // 地図からの再計算: 選択中の出発時刻だけ計算する
  // 条件変更・再計算開始で、表示中の結果を「前回の結果」にして行程作成・地図適用・帰路応答を止める(Codex 指摘 1・2)
  function invalidatePlan(msg) {
    planSeq++; bookingGen++; destBookingGen++;
    if (lastState) { lastState.stale = true; returnSeq++; returnState = null; returnBusy = false; returnStatusKind = "invalid"; }
    const n = $("plan-stale"); if (n) { n.textContent = msg || ""; n.classList.toggle("hidden", !msg); }
    if (msg && !msg.startsWith("再計算中")) {  // 日付・人数などを変えた: 古い空室を残さない(作り直すと新しい条件で出し直す)
      const db = $("dest-booking");
      if (db && db.innerHTML.trim()) { db.innerHTML = '<p class="note">条件を変えたので、前の空室の表示は消しました。「プランを作る」を押すと、新しい条件で確認します。</p>'; $("dest-aff")?.classList.add("is-main"); }
      const nn = $("next-note"); if (nn) nn.textContent = "";
    }
    $("itinerary-card")?.classList.add("hidden"); $("next-go")?.classList.add("hidden");
    if (window.RouteMap && window.RouteMap.setStale) window.RouteMap.setStale(Boolean(msg));
  }
  async function onSubmit(ev) {
    ev.preventDefault();
    {  // 結果の区画を押した瞬間に出して高さを確保(配置ずれの予防)。初回は計算中の表示にし、失敗したら元どおり隠す
      const rs = $("results");
      if (rs && window.reserveSpace) {
        if (rs.classList.contains("hidden")) { rs.classList.remove("hidden"); rs.dataset.pending = "1"; renderHubPlaceholder(); { const nt = $("next-title"); if (nt) nt.textContent = "行程を計算しています…"; } const cn = $("compare-note"); if (cn && !cn.textContent) cn.textContent = "計算中…"; }
        window.reserveSpace(rs);
      }
    }
    invalidatePlan("再計算中…(表示中は前回の結果)");
    const seq = planSeq;
    $("error").classList.add("hidden");
    const place = byId.get($("dest-q").value);
    if (!place) return showError("行き先(宿・おでかけ先)がまだ選ばれていません。「1 行き先」のプルダウンから選んでください。", "dest-q");
    if (!hasRouteCoordinates(place)) {
      showError("この掲載先はルート計算用の位置データが未登録です。掲載情報を確認してください。");
      if (place.page_url) {
        const link = document.createElement("a");
        link.href = place.page_url;
        link.textContent = "施設情報を開く";
        $("error").append(" ", link);
      }
      return;
    }
    let departures = singleDeparture ? [singleDeparture] : buildDepartures(); singleDeparture = null;
    if (!departures.length) return showError(`${jstMd(new Date(`${$("date").value}T12:00:00+09:00`))}の ${$("start").value.replace(/^0/, "")} 出発は、もう過ぎています。出発日を明日以降にするか、出発時刻を遅くしてください。`, "start");
    const sizesNow = dogSizesNow();
    const profile = { size: biggestSize(sizesNow), sizes: sizesNow, age: $("age").value, carsick: $("carsick").checked, heat: $("heat").checked || $("brachy").checked,
      brachy: $("brachy").checked, heatCycle: $("heat-cycle").checked, vaccine: $("vaccine").checked, toilet: Number($("toilet").value) || 0,
      mealTime: $("meal-time").value, medTime: $("med-time").value, dogs: $("dogs").value, dogKg: $("dog-kg").value };
    const date = new Date(`${$("date").value}T12:00:00+09:00`);
    const interval = restInterval(profile, date);

    $("go").disabled = true;
    $("go").textContent = "計算中…";
    if ($("origin").value === "here") setGoStatus(`<span class="spin" aria-hidden="true"></span>現在地を確かめています…(ブラウザの確認が出たら「許可」を押してください)`, true);
    try {
      const origin = await getOrigin();
      if (seq !== planSeq) return;
      const waypoints = await readWaypoints();
      const dest = { lat: Number(place.geocode.lat), lon: Number(place.geocode.lon), name: place.name,
        approx: place.geocode.precision !== "facility", page_url: place.page_url };
      const points = [origin, ...waypoints, dest];
      // 市町村中心などが重なる区間をゼロ分として合計に含めない。
      for (let k = 0; k < points.length - 1; k++) {
        if (isApproxLeg({ from: points[k], to: points[k + 1] })) {
          throw new Error(`${points[k].name} → ${points[k + 1].name} は位置が大まかなため、この区間を含む到着時刻を計算できません。立ち寄り先を変更するか、地図で実際の移動時間を確認してください。`);
        }
      }
      const legCount = points.length - 1;
      const maxOptions = Math.max(1, Math.floor(MAX_ROUTE_CALLS / legCount));
      const reduced = departures.length > maxOptions;
      if (reduced) departures = departures.slice(0, maxOptions);
      setGoStatus(`<span class="spin" aria-hidden="true"></span>経路を計算しています… ${fmtClock(new Date(departures[0]))} 発${legCount > 1 ? `・${legCount} 区間` : ""}の渋滞予測を Google で調べています。<span class="go-leg" aria-hidden="true"></span><span class="go-elapsed" aria-hidden="true"></span><span class="go-slow hidden"> 時間がかかっています。もう少しお待ちください(通信が切れたときはここでお知らせします)。</span>`, true);

      // 出発時刻ごとに、区間を順番に計算する。次の区間は「前の区間の到着+休憩+滞在」の時刻の混み具合で計算する
      // 出発時刻の並び(deps)を計算して返す。最初の 1 通りと、あとからの比較(compareDepartures)で同じ計算を使う。alive() が false なら結果を捨てる
      const compute = async (deps, alive) => {
      const options = deps.map((iso) => ({ dep: new Date(iso), cursor: new Date(iso), sinceRest: 0, legs: [], error: null }));
      let mock = false;
      for (let k = 0; k < legCount; k++) {
        const active = options.filter((o) => !o.error);
        if (!active.length) break;
        const legNote = $("go-status")?.querySelector(".go-leg"); if (legNote && legCount > 1) legNote.textContent = ` 区間 ${k + 1}/${legCount}`;
        const data = await routeLeg(points[k], points[k + 1], active.map((o) => isoJST(o.cursor)));
        if (!alive()) return null;  // 新しい計算が始まっている: この応答は捨てる
        mock = mock || Boolean(data.mock);
        data.results.forEach((r, j) => {
          const o = active[j];
          if (r.error || !r.polyline) { o.error = r.error || "no_route"; return; }
          const pts = decodePolyline(r.polyline);
          // ルート沿いのSA・PA・道の駅を休憩の候補として持つ。目安を超える区間の「おすすめ」は初期値として入れておく(外せる。initialRests)
          const cands = stopsAlongRoute(pts, cumulative(pts), r.durationSec, o.cursor).filter((c) => !NOT_REST.test(c.stop.name));
          const sinceRestAtStart = o.sinceRest;
          const sinceRestAtEnd = sinceRestAtStart + r.durationSec;
          const recommended = planRests(cands, r.durationSec, interval.minutes, sinceRestAtStart);
          o.legs.push({
            from: points[k], to: points[k + 1], dep: o.cursor, arrive: addSec(o.cursor, r.durationSec),
            cands, recommended,
            sinceRestAtStart, sinceRestAtEnd, needsRest: sinceRestAtEnd > (interval.minutes + REST_SLACK_MIN) * 60,
            durationSec: r.durationSec, staticDurationSec: r.staticDurationSec,
            points: pts,  // 地図に描く経路(段階2)。立ち寄り先を通る実際の経路を区間ごとに持つ
          });
          const arrive = o.legs[o.legs.length - 1].arrive;
          // おすすめの休憩を取る前提で、次の区間の「前の休憩から」と出発時刻を数える(帰りの計算と同じ考え方)
          o.sinceRest = recommended.length ? r.durationSec - recommended[recommended.length - 1].tSec : sinceRestAtEnd;
          if (k < waypoints.length) {
            const stay = waypoints[k].stayMin;
            if (stay >= REST_RESET_MIN) o.sinceRest = 0;
            o.cursor = addSec(arrive, (recommended.length * CFG.restMinutes + stay) * 60);
          }
        });
      }
      for (const o of options) {
        if (o.error || o.legs.length !== legCount) { o.error = o.error || "no_route"; continue; }
        // finalArrive = 休憩なしの到着(運転+立ち寄り先の滞在)。recArrive = おすすめの休憩を入れた到着
        o.finalArrive = addSec(o.dep, o.legs.reduce((s, l) => s + l.durationSec, 0) + waypoints.reduce((s, w) => s + w.stayMin * 60, 0));
        o.recArrive = addSec(o.finalArrive, o.legs.reduce((s, l) => s + l.recommended.length, 0) * CFG.restMinutes * 60);
        o.totals = {
          driveSec: o.legs.reduce((s, l) => s + l.durationSec, 0),
          staticSec: o.legs.reduce((s, l) => s + l.staticDurationSec, 0),
        };
      }
      return { options, mock };
      };
      const got = await compute(departures, () => seq === planSeq); if (!got) return;
      const options = got.options; $("mock").style.display = got.mock ? "block" : "none";
      const valid = options.map((o, i) => [o, i]).filter(([o]) => !o.error);
      if (!valid.length) throw new Error(routeFailText(options.map((o) => o.error), "車で行けるルートが見つかりませんでした(フェリーの区間や通行止めの可能性があります)。出発地か行き先を変えて、もう一度お試しください。"));
      const bestIndex = bestOf(options, place);  // 最初は 1 通りなので、その 1 通り(「最短」とは呼ばない。比べたあとだけ札を出す)

      // selected[区間番号] = 選んだ休憩場所(施設名の上下線を除いた名前)。出発時刻を切り替えても引き継ぐ
      // 予約条件は計算時点で固定(Codex 指摘 3)。空室データは 1 泊固定なので泊数も記録する
      const checkoutVal = $("checkout")?.value || ""; const nights = checkoutVal ? Math.round((Date.parse(checkoutVal) - Date.parse($("date").value)) / 86400000) : 1;
      const booking = { checkin: $("date").value, adultsRaw: $("adults") ? $("adults").value : "", nights, dog: bookingDog() };
      lastState = { options, bestIndex, interval, place, origin, waypoints, reduced, selected: initialRests(options[bestIndex], origin, place), current: bestIndex, booking, stale: false, compute, compared: false, redo: Boolean(lastState && lastState.compared && lastState.place.id === place.id) };  // redo = 比べたあとに同じ行き先で作り直した(比べるボタンの上に一言出す)
      { const cf = $("compare-fb"); if (cf) cf.textContent = ""; }
      const n0 = $("plan-stale"); if (n0) { n0.textContent = ""; n0.classList.add("hidden"); }
      if (window.RouteMap && window.RouteMap.setStale) window.RouteMap.setStale(false);
      renderCompare(lastState);
      showOption(lastState, bestIndex);
      renderDestination(place, profile);
      renderDestBooking(lastState); renderNearbyHelp(lastState, "dest-help").then(() => { const b = $("dest-help"); b?.closest("details")?.classList.toggle("hidden", !b.innerHTML.trim()); });
      renderNearby(place);
      lastState.profile = profile;
      renderDriveFrom(place);
      setupReturnCard(lastState);
      renderPlanDiff(lastState);
      hubOpen = "";  // 作り直したら区画は閉じて、一覧と行程表から見せる
      refreshChecklist();
      renderItinerary(lastState);  // 行程表はすぐ出す(手元の結果から作る。通信は空室と近くの施設だけ)
      $("next-go")?.classList.remove("hidden");
      // 段階0(日付・人数・犬の条件の確認。trip-check.js)へ結果を渡す。任意の欄が空なら何も表示しない
      document.dispatchEvent(new CustomEvent("planner:rendered", { detail: { place, origin, date: $("date").value, places: PLACES } }));
      $("results").classList.remove("hidden"); delete $("results").dataset.pending;
      setGoStatus("計算が終わりました。下に行程表を出しています。変えたいところだけ、一覧から選べます。");
      $("next-card").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      $("next-title").focus({ preventScroll: true });
    } catch (e) {
      planBaseline = null;
      if (seq === planSeq && $("results").dataset.pending) { delete $("results").dataset.pending; $("results").classList.add("hidden"); $("hub").innerHTML = ""; $("error").dataset.reserve = "1"; const cn = $("compare-note"); if (cn && cn.textContent === "計算中…") cn.textContent = ""; }  // 隠した分の高さはエラーの札で保ち、footer が上がってこないようにする
      if (seq === planSeq) { showError(e.message || "エラーが発生しました。"); if ($("error").dataset.reserve) { delete $("error").dataset.reserve; window.reserveSpace?.($("error")); } const n1 = $("plan-stale"); if (n1 && lastState) { n1.textContent = "最新の条件では計算できませんでした。もう一度「プランを作る」を押してください(下の一覧は前回の結果です)。"; n1.classList.remove("hidden"); } }
    } finally {
      if (seq === planSeq) { $("go").disabled = false; $("go").textContent = "プランを作る"; if (goTimer) setGoStatus(""); }
    }
  }

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  $("date").min = jstYmd(today);
  $("date").value = jstYmd(tomorrow);
  $("dest-q").addEventListener("change", updateDestinationLink);
  for (const id of ["dest-q", "date"]) $(id).addEventListener("change", () => { $(id).removeAttribute("aria-invalid"); $(`${id}-error`)?.remove(); if (!$("error").classList.contains("hidden") && $("go").disabled === false) $("error").classList.add("hidden"); });
  $("next-cta")?.addEventListener("click", () => {
    const card = $("dest-card"); if (!card) return;
    card.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    ($("dest-title") || card).focus({ preventScroll: true });
  });
  $("guide-decided")?.addEventListener("click", () => { const f = $("vacancy-fold"); if (f) f.open = false; });
  $("guide-search")?.addEventListener("click", () => { const f = $("vacancy-fold"); if (f) f.open = true; });
  $("form").addEventListener("submit", onSubmit);
  // ルート沿いの候補がまだなら、行を足すときに探す(候補はルートから30km以内に固定)
  $("add-wp").addEventListener("click", () => {
    addWaypointRow();
    if (waypointRoute?.key !== waypointRouteKey() && !$("find-wp-route").disabled) findWaypointRoute();
  });
  $("find-wp-route").addEventListener("click", findWaypointRoute);
  document.addEventListener("routemap:picks", refreshChecklist);
  for (const id of ["origin", "dest-q", "date", "start"]) $(id).addEventListener("change", invalidateWaypointRoute);
  for (const id of ["origin", "dest-q", "date", "start", "step", "count"]) $(id)?.addEventListener("change", () => { if (lastState && !lastState.stale) invalidatePlan("条件を変えました。もう一度「プランを作る」を押してください(表示中は前回の結果)。"); });
  // チェックアウト日・人数・犬の条件は往路の時間に関係しないので、往路は計算し直さず、予約と帰りの条件だけ更新する(Codex 実地テスト 2026-10-04)
  const onDogOrStayChange = () => {
    if (!lastState || lastState.stale) return;
    const co = $("checkout")?.value || ""; const nights = co ? Math.round((Date.parse(co) - Date.parse(lastState.booking.checkin)) / 86400000) : 1;
    if (!(nights >= 1)) return;
    const prevNights = lastState.booking.nights;
    lastState.booking = { ...lastState.booking, adultsRaw: $("adults") ? $("adults").value : "", nights, dog: bookingDog() };
    if (nights !== prevNights) { setupReturnCard(lastState); invalidateReturn(`泊数を${nights}泊に変えました。帰りは「帰りの時間を計算」で出し直してください(行きはそのまま使えます)。`); }
    renderDestBooking(lastState);
    if (!$("itinerary-card").classList.contains("hidden")) renderItinerary(lastState);
  };
  for (const id of ["adults", "checkout", "size", "dogs"]) $(id)?.addEventListener("change", onDogOrStayChange);
  document.addEventListener("planner:dogsizes", onDogOrStayChange);  // 2頭目以降の体格を変えたとき(trip-check.js)
  renumberWaypoints();
  const initialOriginHint = $("origin-hint").textContent;
  window.WankoPlannerContext = {
    state: () => ({ hasResult: !!lastState, stale: !!lastState?.stale }),
    reset() {
      invalidatePlan(""); // planSeq/bookingGen/destBookingGen/returnSeqを更新
      lastState = null; planBaseline = null; singleDeparture = null; restPref = null;
      returnState = null; returnBusy = false; returnStatusKind = "none";
      for (const key of Object.keys(helpGens)) helpGens[key]++;
      $("form").reset();
      // 検索した駅は先頭に追加されるため、削除してから既定の出発地に戻す。
      $("origin").querySelectorAll("optgroup[data-searched]").forEach(g => g.remove());
      $("origin-hint").textContent = initialOriginHint;
      $("origin").selectedIndex = 0; resetDestFilter(); $("dest-q").value = "";
      $("date").value = jstYmd(new Date(Date.now() + 86400000));
      $("origin-q").value = ""; hideSug();
      document.querySelectorAll("#wps .wp-del").forEach(b => b.click());
      forcedNearby.clear(); $("nearby-pick").replaceChildren();
      $("map-clear")?.click(); window.RouteMap?.hide();
      applyCertFilter(); updateDestinationLink(); invalidateWaypointRoute();
      $("results").classList.add("hidden"); $("error").classList.add("hidden");
      $("go").disabled = false; $("go").textContent = "プランを作る"; setGoStatus("");
      // 日付の独自検証も更新し、解除前の customValidity / min を残さない。
      $("date").dispatchEvent(new Event("input", { bubbles: true }));
      // trip-check.js の既存 clear() も change 経由で呼ぶ。
      $("dest-q").dispatchEvent(new Event("change", { bubbles: true }));
      // 再読込で解除前の目的地を復元しない。他のパラメータは保持。
      const url = new URL(location.href); url.searchParams.delete("dest");
      history.replaceState(null, "", url);
      document.dispatchEvent(new Event("planner:context-reset"));
    }
  };
  loadData().catch(() => showError("行き先データを読み込めませんでした。"));
})();
