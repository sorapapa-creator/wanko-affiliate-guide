# -*- coding: utf-8 -*-
"""SNS の着地ページ(from-sns.html)の「見た動画を選ぶ」の区画を作り直す。

  python3 tools/build_from_sns.py            # from-sns.html の区画を書き換える
  python3 tools/build_from_sns.py --check    # 書かずに、今のファイルと同じかだけ確かめる

- 元データ: tools/data/video-links.json(動画ごとの行き先と関連の用品ページ)。動画を投稿したら先頭に 1 件足して実行する。
- 関連の用品は、用品ページ(goods-*.html・wear-*.html)のカードから、購入者レビューの件数が多い順に 2 品を写す
  (価格とレビューは用品ページの取得時の表示のまま。広告リンクも用品ページのものをそのまま使う)。
- 書き換えるのは <!-- sns-videos:start --> と <!-- sns-videos:end --> の間だけ。
- 行き先のファイルと #id が実在しないときは止まる。
- 動画ごとのリンク: from-sns.html?v=<key> で開くと、その動画が先頭に開いた状態で出る。
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "tools" / "data" / "video-links.json"
PAGE = ROOT / "from-sns.html"
START, END = "<!-- sns-videos:start -->", "<!-- sns-videos:end -->"
OLD_SECTION = re.compile(r'  <section aria-labelledby="sns-topics-h">.*?</section>\n', re.S)
FIRST = 6          # はじめに見せる本数(残りは「ほかの動画も表示」)
PICK = 2           # 動画 1 本に添える用品の数
CATS = [("all", "すべて"), ("stay", "宿の紹介"), ("trip", "おでかけ・旅行"), ("note", "しぐさ・困りごと")]
E = lambda s: html.escape(str(s), quote=True)

CARD_RE = re.compile(r'<article class="card".*?</article>', re.S)
BUY_RE = re.compile(r'<a class="buy[^"]*" href="([^"]+)"[^>]*>([^<]+)</a>')
AD_PHOTO_RE = re.compile(r'<div class="photo photo-ad"><a href="([^"]+)"[^>]*>(<img src="//ad\.jp\.ap\.valuecommerce\.com/[^>]+>)<img src="([^"]+)"')
PHOTO_RE = re.compile(r'<div class="photo"><img src="(https://[^"]+)"')
PRICE_RE = re.compile(r"<span>(取得時 ¥[\d,]+)</span>")
REVIEW_RE = re.compile(r"<span>(購入者レビュー ★ [\d.]+（([\d,]+)件）)</span>")
H2_RE = re.compile(r"<h2>(.*?)</h2>", re.S)


def products(page):
    """用品ページのカードから、価格とレビューのある品をレビュー件数の多い順に。"""
    text = (ROOT / (page + ".html")).read_text(encoding="utf-8")
    out = []
    for i, card in enumerate(CARD_RE.findall(text)):
        price, review, h2 = PRICE_RE.search(card), REVIEW_RE.search(card), H2_RE.search(card)
        ad = AD_PHOTO_RE.search(card)
        buy = BUY_RE.search(card)
        if not (price and review and h2 and (ad or buy)):
            continue
        if ad:      # 写真が広告リンクの中にあるカード(バリューコマース)。計測用の画像も一緒に写す
            href, beacon, img = ad.group(1), ad.group(2), ad.group(3)
            label = (buy.group(2) if buy else "広告｜販売店で価格・在庫を確認")
        else:
            ph = PHOTO_RE.search(card)
            href, beacon, img, label = buy.group(1), "", (ph.group(1) if ph else ""), buy.group(2)
        if "広告" not in label:
            label = "広告｜" + label
        out.append((-int(review.group(2).replace(",", "")), i, {
            "href": href, "beacon": beacon, "img": img, "label": html.unescape(label),
            "title": html.unescape(re.sub(r"<[^>]+>", "", h2.group(1))).strip(),
            "price": price.group(1), "review": review.group(1)}))
    out.sort(key=lambda t: t[:2])
    return [p for _, _, p in out[:PICK]], len(CARD_RE.findall(text))


def check_target(href):
    path, _, frag = href.partition("#")
    f = PAGE if not path else ROOT / path
    if f.is_dir():
        f = f / "index.html"
    if not f.exists():
        sys.exit("行き先のファイルがありません: " + href)
    if frag and not re.search(r'\bid="%s"' % re.escape(frag), f.read_text(encoding="utf-8")):
        sys.exit("行き先の #id がありません: " + href)


def md(date):
    y, m, d = date.split("-")
    return "%d/%d" % (int(m), int(d))


def render(data):
    vids, labels = data["videos"], data["goods_labels"]
    goods = {}
    for v in vids:
        if not v["page"]["href"].startswith("#"):
            check_target(v["page"]["href"])
        g = v.get("goods")
        if g and g not in goods:
            goods[g] = products(g)
    o = [START, "\n", '  <section aria-labelledby="sns-videos-h" class="sns-videos">\n',
         '    <h2 id="sns-videos-h">見た動画を選ぶ</h2>\n',
         '    <div class="sns-chips" role="group" aria-label="動画の種類で絞り込む">']
    for i, (k, name) in enumerate(CATS):
        n = len(vids) if k == "all" else sum(v["cat"] == k for v in vids)
        o.append('<button type="button" data-cat="%s" aria-pressed="%s">%s<span>%d</span></button>' % (k, "true" if i == 0 else "false", name, n))
    o.append('</div>\n    <ul class="sns-vlist">\n')
    for v in vids:
        k, p, g = v["key"], v["page"], v.get("goods")
        o.append('      <li data-v="%s" data-cat="%s"><details><summary><small>%s の動画</small><b>%s</b></summary><div class="sns-vbody">'
                 % (E(k), E(v["cat"]), md(v["date"]), E(v["title"])))
        o.append('<a class="sns-vmain" href="%s" data-track="sns-v-%s-page"><b>%s</b><span>%s</span></a>' % (E(p["href"]), E(k), E(p["label"]), E(p["sub"])))
        if g:
            n = goods[g][1]
            o.append('<div class="sns-vgoods" data-goods="%s"><a class="sns-vall" href="%s.html" data-track="sns-v-%s-goods">%sを %d 品すべて見る(広告を含みます)</a></div>'
                     % (E(g), E(g), E(k), E(labels[g]), n))
        o.append("</div></details></li>\n")
    o.append('    </ul>\n    <p class="sns-vmore" hidden><button type="button" id="sns-vmore">ほかの動画も表示</button></p>\n')
    o.append('    <p class="sns-vnote">用品の価格とレビューは、各用品ページの取得時のものです。並びは購入者レビューの件数が多い順で、報酬の有無では変えていません。価格・在庫・仕様はリンク先を優先してください。</p>\n')
    for g, (ps, n) in goods.items():
        if not ps:
            continue
        o.append('    <template id="sns-g-%s"><p class="sns-ghead">%s(レビュー件数の多い順に %d 品)</p><ul class="sns-prods">' % (E(g), E(labels[g]), len(ps)))
        for j, p in enumerate(ps):
            img = '<img class="sns-prod-img" src="%s" alt="" width="72" height="72" loading="lazy">' % p["img"] if p["img"] else ""
            # href と計測用の画像は、用品ページの HTML の属性値をそのまま使う(エスケープし直さない)
            o.append('<li><a class="sns-prod" href="%s" target="_blank" rel="nofollow sponsored noopener" data-track="sns-g-%s-%d">%s%s'
                     '<span class="sns-prod-text"><small>%s</small><b>%s</b><span>%s・%s</span></span></a></li>'
                     % (p["href"], E(g), j + 1, p["beacon"], img, E(p["label"]), E(p["title"]), E(p["price"]), E(p["review"])))
        o.append("</ul></template>\n")
    o.append("    <script>\n" + SCRIPT % FIRST + "    </script>\n  </section>\n" + END)
    return "".join(o)


SCRIPT = r"""(function(){
  var list=document.querySelector('.sns-vlist');if(!list)return;
  var items=[].slice.call(list.children),chips=[].slice.call(document.querySelectorAll('.sns-chips button')),
      more=document.querySelector('.sns-vmore'),btn=document.getElementById('sns-vmore'),q=new URLSearchParams(location.search),cat='all',all=false,FIRST=%d;
  function fill(li){var box=li.querySelector('.sns-vgoods');if(!box||box.dataset.done)return;box.dataset.done='1';
    var t=document.getElementById('sns-g-'+box.dataset.goods);if(!t)return;var f=t.content.cloneNode(true);
    [].forEach.call(f.querySelectorAll('a[data-track]'),function(a,i){a.dataset.track='sns-v-'+li.dataset.v+'-item'+(i+1)});box.insertBefore(f,box.firstChild)}
  items.forEach(function(li){li.querySelector('details').addEventListener('toggle',function(e){if(e.target.open)fill(li)})});
  var v=q.get('v'),hit=v&&items.filter(function(li){return li.dataset.v===v})[0];
  if(hit){list.insertBefore(hit,list.firstChild);items=[].slice.call(list.children);hit.classList.add('sns-vhit');hit.querySelector('details').open=true;fill(hit)}
  var c=q.get('t');if(c&&chips.some(function(b){return b.dataset.cat===c}))cat=c;
  function draw(){var n=0,rest=0;items.forEach(function(li){var ok=cat==='all'||li.dataset.cat===cat;if(ok)n++;var show=ok&&(all||n<=FIRST);if(ok&&!show)rest++;li.hidden=!show});
    chips.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.cat===cat?'true':'false')});
    more.hidden=!rest;btn.textContent='ほかの動画も表示(あと '+rest+' 本)'}
  chips.forEach(function(b){b.addEventListener('click',function(){cat=b.dataset.cat;all=false;draw()})});
  btn.addEventListener('click',function(){all=true;draw()});
  draw();
})();
"""


SITE_URL = "https://sorapapa-creator.github.io/wanko-affiliate-guide/"
MEDIA = ["instagram", "threads", "x", "youtube", "tiktok"]


def links(data, key):
    """動画ごとのリンクを媒体別に出す(--links <key>)。中継ページ sns/<媒体>.html が ?v= を入口ページへ渡す。"""
    assert any(v["key"] == key for v in data["videos"]), "video-links.json に key %r がありません" % key
    print("入口ページ  %sfrom-sns.html?v=%s" % (SITE_URL, key))
    for m in MEDIA:
        print("%-10s  %ssns/%s.html?v=%s" % (m, SITE_URL, m, key))


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    if "--links" in sys.argv:
        return links(data, sys.argv[sys.argv.index("--links") + 1])
    block = render(data)
    s = PAGE.read_text(encoding="utf-8")
    if START in s:
        assert s.count(START) == 1 and s.count(END) == 1
        new = s[:s.index(START)] + block + s[s.index(END) + len(END):]
    else:       # はじめの 1 回だけ: 手書きだった「最近の動画の話題から」の区画と入れ替える
        assert len(OLD_SECTION.findall(s)) == 1
        new = OLD_SECTION.sub(lambda m: "  " + block + "\n", s)
    print("動画 %d 本・用品ページ %d 種類" % (len(data["videos"]), len({v["goods"] for v in data["videos"] if v.get("goods")})))
    if "--check" in sys.argv:
        print("同じ" if new == s else "違う"); sys.exit(0 if new == s else 1)
    PAGE.write_text(new, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
