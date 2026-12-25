#!/usr/bin/env python3
"""宿 1 軒ごとのページ(stays/<id>.html)を作る(2026-11-10 試作、オーナー「見込みがあるならすすめて」)。

使い方(リポジトリの一番上で):
    python3 tools/build_stay_pages.py --top 10          # 情報の多い宿から 10 軒(1 県 2 軒まで)
    python3 tools/build_stay_pages.py --ids a,b,c       # 指定した宿だけ
    (2026-12-24 公開準備の 10 軒は --ids で固定。公式ページと照合した宿だけを載せるため。増やすときは照合してから --ids X --keep)
    python3 tools/build_stay_pages.py --top 10 --check  # 書き換えずに、変わるファイルだけ表示

- 狙い: 「宿名 犬連れ」「宿名 添い寝」のような細かい問いに、宿 1 軒で答えるページ。Bing(ChatGPT の検索)と Google 向け。
- 入力は tools/build_area_pages.py と同じ(places.json と dog-lodging-all.html のカード)。元ページは読むだけ。
- カードを丸ごと載せず、部品(写真・口コミ・条件・所要時間・予約・公式リンク)に分けて組み直し、
  県のページに無い「近くのおでかけ先」「近くの宿」を足す。事実はデータにあるものだけ。新しい評価や順位は作らない。
- 出力: stays/<id>.html と、sitemap.xml の /stays/ の行(作ったページだけ)。県のページ(areas/)は書き換えない。
"""

import argparse
import html
import re
import sys
from collections import Counter, OrderedDict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_area_pages as B  # noqa: E402

ROOT = B.ROOT
SITE = B.SITE
OUT_DIR = ROOT / "stays"
SITEMAP = B.SITEMAP
E = B.E

NEAR_SPOT_MAX_KM = 15.0   # 近くのおでかけ先に出す距離(直線)
NEAR_SPOT_N = 5
NEAR_STAY_N = 6
PER_PREF = 2              # --top のとき、1 県から選ぶ数の上限

# 条件の見出し → ページに出す問い。{n} は宿名
QUESTIONS = OrderedDict([
    ("夜はどこで寝る？", "{n}では、犬と同じ部屋で一緒に寝られますか？"),
    ("対象犬・頭数", "{n}に泊まれる犬の大きさと頭数は？"),
    ("ワクチン・証明書", "ワクチンの証明書は必要ですか？"),
    ("犬の宿泊料金", "{n}の犬の宿泊料金は？"),
    ("ケージ・持参判断", "ケージやクレートは借りられますか？"),
    ("食事同伴", "犬と一緒に食事できますか？"),
    ("ドッグラン", "ドッグランはありますか？"),
    ("持ち物", "犬と泊まるときの持ち物は？"),
    ("予約前の重要確認", "予約の前に確かめておくことは？"),
])

NAV = B.NAV.replace('<a href="./">地域</a>', '<a href="../areas/">地域</a>')
FOOTER = B.FOOTER.replace('<a href="./">地域から探す</a>', '<a href="../areas/">地域から探す</a>')
assert NAV != B.NAV and FOOTER != B.FOOTER

AD_NOTE = B.AD_NOTE.replace("カードの並びは掲載データの順で、報酬の有無では変えていません。", "掲載の内容は、報酬の有無では変えていません。")  # 1 軒だけのページなので並び順の話は出さない
assert AD_NOTE != B.AD_NOTE

PAGE_CSS = """
.stay-detail-page .sd-wrap{max-width:860px;margin:0 auto}
.stay-detail-page .ar-hero{max-width:860px}
.sd-area{margin:0;color:var(--muted);font-size:14px}
.sd-badges{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:12px 0 0;padding:0}
.sd-badges li{display:inline-flex;align-items:center;min-height:32px;padding:4px 12px;border-radius:999px;background:var(--mint);color:var(--ink);font-size:13px}
.stay-detail-page .stay-card.sd-card,.sd-extra{content-visibility:visible;contain-intrinsic-block-size:auto;box-shadow:none;margin:0;padding:16px;background:#fff;border:1px solid var(--line);border-radius:8px}
.stay-card.sd-card .stay-photo{margin-top:0}
.sd-faq{display:grid;gap:12px;margin:0;padding:0}
.sd-faq>div{padding:16px;background:#fff;border:1px solid var(--line);border-radius:8px}
.sd-faq dt{margin:0 0 4px;font-size:17px;font-weight:600;line-height:1.6;color:var(--ink);word-break:auto-phrase;text-wrap:balance}
.sd-faq dd{margin:0;font-size:14px;line-height:1.8;color:var(--ink)}
.sd-extra{margin-top:12px}
.sd-extra .amenity{margin-top:0}
.sd-book{display:flex;flex-wrap:wrap;gap:12px;margin:16px 0 8px}
.sd-book .ar-btn{flex:1 1 260px}
.sd-official{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}
.sd-official a{display:flex;flex-direction:column;justify-content:center;min-height:44px;padding:8px 16px;background:#fff;border:1px solid var(--green);border-radius:4px;color:var(--green);text-decoration:none;font-size:14px;font-weight:600}
.sd-official a small{color:var(--muted);font-weight:400;font-size:12px;word-break:break-all}
.sd-official a:hover{background:var(--mint)}
.sd-meta{font-size:14px;line-height:1.8}
.sd-meta small,.sd-note{color:var(--muted);font-size:13px}
@media (min-width:641px){.stay-detail-page .stay-card.sd-card,.sd-extra{padding:24px}.sd-faq>div{padding:16px 24px}}
"""


def plain(fragment):
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def card_bits(card):
    """カードの HTML から、ページで使う部品を取り出す(無い部品は空文字)。"""
    def one(pat):
        m = re.search(pat, card, re.S)
        return m.group(0) if m else ""
    facts = OrderedDict((plain(k), v) for k, v in re.findall(r"<section><b>(.*?)</b><p>(.*?)</p></section>", card, re.S))
    review = one(r"<!-- wanko-rakuten-review:[^:]+:start -->.*?<!-- wanko-rakuten-review:[^:]+:end -->")
    if review:
        after = card[card.find(review) + len(review):]
    elif "</figure>" in card:
        after = card[card.find("</figure>") + len("</figure>"):]
    else:
        after = card[card.find("</div>") + len("</div>"):]
    theme = re.match(r"\s*(?:<!--.*?-->\s*)*<p>(.*?)</p>", after, re.S)
    amenity = one(r'<div class="amenity">.*?</ul></div>').replace("<span>CHECK</span>", "")
    checked = re.search(r"公式情報確認日：(\d{4}-\d{2}-\d{2})", card) or re.search(r'data-verified="([\d-]+)"', card)
    count = re.search(r'stay-review-count">/ 5 ・ (\d+)件', card)
    return {
        "photo": one(r'<figure class="stay-photo".*?</figure>'),
        "times": one(r'<p class="stay-times".*?</p>'),
        "review": review,
        "theme": theme.group(1) if theme else "",
        "location": one(r'<p class="facility-location".*?</p>'),
        "facts": facts,
        "amenity": amenity,
        "room": one(r'<p class="room-note">.*?</p>'),
        "meta": one(r'<p class="card-meta".*?</p>'),
        "cert": plain(one(r'<span class="cm-cert">.*?</span>')),
        "official": [html.unescape(u) for u in re.findall(r'<a class="official-link" href="([^"]+)"', card)],
        "checked": checked.group(1) if checked else "",
        "reviews": int(count.group(1)) if count else 0,
    }


def official_label(url):
    path = re.sub(r"^https?://(www\.)?", "", url).rstrip("/")
    low = path.lower()
    if "faq" in low or "/qa" in low:
        kind = "よくある質問"
    elif "price" in low or "plan" in low or "fee" in low:
        kind = "料金・プランの案内"
    elif "facilit" in low or "room" in low:
        kind = "館内・設備の案内"
    elif "pet" in low or "dog" in low or "wan" in low:
        kind = "ペット同伴の案内"
    else:
        kind = "ページ"
    return kind, path


UNKNOWN = "公式の案内では確認できませんでした。予約の前に施設へ確かめてください。"


def answered(text):
    """公式で確かめられた中身のある答えか(「予約前確認」だけ・短すぎるものは除く)。"""
    t = plain(text)
    return len(t) >= 8 and not re.fullmatch(r"(予約前|要|事前)?確認(が必要)?([(（][^()（）]*(記載|案内)(は|が)?(なし|ない)[^()（）]*[)）])?。?", t)


def sleep_answer(co_sleep, text):
    """添い寝の問いの答え。先に結論を言う。本文だけで結論が読める(不可・要確認と書いてある)ときは足さない。"""
    if co_sleep.endswith("条件付き可"):
        head = "条件付きで、一緒に寝られます。"
    elif co_sleep.endswith(" 可"):
        head = "はい、公式の案内で「一緒に寝られる」と確かめられた宿です。"
    elif co_sleep.endswith("不可"):
        head = "" if re.search(r"不可|禁止|できない|できません|乗せられない", text) else "いいえ、人用のベッドや布団で一緒に寝ることはできません。"
    else:
        head = "" if re.search(r"確認", text) else "添い寝ができるかは、公式の案内だけでは決められませんでした。予約の前に施設へ確かめてください。夜の居場所の記載: "
    return head + text


def rank(items, parts):
    """--top の並び: 写真あり・位置が施設の地点で、中身のある答えが 6 問以上の宿を、
    答えの数 → 楽天のクチコミ件数の多い順に。"""
    rows = []
    for it in items:
        if it["kind"] != "lodging" or not it["exact"]:
            continue
        b = card_bits(parts["cards"].get(it["id"], ""))
        n = sum(1 for k, v in b["facts"].items() if k in QUESTIONS and answered(v))
        if n >= 6 and b["photo"]:
            rows.append((-n, -b["reviews"], it["order"], it))
    return [r[3] for r in sorted(rows, key=lambda r: r[:3])]


def near_list(it, pool, n, max_km=None):
    out = []
    for t in pool:
        if t["id"] == it["id"] or not t["exact"]:
            continue
        d = B.km(it["point"], t["point"])
        if max_km is None or d <= max_km:
            out.append((d, t["order"], t))
    return [(d, t) for d, _, t in sorted(out, key=lambda r: (r[0], r[1]))[:n]]


def page_path(it):
    return "stays/%s.html" % it["id"]


def render(it, items, parts, made_ids):
    b = card_bits(parts["cards"][it["id"]])
    name, area, pref = it["name"], it["area"], it["pref"]
    path = page_path(it)
    pref_slug = B.PREFS.get(pref)
    pref_link = bool(pref_slug and pref in B.PREF_PAGES)
    checked = b["checked"] or it["checked"]
    title = "%sの犬連れ条件｜添い寝・頭数・犬の料金(%s)｜わんことのじかん" % (name, area)
    desc = "%s(%s)に犬と泊まる前に確かめたい条件を、公式情報からまとめました。" % (name, area)
    if it["co_sleep"]:
        desc += "%s。" % it["co_sleep"]
    first = plain(b["facts"].get("対象犬・頭数", ""))
    if first:
        desc += first[:60] + ("…" if len(first) > 60 else "")
    trail = [("トップ", "../index.html"), ("地域から探す", "../areas/")]
    if pref_link:
        trail.append((pref, "../areas/%s.html" % pref_slug))
    trail.append((name, None))

    qa = [(QUESTIONS[k].format(n=name), plain(b["facts"][k]) if answered(b["facts"][k]) else UNKNOWN)
          for k in QUESTIONS if b["facts"].get(k)]
    q_sleep = QUESTIONS["夜はどこで寝る？"].format(n=name)
    qa = [(q, sleep_answer(it["co_sleep"], a) if q == q_sleep and a != UNKNOWN else a) for q, a in qa]
    lodging_ld = {"@context": "https://schema.org", "@type": "LodgingBusiness", "name": name,
                  "url": B.canonical(path), "petsAllowed": True,
                  "address": {"@type": "PostalAddress", "addressRegion": pref, "addressLocality": area, "addressCountry": "JP"}}
    if it["exact"]:
        lodging_ld["geo"] = {"@type": "GeoCoordinates", "latitude": it["point"][0], "longitude": it["point"][1]}
    if b["official"]:
        lodging_ld["sameAs"] = b["official"][0]
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in qa if a != UNKNOWN]}
    head = B.head(title, desc, path, [B.breadcrumb_ld(trail, path), lodging_ld, faq_ld])
    ed = '<link rel="stylesheet" href="../assets/editorial.css'
    assert ed in head
    head = head.replace(ed, '<style id="split-stay-cards">%s</style>' % parts["css"] + ed, 1)
    head = head.replace("</head>", "<style>%s</style>\n</head>" % PAGE_CSS.strip(), 1)

    badges = [x for x in (it["co_sleep"], b["cert"], ("公式情報の確認日 %s" % checked) if checked else "") if x]
    body = [head, '<body class="wanko-editorial-v1 guide-page area-page stay-detail-page">', NAV,
            '<header class="ar-hero">', B.breadcrumb(trail),
            "<h1>%s<wbr>の犬連れ条件</h1>" % E(name),
            '<p class="sd-area">%s</p>' % E(area),
            '<ul class="sd-badges">%s</ul>' % "".join("<li>%s</li>" % E(x) for x in badges),
            '</header><main id="content" class="ar-main"><div class="sd-wrap">']
    if it["ad"]:
        body.append(AD_NOTE)
    body.append('<article class="stay-card sd-card" id="%s">%s%s%s</article>' % (
        E(it["id"]), b["photo"], ("<p>%s</p>" % b["theme"]) if b["theme"] else "", b["location"]))

    body.append('<section class="ar-section" id="faq" aria-labelledby="faq-h"><h2 id="faq-h">犬と泊まる前によくある質問</h2>'
                '<p class="sd-note">答えは施設の公式情報をもとにまとめたものです(確認日 %s)。料金・条件は変わることがあるため、'
                '予約の前に公式の案内と予約画面で確かめてください。</p>' % E(checked or "記載なし"))
    body.append('<dl class="sd-faq">%s</dl>' % "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (E(q), E(a)) for q, a in qa))
    if b["amenity"] or b["room"]:
        body.append('<div class="sd-extra">%s%s</div>' % (b["amenity"], b["room"]))
    body.append("</section>")
    if b["times"] or b["review"]:
        body.append('<section class="ar-section" id="review" aria-labelledby="review-h"><h2 id="review-h">チェックイン時刻と宿泊者のクチコミ</h2>'
                    '<div class="stay-card sd-card">%s%s</div></section>' % (b["times"], b["review"]))

    body.append('<section class="ar-section" id="book" aria-labelledby="book-h"><h2 id="book-h">空室と公式の条件を確かめる</h2><div class="sd-book">')
    if it["ad"]:
        body.append('<a class="ar-btn" href="%s" target="_blank" rel="sponsored noopener">広告｜%s</a>' % (E(html.unescape(it["ad"]["href"])), E(it["ad"]["label"])))
    body.append('<a class="ar-btn ar-btn-line" href="../route-planner/?dest=%s">この宿までの犬連れ旅行プランを作る</a></div>' % E(it["id"]))
    if b["official"]:
        lis = []
        for u in b["official"]:
            kind, shown = official_label(u)
            lis.append('<li><a href="%s" target="_blank" rel="noopener">公式の%sで条件を確認 ↗<small>%s</small></a></li>' % (E(u), E(kind), E(shown)))
        body.append('<ul class="sd-official">%s</ul>' % "".join(lis))
    body.append("</section>")

    if b["meta"]:
        meta = re.sub(r'<span class="cm-cert">.*?</span>\s*', "", b["meta"])
        meta = re.sub(r"^<p[^>]*>|</p>$", "", meta).strip()
        if meta:
            body.append('<section class="ar-section" id="access" aria-labelledby="access-h"><h2 id="access-h">車で行くときの目安</h2>'
                        '<p class="sd-meta">%s</p></section>' % meta)

    near_s = near_list(it, [t for t in items if t["kind"] == "spot"], NEAR_SPOT_N, NEAR_SPOT_MAX_KM)
    if near_s:
        lis = "".join('<li><a href="../%s"><b>%s</b><span>%s・約 %.1f km</span></a></li>' % (E(B.card_url(t)), E(t["name"]), E(t["area"]), d)
                      for d, t in near_s)
        body.append('<section class="ar-section" id="near-spots" aria-labelledby="near-spots-h"><h2 id="near-spots-h">近くの犬とおでかけできる場所</h2>'
                    '<p class="sd-note">この宿から直線距離で %d km 以内の掲載先を、近い順に並べています。道のりは、これより長くなります。</p>'
                    '<ul class="ar-area-list">%s</ul></section>' % (int(NEAR_SPOT_MAX_KM), lis))
    near_l = near_list(it, [t for t in items if t["kind"] == "lodging"], NEAR_STAY_N)
    if near_l:
        lis = []
        for d, t in near_l:
            href = ("%s.html" % t["id"]) if t["id"] in made_ids else "../" + B.card_url(t)
            extra = ("・" + E(t["co_sleep"])) if t["co_sleep"] else ""
            lis.append('<li><a href="%s"><b>%s</b><span>%s・約 %.1f km%s</span></a></li>' % (E(href), E(t["name"]), E(t["area"]), d, extra))
        body.append('<section class="ar-section" id="near-stays" aria-labelledby="near-stays-h"><h2 id="near-stays-h">近くの犬と泊まれる宿</h2>'
                    '<p class="sd-note">直線距離の近い順です。</p><ul class="ar-area-list">%s</ul>' % "".join(lis))
        if pref_link:
            body.append('<p><a class="ar-btn ar-btn-line" href="../areas/%s.html">%sの犬と泊まれる宿を条件で比べる</a></p>' % (E(pref_slug), E(pref)))
        body.append("</section>")

    body.append('<p class="ar-note ar-data-note">このページは掲載データから自動で作っています。施設の情報の誤りや変更は'
                '<a href="../contact.html">お問い合わせ</a>からお知らせください。</p></div></main>')
    i = FOOTER.find('<p class="analytics-note">')
    body.append(FOOTER[:i] + parts["foot"] + FOOTER[i:] + B.SCRIPTS + "</body>\n</html>\n")
    return "".join(body)


def update_sitemap(text, outputs):
    lines = [l for l in text.splitlines() if "/stays/" not in l]
    # /areas/ の行(build_area_pages.py がいつも最後に置く)の前に入れる。両方の道具を続けて動かしても並びが変わらない
    end = next((i for i, l in enumerate(lines) if "/areas/" in l), max(i for i, l in enumerate(lines) if "</urlset>" in l))
    add = ["  <url><loc>%sstays/%s</loc><lastmod>%s</lastmod></url>" % (SITE, p.name, B.lastmod(p, t))
           for p, t in sorted(outputs.items()) if p.parent == OUT_DIR]
    return "\n".join(lines[:end] + add + lines[end:]) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--top", type=int, help="情報の多い宿から N 軒(1 県 %d 軒まで)" % PER_PREF)
    g.add_argument("--ids", help="宿の id をカンマ区切りで")
    ap.add_argument("--keep", action="store_true", help="今ある stays/*.html を残したまま足す")
    ap.add_argument("--check", action="store_true", help="書き換えず、変わるファイルだけ表示")
    args = ap.parse_args()

    items, _ = B.load()
    B.build_pages(items)  # PREF_PAGES を決める
    parts = B.lodging_parts()
    by_id = {i["id"]: i for i in items}
    if args.ids:
        chosen = [by_id[x.strip()] for x in args.ids.split(",") if x.strip()]
    else:
        per, chosen = Counter(), []
        for it in rank(items, parts):
            if per[it["pref"]] >= PER_PREF:
                continue
            per[it["pref"]] += 1
            chosen.append(it)
            if len(chosen) >= args.top:
                break
    keep = {p.stem for p in OUT_DIR.glob("*.html")} if args.keep and OUT_DIR.exists() else set()
    made_ids = {i["id"] for i in chosen} | keep
    outputs = OrderedDict((OUT_DIR / ("%s.html" % it["id"]), render(it, items, parts, made_ids)) for it in chosen)
    for k in sorted(keep - {i["id"] for i in chosen}):
        outputs[OUT_DIR / ("%s.html" % k)] = render(by_id[k], items, parts, made_ids)
    outputs[SITEMAP] = update_sitemap(SITEMAP.read_text(encoding="utf-8"), outputs)

    stale = sorted(p for p in OUT_DIR.glob("*.html") if p not in outputs) if OUT_DIR.exists() else []
    changed = [p for p, t in outputs.items() if not p.exists() or p.read_text(encoding="utf-8") != t]
    if args.check:
        for p in changed + stale:
            print("変わる: %s" % p.relative_to(ROOT))
        return 1 if changed or stale else 0
    OUT_DIR.mkdir(exist_ok=True)
    for p in changed:
        p.write_text(outputs[p], encoding="utf-8", newline="\n")
    for p in stale:
        p.unlink()
    print("宿のページ %d 軒。書き換え %d、削除 %d" % (len(outputs) - 1, len(changed), len(stale)))
    for it in chosen:
        print("  %s  %s(%s)" % (page_path(it), it["name"], it["pref"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
