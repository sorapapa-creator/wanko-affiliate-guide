/* area-short-20261224: 県のページの宿を 20 軒ずつ見せる。絞り込み・並べ替え(assets/editorial.js)の結果に対して、先頭から数えて表示する。
   カードは HTML に全部入っている(検索エンジンと、スクリプトが動かない端末ではこれまでどおり全部見える)。
   card.hidden は絞り込みと地図(assets/place-map.js)が使うので触らず、クラス stay-paged だけで隠す */
(() => {
  const STEP = 20, list = document.getElementById("stays");
  if (!list) return;
  const cards = () => [...list.querySelectorAll(".stay-card")];
  const all = cards();
  if (all.length <= STEP) return;
  const key = "wanko-stay-limit:" + location.pathname;
  let limit = STEP;
  // 戻るボタンで帰ってきたときは、開いていた軒数まで開いておく
  try { if ((performance.getEntriesByType("navigation")[0] || {}).type === "back_forward") limit = Math.max(STEP, Number(sessionStorage.getItem(key)) || STEP); } catch (_) {}
  const box = document.createElement("div");
  box.className = "stay-more";
  box.innerHTML = '<p class="stay-more-count" aria-live="polite"></p><button type="button" class="ar-btn ar-btn-line stay-more-btn"></button>';
  all[all.length - 1].after(box);
  const text = box.querySelector("p"), btn = box.querySelector("button");
  const apply = () => {
    const list = cards(), shown = list.filter((c) => !c.hidden);
    list.forEach((c) => c.hidden && c.classList.remove("stay-paged"));
    shown.forEach((c, i) => c.classList.toggle("stay-paged", i >= limit));
    const rest = shown.length - limit;
    box.hidden = shown.length <= STEP;
    text.textContent = shown.length + "軒のうち" + Math.min(limit, shown.length) + "軒を表示中";
    btn.hidden = rest <= 0;
    btn.textContent = "次の" + Math.min(STEP, rest) + "軒を見る";
    try { sessionStorage.setItem(key, String(limit)); } catch (_) {}
    return shown;
  };
  btn.addEventListener("click", () => {
    const from = limit;
    limit += STEP;
    const next = apply()[from], h = next && next.querySelector("h2");
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }  // 読み上げ・キーボードは、増えた 1 軒目から続ける
  });
  document.addEventListener("wanko:filtered", () => { limit = STEP; apply(); });
  document.addEventListener("change", (e) => { if (e.target.id === "stay-sort") apply(); });
  // #宿の id で来たとき・ページ内リンク・地図のピンから行くときは、その宿が入るところまで開く
  const reveal = (id) => {
    const el = id && document.getElementById(id), card = el && el.closest(".stay-card");
    if (!card || !card.classList.contains("stay-paged")) return;
    const i = cards().filter((c) => !c.hidden).indexOf(card);
    limit = Math.ceil((i + 1) / STEP) * STEP;
    apply();
  };
  const idOf = (hash) => { try { return decodeURIComponent(String(hash || "").replace(/^#/, "")); } catch (_) { return ""; } };
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) reveal(idOf(a.getAttribute("href"))); }, true);
  window.addEventListener("hashchange", () => reveal(idOf(location.hash)));
  apply();
  reveal(idOf(location.hash));
})();
