#!/usr/bin/env python3
"""サイト横断検索の索引 assets/search-index.json を作る。

各ページのカード(article)から「種類・名前・地域・要点・タグ・リンク先」を取り出す。
広告リンク(楽天・Yahoo!・Amazon など)は索引に入れない。リンク先は元ページのカードだけ。

  python3 tools/build_search_index.py          # 索引を書き出す
  python3 tools/build_search_index.py --check  # 索引が最新か確かめる(差分があれば終了コード 1)

依存なし(標準ライブラリのみ)。同じ HTML からは常に同じバイト列になる(日時・乱数を入れない)。

2026-11-04(4 ページの分割): 宿・主食・用品・犬服は全件ページ(*-all.html)から読み、リンク先は assets/split-map.json
(tools/site_split_build.py が作る)の行き先にする(宿は県のページ areas/<県>.html#id、商品は分けたページ)。
索引の link は、分けたページへ送るものは "ファイル#id" / "ファイル?pick=…"、それ以外は今までどおり "#id" / "?pick=…"。
"""
import argparse
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "search-index.json"
PLACES = ROOT / "route-planner" / "data" / "places.json"

# 種類(索引の type 番号の順)。page は入口のページ(search.js が "#id" をこのページに付ける)。カードは SOURCE から読む。
TYPES = [
    ("宿", "dog-lodging-guide.html"),
    ("おでかけ", "east-japan-dog-trips.html"),
    ("主食", "food.html"),
    ("用品", "goods.html"),
    ("服", "wear.html"),
    ("旅行用品", "travel-gear.html"),
]
SOURCE = {"dog-lodging-guide.html": "dog-lodging-all.html", "food.html": "food-all.html", "goods.html": "goods-all.html", "wear.html": "wear-all.html"}
SPLIT_MAP = ROOT / "assets" / "split-map.json"

POINT_MAX = 48      # 画面に出す要点の長さ(文字)。要点も検索に使う(否定の文節は search.js が除く)
SUB_MAX = 60        # 2 行目(地域・商品名)の長さ
NOTE_MAX = 56       # 説明文の長さ。ふだんは出さず、ここだけで当たったときに結果へ出す

# おでかけの data-kind の表示名(east-japan-dog-trips.html の絞り込みと同じ呼び方)
KIND_LABEL = {
    "run": "ドッグラン", "cafe": "カフェ", "park": "公園・散歩", "travel": "旅行アイデア",
    "animal": "動物ふれあい", "rest-stop": "SA・PA・道の駅", "shopping": "買い物",
}

# 地域の別名。住所に観光地名が入らない市町村(例: 伊東市 → 伊豆)と、ひらがなの読み。
# (住所・名前に当てる正規表現, 足す語)
AREA_ALIASES = [
    (r"伊東|伊豆|下田|河津|松崎町|熱海|函南", "伊豆 いず"),
    (r"伊東", "いとう"), (r"熱海", "あたみ"), (r"下田", "しもだ"),
    (r"那須", "那須 なす"),
    (r"箱根", "はこね"), (r"湯河原", "ゆがわら"),
    (r"軽井沢|御代田", "軽井沢 かるいざわ"),
    (r"河口湖|山中湖|鳴沢村|富士吉田|忍野|西湖|本栖|精進湖", "富士五湖 ふじごこ"),
    (r"河口湖", "かわぐちこ"), (r"山中湖", "やまなかこ"),
    (r"北杜|茅野|原村|富士見町|南牧村|小淵沢|清里|八ヶ岳|八ケ岳", "八ヶ岳 やつがたけ"),
    (r"清里", "きよさと"), (r"茅野|立科|蓼科", "蓼科 たてしな"),
    (r"南房総|館山|鴨川|鋸南|富津|いすみ|勝浦|御宿|大多喜|木更津|君津|袖ケ浦|袖ヶ浦|一宮町|九十九里|白子町|長生|鉄砲|山武|旭市|匝瑳|横芝", "房総 ぼうそう"),
    (r"南房総|館山|鴨川|鋸南|千倉|白浜", "南房総 みなみぼうそう"),
    (r"九十九里|山武|一宮町|白子町|長生|大網白里|旭市|匝瑳|横芝", "九十九里 くじゅうくり"),
    (r"館山", "たてやま"), (r"鴨川", "かもがわ"),
    (r"日光|鬼怒川|川治", "日光 にっこう"), (r"鬼怒川", "きぬがわ"),
    (r"白馬|小谷村", "白馬 はくば"), (r"安曇野", "あづみの"),
    (r"草津", "くさつ"), (r"みなかみ|水上", "みなかみ 水上"),
    (r"藤沢|茅ヶ崎|茅ケ崎|鎌倉|逗子|葉山|平塚|大磯", "湘南 しょうなん"),
    (r"鎌倉", "かまくら"), (r"三浦|横須賀", "三浦半島 みうら"),
    (r"秩父|長瀞|皆野|横瀬|小鹿野", "秩父 ちちぶ"), (r"長瀞", "ながとろ"),
    (r"蔵王", "ざおう"),
    (r"北塩原|猪苗代|磐梯", "磐梯 裏磐梯 ばんだい"),
    (r"奥多摩|青梅|あきる野|檜原", "奥多摩 おくたま"),
    (r"山ノ内町|湯田中|志賀高原", "志賀高原 しがこうげん"),
    (r"湯沢町", "越後湯沢 ゆざわ"), (r"妙高", "みょうこう"),
    (r"御殿場", "ごてんば"), (r"富士宮|御殿場|裾野|富士河口湖|鳴沢|富士吉田|山中湖|忍野", "富士山 ふじさん"),
    (r"松本", "まつもと"), (r"安曇野|松本|大町|白馬", "信州 しんしゅう"),
    (r"長野県", "信州"), (r"山梨県", "やまなし"), (r"静岡県", "しずおか"),
    (r"横浜", "よこはま"), (r"会津", "あいづ"), (r"仙台", "せんだい"),
]
AREA_ALIASES = [(re.compile(p), w) for p, w in AREA_ALIASES]

# 否定の語を含む文節は検索に使わない(「大型犬不可」で「大型犬」が当たらないように)。
# 同じ規則を索引の "neg" に入れて assets/search.js でも使う
NEG_PATTERN = r"不可|できません|できない|NG|ＮＧ|お断り|ご遠慮|禁止|除く|対象外|不明|未確認|記載なし|ありません|なし"
NEG = re.compile(NEG_PATTERN)


def text(fragment):
    """HTML 断片を 1 行の文字列にする。"""
    t = re.sub(r"<(script|style)\b.*?</\1>", " ", fragment, flags=re.S)
    t = re.sub(r"<[^>]+>", " ", t)
    t = html.unescape(t)
    return re.sub(r"\s+", " ", t).strip()


def clip(t, n):
    t = t.strip()
    return t if len(t) <= n else t[: n - 1].rstrip("、。・ ") + "…"


def positive(t):
    """否定・未確認を含む文節を落とした文。"""
    parts = re.split(r"(?<=[。、．，,;；!！?？])|\s*[／/]\s*", t)
    return "".join(p for p in parts if p and not NEG.search(p)).strip()


def aliases(*texts):
    src = " ".join(texts)
    out = []
    for rx, words in AREA_ALIASES:
        if rx.search(src):
            for w in words.split():
                if w not in out and w not in src:
                    out.append(w)
    return out


def attr(tag, name):
    m = re.search(r'\s' + name + r'="([^"]*)"', tag)
    return html.unescape(m.group(1)) if m else ""


def articles(page):
    f = ROOT / SOURCE.get(page, page)
    if not f.exists():
        f = ROOT / page
    src = f.read_text(encoding="utf-8")
    return re.findall(r"(<article\b[^>]*>)(.*?)</article>", src, re.S)


# ---- 宿: 犬の条件の判定は dog-lodging-guide の絞り込み(assets/editorial.js の CHIPS)と同じ規則
def sec_text(secs, rx):
    return " ".join(v for k, v in secs if re.search(rx, k))


UNK = re.compile(r"^[(（]?(予約前確認|未確認|不明|公式に記載なし|記載なし)")


def bare(t):
    t = t.strip()
    return not t or bool(re.match(r"^[(（]?(予約前確認|未確認|不明|(公式に)?記載なし)[)）。]?$", t))


# tag-negation-fix-20261216: 否定・疑問・不明の文を「可・あり」と拾わない(assets/editorial.js の CHIPS と同じ規則。片方だけ直さない)。
# 文節(。、，,；;（）()／/ と半角空白で区切った単位)ごとに、疑問・不明の文節(可否・有無・確認できない など)と否定の文節(不可・お断り・なし など)を外してから可の語を探す
CL = r"[^。、，,；;（）()／\/ ]*"


def clause(w):
    return re.compile(CL + "(?:" + w + ")" + CL)


NGP = r"不可|できません|出来ません|NG|ＮＧ|お断り|ご遠慮|禁止|除く|対象外|いただけません|お受けして(い)?(ません|おりません)|泊まれません|なれません|受け?入れ?(て|は|を|も)?(して)?(い|おり)ません"
QU_C = clause(r"可否|有無|要否|かどうか|確認でき(ない|ず|ません)|確認されていない|(記載|明記)(が|は)?(ない|なし|無し|ありません|ございません|されていない|されていません|されておらず)|とは限ら|(推測|判断|断定)(し|でき)(ない|ません|ず)|扱い(は|を)?(予約前)?確認")
NG_C = clause(NGP + r"|なし|無し|ありません|ございません|ではない|はない|がない|していません|しておりません")
NGP_C = clause(NGP)
L_NEG = re.compile(r"大型犬?" + CL + "(" + NGP + ")" + r"|小型犬のみ(?!は)|小型犬に限|中型犬まで(?!は[ 　]*[0-9０-９])|中型犬以下|小型・中型犬まで|中型犬?以上" + CL + "(" + NGP + ")" + r"|小型犬?以外" + CL + "(" + NGP + ")")
XL_NEG = re.compile(r"超大" + CL + "(" + NGP + r"|できない|相談|要確認|問い?合わ?せ" + ")")
AID_C = clause(r"(盲導|介助|補助|聴導)犬")
ASK_C = clause(r"相談|問い?合わ?せ|要確認")
CAGE_Q = clause(r"予約前確認|を(予約前|事前)?(に)?確認")
RUN_POS = re.compile(r"(ドッグラン|ラン)(あり|付|併設|完備)|専用ドッグラン|プライベートドッグラン")
RUN_SENT = re.compile(r"[^。]*(" + r"(ドッグラン|ラン)(あり|付|併設|完備)|専用ドッグラン|プライベートドッグラン" + ")[^。]*")
RUN_ON = re.compile(r"(ドッグ)?ラン" + CL + r"(あり|付|併設|完備)|(専用|プライベート)" + CL + r"ラン")
NEAR_C = clause(r"近隣|周辺|近く|系列|車で|徒歩")
ROOMONLY_C = clause(r"(のは|は)(部屋|客室)(内)?(のみ|だけ)")
MEAL_ASK = re.compile(r"(同伴|同席|入店|入室|同行)" + CL + r"(可否|有無|要否|かどうか|確認でき|明記|記載)")
MEAL_NEG = re.compile(r"(同伴|同席|入店|入室|同行|一緒)" + CL + r"(不可|できません|お断り|ご遠慮|NG)")
# negfix-1216: editorial.js の joinL・mealNo・CAGE_NOFIX・RUN_NONE と同じ規則(片方だけ直さない)
SEPX = r"[^。、，,；;（）()／\/ 　]"
JOIN_L = [
    (re.compile(r"(大型犬?)[ 　]*([(（][^()（）。]{0,30}[)）])[ 　]*(" + SEPX + r"{0,14}?(?:" + NGP + "))"), r"\1\3\2"),
    (re.compile(r"(^|[^〜～~ら])(大型犬?)[ 　]*[、,，/／][ 　]*(?=超大型|特大)"), r"\1\2・"),
    (re.compile(r"(大型犬?" + SEPX + r"{0,10}?)[ 　]+(?=" + NGP + ")"), r"\1"),
    (re.compile(r"(大型犬?" + SEPX + r"{0,10}は)[、，,][ 　]*(?=[^。、，,]{0,6}(" + NGP + "))"), r"\1"),
]
MEAL_COND = re.compile(r"[^。]*場合[^。]{0,16}(不可|できません|お断り|ご遠慮|NG)[^。]*")
MEAL_RUSU = re.compile(r"留守番(は|も|が|を)?(不可|できません|禁止|NG|お断り|ご遠慮)")
MEAL_ASKW = re.compile(r"確認|相談|問い?合わ?せ|可否|未定")
MEAL_ALT = re.compile(r"食事|食べ|客室|部屋|コテージ|別室|個室|テラス|場所|プラン|その他|ほか|他の|扱い|同伴")
MEAL_W = re.compile(r"レストラン|食事|食堂|ダイニング|朝食|夕食|昼食|カフェ|バイキング|ビュッフェ|会場")
MEAL_OTHER = re.compile(r"階|フロア|ラウンジ|クラブハウス|共用|ロビー|館内|本館|別館|大浴場|温泉|プール|売店")
CAGE_NOFIX = clause(r"備え?付け?(は|が|も)?(なし|無し|ない|ありません|ございません)")
RUN_NONE = re.compile(r"ドッグラン(の)?(併設|設備|施設)?(は|が|も)?(なし|無し|ない|ありません|ございません)")
L_AMBIG = re.compile(r"(小型|中型)犬?[ 　]*[・、,，/／][ 　]*大型犬?[ 　]*[、,，/／][ 　]*(超大型|特大)[^。、，,]{0,12}(" + NGP + ")")
L_CAP = re.compile(r"大型犬?[ 　]*[(（]?[^。、，,；;()（）]{0,6}[0-9０-９]+[ 　]*(kg|ｋｇ|キロ)[ 　]*(まで|以下|未満)")
CAGE_LEND = re.compile(r"貸(し)?出(し)?(あり|可|でき(る|ます))")
CAGE_ITEM = re.compile(r"トレイ|トレー|皿|食器|グッズ|タオル|シーツ|マット|ベッド|アメニティ")
FREE = re.compile(r"無料|(^|[^0-9,])0円|追加料金(は)?(なし|ございません|ありません|不要)|料金に含|に含まれ|かかりません|(料金|代金|パッケージ|プラン)(に)?(含む|込み)")


def ques(t):
    """疑問・不明の文節を「。」にする"""
    return QU_C.sub("。", t)


def nong(t):
    """否定の文節(不可・お断り・なし・ありません など)を「。」にする"""
    return NG_C.sub("。", t)


def nongp(t):
    """不可・お断り など受け入れを断る文節だけを「。」にする"""
    return NGP_C.sub("。", t)


def join_large(t):
    """negfix-1216: 大型犬の直後の括弧・読点・空白で文節が切れて不可を見落とさないよう、つなぎ直す(括弧は文節の後ろへ移す)"""
    for rx, to in JOIN_L:
        t = rx.sub(to, t)
    return t


def meal_no(t):
    """negfix-1216: 食事の不可。留守番なら不可。「〜の場合は不可」だけなら未確認(それ以外は可、とは推測しない)。ほかの食事の場所が確認・相談なら未確認。食事と関係ない場所だけの不可は未確認"""
    if "留守番" in t and not MEAL_RUSU.search(t):
        return "no"
    if not MEAL_NEG.search(t):
        return "unk"
    t2 = MEAL_COND.sub("。", t)
    if not MEAL_NEG.search(t2):
        return "unk"
    if any(MEAL_ASKW.search(x) and MEAL_ALT.search(x) and not MEAL_NEG.search(x) for x in re.split(r"[。(（)）]", t2)):
        return "unk"
    return "no" if any(MEAL_NEG.search(x) and (MEAL_W.search(x) or not MEAL_OTHER.search(x)) for x in t2.split("。")) else "unk"


def st_large(secs, card):
    t = sec_text(secs, r"対象犬|頭数")
    if bare(t):
        return "unk"
    # tag-negation-fix: 不可の語は同じ文節の中だけ見る。「超大型犬は不可」は大型犬の不可にしない。可の文節と不可の文節が両方あれば条件付き
    if L_AMBIG.search(t):  # negfix-1216: 「中型犬・大型犬、超大型犬は不可」のように、どこまでが不可か読み切れない並びは未確認
        return "unk"
    t = join_large(t)
    m = re.sub(r"超大型|特大", "超大", t)
    neg = bool(L_NEG.search(m))
    u = nongp(ques(t))
    pb = bool(re.search(r"(大きさ|サイズ|犬種|体重)[^。]{0,10}(制限なし|制限はありません|問わ|不問)", AID_C.sub("。", t)))
    pos = bool(re.search(r"大型(?!動物)", u)) or pb
    if neg:  # 「相談」だけの文節は可の文節に数えない
        return "cond" if (re.search(r"大型(?!動物)", ASK_C.sub("。", u)) or pb) else "no"
    if pos:
        return "cond" if re.search(r"大型犬?[^。]{0,15}(要相談|相談|要確認|判断|承認|事前(に)?(確認|連絡|申告)|問い?合わ?せ|一部|限定|のみ|専用|特定|指定|対応(の)?(客室|部屋|棟))|一部(の)?客室(タイプ)?を除", t) or L_CAP.search(t) else "yes"
    if re.search(r"\d+\s*(kg|ｋｇ|キロ)\s*(以下|未満|まで)", t):
        return "no"
    if XL_NEG.search(m):  # 「超大型犬は不可・要相談」だけなら大型犬は条件付き
        return "cond"
    return "unk"


def st_multi(secs, card):
    t = sec_text(secs, r"対象犬|頭数|料金")
    if bare(t):
        return "unk"
    # tag-negation-fix: 「犬2匹以上…はお断り」の文節は多頭の根拠にしない。「大人人数＋1頭まで」は1頭の制限にしない
    if re.search(r"(^|[^0-9０-９,，.])([2-9２-９]|[1-9][0-9])\s*(頭|匹)|複数頭|多頭|人数\s*[+＋]\s*[1１]\s*(頭|匹)", nongp(t)) or re.search(r"頭数[^。]{0,8}(制限なし|無制限|問わ)", t):
        return "cond" if re.search(r"要相談|相談|要確認|組み合わせ|事前(に)?(連絡|申告|確認|相談)|サイズによ|(^|[^0-9０-９+＋])[1１]\s*(頭|匹)\s*まで", t) else "yes"
    if re.search(r"(^|[^0-9０-９+＋])[1１]\s*(頭|匹)\s*(のみ|まで|限り|限定)|1室1頭", t):
        return "no"
    return "unk"


def st_sleep(secs, card):
    s = card["sleep"].strip()
    if s == "可":
        return "yes"
    if re.search(r"^(可|条件付き)|は可|相談", s):
        return "cond"
    if s.startswith("不可"):
        return "no"
    return "unk"


def st_cage(secs, card):
    t = (card["cage"] + " " + sec_text(secs, r"ケージ")).strip()
    if not re.sub(r"[(（]?予約前確認[)）。]?", "", t).strip():
        return "unk"
    if re.search(r"(ケージ|クレート|サークル|ゲージ)[^。]{0,10}の有無|(ケージ|クレート|サークル)[^。]{0,8}(は)?未確認", t):
        return "unk"
    if re.search(r"(ケージ|クレート|サークル)[^。]{0,4}の?(案内|記載)(は)?なし", t):
        return "no"
    # tag-negation-fix: 「備え付けなし(はない)」、貸出の語が無い「持参必須・持参が必要・必ず持参」(「あり(持参必須)」も)はなし
    if re.search(r"用意なし|ご?用意(は|が)?(ございません|ありません|していません)|貸(し)?出(し)?(は|も)?(なし|ありません|していません|しておりません|不可|できません|行って(い|おり)ません)|ケージ(の)?(貸出|用意)?なし(?!で)|^なし", t) or (re.search(r"^持参|備え?付け?(は|が|も)?(なし|無し|ない|ありません|ございません)|持参(は|が)?(必須|必要)|必ず持参", t) and not re.search(r"貸(し)?出|レンタル|^あり(?![(（]持参)", t)):
        return "no"
    # 「必要あり(ません)」の「あり」と、「有無・要否・予約前確認・〜を確認」の文節は、貸出ありの根拠にしない
    v = CAGE_NOFIX.sub("。", CAGE_Q.sub("。", ques(re.sub(r"必要(は|が)?(あり(ません)?|ござい(ます|ません)|な(い|し))", "必要", t))))
    if re.search(r"(ケージ|クレート|サークル|ゲージ)[^。]{0,25}(あり|貸出|貸し出|用意|備付|備え付|常備|常設|完備|設置)|(貸出|貸し出し|用意|備え付け|常備)[^。]{0,10}(ケージ|クレート|サークル)|^あり|客室に(ケージ|クレート|サークル)|^(フロント)?(貸出|貸し出し|用意|備え?付け?|常備|常設)(あり|可)|^備え?付け?(?![^。]{0,3}(予約前確認|要確認|未確認))", v) or any(CAGE_LEND.search(x) and not CAGE_ITEM.search(x) for x in v.split("。")):
        return "cond" if re.search(r"台数限定|数に限り|限りがあ|事前(の)?(予約|申込|申し込み|連絡)|要予約|予約制|予約推奨|有料|一部|のみ|サイズ(は|を)?(確認|指定)|要問い?合わ?せ|要確認", t) else "yes"
    return "unk"


def st_run(secs, card):
    t = sec_text(secs, r"ドッグラン").strip()
    if not t:
        # tag-negation-fix: 欄が無いときも「専用ドッグランはありません」などの否定・疑問の文節は数えない(否定だけならなし)。「〜のみ」「すべてではない」の文なら条件付き
        a = sec_text(secs, r".")
        if not RUN_POS.search(NEAR_C.sub("。", nong(ques(a)))):
            return "no" if RUN_NONE.search(a) else "unk"
        return "cond" if any(re.search(r"のみ|一部|すべてでは|全棟では|全室では", s.group(0)) for s in RUN_SENT.finditer(a)) else "yes"
    if UNK.search(t) or "記載なし" in t or ("有無" in t and "あり" not in t):
        return "unk"
    # tag-negation-fix: 「確認できない」「有無は予約前確認」の文節を外してランの語が残らなければ未確認。「専用ドッグランなし」「庭はドッグランではない」はなし
    # (同じ欄の別の文節に宿のランあり・ラン付きがあれば条件付き。近隣・系列のランは数えない)
    v = ques(t)
    if v != t and "ラン" not in v:
        return "unk"
    if re.search(r"^[(（]?(なし|無し)|ではございません|ではありません|ランではない|近隣|周辺の|近くの", v) or RUN_NONE.search(v):
        return "cond" if RUN_ON.search(NEAR_C.sub("。", nong(v))) else "no"
    return "cond" if re.search(r"有料|予約制|要予約|貸切|貸し切り|時間制|利用時間|一部の?客室|客室のみ|付き客室|条件|証明|小型犬(のみ|専用)|冬季|季節|休止|天候", t) else "yes"


def st_meal(secs, card):
    t = sec_text(secs, r"食事").strip()
    if not t or UNK.search(t):
        return "unk"
    if re.search(r"^[(（]?(不可|なし|×)", t):
        return "no"
    # tag-negation-fix: 「同伴可否」の文節、「同席不可」「レストランへの同伴は不可」の文節、「一緒に行けるのは部屋のみ」は可の根拠にしない。
    # 同伴の可否が未確認と書いてあれば「個室・部屋食・テラス」だけでは可にしない。文の途中の「同伴不可」「留守番」は不可
    q = ques(t)
    v = nongp(ROOMONLY_C.sub("。", q))
    if re.search(r"同伴(は|も|が)?(可|OK|でき(る|ます))|^可|^条件付き", q) or re.search(r"一緒|同席|犬と(一緒に)?(BBQ|ＢＢＱ|バーベキュー)|ダイニング[^。]{0,8}(可|一緒|同伴)|レストラン[^。]{0,12}(同伴可|一緒|OK)|レストラン(への)?同伴(?!(は|の|も)?(不可|でき|可否|NG))", v) or (not MEAL_ASK.search(t) and re.search(r"客室食|部屋食|個室|テラス", v)):
        return "cond" if re.search(r"^条件付き|一部|のみ|限定|個室|テラス|ケージ|キャリー|カート|抱っこ|マナー|小型犬|事前|要予約|予約制|リード|不可", t) else "yes"
    return meal_no(t)


def st_free(secs, card):
    raw = sec_text(secs, r"料金").strip()
    if bare(raw):
        return "unk"
    t = re.sub(r"含(む|まれる)か(要)?確認|(ドッグラン|ラン|駐車場|アメニティ|貸出|ケージ|足洗い)[^。、]{0,6}無料|(介護|介助|盲導|補助)犬[^。、）)]{0,8}無料|含まれず|含まれません|(ドッグ)?ラン(利用)?料金込み", "", raw)
    # tag-negation-fix: 「1頭目無料とは限らない」「一律無料とは判断しない」の文節は無料の根拠にしない(外すと無料の語が残らなければ未確認)
    v = ques(t)
    if v != t and FREE.search(t) and not FREE.search(v):
        return "unk"
    if FREE.search(v) and "無料ではありません" not in v:
        return "cond" if (UNK.search(v) or re.search(r"公式(サイト|予約|HP|ホームページ)|プラン|[1１一]頭(目)?(まで|のみ)?[^。]{0,4}無料|頭目|以降|条件|限定|会員|期間|キャンペーン|小型犬[^。]{0,6}無料|連泊|経由|予約サイト", v)) else "yes"
    return "no" if re.search(r"\d[\d,]*\s*円", t) else "unk"


LODGING_CHIPS = [  # (タグ名, 判定)。可・条件付きのときだけタグを付ける(宿ページのチップと同じ数え方)
    ("大型犬OK", st_large), ("多頭OK", st_multi), ("添い寝可", st_sleep), ("ケージ貸出", st_cage),
    ("ドッグラン", st_run), ("食事同伴", st_meal), ("犬料金無料", st_free),
]


def lodging(places):
    items = []
    for head, body in articles(TYPES[0][1]):
        cid = attr(head, "id") or attr(head, "data-lodging-id")
        m = re.search(r'<div class="stay-head"><div><p>(.*?)</p><h2>(.*?)</h2>', body, re.S)
        if not cid or not m:
            continue
        region, name = text(m.group(1)), text(m.group(2))
        secs = [(text(k), text(v)) for k, v in re.findall(r"<section><b>(.*?)</b><p>(.*?)</p></section>", body, re.S)]
        card = {"sleep": attr(head, "data-sleep"), "cage": attr(head, "data-cage")}
        tags = []
        for label, fn in LODGING_CHIPS:
            st = fn(secs, card)
            if st in ("yes", "cond"):
                tags.append(label if st == "yes" else label + "(条件付き)")
        dog = sec_text(secs, r"対象犬|頭数")
        point = clip(dog, POINT_MAX) if not bare(dog) else "対象犬・頭数は予約前に確認"
        grid = body.find('<div class="answer-grid">')
        desc = text(re.findall(r"<p>(.*?)</p>", body[:grid], re.S)[-1]) if grid > 0 and re.search(r"<p>", body[:grid]) else ""
        area = (places.get(cid) or {}).get("area", "")
        alias = " ".join(aliases(region, area, name) + ([area] if area and area not in region else []))
        items.append([0, name, region, point, tags, "#" + cid, alias, clip(positive(desc), NOTE_MAX)])
    return items


# カフェ・レストランの席の場所(cafes.html と同じ分け方)。検索の札に出し、「店内」「テラス席」でも探せるようにする(2026-12-31)
SEAT_TAG = {"indoor": "店内で一緒", "indoor_cond": "店内(条件付き)", "terrace_only": "テラス席"}


def cafe_seats():
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import build_cafe_page
    return {i["id"]: i["seat"] for i in build_cafe_page.load()[0]}


def outings(places):
    items = []
    seats = cafe_seats()
    for head, body in articles(TYPES[1][1]):
        cid = attr(head, "id")
        rm = re.search(r'<span class="region">(.*?)</span>', body, re.S)
        nm = re.search(r"<h2>(.*?)</h2>", body, re.S)
        if not cid or not nm:
            continue
        region, name = text(rm.group(1)) if rm else "", text(nm.group(1))
        theme = re.search(r'<p class="theme">(.*?)</p>', body, re.S)
        theme = text(theme.group(1)) if theme else ""
        facts = [(text(k), text(v)) for k, v in re.findall(r"<dt>(.*?)</dt><dd>(.*?)</dd>", body, re.S)]
        dog = sec_text(facts, r"犬の条件")
        kinds = attr(head, "data-kind").split() or ["travel"]
        tags = [KIND_LABEL.get(k, k) for k in kinds]
        if seats.get(cid) in SEAT_TAG:
            tags.append(SEAT_TAG[seats[cid]])
        point = clip(dog if dog and not bare(dog) else theme, POINT_MAX)
        area = (places.get(cid) or {}).get("area", "")
        alias = " ".join(aliases(region, area, name) + ([area] if area and area not in region else []))
        items.append([1, name, region, point, tags, "#" + cid, alias, clip(positive(theme), NOTE_MAX)])
    return items


def products(type_no):
    items = []
    for head, body in articles(TYPES[type_no][1]):
        if 'class="card' not in head:
            continue
        nm = re.search(r"<h2>(.*?)</h2>", body, re.S)
        if not nm:
            continue
        cid = attr(head, "id")
        pick = re.search(r'data-product="([^"]+)"', body)
        # id があれば #id、無ければ ?pick=(assets/anchor-fix.js がカードへ移動する)
        link = "#" + cid if cid else ("?pick=" + html.unescape(pick.group(1)) if pick else "")
        if not link:
            continue
        name = text(nm.group(1))
        pn = re.search(r'<p class="product-name">(.*?)</p>', body, re.S)
        product_name = text(pn.group(1)) if pn else ""
        strength = re.search(r'<p class="strength">(.*?)</p>', body, re.S)
        strength = text(strength.group(1)) if strength else ""
        category = attr(head, "data-category")
        problems = [p for p in attr(head, "data-problems").split("|") if p]
        tags = []
        for t in [category] + problems:
            if t and t not in tags:
                tags.append(t)
        specs = dict((text(k), text(v)) for k, v in re.findall(r"<dt>(.*?)</dt><dd>(.*?)</dd>", body, re.S))
        target = specs.get("対象", "")
        # 主食は商品名が h2。用品・服・旅行用品は h2 が用途の説明で、商品名は別の行
        sub = clip(product_name, SUB_MAX) if product_name and product_name != name else ""
        note = "・".join(e for e in [("対象 " + target) if target and target not in name + sub else "", specs.get("形状", "")] if e)
        items.append([type_no, name, sub, clip(strength, POINT_MAX), tags, link, "", clip(note, NOTE_MAX)])
    return items


_SMAP = None


def split_link(page, link):
    """入口ページの "#id" / "?pick=…" を、分けたページへの "ファイル#id" / "ファイル?pick=…" にする(対応表に無ければそのまま)。"""
    global _SMAP
    if _SMAP is None:
        try:
            _SMAP = json.loads(SPLIT_MAP.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            _SMAP = {}
    info = _SMAP.get(page)
    if not info:
        return link
    if link.startswith("#"):
        dest = info["ids"].get(link[1:])
    else:
        dest = info["ids"].get("pick:" + link[len("?pick="):])
    return dest + link if dest else link


def build():
    places = {p["id"]: p for p in json.loads(PLACES.read_text(encoding="utf-8"))["places"]}
    items = lodging(places) + outings(places)
    for no in range(2, len(TYPES)):
        items += products(no)
    # 文字は NFC にそろえる(表示用。検索時の揺れ吸収は assets/search.js の norm で行う)
    items = [[unicodedata.normalize("NFC", x) if isinstance(x, str) else ([unicodedata.normalize("NFC", t) for t in x] if isinstance(x, list) else x) for x in it] for it in items]
    for it in items:
        it[4] = "|".join(it[4])
        it[5] = split_link(TYPES[it[0]][1], it[5])
    data = {
        "v": 1,
        "types": [t for t, _ in TYPES],
        "pages": [p for _, p in TYPES],
        # alias: 地域の別名・読み(画面に出さない)。note: 説明文(ここだけで当たったときに出す)
        "fields": ["type", "name", "sub", "point", "tags", "link", "alias", "note"],
        "neg": NEG_PATTERN,
        "items": items,
    }
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="書き出さずに、索引が最新か確かめる")
    args = ap.parse_args()
    out = build()
    counts = {}
    for it in json.loads(out)["items"]:
        counts[TYPES[it[0]][0]] = counts.get(TYPES[it[0]][0], 0) + 1
    summary = "・".join(f"{k} {v}" for k, v in counts.items())
    if args.check:
        cur = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if cur != out:
            print(f"search-index.json が古いです。python3 tools/build_search_index.py を実行してください({summary})", file=sys.stderr)
            return 1
        print(f"search-index.json は最新です({summary}、{len(out.encode())} バイト)")
        return 0
    OUT.write_text(out, encoding="utf-8")
    print(f"assets/search-index.json を書き出しました({summary}、{len(out.encode())} バイト)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
