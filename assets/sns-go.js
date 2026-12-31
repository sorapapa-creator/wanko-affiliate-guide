// SNS別の中継ページ: 解析のコードが訪問を記録する時間を少しおいてから入口ページへ移る
// 2026-12-31: ?v=<動画の key>・?t=<種類> が付いていたら入口ページへそのまま渡す(動画ごとのリンク。例 sns/threads.html?v=cafe-settle)。
// 通すのは英小文字・数字・ハイフンだけ。ほかの値は捨てる。
(function () {
  var q = new URLSearchParams(location.search), keep = [];
  ['v', 't'].forEach(function (k) {
    var x = q.get(k);
    if (x && /^[a-z0-9-]{1,60}$/.test(x)) keep.push(k + '=' + x);
  });
  var to = '../from-sns.html' + (keep.length ? '?' + keep.join('&') : '');
  setTimeout(function () { location.replace(to); }, 700);
})();
