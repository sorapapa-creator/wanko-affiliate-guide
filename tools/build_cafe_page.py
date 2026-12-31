# -*- coding: utf-8 -*-
"""犬と行けるカフェ・レストランのページ(cafes.html)を作る。

  python3 tools/build_cafe_page.py            # cafes.html と sitemap.xml を更新
  python3 tools/build_cafe_page.py --check    # 書かずに、今のファイルと同じかだけ確かめる

- 元データ: route-planner/data/places.json の type=spot・kinds に cafe を含む掲載先(文は各店の公式情報の確認内容)。
- 席の分類: tools/data/cafe-seats.json(id → seat / quote / cond / cover / cover_quote)。
  seat は indoor(店内で一緒)・indoor_cond(店内は条件つき)・terrace_only(テラス・屋外席)・unknown(席の範囲が未確認)。
  quote は places.json の文からそのまま抜いた根拠。places.json の文に quote が見つからない店は unknown に落とす(文が変わったら分類し直す)。
  src は、掲載文では決められず、店の公式ページを読み直して決めた店の根拠(2026-12-31〜): {"url": 読んだ公式ページ, "checked": 確認日, "note": 自分の言葉の要約}。
  src がある店は quote が無くても載せ、カードに「席の場所(公式ページで確認)」の行と確認日を出す。公式の文そのものはサイトに写さない。
- 分類が無い店は unknown として載せる(推測で店内可にしない)。
- メニュー(site-nav)は index.html のものを写す。
"""
import datetime
import html
import json
import re
import sys
from collections import Counter, OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://sorapapa-creator.github.io/wanko-affiliate-guide/"
PLACES = ROOT / "route-planner" / "data" / "places.json"
SEATS = ROOT / "tools" / "data" / "cafe-seats.json"
OUT = ROOT / "cafes.html"
TRIPS = ROOT / "east-japan-dog-trips.html"
SITEMAP = ROOT / "sitemap.xml"
CSS = "assets/cafe-page.css?v=20261231c"

PREFS = ["宮城県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "山梨県", "長野県", "静岡県"]
PREF_RE = re.compile(r"(東京都|北海道|京都府|大阪府|[^都道府県]{2,3}県)")
E = lambda s: html.escape(str(s), quote=True)

GROUPS = OrderedDict([
    ("indoor", ("店内で一緒に座れる店", "犬と一緒に店内の席で食事ができる、と公式情報で確かめた店です。")),
    ("indoor_cond", ("店内に入れるが、条件がある店", "キャリーやカートに入れたまま、小型犬だけ、一部の席だけ、などの条件があります。")),
    ("terrace_only", ("テラス・屋外の席で一緒に座れる店", "犬と座れるのはテラスや庭の席です。寒い日・風の強い日は、防寒と席の空きを確かめてから。")),
])
BADGE = {"indoor": "店内で一緒に座れる", "indoor_cond": "店内は条件つき", "terrace_only": "テラス・屋外席"}


def pref_of(area):
    m = PREF_RE.search(area or "")
    return m.group(1) if m else ""


def fact(f, *keys):
    for k in keys:
        if f.get(k):
            return f[k]
    return ""


def load():
    places = json.loads(PLACES.read_text(encoding="utf-8"))["places"]
    seats = {r["id"]: r for r in json.loads(SEATS.read_text(encoding="utf-8"))} if SEATS.exists() else {}
    # おでかけページにカードがある店だけ載せる。重複としてまとめられた古い id(alias-anchor だけ残っている)は、まとめ先のカードで載る。
    cards = set(re.findall(r'<article\b[^>]*\bid="([^"]+)"', TRIPS.read_text(encoding="utf-8")))
    items, stale = [], []
    for p in places:
        if p.get("type") != "spot" or "cafe" not in p.get("kinds", []) or p["id"] not in cards:
            continue
        f = p.get("facts", {})
        blob = "\n".join(str(v) for v in f.values()) + "\n" + p.get("theme", "")
        s = seats.get(p["id"], {})
        if s.get("exclude"):      # カフェ・店内とも同伴不可と公式に書いてある所(散策だけ可)は、この一覧に載せない
            continue
        seat = s.get("seat", "unknown")
        src = s.get("src") or {}
        by_src = bool(src.get("url", "").startswith("http") and re.fullmatch(r"\d{4}-\d\d-\d\d", src.get("checked", "")) and src.get("note"))
        if seat != "unknown" and not by_src and (not s.get("quote") or s["quote"] not in blob):
            stale.append(p["id"]); seat = "unknown"
        cover = bool(s.get("cover")) and seat != "unknown" and (by_src or (bool(s.get("cover_quote")) and s["cover_quote"] in blob))
        official = next((l["url"] for l in p.get("links", []) if not l.get("affiliate") and l.get("url", "").startswith("http")), "")
        pref = pref_of(p.get("area", ""))
        if pref not in PREFS:
            continue
        items.append({
            "id": p["id"], "name": p["name"], "area": p.get("area", ""), "pref": pref, "seat": seat,
            "cond": s.get("cond", "") if seat == "indoor_cond" else "", "cover": cover,
            "range": fact(f, "犬の条件・同伴範囲"), "cert": fact(f, "ワクチン・証明書"),
            "fee": fact(f, "料金の目安/犬料金", "料金の目安", "料金・設備"), "rain": fact(f, "雨の日", "雨天・暑さ寒さ"),
            "checked": p.get("checked_at", ""), "official": official,
            "plan": bool(p.get("geocode")),
            "src": src if by_src and seat != "unknown" else None,
        })
    items.sort(key=lambda it: (PREFS.index(it["pref"]), it["area"], it["name"]))
    return items, stale


def card(it):
    tags = ['<li class="cf-seat cf-%s">%s</li>' % (it["seat"].replace("_", "-"), BADGE[it["seat"]])]
    if it["cond"]:
        tags.append("<li>%s</li>" % E(it["cond"]))
    if it["cover"]:
        tags.append("<li>テラスに屋根・囲い・暖房などの記載あり</li>")
    rows = [("犬と座れる席・同伴の条件", it["range"] or "掲載データに記録がありません。来店前に店へ確認してください。"),
            ("ワクチン・証明書", it["cert"] or "掲載データに記録がありません。来店前に店へ確認してください。")]
    if it["src"]:
        rows.insert(0, ("席の場所(公式ページで確認)", "%s(%s 確認)" % (it["src"]["note"], it["src"]["checked"])))
    if it["fee"]:
        rows.append(("料金の目安", it["fee"]))
    if it["rain"]:
        rows.append(("雨の日", it["rain"]))
    out = ['<article class="ar-card cf-card" id="%s" data-seat="%s" data-pref="%s" data-cover="%d">' % (E(it["id"]), it["seat"], E(it["pref"]), it["cover"])]
    out.append('<p class="ar-card-area">%s</p><h3 class="ar-card-name">%s</h3>' % (E(it["area"]), E(it["name"])))
    out.append('<ul class="ar-tags">%s</ul>' % "".join(tags))
    out.append('<dl class="ar-facts">%s</dl>' % "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (E(k), E(v)) for k, v in rows))
    if it["checked"]:
        out.append('<p class="ar-checked">公式情報の確認日: %s。席の条件と営業日は、出かける前に確かめてください。</p>' % E(it["checked"]))
    links = []
    if it["official"]:
        links.append('<a class="ar-btn" href="%s" target="_blank" rel="noopener">公式の案内で席の条件を確認 ↗</a>' % E((it["src"] or {}).get("url") or it["official"]))
    links.append('<a class="ar-btn ar-btn-line" href="east-japan-dog-trips.html#%s">おでかけページで、この店の条件をすべて見る</a>' % E(it["id"]))
    acts = '<p class="ar-links">%s</p>' % "".join(links)
    if it["plan"]:
        acts += '<p class="ar-plan"><a href="route-planner/?dest=%s">ここへの旅行プラン(出発地からの時間と休憩先)を作る</a></p>' % E(it["id"])
    out.append('<div class="ar-actions">%s</div></article>' % acts)
    return "".join(out)


def nav():
    s = (ROOT / "index.html").read_text(encoding="utf-8")
    m = re.search(r'<a class="skip".*?</nav>', s, re.S)
    s = m.group(0).replace(' aria-current="page"', "")
    here = '<a href="cafes.html">カフェ</a>'
    assert s.count(here) == 1, "index.html のメニューに「カフェ」がありません"
    return s.replace(here, '<a href="cafes.html" aria-current="page">カフェ</a>')


SCRIPT = r"""<script>
(function(){
  var cards=[].slice.call(document.querySelectorAll('.cf-card')),chips=[].slice.call(document.querySelectorAll('.cf-chips button')),
      sel=document.getElementById('cf-pref'),out=document.getElementById('cf-count'),groups=[].slice.call(document.querySelectorAll('.cf-group')),
      empty=document.getElementById('cf-empty'),q=new URLSearchParams(location.search),m=new Date().getMonth()+1;
  var seat=q.get('seat')||((m>=11||m<=3)?'indoor':'all'),pref=q.get('pref')||'';
  if(!chips.some(function(b){return b.dataset.seat===seat}))seat='all';
  if(pref&&![].some.call(sel.options,function(o){return o.value===pref}))pref='';
  sel.value=pref;
  function ok(c){var s=c.dataset.seat;
    var a=seat==='all'||(seat==='indoor'&&s==='indoor')||(seat==='indoor_any'&&(s==='indoor'||s==='indoor_cond'))||(seat==='terrace'&&s==='terrace_only')||(seat==='cover'&&c.dataset.cover==='1');
    return a&&(!pref||c.dataset.pref===pref)}
  function draw(){var n=0;cards.forEach(function(c){var v=ok(c);c.hidden=!v;if(v)n++});
    groups.forEach(function(g){var k=g.querySelectorAll('.cf-card:not([hidden])').length;g.hidden=!k;var s=g.querySelector('h2 span');if(s)s.textContent=k+' 店'});
    chips.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.seat===seat?'true':'false')});
    out.textContent=n+' 店を表示中'+(pref?'('+pref+')':'');empty.hidden=n>0}
  chips.forEach(function(b){b.addEventListener('click',function(){seat=b.dataset.seat;draw()})});
  sel.addEventListener('change',function(){pref=sel.value;draw()});
  draw();
  if(location.hash){var t=document.getElementById(location.hash.slice(1));if(t&&t.hidden){seat='all';pref='';sel.value='';draw();t.scrollIntoView()}}
})();
</script>"""

ANALYTICS = ("<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' "
             "data-cf-beacon='{\"token\": \"2847001768a143df87fa4e78edba9c7e\"}'></script><!-- End Cloudflare Web Analytics -->\n"
             "<!-- valuecommerce-linkswitch --><script>var vc_pid = \"892714339\";</script>"
             "<script src=\"//aml.valuecommerce.com/vcdal.js\" async></script>\n")


def render(items):
    n = Counter(it["seat"] for it in items)
    known = [it for it in items if it["seat"] != "unknown"]
    unknown = [it for it in items if it["seat"] == "unknown"]
    ncover = sum(it["cover"] for it in known)
    prefs = Counter(it["pref"] for it in known)
    title = "犬と行けるカフェ・レストラン %d 店｜店内で一緒か、テラス席か｜わんことのじかん" % len(known)
    desc = ("関東と甲信越・静岡・南東北で、犬と行けるカフェ・レストラン %d 店を「店内で一緒に座れる」「店内は条件つき」「テラス・屋外席」に分けて掲載。"
            "席の条件は各店の公式情報で確かめ、確認日を載せています。" % len(known))
    url = SITE + "cafes.html"
    crumbs = [("トップ", "index.html"), ("お出かけ", "east-japan-dog-trips.html"), ("カフェ・レストラン", None)]
    ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": nm, "item": url if p is None else SITE + ("" if p == "index.html" else p)}
        for i, (nm, p) in enumerate(crumbs)]},
        {"@context": "https://schema.org", "@type": "CollectionPage", "name": "犬と行けるカフェ・レストラン", "url": url, "inLanguage": "ja",
         "isPartOf": {"@type": "WebSite", "name": "わんことのじかん", "url": SITE}}]
    ldh = "".join('<script type="application/ld+json">%s</script>' % json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") for d in ld)
    fav = re.search(r'<link rel="icon"[^>]*>', (ROOT / "index.html").read_text(encoding="utf-8")).group(0)
    h = ['<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n',
         fav, '\n<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n' % (E(title), E(desc), E(url)),
         '<meta name="robots" content="index,follow">\n<meta property="og:site_name" content="わんことのじかん">\n',
         '<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n' % (E(title), E(desc), E(url)),
         '<meta property="og:type" content="website">\n<meta property="og:locale" content="ja_JP">\n',
         '<meta property="og:image" content="%sassets/og/og-stay.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' % SITE,
         '<meta property="og:image:alt" content="芝生で遊ぶダックスフンド">\n<meta name="twitter:card" content="summary_large_image">\n',
         '<link rel="stylesheet" href="assets/editorial.css?v=20261019-perf">\n<link rel="stylesheet" href="assets/area-pages.css?v=20261202a">\n',
         '<link rel="stylesheet" href="assets/design-fixes.css?v=20261019">\n<link rel="stylesheet" href="%s">\n%s\n</head>\n' % (CSS, ldh)]
    b = ['<body class="wanko-editorial-v1 guide-page area-page cafe-page">', nav(),
         '<p class="pr-notice" role="note"><b>本ページはプロモーション(広告)を含みます。</b>紹介している用品のリンクから購入があると、運営者に紹介料が入ることがあります。</p>',
         '<header class="ar-hero"><nav class="ar-crumbs" aria-label="パンくずリスト"><ol>',
         "".join('<li aria-current="page">%s</li>' % E(nm) if p is None else '<li><a href="%s">%s</a></li>' % (E(p), E(nm)) for nm, p in crumbs),
         '</ol></nav><h1>犬と行ける<wbr>カフェ・レストラン<br><span class="cf-h1-sub">店内で一緒か、<wbr>テラス席か</span></h1><div class="ar-lead">',
         '<p>冬の食事は、犬と<b>店内で一緒に座れる</b>のか、<b>外のテラス席</b>なのかで、過ごしやすさがまるで違います。',
         'このページは、掲載している犬連れ可のカフェ・レストラン %d 店を、席の場所で分けました。</p></div></header>' % len(known),
         '<main id="content" class="ar-main">',
         '<section class="cf-filter" aria-label="席と県で絞り込む"><p class="cf-filter-title">席の場所で選ぶ</p><div class="cf-chips">',
         '<button type="button" data-seat="indoor" aria-pressed="false">店内で一緒 <span>%d</span></button>' % n["indoor"],
         '<button type="button" data-seat="indoor_any" aria-pressed="false">店内(条件つきも) <span>%d</span></button>' % (n["indoor"] + n["indoor_cond"]),
         '<button type="button" data-seat="terrace" aria-pressed="false">テラス・屋外席 <span>%d</span></button>' % n["terrace_only"],
         ('<button type="button" data-seat="cover" aria-pressed="false">屋根・暖房の記載 <span>%d</span></button>' % ncover) if ncover >= 3 else "",
         '<button type="button" data-seat="all" aria-pressed="false">すべて <span>%d</span></button></div>' % len(known),
         '<label class="cf-pref"><span>県で選ぶ</span><select id="cf-pref"><option value="">すべての県</option>',
         "".join('<option value="%s">%s(%d)</option>' % (E(p), E(p), prefs[p]) for p in PREFS if prefs[p]),
         '</select></label><p id="cf-count" class="cf-count" role="status" aria-live="polite"></p>',
         '<p class="cf-note">11 月〜3 月は、はじめに「店内で一緒」の店だけを表示しています。上のボタンで切り替えられます。</p>',
         '<p class="cf-note">分け方は、各店の公式情報で確かめた文にもとづいています。席の場所をまだ確かめられていない %d 店は、<a href="#unknown">ページの最後</a>にまとめました。</p></section>' % len(unknown)]
    for key, (ttl, lead) in GROUPS.items():
        g = [it for it in known if it["seat"] == key]
        if not g:
            continue
        b.append('<section class="ar-section cf-group" id="%s" aria-labelledby="%s-h"><h2 id="%s-h">%s <span>%d 店</span></h2><p class="cf-group-lead">%s</p><div class="ar-grid">'
                 % (key.replace("_", "-"), key, key, ttl, len(g), lead))
        b.append("".join(card(it) for it in g))
        b.append("</div></section>")
    b.append('<p id="cf-empty" class="cf-empty" hidden>この条件に合う店は、いまの掲載にはありません。席の場所か県を変えてみてください。</p>')
    b.append('<section class="ar-section cf-winter" id="winter" aria-labelledby="winter-h"><h2 id="winter-h">テラス席になる日の備え</h2>'
             '<p>冬のテラス席は、風と足元の冷えがこたえます。敷くもの・着せるもの・落ち着いて待つためのものを、出かける前に確かめておくと安心です。</p>'
             '<ul class="cf-winter-list">'
             '<li><a href="wear-cold.html">防寒ウェアを、用途と実寸で比べる</a><span>広告を含みます</span></li>'
             '<li><a href="goods-cold.html">寒さ対策の用品(マット・ブランケットなど)を見る</a><span>広告を含みます</span></li>'
             '<li><a href="goods-calm-stay.html">席で落ち着いて過ごすための用品を見る</a><span>広告を含みます</span></li>'
             '<li><a href="rest-stops.html">行き帰りに、犬と休めるSA・PA・道の駅を見る</a></li></ul></section>')
    if unknown:
        b.append('<section class="ar-section" id="unknown" aria-labelledby="unknown-h"><h2 id="unknown-h">席の場所をまだ確かめられていない店 <span>%d 店</span></h2>'
                 '<p class="cf-group-lead">犬連れで利用できることは公式情報で確かめていますが、犬と座れる席が店内かテラスかまでは、掲載の文から決められなかった店です。'
                 '店内に入れるとは限りません。来店前に店へ確認してください。</p><ul class="ar-rows">' % len(unknown))
        b.append("".join('<li><a href="east-japan-dog-trips.html#%s">%s</a><span>%s</span></li>' % (E(it["id"]), E(it["name"]), E(it["area"])) for it in unknown))
        b.append("</ul></section>")
    latest = max((it["checked"] for it in items if it["checked"]), default="")
    b.append('<p class="ar-note ar-data-note">掲載範囲は関東・新潟・長野・山梨・静岡・福島・宮城・山形です。席の分類は、各店の公式情報を確かめたときの文(確認日は各カード、いちばん新しい確認は %s)にもとづきます。'
             '席の条件・営業日・犬の大きさの制限は変わることがあります。出かける前に公式の案内で確かめてください。'
             '内容の誤りに気づいたら、<a href="contact.html">お問い合わせ</a>から知らせてください。</p></main>' % E(latest))
    b.append('<footer><div><strong>わんことのじかん</strong><p>犬の条件は各施設の公式情報をもとにまとめ、カードに確認日を載せています。条件は変わることがあるため、出発の前に公式の案内で確かめてください。</p>'
             '<p><a href="index.html">トップ</a> ・ <a href="east-japan-dog-trips.html">お出かけ</a> ・ <a href="areas/">地域から探す</a> ・ <a href="dog-lodging-guide.html">泊まる</a> ・ '
             '<a href="route-planner/">旅行プラン</a> ・ <a href="contact.html">お問い合わせ</a></p>'
             '<p class="analytics-note">このサイトは、ページの閲覧数やどのページが見られたかを知るため Cloudflare Web Analytics を使っています。Cookie は使わず、個人を特定する情報は集めません。</p></div>'
             '<p class="policy-link"><a href="contact.html#policy">運営と掲載の方針</a> ・ <a href="contact.html">お問い合わせ・訂正のご連絡</a> ・ '
             '<a href="for-facilities.html">施設・メーカーの皆さまへ(無料掲載)</a></p></footer>\n')
    b.append(SCRIPT + "\n" + ANALYTICS + "</body>\n</html>\n")
    return "".join(h) + "".join(b)


def update_sitemap(text):
    loc = SITE + "cafes.html"
    today = datetime.date.today().isoformat()
    s = SITEMAP.read_text(encoding="utf-8")
    old = OUT.read_text(encoding="utf-8") if OUT.exists() else None
    m = re.search(r"  <url><loc>%s</loc><lastmod>([^<]+)</lastmod></url>\n" % re.escape(loc), s)
    if m and old == text:
        return s
    line = "  <url><loc>%s</loc><lastmod>%s</lastmod></url>\n" % (loc, today)
    if m:
        return s.replace(m.group(0), line)
    anchor = "  <url><loc>%seast-japan-dog-trips.html</loc>" % SITE
    i = s.index(anchor); j = s.index("\n", i) + 1
    return s[:j] + line + s[j:]


def main():
    items, stale = load()
    text = render(items)
    n = Counter(it["seat"] for it in items)
    print("掲載 %d(店内 %d・条件つき %d・テラス %d・未確認 %d)" % (len(items), n["indoor"], n["indoor_cond"], n["terrace_only"], n["unknown"]))
    if stale:
        print("根拠の文が places.json に見つからず未確認に落とした店: %d %s" % (len(stale), stale[:8]), file=sys.stderr)
    if "--check" in sys.argv:
        same = OUT.exists() and OUT.read_text(encoding="utf-8") == text
        print("同じ" if same else "違う"); sys.exit(0 if same else 1)
    sm = update_sitemap(text)
    OUT.write_text(text, encoding="utf-8", newline="\n")
    SITEMAP.write_text(sm, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
