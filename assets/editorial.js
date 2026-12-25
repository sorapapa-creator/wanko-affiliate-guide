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
// Presentation enhancements; existing product filtering and affiliate URLs stay intact.
/* perf-20261019: ボタンの一覧は1回だけ集める(ボタンごとにページ全体を探し直すと、カードが多いページで重い) */
{
 const problemButtons=[...document.querySelectorAll('button[data-problem]')];
 const update=()=>problemButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
 problemButtons.forEach(button=>button.addEventListener('click',update));update();
}
const stays=[...document.querySelectorAll('.stay-card')];
if(stays.length){
 /* design-20261004: 文字検索+犬の条件チップ+並べ替え。判定はカード内の文章(answer-grid)と data-sleep / data-cage だけを使う
    design-pass-2: 各条件を 可(yes) / 条件付き(cond) / 不可(no) / 未確認(unk) で判定し、チップは 可+条件付き を数える */
 /* perf-20261019: 各カードの「見出し(b)・本文(p)」は最初の1回だけ読み、判定のたびに探し直さない */
 const secCache=new WeakMap();
 const secs=card=>{let v=secCache.get(card);if(!v){v=[...card.querySelectorAll('.answer-grid section')].map(s=>[(s.querySelector('b')||{}).textContent||'',(s.querySelector('p')||{}).textContent||'']);secCache.set(card,v)}return v};
 const secText=(card,re)=>secs(card).filter(([b])=>re.test(b)).map(([,p])=>p).join(' ');
 const UNK=/^[(（]?(予約前確認|未確認|不明|公式に記載なし|記載なし)/;const bare=t=>!t.trim()||/^[(（]?(予約前確認|未確認|不明|(公式に)?記載なし)[)）。]?$/.test(t.trim());
 /* tag-negation-fix-20261216 + negfix-1216: 否定・疑問・不明の文を「可・あり」と拾わない。文節(。、，,；;（）()／/ と半角空白で区切った単位)ごとに、
    疑問・不明の文節(可否・有無・要否・確認できない・記載がない・とは限らない など)と否定の文節(不可・お断り・対象外・なし・ありません など)を外してから可の語を探す。
    tools/build_search_index.py の st_* と同じ規則(片方だけ直さない)。添い寝は data-sleep を読むだけなので変えない */
 const CL='[^。、，,；;（）()／\\/ ]*',clause=w=>new RegExp(CL+'(?:'+w+')'+CL,'g');
 const NGP='不可|できません|出来ません|NG|ＮＧ|お断り|ご遠慮|禁止|除く|対象外|いただけません|お受けして(い)?(ません|おりません)|泊まれません|なれません|受け?入れ?(て|は|を|も)?(して)?(い|おり)ません';
 const QU_C=clause('可否|有無|要否|かどうか|確認でき(ない|ず|ません)|確認されていない|(記載|明記)(が|は)?(ない|なし|無し|ありません|ございません|されていない|されていません|されておらず)|とは限ら|(推測|判断|断定)(し|でき)(ない|ません|ず)|扱い(は|を)?(予約前)?確認'),NG_C=clause(NGP+'|なし|無し|ありません|ございません|ではない|はない|がない|していません|しておりません'),NGP_C=clause(NGP);
 const ques=t=>t.replace(QU_C,'。'),nong=t=>t.replace(NG_C,'。'),nongp=t=>t.replace(NGP_C,'。');
 const L_NEG=new RegExp('大型犬?'+CL+'('+NGP+')'+'|小型犬のみ(?!は)|小型犬に限|中型犬まで(?!は[ 　]*[0-9０-９])|中型犬以下|小型・中型犬まで|中型犬?以上'+CL+'('+NGP+')|小型犬?以外'+CL+'('+NGP+')'),XL_NEG=new RegExp('超大'+CL+'('+NGP+'|できない|相談|要確認|問い?合わ?せ'+')'),AID_C=clause('(盲導|介助|補助|聴導)犬'),ASK_C=clause('相談|問い?合わ?せ|要確認'),CAGE_Q=clause('予約前確認|を(予約前|事前)?(に)?確認');
 const RUN_POS=new RegExp('(ドッグラン|ラン)(あり|付|併設|完備)|専用ドッグラン|プライベートドッグラン'),RUN_SENT=new RegExp('[^。]*('+'(ドッグラン|ラン)(あり|付|併設|完備)|専用ドッグラン|プライベートドッグラン'+')[^。]*','g'),RUN_ON=new RegExp('(ドッグ)?ラン'+CL+'(あり|付|併設|完備)|(専用|プライベート)'+CL+'ラン'),NEAR_C=clause('近隣|周辺|近く|系列|車で|徒歩');
 const ROOMONLY_C=clause('(のは|は)(部屋|客室)(内)?(のみ|だけ)'),MEAL_ASK=new RegExp('(同伴|同席|入店|入室|同行)'+CL+'(可否|有無|要否|かどうか|確認でき|明記|記載)'),MEAL_NEG=new RegExp('(同伴|同席|入店|入室|同行|一緒)'+CL+'(不可|できません|お断り|ご遠慮|NG)');
 /* negfix-1216: 大型犬の直後の括弧・読点・空白で文節が切れて不可を見落とさないよう、判定の前につなぎ直す(括弧は文節の後ろへ移す) */
 const SEPX='[^。、，,；;（）()／\\/ 　]',joinL=t=>t.replace(new RegExp('(大型犬?)[ 　]*([(（][^()（）。]{0,30}[)）])[ 　]*('+SEPX+'{0,14}?(?:'+NGP+'))','g'),'$1$3$2').replace(/(^|[^〜～~ら])(大型犬?)[ 　]*[、,，\/／][ 　]*(?=超大型|特大)/g,'$1$2・').replace(new RegExp('(大型犬?'+SEPX+'{0,10}?)[ 　]+(?='+NGP+')','g'),'$1').replace(new RegExp('(大型犬?'+SEPX+'{0,10}は)[、，,][ 　]*(?=[^。、，,]{0,6}('+NGP+'))','g'),'$1');
 /* negfix-1216: 食事の不可。留守番と書いてあれば不可。「〜の場合は不可」だけなら未確認(それ以外は可、とは推測しない)。ほかの食事の場所が「確認・相談」なら未確認。食事と関係ない場所(2階・ラウンジなど)だけの不可は未確認 */
 const MEAL_COND=new RegExp('[^。]*場合[^。]{0,16}(不可|できません|お断り|ご遠慮|NG)[^。]*','g'),MEAL_RUSU=/留守番(は|も|が|を)?(不可|できません|禁止|NG|お断り|ご遠慮)/,MEAL_ASKW=/確認|相談|問い?合わ?せ|可否|未定/,MEAL_ALT=/食事|食べ|客室|部屋|コテージ|別室|個室|テラス|場所|プラン|その他|ほか|他の|扱い|同伴/,MEAL_W=/レストラン|食事|食堂|ダイニング|朝食|夕食|昼食|カフェ|バイキング|ビュッフェ|会場/,MEAL_OTHER=/階|フロア|ラウンジ|クラブハウス|共用|ロビー|館内|本館|別館|大浴場|温泉|プール|売店/;
 const mealNo=t=>{if(/留守番/.test(t)&&!MEAL_RUSU.test(t))return'no';if(!MEAL_NEG.test(t))return'unk';const t2=t.replace(MEAL_COND,'。');if(!MEAL_NEG.test(t2))return'unk';
  if(t2.split(/[。(（)）]/).some(p=>MEAL_ASKW.test(p)&&MEAL_ALT.test(p)&&!MEAL_NEG.test(p)))return'unk';
  return t2.split('。').some(p=>MEAL_NEG.test(p)&&(MEAL_W.test(p)||!MEAL_OTHER.test(p)))?'no':'unk'};
 /* negfix-1216: ケージ・ドッグランの否定の言い方 */
 const CAGE_NOFIX=clause('備え?付け?(は|が|も)?(なし|無し|ない|ありません|ございません)'),RUN_NONE=new RegExp('ドッグラン(の)?(併設|設備|施設)?(は|が|も)?(なし|無し|ない|ありません|ございません)'),L_AMBIG=new RegExp('(小型|中型)犬?[ 　]*[・、,，\/／][ 　]*大型犬?[ 　]*[、,，\/／][ 　]*(超大型|特大)[^。、，,]{0,12}('+NGP+')'),L_CAP=/大型犬?[ 　]*[(（]?[^。、，,；;()（）]{0,6}[0-9０-９]+[ 　]*(kg|ｋｇ|キロ)[ 　]*(まで|以下|未満)/,CAGE_LEND=/貸(し)?出(し)?(あり|可|でき(る|ます))/,CAGE_ITEM=/トレイ|トレー|皿|食器|グッズ|タオル|シーツ|マット|ベッド|アメニティ/;
 const FREE=new RegExp('無料|(^|[^0-9,])0円|追加料金(は)?(なし|ございません|ありません|不要)|料金に含|に含まれ|かかりません|(料金|代金|パッケージ|プラン)(に)?(含む|込み)');
 const CHIPS=[
  ['large','大型犬OK','大型犬',c=>{let t=secText(c,/対象犬|頭数/);if(bare(t))return'unk';
   /* tag-negation-fix: 不可の語は同じ文節の中だけ見る(「大型犬・猫・その他のペットは不可」「大型犬は対象外」)。「超大型犬は不可」は大型犬の不可にしない。
      可の文節(否定・疑問の文節を外して「大型」が残る)と不可の文節が両方あれば条件付き(「SPAテラスは大型犬不可」「別館は大型犬不可」など一部だけ不可。「相談」だけの文節は数えない) */
   if(L_AMBIG.test(t))return'unk';t=joinL(t);const m=t.replace(/超大型|特大/g,'超大'),neg=L_NEG.test(m),u=nongp(ques(t)),pb=/(大きさ|サイズ|犬種|体重)[^。]{0,10}(制限なし|制限はありません|問わ|不問)/.test(t.replace(AID_C,'。')),pos=/大型(?!動物)/.test(u)||pb;
   if(neg)return /大型(?!動物)/.test(u.replace(ASK_C,'。'))||pb?'cond':'no';
   /* 2026-10-12 dot r3: 「大型犬は管理人判断」「施設判断」「事前承認」も条件付き(可にしない) */
   if(pos)return /大型犬?[^。]{0,15}(要相談|相談|要確認|判断|承認|事前(に)?(確認|連絡|申告)|問い?合わ?せ|一部|限定|のみ|専用|特定|指定|対応(の)?(客室|部屋|棟))|一部(の)?客室(タイプ)?を除/.test(t)||L_CAP.test(t)?'cond':'yes';
   if(/\d+\s*(kg|ｋｇ|キロ)\s*(以下|未満|まで)/.test(t))return'no';
   /* 「超大型犬は不可・要相談」だけで大型の語がほかに無ければ、大型犬は条件付き */
   if(XL_NEG.test(m))return'cond';return'unk'}],
  ['multi','多頭OK','多頭',c=>{const t=secText(c,/対象犬|頭数|料金/);if(bare(t))return'unk';
   /* tag-negation-fix: 「犬2匹以上…はお断り」の文節は多頭の根拠にしない。「大人人数＋1頭まで」は1頭の制限にしない(人数に応じて複数頭) */
   if(/(^|[^0-9０-９,，.])([2-9２-９]|[1-9][0-9])\s*(頭|匹)|複数頭|多頭|人数\s*[+＋]\s*[1１]\s*(頭|匹)/.test(nongp(t))||/頭数[^。]{0,8}(制限なし|無制限|問わ)/.test(t))return /要相談|相談|要確認|組み合わせ|事前(に)?(連絡|申告|確認|相談)|サイズによ|(^|[^0-9０-９+＋])[1１]\s*(頭|匹)\s*まで/.test(t)?'cond':'yes';
   if(/(^|[^0-9０-９+＋])[1１]\s*(頭|匹)\s*(のみ|まで|限り|限定)|1室1頭/.test(t))return'no';return'unk'}],
  ['sleep','添い寝可','添い寝',c=>{const s=(c.dataset.sleep||'').trim();if(s==='可')return'yes';if(/^(可|条件付き)|は可|相談/.test(s))return'cond';if(/^不可/.test(s))return'no';return'unk'}],
  ['cage','ケージ貸出','ケージ',c=>{const t=((c.dataset.cage||'')+' '+secText(c,/ケージ/)).trim();if(!t.replace(/[(（]?予約前確認[)）。]?/g,'').trim())return'unk';
   if(/(ケージ|クレート|サークル|ゲージ)[^。]{0,10}の有無|(ケージ|クレート|サークル)[^。]{0,8}(は)?未確認/.test(t))return'unk';
   if(/(ケージ|クレート|サークル)[^。]{0,4}の?(案内|記載)(は)?なし/.test(t))return'no';
   /* tag-negation-fix: 「備え付けなし(はない)」、貸出の語が無い「持参必須・持参が必要・必ず持参」(「あり(持参必須)」も)はなし */
   if(/用意なし|ご?用意(は|が)?(ございません|ありません|していません)|貸(し)?出(し)?(は|も)?(なし|ありません|していません|しておりません|不可|できません|行って(い|おり)ません)|ケージ(の)?(貸出|用意)?なし(?!で)|^なし/.test(t)||/^持参|備え?付け?(は|が|も)?(なし|無し|ない|ありません|ございません)|持参(は|が)?(必須|必要)|必ず持参/.test(t)&&!/貸(し)?出|レンタル|^あり(?![(（]持参)/.test(t))return'no';
   /* 「必要あり(ません)」の「あり」と、「有無・要否・予約前確認・〜を確認」の文節は、貸出ありの根拠にしない */
   const v=ques(t.replace(/必要(は|が)?(あり(ません)?|ござい(ます|ません)|な(い|し))/g,'必要')).replace(CAGE_Q,'。').replace(CAGE_NOFIX,'。');
   if(/(ケージ|クレート|サークル|ゲージ)[^。]{0,25}(あり|貸出|貸し出|用意|備付|備え付|常備|常設|完備|設置)|(貸出|貸し出し|用意|備え付け|常備)[^。]{0,10}(ケージ|クレート|サークル)|^あり|客室に(ケージ|クレート|サークル)|^(フロント)?(貸出|貸し出し|用意|備え?付け?|常備|常設)(あり|可)|^備え?付け?(?![^。]{0,3}(予約前確認|要確認|未確認))/.test(v)||v.split('。').some(x=>CAGE_LEND.test(x)&&!CAGE_ITEM.test(x)))return /台数限定|数に限り|限りがあ|事前(の)?(予約|申込|申し込み|連絡)|要予約|予約制|予約推奨|有料|一部|のみ|サイズ(は|を)?(確認|指定)|要問い?合わ?せ|要確認/.test(t)?'cond':'yes';return'unk'}],
  ['run','ドッグラン','ドッグラン',c=>{const t=secText(c,/ドッグラン/).trim();
   /* tag-negation-fix: 欄が無いときも「専用ドッグランはありません」などの否定・疑問の文節は数えない(否定だけならなし)。「〜のみ」「すべてではない」の文なら条件付き */
   if(!t){const a=secText(c,/./);if(!RUN_POS.test(nong(ques(a)).replace(NEAR_C,'。')))return RUN_NONE.test(a)?'no':'unk';return (a.match(RUN_SENT)||[]).some(s=>/のみ|一部|すべてでは|全棟では|全室では/.test(s))?'cond':'yes'}
   if(UNK.test(t)||/記載なし/.test(t)||(/有無/.test(t)&&!/あり/.test(t)))return'unk';
   /* tag-negation-fix: 「確認できない」「有無は予約前確認」の文節を外してランの語が残らなければ未確認。「専用ドッグランなし」「庭はドッグランではない」はなし
      (同じ欄の別の文節に宿のランあり・ラン付きがあれば条件付き。近隣・系列のランは数えない) */
   const v=ques(t);if(v!==t&&!/ラン/.test(v))return'unk';
   if(/^[(（]?(なし|無し)|ではございません|ではありません|ランではない|近隣|周辺の|近くの/.test(v)||RUN_NONE.test(v))return RUN_ON.test(nong(v).replace(NEAR_C,'。'))?'cond':'no';
   return /有料|予約制|要予約|貸切|貸し切り|時間制|利用時間|一部の?客室|客室のみ|付き客室|条件|証明|小型犬(のみ|専用)|冬季|季節|休止|天候/.test(t)?'cond':'yes'}],
  ['meal','食事同伴','食事同伴',c=>{const t=secText(c,/食事/).trim();if(!t||UNK.test(t))return'unk';
   if(/^[(（]?(不可|なし|×)/.test(t))return'no';
   /* tag-negation-fix: 「同伴可否」の文節、「同席不可」「レストランへの同伴は不可」の文節、「一緒に行けるのは部屋のみ」は可の根拠にしない。
      同伴の可否が未確認と書いてあれば「個室・部屋食・テラス」だけでは可にしない。文の途中の「同伴不可」「留守番」は不可 */
   const q=ques(t),v=nongp(q.replace(ROOMONLY_C,'。'));
   if(/同伴(は|も|が)?(可|OK|でき(る|ます))|^可|^条件付き/.test(q)||/一緒|同席|犬と(一緒に)?(BBQ|ＢＢＱ|バーベキュー)|ダイニング[^。]{0,8}(可|一緒|同伴)|レストラン[^。]{0,12}(同伴可|一緒|OK)|レストラン(への)?同伴(?!(は|の|も)?(不可|でき|可否|NG))/.test(v)||!MEAL_ASK.test(t)&&/客室食|部屋食|個室|テラス/.test(v))return /^条件付き|一部|のみ|限定|個室|テラス|ケージ|キャリー|カート|抱っこ|マナー|小型犬|事前|要予約|予約制|リード|不可/.test(t)?'cond':'yes';return mealNo(t)}],
  ['free','犬料金無料','犬料金無料',c=>{const raw=secText(c,/料金/).trim();if(bare(raw))return'unk';const t=raw.replace(/含(む|まれる)か(要)?確認|(ドッグラン|ラン|駐車場|アメニティ|貸出|ケージ|足洗い)[^。、]{0,6}無料|(介護|介助|盲導|補助)犬[^。、）)]{0,8}無料|含まれず|含まれません|(ドッグ)?ラン(利用)?料金込み/g,'');
   /* tag-negation-fix: 「1頭目無料とは限らない」「一律無料とは判断しない」の文節は無料の根拠にしない(外すと無料の語が残らなければ未確認) */
   const v=ques(t);if(v!==t&&FREE.test(t)&&!FREE.test(v))return'unk';
   if(FREE.test(v)&&!/無料ではありません/.test(v))return UNK.test(v)||/公式(サイト|予約|HP|ホームページ)|プラン|[1１一]頭(目)?(まで|のみ)?[^。]{0,4}無料|頭目|以降|条件|限定|会員|期間|キャンペーン|小型犬[^。]{0,6}無料|連泊|経由|予約サイト/.test(v)?'cond':'yes';
   return /\d[\d,]*\s*円/.test(t)?'no':'unk'}]
 ];
 const STATE_LABEL={yes:'可',cond:'条件付き',unk:'未確認'};const NO_LABEL={large:'不可',multi:'1頭まで',sleep:'不可',cage:'なし',run:'なし',meal:'不可',free:'有料'};
 const stateText=(k,v)=>v==='no'?NO_LABEL[k]:STATE_LABEL[v];
 const PREFS=['東京都','神奈川県','千葉県','埼玉県','茨城県','栃木県','群馬県','山梨県','長野県','新潟県','静岡県','福島県','宮城県','山形県'];
 const main=stays[0].closest('main')||document.body;
 const info=stays.map((card,i)=>{const area=((card.querySelector('.stay-head p')||{}).textContent||'').trim();const pref=(area.match(/^(東京都|北海道|(?:京都|大阪)府|[^\s・（(]{2,3}?県)/)||[])[1]||'';const st={};CHIPS.forEach(([k,,,fn])=>{try{st[k]=fn(card)}catch(e){st[k]='unk'}});
  const x={card,i,pref,area,rank:PREFS.indexOf(pref)<0?99:PREFS.indexOf(pref),st,_t:null};Object.defineProperty(x,'text',{get(){return this._t??(this._t=this.card.textContent.toLowerCase())}});return x});
 /* カードごとの条件表示(可・条件付き・不可・未確認)と「比べる」 */
 /* perf-20261019: 条件の行は1回だけ組み立てたひな形を複製し、判定結果と id だけ差し替える(HTML 文字列の解析を842回しない) */
 const rowTpl=document.createElement('div');
 rowTpl.innerHTML='<ul class="stay-conds" aria-label="犬の条件(掲載内容から判定)">'+CHIPS.map(([k,,short])=>'<li class="" data-k="'+k+'">'+short+' <b></b></li>').join('')+'</ul><label class="stay-compare"><input type="checkbox" data-compare=""> 比べる</label>';
 info.forEach(x=>{const head=x.card.querySelector('.stay-head');if(!head)return;const row=document.createElement('div');row.className='stay-conds-row';
  const tpl=rowTpl.cloneNode(true);const lis=tpl.querySelectorAll('li');CHIPS.forEach(([k],j)=>{lis[j].className='st-'+x.st[k];lis[j].lastChild.textContent=stateText(k,x.st[k])});tpl.querySelector('input').setAttribute('data-compare',x.card.id);row.append(...tpl.childNodes);
  head.after(row)});
 const bar=document.createElement('div');bar.className='stay-search';bar.setAttribute('role','search');bar.setAttribute('aria-label','宿を探す');
 bar.innerHTML='<div class="stay-search-row"><label for="stay-query">宿・地域で探す</label><input id="stay-query" type="search" placeholder="例：那須、伊豆、温泉" autocomplete="off"><output id="stay-count" aria-live="polite"></output><span class="stay-sort"><label for="stay-sort">並び順</label><select id="stay-sort"><option value="rec">おすすめ順</option><option value="pref">地域順</option></select></span></div>'
  +'<div class="stay-chips" role="group" aria-label="犬の条件で絞り込む">'+CHIPS.map(([k,l])=>'<button type="button" class="stay-chip" data-chip="'+k+'" aria-pressed="false">'+l+'<span class="chip-n" aria-hidden="true"></span></button>').join('')+'<button type="button" class="stay-reset" hidden>条件をクリア</button></div>';
 const note=document.createElement('p');note.className='stay-chip-note';note.textContent='条件は各宿の掲載内容から判定しています(「可」と「条件付き」を該当として数えます。「未確認」は掲載内容で確かめられないもの)。予約前に宿の案内も確認してください。';
 const marker=document.createComment('stay-list');stays[0].before(marker);marker.before(bar,note);
 const empty=document.createElement('p');empty.className='stay-empty';empty.hidden=true;empty.textContent='条件に合う宿がありません。条件を減らしてください。';marker.before(empty);
 const input=bar.querySelector('#stay-query'),count=bar.querySelector('#stay-count'),sort=bar.querySelector('#stay-sort'),reset=bar.querySelector('.stay-reset'),chipBtns=[...bar.querySelectorAll('.stay-chip')];
 const active=new Set();const hit=(x,k)=>x.st[k]==='yes'||x.st[k]==='cond';
 const filter=()=>{const q=input.value.trim().toLowerCase();const ok=(x,skip)=>(!q||x.text.includes(q))&&[...active].every(k=>k===skip||hit(x,k));let n=0;
  const rev=[];info.forEach(x=>{const show=ok(x);const was=!x.card.hidden;if(x.card.hidden===show)x.card.hidden=!show;if(show){n++;if(!was&&rev.length<12){x.card.style.setProperty('--i',rev.length);rev.push(x.card)}}});/* motion-20261012: 新たに表示されたカードだけ段階表示 */
  if(rev.length){rev.forEach(c=>c.classList.remove('reveal'));void main.offsetWidth;rev.forEach(c=>c.classList.add('reveal'))}/* perf-20261019: アニメーションのかけ直しに必要な再計算を、カードごとではなく1回にまとめる */
  chipBtns.forEach(b=>{const k=b.dataset.chip;const m=info.reduce((a,x)=>a+(ok(x,k)&&hit(x,k)?1:0),0);b.querySelector('.chip-n').textContent=m;b.setAttribute('aria-label',b.firstChild.textContent+' '+m+'宿');});
  CHIPS.forEach(([k])=>main.classList.toggle('stays-f-'+k,active.has(k)));
  count.textContent=(q||active.size)?n+'宿 / 全'+stays.length+'宿':'全'+stays.length+'宿';empty.hidden=n>0;reset.hidden=!(q||active.size);
  document.dispatchEvent(new CustomEvent('wanko:filtered',{detail:{shown:n}}))};
 const order=()=>{const list=sort.value==='pref'?[...info].sort((a,b)=>a.rank-b.rank||a.pref.localeCompare(b.pref,'ja')||a.i-b.i):info;const frag=document.createDocumentFragment();list.forEach(x=>frag.append(x.card));marker.after(frag)};
 chipBtns.forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.chip;active.has(k)?active.delete(k):active.add(k);b.setAttribute('aria-pressed',String(active.has(k)));filter()}));
 let t;input.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(filter,120)});
 sort.addEventListener('change',order);
 reset.addEventListener('click',()=>{active.clear();chipBtns.forEach(b=>b.setAttribute('aria-pressed','false'));input.value='';filter();input.focus()});
 filter();
 /* 比べる: 最大3宿。画面下のトレイから並べた表を開く。データは各カードの文章だけ */
 const MAXC=3,picked=[];const byId=new Map(info.map(x=>[x.card.id,x]));
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nameOf=x=>((x.card.querySelector('.stay-head h2')||{}).textContent||'').trim();
 const tray=document.createElement('div');tray.className='compare-tray';tray.hidden=true;tray.setAttribute('role','region');tray.setAttribute('aria-label','比べる宿');
 tray.innerHTML='<p class="compare-status" aria-live="polite"></p><ul class="compare-picked"></ul><div class="compare-actions"><button type="button" class="compare-open">並べて比べる</button><button type="button" class="compare-clear">選び直す</button></div>';
 const dlg=document.createElement('dialog');dlg.className='compare-dialog';dlg.setAttribute('aria-labelledby','compare-title');
 document.body.append(tray,dlg);
 const status=tray.querySelector('.compare-status'),pickedList=tray.querySelector('.compare-picked'),openBtn=tray.querySelector('.compare-open');
 const ROWS=[['添い寝',x=>x.card.dataset.sleep||'予約前確認'],['対象犬・頭数',x=>secText(x.card,/対象犬|頭数/)],['ワクチン・証明書',x=>secText(x.card,/証明書/)],['犬の宿泊料金',x=>secText(x.card,/料金/)],['ケージ',x=>secText(x.card,/ケージ/)||x.card.dataset.cage||''],['夜はどこで寝る',x=>secText(x.card,/寝る|添い寝/)],['食事同伴',x=>secText(x.card,/食事/)],['ドッグラン',x=>secText(x.card,/ドッグラン/)]];
 const renderTray=(msg)=>{tray.hidden=!picked.length;document.body.classList.toggle('has-compare-tray',picked.length>0);
  status.innerHTML=msg?esc(msg):'比べる宿 <b>'+picked.length+'</b> / '+MAXC;
  pickedList.innerHTML=picked.map(id=>'<li><a href="#'+esc(id)+'">'+esc(nameOf(byId.get(id)))+'</a><button type="button" data-remove="'+esc(id)+'" aria-label="'+esc(nameOf(byId.get(id)))+'を外す">×</button></li>').join('');
  openBtn.disabled=picked.length<2;openBtn.textContent=picked.length<2?'あと1宿選ぶと比べられます':'並べて比べる('+picked.length+'宿)'};
 const boxOf=id=>main.querySelector('input[data-compare="'+CSS.escape(id)+'"]');
 const setPicked=(id,on)=>{const i=picked.indexOf(id);
  if(on&&i<0){if(picked.length>=MAXC){const cb=boxOf(id);if(cb)cb.checked=false;renderTray('比べられるのは3宿までです。どれかを外してください。');return}picked.push(id)}
  if(!on&&i>=0)picked.splice(i,1);
  const cb=boxOf(id);if(cb)cb.checked=on;renderTray()};
 main.addEventListener('change',e=>{const cb=e.target.closest&&e.target.closest('input[data-compare]');if(cb)setPicked(cb.dataset.compare,cb.checked)});
 pickedList.addEventListener('click',e=>{const b=e.target.closest('button[data-remove]');if(b)setPicked(b.dataset.remove,false)});
 tray.querySelector('.compare-clear').addEventListener('click',()=>{[...picked].forEach(id=>setPicked(id,false))});
 openBtn.addEventListener('click',()=>{const xs=picked.map(id=>byId.get(id));
  dlg.innerHTML='<div class="compare-head"><h2 id="compare-title">宿を並べて比べる</h2><button type="button" class="compare-close">閉じる</button></div><p class="compare-note">各宿の掲載内容を並べています。料金・空室・条件は予約前に宿の案内で確認してください。</p><p class="compare-hint">横に動かすと、ほかの宿と比べられます。</p><div class="compare-scroll"><table class="compare-table"><thead><tr><th scope="col">項目</th>'+xs.map(x=>'<th scope="col"><a href="#'+esc(x.card.id)+'" data-goto>'+esc(nameOf(x))+'</a><small>'+esc(x.area)+'</small></th>').join('')+'</tr></thead><tbody>'
   +'<tr><th scope="row">条件の判定</th>'+xs.map(x=>'<td><ul class="stay-conds">'+CHIPS.map(([k,,short])=>'<li class="st-'+x.st[k]+'">'+short+' <b>'+stateText(k,x.st[k])+'</b></li>').join('')+'</ul></td>').join('')+'</tr>'
   +ROWS.map(([label,fn])=>'<tr><th scope="row">'+label+'</th>'+xs.map(x=>'<td>'+(esc((fn(x)||'').trim())||'<span class="muted">記載なし</span>')+'</td>').join('')+'</tr>').join('')
   +'<tr><th scope="row">条件の確認・予約先</th>'+xs.map(x=>'<td><a href="#'+esc(x.card.id)+'" data-goto>この宿の条件を見る</a>'+(function(b){return b?'<br><a class="compare-book" href="'+b.getAttribute('href')+'" target="_blank" rel="sponsored noopener">'+esc(wankoStayCta(b.getAttribute('href')))+'</a>':(function(o){return o?'<br><a class="compare-book" href="'+o.getAttribute('href')+'" target="_blank" rel="noopener">公式サイトで予約条件を確認</a>':'<br><span class="compare-book-none">予約条件は公式情報で確認</span>';})(x.card.querySelector('.links a[href^=http]'));})(x.card.querySelector('.stay-book-btn'))+'</td>').join('')+'</tr></tbody></table></div>';
  dlg.querySelector('.compare-close').addEventListener('click',()=>dlg.close());
  dlg.querySelectorAll('a[data-goto]').forEach(a=>a.addEventListener('click',()=>dlg.close()));
  if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');dlg.querySelector('.compare-close').focus()});
 dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
 renderTray();
 /* perf-20261019: 折りたたみの見出しは1回だけ組み立て、カードごとには複製する(HTML 文字列の解析を842回しない) */
 const summaryTpl=document.createElement('summary');
 summaryTpl.innerHTML='<span class="stay-toggle-copy"><strong class="stay-toggle-label">宿の設備・宿泊条件を見る</strong><small>添い寝・ケージ・犬用アメニティなど</small></span><span class="stay-toggle-symbol" aria-hidden="true">＋</span>';
 stays.forEach(card=>{
  const head=card.querySelector('.stay-head');if(!head)return;
  const details=document.createElement('details');details.className='stay-details';
  const summary=summaryTpl.cloneNode(true);
  details.append(summary);const fold=['amenity','room-note','card-meta','source-date'];/* Yahoo!トラベルの予約枠(secondary-offers)は外に残す */const kids=[...card.children].filter(el=>el!==head&&fold.some(c=>el.classList.contains(c)));if(!kids.length)return;kids[0].before(details);kids.forEach(el=>details.append(el));/* 2026-10-03: 犬条件の答え(answer-grid)・予約リンク(links)・行程ボタン(route-plan-cta)は折り畳まない(Codex 指摘) */
  details.addEventListener('toggle',()=>{
   summary.querySelector('.stay-toggle-label').textContent=details.open?'宿の詳細を閉じる':'宿の設備・宿泊条件を見る';
   summary.querySelector('.stay-toggle-symbol').textContent=details.open?'−':'＋';
  });
 });
}
