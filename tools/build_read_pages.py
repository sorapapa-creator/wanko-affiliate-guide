#!/usr/bin/env python3
"""読みもの(宿名を知らない人の疑問に 1 題 1 ページで答えるページ)を作る。

使い方(リポジトリの一番上で):
    python -X utf8 tools/build_read_pages.py            # 読みもののページを作り直す
    python -X utf8 tools/build_read_pages.py --check    # 書き換えずに数字だけ出す
    python -X utf8 tools/build_read_pages.py --index    # トップページ下部に県ページと読みものへの直リンクも入れる

- 標準ライブラリだけ。入力が同じなら同じ結果になる(集計日は --date で渡す。既定は今日)。
- 入力: dog-lodging-all.html(宿カードの data-sleep・data-verified)と route-planner/data/places.json(宿名・地域・条件の文)。
  元ページは読むだけ。数字はすべてここで数え直す(手で書いた軒数は置かない)。
- 出力: dog-stay-co-sleep.html(題 1「添い寝 OK」の見分け方)。
- 2026-12-07 作成(検索向けの読みもの 試し 3 本の 1 本目。案は wanko-route-planner/handoff/research/seo-columns-tsumete-20261207/00-FINAL.md)。
"""

import argparse
import datetime
import html
import json
import re
import sys
from collections import Counter, OrderedDict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_area_pages as BA  # 県の並び・slug と、地域の読み取りを共有する

ROOT = Path(__file__).resolve().parent.parent
SITE = BA.SITE
LODGING_HTML = ROOT / "dog-lodging-all.html"
PLACES = ROOT / "route-planner" / "data" / "places.json"
INDEX = ROOT / "index.html"
CSS = "assets/read-pages.css?v=20261207a"
E = html.escape

PAGE = "dog-stay-co-sleep.html"
TITLE = "犬と同じベッドで寝られる宿は?「添い寝OK」の条件の見分け方｜わんことのじかん"
H1 = "".join('<span class="rd-nb">%s</span>' % x for x in ("犬と同じベッドで", "寝られる宿は?", "「添い寝OK」の", "条件の見分け方"))

RE_BED = re.compile(r"ベッド|布団|ふとん|寝具|添い寝|添寝")
RE_WEAR = re.compile(r"マナー(ウェア|ウエア|パンツ|ベルト|用品)|おむつ|オムツ")
RE_COVER = re.compile(r"カバー|シーツ|敷物|マット|ブランケット|クッション|タオルケット")
RE_PLACE = re.compile(r"特別室|[1１2２]階|小上がり|簡易ベッド|リビング|寝室は|トレーラー")
RE_FEE = re.compile(r"クリーニング|清掃|実費|損害|追加費用")
RE_CAGE = re.compile(r"ケージ|クレート|ゲージ|サークル|キャリー")
RE_OWN = re.compile(r"持参|持込|持ち込")
RE_NOENTRY = re.compile(r"寝室|[2２]階|ロフト|土間|玄関|立入|立ち入")
RE_ASKED = re.compile(r"施設回答|施設への確認")


def load():
    text = LODGING_HTML.read_text(encoding="utf-8")
    cards = {m.group(1): m.group(0) for m in
             re.finditer(r'<article class="stay-card[^"]*"[^>]*\bid="([^"]+)".*?</article>', text, re.S)}
    data = json.loads(PLACES.read_text(encoding="utf-8"))
    stays = []
    for p in data["places"]:
        if p.get("type") != "lodging" or p["id"] not in cards:
            continue
        card = cards[p["id"]]
        sleep = re.search(r'data-sleep="([^"]*)"', card)
        ver = re.search(r'data-verified="(\d{4}-\d{2}-\d{2})"', card)
        facts = p.get("facts") or {}
        how = " ".join(x.strip() for x in (facts.get("夜はどこで寝る？"), facts.get("添い寝の条件")) if x)
        pref, _ = BA.locate(p)
        stays.append({"id": p["id"], "name": p["name"], "area": p.get("area") or "", "pref": pref,
                      "sleep": sleep.group(1) if sleep else "", "how": how,
                      "checked": ver.group(1) if ver else ""})
    return stays


def stats(stays):
    by = Counter(s["sleep"] for s in stays)
    ok = [s for s in stays if s["sleep"] == "可"]
    cond = [s for s in stays if s["sleep"] == "条件付き可"]
    no = [s for s in stays if s["sleep"] == "不可"]
    st = {
        "total": len(stays), "ok": by["可"], "cond": by["条件付き可"], "no": by["不可"], "ask": by["予約前確認"],
        "ok_bed": sum(1 for s in ok if RE_BED.search(s["how"])),
        "cond_wear": sum(1 for s in cond if RE_WEAR.search(s["how"])),
        "cond_cover": sum(1 for s in cond if RE_COVER.search(s["how"])),
        "cond_place": sum(1 for s in cond if RE_PLACE.search(s["how"])),
        "fee": sum(1 for s in ok + cond if RE_FEE.search(s["how"])),
        "no_cage": sum(1 for s in no if RE_CAGE.search(s["how"])),
        "no_own": sum(1 for s in no if RE_OWN.search(s["how"])),
        "no_noentry": sum(1 for s in no if RE_NOENTRY.search(s["how"])),
        "asked": [s for s in ok + cond if RE_ASKED.search(s["how"])],
    }
    st["ok_room"] = st["ok"] - st["ok_bed"]
    st["yes"] = st["ok"] + st["cond"]
    if st["total"] != st["ok"] + st["cond"] + st["no"] + st["ask"]:
        raise SystemExit("添い寝の区分の合計が宿の数と合いません: %r" % dict(by))
    return st


def pct(n, total):
    return "%d%%" % round(100.0 * n / total)


def head(desc, date, st):
    url = SITE + PAGE
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "トップ", "item": SITE + "index.html"},
        {"@type": "ListItem", "position": 2, "name": "犬と泊まれる宿", "item": SITE + "dog-lodging-guide.html"},
        {"@type": "ListItem", "position": 3, "name": "「添い寝OK」の条件の見分け方", "item": url}]}
    article = {"@context": "https://schema.org", "@type": "Article", "headline": TITLE.split("｜")[0],
               "description": desc, "inLanguage": "ja", "mainEntityOfPage": url,
               "datePublished": "2026-12-07", "dateModified": date,
               "author": {"@type": "Organization", "name": "わんことのじかん", "url": SITE},
               "publisher": {"@type": "Organization", "name": "わんことのじかん", "url": SITE},
               "image": SITE + "assets/og/og-stay.jpg"}
    ld = "".join('<script type="application/ld+json">%s</script>'
                 % json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
                 for d in (crumbs, article))
    return ('<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
            '<link rel="icon" type="image/svg+xml" href="%s">\n<title>%s</title>\n'
            '<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n'
            '<meta name="robots" content="index,follow">\n<meta property="og:site_name" content="わんことのじかん">\n'
            '<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n'
            '<meta property="og:url" content="%s">\n<meta property="og:type" content="article">\n'
            '<meta property="og:locale" content="ja_JP">\n'
            '<meta property="og:image" content="%sassets/og/og-stay.jpg">\n<meta property="og:image:width" content="1200">\n'
            '<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="芝生で遊ぶダックスフンド">\n'
            '<meta name="twitter:card" content="summary_large_image">\n'
            '<link rel="stylesheet" href="assets/editorial.css?v=20261019-perf">\n'
            '<link rel="stylesheet" href="assets/area-pages.css?v=20261202a">\n'
            '<link rel="stylesheet" href="%s">\n'
            '<link rel="stylesheet" href="assets/design-fixes.css?v=20261019">\n%s\n</head>\n'
            % (BA.FAVICON, E(TITLE), E(desc), E(url), E(TITLE), E(desc), E(url), SITE, CSS, ld))


NAV = ('<a class="skip" href="#content">本文へ</a><nav class="site-nav" aria-label="メインナビゲーション">'
       '<a class="brand" href="index.html"><img class="ui-icon" src="assets/icons/paw-print.svg" alt="" width="22" height="22">'
       '<span>わんことのじかん</span></a><div class="nav-links"><a href="route-planner/">旅行プラン</a>'
       '<a href="dog-lodging-guide.html">泊まる</a><a href="east-japan-dog-trips.html">お出かけ</a><a href="cafes.html">カフェ</a>'
       '<a href="areas/">地域</a><a href="travel-gear.html">旅行用品</a><a href="goods.html">犬用品</a>'
       '<a href="wear.html">犬服</a><a href="food.html">主食</a><a href="search.html">検索</a></div></nav>')

FOOTER = ('<footer><div><strong>わんことのじかん</strong><p>犬の条件は各施設の公式情報をもとにまとめ、宿ごとに確認日を載せています。'
          '料金・空室・犬の条件は変わることがあるため、予約や出発の前に公式の案内と予約画面で確かめてください。</p>'
          '<p><a href="index.html">トップ</a> ・ <a href="areas/">地域から探す</a> ・ <a href="dog-lodging-guide.html">泊まる</a> ・ '
          '<a href="east-japan-dog-trips.html">お出かけ</a> ・ <a href="route-planner/">旅行プラン</a> ・ '
          '<a href="dog-trip-checklist.html">持ち物チェックリスト</a> ・ <a href="contact.html">お問い合わせ</a></p>'
          '<p class="analytics-note">このサイトは、ページの閲覧数やどのページが見られたかを知るため Cloudflare Web Analytics を使っています。'
          'Cookie は使わず、個人を特定する情報は集めません。</p></div><p class="policy-link"><a href="contact.html#policy">運営と掲載の方針</a> ・ '
          '<a href="contact.html">お問い合わせ・訂正のご連絡</a> ・ <a href="for-facilities.html">施設・メーカーの皆さまへ(無料掲載)</a></p></footer>'
          "<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' "
          "data-cf-beacon='{\"token\": \"2847001768a143df87fa4e78edba9c7e\"}'></script><!-- End Cloudflare Web Analytics -->")


def pref_lists(stays):
    """添い寝 可・条件付き可 の宿を県ごとに。各宿は県のページのカードへつなぐ。"""
    out = []
    for pref, slug in BA.PREFS.items():
        rows = [s for s in stays if s["pref"] == pref and s["sleep"] in ("可", "条件付き可")]
        if not rows:
            continue
        rows.sort(key=lambda s: (0 if s["sleep"] == "可" else 1))
        n_ok = sum(1 for s in rows if s["sleep"] == "可")
        lis = []
        for s in rows:
            tag = ('<span class="rd-tag">添い寝 可</span>' if s["sleep"] == "可"
                   else '<span class="rd-tag rd-cond">条件付き可</span>')
            date = '<span class="rd-date">公式情報の確認日: %s</span>' % E(s["checked"]) if s["checked"] else ""
            lis.append('<li><span class="rd-area">%s</span><a href="areas/%s.html#%s">%s</a>%s'
                       '<span class="rd-how">%s</span>%s</li>'
                       % (E(s["area"]), slug, E(s["id"]), E(s["name"]), tag, E(s["how"]), date))
        out.append('<details class="rd-pref" id="pref-%s"><summary>%s<span>可 %d 軒・条件付き可 %d 軒</span></summary>'
                   '<ul>%s</ul><p class="rd-all"><a href="areas/%s.html">%sの犬と泊まれる宿をすべて見る</a></p></details>'
                   % (slug, E(pref), n_ok, len(rows) - n_ok, "".join(lis), slug, E(pref)))
    return "".join(out)


def asked_examples(st):
    lis = []
    for s in st["asked"]:
        slug = BA.PREFS.get(s["pref"])
        name = ('<a href="areas/%s.html#%s">%s</a>' % (slug, E(s["id"]), E(s["name"]))) if slug else E(s["name"])
        lis.append("<li><b>%s</b><span>%s</span></li>" % (name, E(s["how"])))
    return "".join(lis)


def render(stays, date):
    st = stats(stays)
    t = "{:,}".format(st["total"])
    tn = st["total"]
    desc = ("「添い寝OK」と書かれた宿でも、許される範囲は宿ごとに違います。犬と泊まれる宿 %s 軒の公式情報を確かめ、"
            "ベッドや布団で一緒に寝られる宿 %d 軒の条件と、予約前に聞くことをまとめました。" % (t, st["yes"]))
    hero = ('<header class="ar-hero"><nav class="ar-crumbs" aria-label="パンくずリスト"><ol>'
            '<li><a href="index.html">トップ</a></li><li><a href="dog-lodging-guide.html">犬と泊まれる宿</a></li>'
            '<li aria-current="page">「添い寝OK」の条件の見分け方</li></ol></nav>'
            '<h1>%s</h1><div class="ar-lead">'
            '<p>「添い寝OK」と書かれていても、許される範囲は宿ごとに違います。このサイトに載せている犬と泊まれる宿 %s 軒の公式情報を確かめたところ、'
            '人のベッドや布団で一緒に寝られると分かったのは %d 軒(可 %d 軒・条件付き可 %d 軒)でした。</p>'
            '<p>%d 軒は不可で、残りの %d 軒(%s)は、公開されている情報だけでは決められませんでした。'
            'この %d 軒は、予約の前に宿へ聞くのが確実です。聞くことは下にまとめています。</p></div>'
            '<p class="rd-meta">集計日: %s ／ 対象: 関東・甲信越・静岡・南東北の宿 %s 軒 ／ 数え方はページの最後にあります</p>'
            '<p class="ar-summary"><a href="#list">添い寝できる宿 %d 軒を県別に見る ↓</a><a href="#ask">予約前に聞くこと ↓</a></p></header>'
            % (H1, t, st["yes"], st["ok"], st["cond"], st["no"], st["ask"], pct(st["ask"], tn), st["ask"], E(date), t, st["yes"]))

    table = ('<table class="rd-table"><caption>犬と泊まれる宿 %s 軒の公式情報から(集計日 %s)</caption>'
             '<thead><tr><th scope="col">添い寝の扱い</th><th scope="col" class="rd-num">軒数</th><th scope="col" class="rd-num">割合</th></tr></thead><tbody>'
             '<tr><th scope="row">可<small>人のベッド・布団で一緒に寝られる</small></th><td class="rd-num">%d 軒</td><td class="rd-num">%s</td></tr>'
             '<tr><th scope="row">条件付き可<small>マナーウェアや敷物などの条件つき</small></th><td class="rd-num">%d 軒</td><td class="rd-num">%s</td></tr>'
             '<tr><th scope="row">不可<small>ケージや犬用の寝床で寝る</small></th><td class="rd-num">%d 軒</td><td class="rd-num">%s</td></tr>'
             '<tr><th scope="row">予約前に確認<small>公開情報からは決められなかった</small></th><td class="rd-num">%d 軒</td><td class="rd-num">%s</td></tr>'
             '</tbody></table>'
             % (t, E(date), st["ok"], pct(st["ok"], tn), st["cond"], pct(st["cond"], tn),
                st["no"], pct(st["no"], tn), st["ask"], pct(st["ask"], tn)))

    sec1 = ('<section class="ar-section" id="count" aria-labelledby="count-h"><h2 id="count-h">%s&nbsp;軒を確かめた内訳</h2><div class="rd-body">%s'
            '<p>「犬と同じ部屋に泊まれる」と「人の寝具の上で一緒に寝られる」は別の条件です。同室で泊まれる宿でも、'
            'ベッドや布団に犬を上げてよいかは書かれていないことが多く、それが「予約前に確認」が一番多い理由です。</p></div></section>'
            % (t, table))

    fee_p = ('<p>「可」「条件付き可」を合わせた %d 軒のうち %d 軒には、寝具を汚したときの清掃料金やクリーニング代の案内がありました。'
             '「可」でも、粗相への備えは飼い主の側で考えておく必要があります。</p>' % (st["yes"], st["fee"]))
    if st["ok_room"] > 0:
        sec2 = ('<section class="ar-section" id="ok" aria-labelledby="ok-h"><h2 id="ok-h">「可」の %d&nbsp;軒でも、書き方は 2 通り</h2><div class="rd-body">'
                '<ul class="rd-points">'
                '<li><b>ベッドや布団に上がってよいと書かれている: %d 軒</b><span>「ベッドで一緒に寝ていただいても大丈夫」「ご一緒のお布団でお休み頂けます」のような書き方です。</span></li>'
                '<li><b>「室内で自由に過ごせる」とだけ書かれている: %d 軒</b><span>同じ部屋で制限なく過ごせる案内はあるものの、寝具の上までは書かれていません。寝具に上げたいときは、予約前に聞いておくと安心です。</span></li>'
                '</ul>%s</div></section>'
                % (st["ok"], st["ok_bed"], st["ok_room"], fee_p))
    else:
        sec2 = ('<section class="ar-section" id="ok" aria-labelledby="ok-h"><h2 id="ok-h">「可」の %d&nbsp;軒の数え方</h2><div class="rd-body">'
                '<p>「可」に入れているのは、「ベッドで一緒に寝ていただいても大丈夫」「ご一緒のお布団でお休み頂けます」のように、'
                '人のベッドや布団に犬が上がってよいと読める案内がある宿だけです。</p>'
                '<p>「同じ部屋で泊まれる」「室内で自由に過ごせる」とだけ書かれた宿は、寝具の上まで許されているか分からないので、'
                '「予約前に確認」に入れています。寝具に上げたいときは、予約前に聞いておくと安心です。</p>'
                '%s</div></section>'
                % (st["ok"], fee_p))

    sec3 = ('<section class="ar-section" id="cond" aria-labelledby="cond-h"><h2 id="cond-h">「条件付き可」の %d&nbsp;軒で求められること</h2><div class="rd-body">'
            '<p>条件は大きく 3 つに分かれます(1 軒が複数に当てはまることがあります)。</p>'
            '<ul class="rd-points">'
            '<li><b>マナーウェア(マナーパンツ・おむつ)を着ける: %d 軒</b><span>寝具に上がるときだけ着ける宿と、室内ではずっと着ける宿があります。宿が配る場合と、持参する場合があります。</span></li>'
            '<li><b>敷物やカバーを敷く: %d 軒</b><span>持参のブランケットやカバーを敷く宿、宿のカバーやシーツを借りる宿(有料のこともあります)があります。</span></li>'
            '<li><b>寝られる場所が決まっている: %d 軒</b><span>特定の客室だけ、1 階だけ、ベッド横の小上がりまで、のように場所が限られます。</span></li>'
            '</ul></div></section>'
            % (st["cond"], st["cond_wear"], st["cond_cover"], st["cond_place"]))

    asked = asked_examples(st)
    sec4 = ""
    if asked:
        sec4 = ('<section class="ar-section" id="asked" aria-labelledby="asked-h"><h2 id="asked-h">宿に聞いて分かった例</h2><div class="rd-body">'
                '<p>公式ページに書かれていない条件は、宿に聞くと答えてもらえます。わんことのじかんが宿に確かめて分かった例です。</p>'
                '<ul class="rd-points">%s</ul></div></section>' % asked)

    sec5 = ('<section class="ar-section" id="no" aria-labelledby="no-h"><h2 id="no-h">「不可」の %d&nbsp;軒では、犬はどこで寝る?</h2><div class="rd-body">'
            '<ul class="rd-points">'
            '<li><b>ケージやクレートの中: %d 軒</b><span>宿に備え付けがある場合と、持参する場合があります。大きさと台数は予約前に確かめます。</span></li>'
            '<li><b>持参した犬用の寝具・ベッド: %d 軒</b><span>いつも使っている寝床を持って行くと、慣れたにおいで落ち着きやすくなります。</span></li>'
            '<li><b>寝室や 2 階には入れない: %d 軒</b><span>貸別荘に多い決まりです。犬がいられる部屋で、人も一緒に寝られるかを聞いておきます。</span></li>'
            '</ul><p>数は公式情報の文に出てくる言葉から数えています(1 軒が複数に当てはまることがあります)。</p></div></section>'
            % (st["no"], st["no_cage"], st["no_own"], st["no_noentry"]))

    sec6 = ('<section class="ar-section" id="ask" aria-labelledby="ask-h"><h2 id="ask-h">予約前に聞く 4 つのこと</h2><div class="rd-body">'
            '<p>公開情報で決められなかった %d 軒や、「室内で自由に過ごせる」とだけ書かれた宿では、次の 4 つを予約前に聞くと、当日に困りません。</p>'
            '<ol class="rd-ask">'
            '<li>人のベッドや布団の上に、犬を上げてもよいですか。</li>'
            '<li>上げてよい場合、敷物・カバー・マナーウェアは必要ですか。宿で借りられますか。</li>'
            '<li>寝具を汚したときの清掃料金はいくらですか。</li>'
            '<li>上げられない場合、犬はどこで寝ますか。ケージの貸出はありますか(大きさと台数)。</li>'
            '</ol></div></section>' % st["ask"])

    sec7 = ('<section class="ar-section" id="list" aria-labelledby="list-h"><h2 id="list-h">添い寝できる宿 <span>%d 軒(県別)</span></h2>'
            '<p class="ar-note">県の名前を押すと宿が開きます。宿名を押すと、その県のページにある宿のカード(頭数・料金・食事などの条件と予約先)に移ります。並びは掲載データの順で、広告の有無では変えていません。</p>'
            '%s</section>' % (st["yes"], pref_lists(stays)))

    nxt = ('<section class="rd-next" aria-labelledby="next-h"><h2 id="next-h">添い寝のほかの条件も合わせて選ぶ</h2>'
           '<p>頭数・体重の上限、犬の料金、食事を一緒にとれるかは、県のページで宿ごとに比べられます。</p>'
           '<a class="ar-btn" href="dog-lodging-guide.html">犬と泊まれる宿を県から探す</a>'
           '<p class="rd-sub"><a href="dog-trip-checklist.html">犬との旅行の持ち物チェックリスト</a><a href="route-planner/">宿と立ち寄り先で旅行プランを作る</a></p></section>')

    note = ('<p class="ar-note ar-data-note">数え方: 「可」「条件付き可」「不可」「予約前に確認」は、宿のカードに表示している区分(各施設の公式ページ・公式の予約ページ・よくある質問をもとに、わんことのじかんが確かめたもの)です。'
            '条件ごとの軒数は、カードの「夜はどこで寝る?」の文に出てくる言葉から数えています。このページは掲載データ(宿 %s 軒)から自動で作っており、宿の条件が変わると数字も変わります。'
            '誤りや変更は<a href="contact.html">お問い合わせ</a>からお知らせください。</p>' % t)

    body = ('<body class="wanko-editorial-v1 guide-page area-page rd-page">%s%s<main id="content" class="ar-main">%s%s%s%s%s%s%s%s%s</main>%s</body>\n</html>\n'
            % (NAV, hero, sec1, sec2, sec3, sec4, sec5, sec6, sec7, nxt, note, FOOTER))
    return head(desc, date, st) + body, st


INDEX_START = "<!-- wanko-read-links:start -->"
INDEX_END = "<!-- wanko-read-links:end -->"


def index_links():
    prefs = " | ".join('<a href="areas/%s.html" style="white-space:nowrap">%s</a>' % (slug, E(pref)) for pref, slug in BA.PREFS.items())
    return ('%s<p>県から探す(犬と泊まれる宿・犬とおでかけ): %s</p>'
            '<p>読みもの: <a href="%s">犬と同じベッドで寝られる宿は?「添い寝OK」の条件の見分け方</a></p>%s'
            % (INDEX_START, prefs, PAGE, INDEX_END))


def patch_index(text):
    block = index_links()
    if INDEX_START in text:
        a, b = text.index(INDEX_START), text.index(INDEX_END) + len(INDEX_END)
        return text[:a] + block + text[b:]
    anchor = "地域から探す 犬と泊まれる宿・犬とおでかけ</a></p></nav>"
    if text.count(anchor) != 1:
        raise SystemExit("index.html の下部のページ一覧が見つかりません(形が変わった)")
    return text.replace(anchor, anchor[:-len("</nav>")] + block + "</nav>")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--index", action="store_true", help="index.html 下部に県ページと読みものへの直リンクを入れる")
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    a = ap.parse_args()
    stays = load()
    page, st = render(stays, a.date)
    print({k: (len(v) if isinstance(v, list) else v) for k, v in st.items()})
    if a.check:
        return
    (ROOT / PAGE).write_text(page, encoding="utf-8", newline="\n")
    print("wrote", PAGE, len(page))
    if a.index:
        old = INDEX.read_text(encoding="utf-8")
        new = patch_index(old)
        if new != old:
            INDEX.write_text(new, encoding="utf-8", newline="\n")
        print("index.html", "updated" if new != old else "unchanged")


if __name__ == "__main__":
    main()
