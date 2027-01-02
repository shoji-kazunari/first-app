/* 声に出すセリフ。{me} {pal} {user} {no} {count} {steps} {danger} {step} が使える。
   声は録音済み（assets/voice）なので、変えたら tools/build-voice.js で作り直す。
   {user} と数字は同じセリフに入れない（組み合わせが増えすぎるため）。
   ゲーム固有の言葉は避け、どのカセットでも使い回せるようにする。 */
(function () {
  'use strict';
  const range = (a, b, s) => { const r = []; for (let i = a; i <= b; i += s) r.push(i); return r; };
  const near = (list, v) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  const LG = window.LiveGame;
  // 録音してある数字。実際の値は、いちばん近いものに丸めて話す
  LG.spoken = { no: range(100, 900, 100), count: range(30, 590, 40), steps: range(10, 310, 10), danger: range(10, 200, 10), step: range(50, 950, 50) };
  LG.roundSpoken = (vars) => { const v = Object.assign({}, vars); for (const k in LG.spoken) if (typeof v[k] === 'number') v[k] = near(LG.spoken[k], v[k]); return v; };

  // [話し方, セリフの一覧]。話し方は tools/build-voice.js の STYLES
  const sets = {
    start: ['fun', ['はーい、始まりました！ 大悪魔{me}の、絶対に落ちない配信！', 'よし、いくよ{pal}！ 今回は本気だからね！', '今度こそ一発クリア！ 見ててよね！']],
    idle: ['talk', ['いま、だいたい{step}段！', 'いいよ、いいよー！ ノってきた！', '{pal}、ちゃんとついてきてよ？', 'この曲、だんだんクセになってきた。', 'これ、もしかして余裕なんじゃない？', 'ふふ、コメント見てる余裕もあるもんね。', 'はい、ここ大事！ 集中、集中！']],
    cocky: ['smug', ['いま落ちたら{danger}段くらいかな。ま、落ちないけどね！', '邪魔？ できるもんなら、してみなさいよ！', 'やばい、天才って私のことかも！', 'あれあれー？ 誰も止められないの？']],
    streak: ['smug', ['{count}コンボ！ ねえ見た？ 天才じゃない？']],
    // 妨害。数字は6段階の強さ。mute などは、ゲームが cue で指定する専用のセリフ
    mute: ['panic', ['え、ちょっと、音は！？ {user}でしょ！', '待って、リズムわかんない！ {user}ー！']],
    blind: ['panic', ['見えない見えない！ {user}、何したの！', 'ちょっと{user}！ 前が見えないんだけど！']],
    rush: ['scream', ['速い速い速い！ {user}、止めてー！', 'ちょ、{user}！ これ絶対むりなやつ！']],
    hindered1: ['panic', ['ちょっと、{user}！ いま何かしたでしょ！']],
    hindered2: ['panic', ['もう、{user}！ 邪魔しないでよー！']],
    hindered3: ['panic', ['うわ、なんか来た！ {user}でしょ！', 'ちょっと、{user}！ 正気！？']],
    hindered4: ['scream', ['{user}！ それはやりすぎでしょ！']],
    hindered5: ['scream', ['でっか！！ 無理無理無理！ {user}ー！', 'ちょっと{user}！ それは反則でしょー！']],
    hindered6: ['scream', ['{user}！？ うそでしょ、全部終わりじゃん！', 'やめて{user}！ せっかくここまで来たのにー！']],
    grudge: ['angry', ['また{user}！？ いいかげんにしなさいよ！', '出たわね、{user}！ 名前、覚えたから！']],
    helped1: ['sweet', ['{user}、ありがと！ ちょっと元気出た！', 'お、{user}、いい感じ！']],
    helped2: ['sweet', ['{user}、気が利くじゃない！', 'わっ、{user}、ナイス！']],
    helped3: ['sweet', ['ふわふわするー！ {user}、ありがと！', '{user}、やるじゃない！ 見直した！']],
    helped4: ['fun', ['きたきたきたー！ {user}、最高！', 'フィーバー！ {user}、大好き！ あ、今のなし！']],
    helped5: ['scream', ['うわ、飛んだー！ {user}、すごすぎ！', 'え、{user}！？ こんなにいいの！？']],
    helped6: ['fun', ['{user}ー！！ もう一生ついてく！', 'うそ、{user}、神！？ 悪魔だけど、神って呼ばせて！']],
    regret: ['smug', ['{user}、さっき邪魔したよね？ ま、許す！']],
    regular: ['sweet', ['{user}、また助けてくれたの？ 好き。あ、いや、なんでもない！']],
    endured: ['smug', ['残念でした、{user}！ 効きませーん！', '{user}、惜しかったねー！', '耐えた！ {user}、いまの見た！？']],
    tumble: ['scream', ['うわあああああ！', 'いやああああ！', '待って待って待って！', 'ちょ、うそでしょー！？']],
    fellSmall: ['talk', ['セーフ、セーフ！ まだ全然いける！', 'いったあ……。はい、切り替え！', '今のはノーカンで！']],
    fellBig: ['cry', ['{steps}段くらい落ちたんだけど……。', 'うそ……。私の努力、返してよ……。', 'もうやだあ……。泣いてない、泣いてないから！']],
    fellBy: ['angry', ['{user}、あんた悪魔なの！？', '{user}ー！ 私の努力、返しなさいよー！']],
    slip: ['talk', ['あれ？ 今のは、わざと。']],
    checkpoint: ['fun', ['{no}段、突破！', 'はい、{no}段！ 余裕！']],
    nearGoal: ['panic', ['うそ、もう頂上じゃん！ お願い、今だけは何もしないで！']],
    win: ['fun', ['やったー！！ 登りきったー！ みんな見た！？ 見たよね！？']],
    timeup: ['cry', ['時間切れ！？ もう一回！ もう一回だけやらせて！']],
  };
  LG.lines = {}; LG.lineStyles = {};
  for (const k in sets) { LG.lineStyles[k] = sets[k][0]; LG.lines[k] = sets[k][1]; }
  LG.fillLine = (line, vars) => line.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
})();
