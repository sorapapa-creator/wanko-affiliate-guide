// 旅行プランの「掲載カードの索引」(route-planner/data/published.json)と「家族に送るリンク」のテスト(Playwright)。
// 経路 API はモック、外部ドメインは遮断。実行: node tests/planner-index.test.js(Playwright が無ければスキップ)
// 確かめること:
//   1) 索引が今の掲載ページ(宿の全件・おでかけ)と合っている。合っていなければ node tools/build_planner_index.js で作り直す
//   2) サーバーが返すページの大きさ(ETag の末尾)が索引と同じなら、掲載ページを読まずに同じ行き先の一覧になる
//   3) 大きさが違う(索引が古い)ページ・ETag が無いサーバーでは、これまでどおりページを読む
//   4) 家族に送るリンク: 行き先・出発日・出発時刻・出発駅・犬の大きさだけが入り、開くと欄に入る。開いただけでは経路を計算しない
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const H = require("./helpers/planner-harness.js");

const pw = H.loadPlaywright();
if (!pw) { console.log("# skip: playwright が見つからないため、ブラウザのテストを飛ばします"); process.exit(0); }

const PAGES = ["dog-lodging-all.html", "east-japan-dog-trips.html"];
const INDEX = path.join(H.ROOT, "route-planner", "data", "published.json");
const DEST = "kitsuregawa";  // 亀の井ホテル 喜連川(位置は施設まで登録)
const DUMP = () => { const sel = document.getElementById("dest-q"); return { opts: [...sel.options].map((o) => [o.value, o.textContent]), places: [...sel.options].map((o) => o.value).filter(Boolean).map((id) => window.PlannerData.byId(id)) }; };

let n = 0, failed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

(async () => {
  const srv = await H.startServer();
  const browser = await pw.chromium.launch();
  // etag: "match" = 公開サーバーと同じ形の ETag(末尾がファイルの大きさ)を付ける / "stale" = 宿の全件ページだけ大きさをずらす / "none" = 付けない
  const open = async (query = "", { etag = "none", noIndex = false, init = null } = {}) => {
    const ctx = await browser.newContext(H.MOBILE);
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
    const got = { get: [], head: [] };
    const { calls } = await H.preparePage(page, srv.url, {});
    if (noIndex) await page.route("**/route-planner/data/published.json", (r) => r.fulfill({ status: 404, body: "" }));
    for (const file of PAGES) {
      await page.route(`**/${file}`, (route) => {
        const m = route.request().method();
        got[m === "HEAD" ? "head" : "get"].push(file);
        if (m !== "HEAD" || etag === "none") return route.continue();
        const size = fs.statSync(path.join(H.ROOT, file)).size + (etag === "stale" && file === PAGES[0] ? 3 : 0);
        return route.fulfill({ status: 200, body: "", headers: { "content-type": "text/html; charset=utf-8", etag: `W/"6b34ea5f-${size.toString(16)}"` } });
      });
    }
    if (init) await page.addInitScript(init);
    await page.goto(`${srv.url}/route-planner/${query}`, { waitUntil: "load" });
    await page.waitForFunction(() => window.PlannerData && document.querySelectorAll("#dest-q option").length > 50, null, { timeout: 20000 });
    await page.waitForTimeout(300);
    return { ctx, page, calls, errors, got };
  };
  const plan = async (page) => {
    await page.locator("#go").click();
    await page.waitForFunction(() => !document.getElementById("itinerary-card").classList.contains("hidden") && !document.getElementById("results").dataset.pending, null, { timeout: 20000 });
    await page.waitForTimeout(500);
  };

  let base = null;  // 索引を使わずにページから読んだ結果(これまでどおりの読み方)
  test("索引なし・ETag なし: これまでどおり掲載ページを読む", async () => {
    const { ctx, page, errors, got } = await open("", { noIndex: true });
    base = await page.evaluate(DUMP);
    assert.deepEqual(got.get.sort(), [...PAGES].sort());
    assert.ok(base.places.length > 1000, "行き先が 1000 件以上");
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test("索引が今の掲載ページと合っている(合わなければ node tools/build_planner_index.js)", async () => {
    const idx = JSON.parse(fs.readFileSync(INDEX, "utf8"));
    assert.equal(idx.schema, 1);
    const { ctx, page } = await open("", { noIndex: true });
    for (const file of PAGES) {
      assert.equal(idx.pages[file].bytes, fs.statSync(path.join(H.ROOT, file)).size, `${file} の大きさ`);
      const cards = await page.evaluate(async (f) => { const spec = window.PlannerCards.specs.find((s) => s.file === f); return window.PlannerCards.read(await (await fetch(new URL(`../${f}`, location.href))).text(), spec); }, file);
      assert.deepEqual(idx.pages[file].cards, cards, `${file} のカード`);
    }
    await ctx.close();
  });
  test("大きさが同じ: 掲載ページを読まず、行き先の一覧と中身が同じ", async () => {
    const { ctx, page, errors, got } = await open("", { etag: "match" });
    assert.deepEqual(got.get, []);
    assert.deepEqual(got.head.sort(), [...PAGES].sort());
    assert.deepEqual(await page.evaluate(DUMP), base);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test("索引が古いページ(大きさが違う)だけ、ページを読む", async () => {
    const { ctx, page, errors, got } = await open("", { etag: "stale" });
    assert.deepEqual(got.get, [PAGES[0]]);
    assert.deepEqual(await page.evaluate(DUMP), base);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test("ETag が無いサーバー: 索引があってもページを読む", async () => {
    const { ctx, page, got } = await open("");
    assert.deepEqual(got.get.sort(), [...PAGES].sort());
    assert.deepEqual(await page.evaluate(DUMP), base);
    await ctx.close();
  });
  test("犬の条件データ(dog_rules.json)は開いた直後には読まない", async () => {
    const ctx = await browser.newContext(H.MOBILE); const page = await ctx.newPage(); const seen = [];
    await H.preparePage(page, srv.url, {});
    page.on("request", (r) => { if (/dog_rules\.json|events\.json/.test(r.url())) seen.push(r.url()); });
    await page.goto(`${srv.url}/route-planner/`, { waitUntil: "load" });
    await page.waitForFunction(() => window.PlannerData, null, { timeout: 20000 });
    await page.waitForTimeout(500);
    assert.deepEqual(seen, []);
    await ctx.close();
  });

  let link = "";
  test("家族に送るリンク: 行き先・出発日・出発時刻・出発駅・犬の大きさだけが入る(緯度経度は入らない)", async () => {
    const { ctx, page, errors } = await open(`?dest=${DEST}`, { init: "window.__shared = null; navigator.share = async (d) => { window.__shared = d; };" });
    await page.locator("#origin").selectOption({ label: "横浜駅" });
    await page.locator("#size").selectOption("medium");
    await plan(page);
    const form = await page.evaluate(() => ({ date: document.getElementById("date").value, start: document.getElementById("start").value }));
    await page.locator("#itin-share").click();
    await page.waitForFunction(() => window.__shared, null, { timeout: 5000 });
    const shared = await page.evaluate(() => window.__shared);
    const u = new URL(shared.url);
    assert.equal(u.pathname, "/route-planner/");
    assert.deepEqual(Object.fromEntries(u.searchParams), { dest: DEST, d: form.date, t: form.start, o: "横浜駅", s: "medium" });
    assert.doesNotMatch(decodeURIComponent(shared.url), /\d{2}\.\d{3,}/, "緯度経度らしい数字が無い");
    assert.doesNotMatch(shared.text, /横浜/, "共有の文に出発地を書かない");
    assert.match(await page.locator("#itin-share-note").textContent(), /リンクに入るのは、行き先・出発日・出発時刻・出発駅・犬の大きさだけです/);
    assert.deepEqual(errors, []);
    link = u.search;
    await ctx.close();
  });
  test("送られてきたリンクを開く: 欄に入り、案内文が変わり、開いただけでは経路を計算しない", async () => {
    const { ctx, page, calls, errors } = await open(link);
    const q = new URLSearchParams(link);
    assert.equal(await page.locator("#dest-q").inputValue(), DEST);
    assert.equal(await page.locator("#date").inputValue(), q.get("d"));
    assert.equal(await page.locator("#start").inputValue(), q.get("t"));
    assert.equal((await page.locator("#origin option:checked").textContent()).trim(), "横浜駅");
    assert.equal(await page.locator("#size").inputValue(), "medium");
    assert.equal(await page.locator('[data-seg-for="size"] input:checked').getAttribute("value"), "medium");
    assert.match(await page.locator("#form-lead").textContent(), /^送られてきたリンクの条件\(行き先・出発日・出発時刻・出発地・犬の大きさ\)を入れてあります。/);
    await page.waitForTimeout(800);
    assert.equal(await page.locator("#start").inputValue(), q.get("t"), "宿の目安の時刻で上書きしない");
    assert.equal(calls.length, 0, "開いただけでは経路 API を呼ばない");
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test("送られてきたリンク: 過ぎた日付・読めない値は入れず、選び直しを案内する", async () => {
    const { ctx, page, errors } = await open(`?dest=${DEST}&d=2020-01-01&t=25:99&o=${encodeURIComponent("どこか")}&s=huge&co=abc`);
    assert.ok(await page.locator("#date").inputValue() > "2020-01-01");
    assert.equal((await page.locator("#origin option:checked").textContent()).trim(), "東京駅");
    assert.equal(await page.locator("#size").inputValue(), "small");
    assert.equal(await page.locator("#checkout").inputValue(), "");
    const lead = await page.locator("#form-lead").textContent();
    assert.match(lead, /出発日は過ぎているか読み取れなかった/); assert.match(lead, /出発地は読み取れなかった/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test("現在地から出発した行程: リンクに出発地を入れない", async () => {
    const ctx = await browser.newContext({ ...H.MOBILE, geolocation: { latitude: 35.6581234, longitude: 139.7017654 }, permissions: ["geolocation"] });
    const page = await ctx.newPage(); await H.preparePage(page, srv.url, {});
    await page.addInitScript("window.__shared = null; navigator.share = async (d) => { window.__shared = d; };");
    await page.goto(`${srv.url}/route-planner/?dest=${DEST}`, { waitUntil: "load" });
    await page.waitForFunction(() => window.PlannerData && document.querySelectorAll("#dest-q option").length > 50, null, { timeout: 20000 });
    await page.locator("#origin").selectOption("here");
    await plan(page);
    await page.locator("#itin-share").click();
    await page.waitForFunction(() => window.__shared, null, { timeout: 5000 });
    const u = new URL(await page.evaluate(() => window.__shared.url));
    assert.equal(u.searchParams.has("o"), false);
    assert.doesNotMatch(u.href, /35\.6|139\.7/);
    assert.match(await page.locator("#itin-share-note").textContent(), /現在地は入れていません/);
    await ctx.close();
  });

  for (const [name, fn] of tests) {
    n++;
    try { await fn(); console.log(`ok ${n} - ${name}`); } catch (e) { failed++; console.log(`not ok ${n} - ${name}\n  ${String(e.stack || e).split("\n").slice(0, 4).join("\n  ")}`); }
  }
  await browser.close(); await srv.close();
  console.log(`\n${n - failed}/${n} passed`);
  if (failed) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
