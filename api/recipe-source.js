// YouTube 動画の題と概要欄を返す（Cookly の「共有から登録」「URL から取り込む」用）。
//
// 引き先は YouTube Data API v3 の videos.list（公式の窓口。1回 1 ユニット、
// 1日 10,000 ユニットまで無料。超えても請求は来ず、その日は 403 になるだけ）。
// 動画のページを読みに行くこと（スクレイピング）はしない。規約が認めていない。
//
// ⚠️ API キーは Vercel の環境変数 YOUTUBE_API_KEY。HTML やアプリには入れない。
// ⚠️ 受け取った URL へは取りに行かない。動画 ID だけ抜き出して Google の
//    決まった窓口に問い合わせる（任意の URL を叩ける中継にしない）。
// ⚠️ TikTok の oEmbed は 2026-12 時点で説明文（title）を返さなくなっていたので扱わない。

const YT_ID = /^https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/;

module.exports = async (req, res) => {
  // アプリ（Android）からの fetch には Origin が付かないので CORS の影響は受けない。
  // ブラウザからは本番の画面だけに許す
  res.setHeader('Access-Control-Allow-Origin', 'https://totonoi-one.vercel.app');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).end();

  const url = String((req.query && req.query.url) || '').slice(0, 500);
  const m = url.match(YT_ID);
  if (!m) return res.status(400).json({ error: 'unsupported' });

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({ error: 'no_key' });

  const api = 'https://www.googleapis.com/youtube/v3/videos'
    + '?part=snippet&fields=items(snippet(title,description,channelTitle))'
    + '&id=' + m[1] + '&key=' + encodeURIComponent(key);

  try {
    const r = await fetch(api, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return res.status(502).json({ error: 'youtube_' + r.status });
    const json = await r.json();
    const s = json.items && json.items[0] && json.items[0].snippet;
    if (!s) return res.status(404).json({ error: 'not_found' });
    // 同じ動画は1日 CDN に覚えさせて、無料枠を減らさない
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=86400');
    return res.status(200).json({
      title: s.title || '',
      description: s.description || '',
      channel: s.channelTitle || '',
    });
  } catch (e) {
    return res.status(504).json({ error: 'timeout' });
  }
};
