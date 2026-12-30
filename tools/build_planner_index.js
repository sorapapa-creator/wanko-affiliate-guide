// 旅行プラン(route-planner/)が使う「掲載カードの索引」route-planner/data/published.json を作る。
//   node tools/build_planner_index.js            … 作り直す(中身が同じなら書かない)
//   node tools/build_planner_index.js --check    … 今の索引が掲載ページと合っているかだけ見る(合っていなければ終了コード 1)
//
// なぜ要るか: 旅行プランは開くたびに、宿の全件ページとおでかけページ(合わせて約 6MB、圧縮後 約 0.9MB)を丸ごと読んで
//   カードの id・名前・住所・予約リンクなどを取り出していた。索引はその結果だけを保存したもの(圧縮後 約 0.1MB)。
// 古い索引が使われない仕組み: 索引にはページごとの大きさ(バイト数)が入っている。旅行プランは、公開サーバーが返すページの大きさ
//   (ETag の末尾)と比べて、同じときだけ索引を使う。違えば、これまでどおりページを読む。だから作り直しを忘れても表示は古くならない
//   (速くならないだけ)。宿・おでかけのカードを直して公開するときに、この道具も走らせると速いままになる。
// 取り出し方は route-planner/planner.js の readCards() をそのまま呼ぶ(ブラウザで動かす)。Playwright が要る(tests と同じ)。
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const H = require("../tests/helpers/planner-harness.js");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "route-planner", "data", "published.json");
const CHECK = process.argv.includes("--check");

async function extract() {
  const pw = H.loadPlaywright();
  if (!pw) throw new Error("playwright が見つかりません(tests/README.md の入れ方を参照)");
  const srv = await H.startServer();
  const browser = await pw.chromium.launch();
  try {
    const page = await browser.newPage();
    // 手元のファイルだけを読む(外部へは何も送らない)。索引そのものは読ませない(必ずページから取り出す)
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (!url.startsWith(srv.url)) return route.abort();
      if (url.split("?")[0].endsWith("/route-planner/data/published.json")) return route.fulfill({ status: 404, body: "" });
      return route.continue();
    });
    await page.goto(`${srv.url}/route-planner/`, { waitUntil: "load" });
    await page.waitForFunction(() => window.PlannerCards && window.PlannerData, null, { timeout: 60000 });
    return await page.evaluate(async () => {
      const out = {};
      for (const spec of window.PlannerCards.specs) {
        const buf = await (await fetch(new URL(`../${spec.file}`, location.href))).arrayBuffer();
        out[spec.file] = { bytes: buf.byteLength, cards: window.PlannerCards.read(new TextDecoder("utf-8").decode(buf), spec) };
      }
      return out;
    });
  } finally { await browser.close(); await srv.close(); }
}

(async () => {
  const pages = await extract();
  for (const [file, p] of Object.entries(pages)) {
    const size = fs.statSync(path.join(ROOT, file)).size;
    if (size !== p.bytes) throw new Error(`${file}: 読んだ大きさ ${p.bytes} とファイルの大きさ ${size} が違います`);
    if (p.cards.length < 100) throw new Error(`${file}: カードが ${p.cards.length} 枚しか読めません(ページの作りが変わった可能性)`);
    const ids = new Set(p.cards.map((c) => c[0]));
    if (ids.size !== p.cards.length) throw new Error(`${file}: id が重なっているカードがあります`);
  }
  const body = (generatedAt) => JSON.stringify({ schema: 1, generated_at: generatedAt, source: "tools/build_planner_index.js", pages }) + "\n";
  let old = null;
  try { old = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) { /* まだ無い */ }
  const same = Boolean(old) && old.schema === 1 && JSON.stringify(old.pages) === JSON.stringify(pages);
  const count = Object.entries(pages).map(([f, p]) => `${f} ${p.cards.length} 枚・${p.bytes} バイト`).join(" / ");
  if (CHECK) {
    console.log(same ? `合っています: ${count}` : `合っていません(作り直してください: node tools/build_planner_index.js): ${count}`);
    process.exit(same ? 0 : 1);
  }
  if (same) { console.log(`変更なし(書いていません): ${count}`); return; }
  const now = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 19) + "+09:00";
  fs.writeFileSync(OUT, body(now), "utf8");
  console.log(`書きました: route-planner/data/published.json(${fs.statSync(OUT).size} バイト) ${count}`);
})().catch((e) => { console.error(String(e && e.message || e)); process.exit(1); });
