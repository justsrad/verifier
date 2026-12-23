// Zero-dependency server (Node 18+). Run: node server.js
const http = require('http'), fs = require('fs'), path = require('path');
const E = process.env;
const SYS = `You are a rigorous fact-checker. Given a QUESTION and an ANSWER from another AI, evaluate the answer's correctness. Reply ONLY with JSON: {"verdict":"agree"|"partial"|"disagree","confidence":0-100,"summary":"1-2 sentences","issues":["specific errors or omissions"],"corrected":"short corrected answer if needed, else empty"}`;
const user = (q, a) => `QUESTION:\n${q}\n\nANSWER:\n${a}`;
const post = async (url, headers, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || JSON.stringify(j).slice(0, 200)); return j;
};
const oai = (url, key, model) => async (q, a, msgs) => (await post(url, { authorization: 'Bearer ' + key },
  { model, messages: msgs || [{ role: 'system', content: SYS }, { role: 'user', content: user(q, a) }] })).choices[0].message.content;
let K = {};
const PROVIDERS = {
  Claude: { key: 'ANTHROPIC_API_KEY', run: async (q, a) => (await post('https://api.anthropic.com/v1/messages',
    { 'x-api-key': K.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    { model: E.CLAUDE_MODEL || 'claude-sonnet-4-5', max_tokens: 1000, system: SYS, messages: [{ role: 'user', content: user(q, a) }] })).content[0].text },
  Gemini: { key: 'GEMINI_API_KEY', run: async (q, a) => (await post(`https://generativelanguage.googleapis.com/v1beta/models/${E.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent`,
    { 'x-goog-api-key': K.GEMINI_API_KEY },
    { systemInstruction: { parts: [{ text: SYS }] }, contents: [{ parts: [{ text: user(q, a) }] }] })).candidates[0].content.parts[0].text },
  Vibe: { key: 'MISTRAL_API_KEY', run: (q, a) => oai('https://api.mistral.ai/v1/chat/completions', K.MISTRAL_API_KEY, E.MISTRAL_MODEL || 'mistral-large-latest')(q, a) },
  Grok: { key: 'XAI_API_KEY', run: (q, a) => oai('https://api.x.ai/v1/chat/completions', K.XAI_API_KEY, E.GROK_MODEL || 'grok-4')(q, a) },
};
const parse = t => { try { return JSON.parse(t.match(/\{[\s\S]*\}/)[0]); } catch { return { verdict: 'partial', confidence: 0, summary: t.slice(0, 300), issues: [], corrected: '' }; } };
const mock = n => ({ verdict: 'agree', confidence: 80, summary: `Demo mode: set the API key for ${n} to get real verification.`, issues: [], corrected: '' });

http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/ask') {
    let b = ''; for await (const c of req) b += c;
    const { question, keys = {} } = JSON.parse(b);
    res.setHeader('content-type', 'application/json');
    if (!keys.OPENAI_API_KEY) return res.end(JSON.stringify({ error: 'Add your OpenAI API key first.' }));
    try {
      const answer = await oai('https://api.openai.com/v1/chat/completions', keys.OPENAI_API_KEY, E.OPENAI_MODEL || 'gpt-4o')(null, null, [{ role: 'user', content: question }]);
      return res.end(JSON.stringify({ answer }));
    } catch (e) { return res.end(JSON.stringify({ error: e.message })); }
  }
  if (req.method === 'POST' && req.url === '/api/verify') {
    let b = ''; for await (const c of req) b += c;
    const { question, answer, keys = {} } = JSON.parse(b);
    K = keys;
    const out = await Promise.all(Object.entries(PROVIDERS).map(async ([name, p]) => {
      const t0 = Date.now();
      if (!keys[p.key]) return { name, demo: true, ...mock(name), ms: 0 };
      try { return { name, ...parse(await p.run(question, answer)), ms: Date.now() - t0 }; }
      catch (e) { return { name, error: e.message, ms: Date.now() - t0 }; }
    }));
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(out));
  }
  const f = path.join(__dirname, 'public', req.url === '/' ? 'index.html' : path.normalize(req.url).replace(/^(\.\.[\/\\])+/, ''));
  fs.readFile(f, (e, d) => e ? (res.writeHead(404), res.end('Not found')) : (res.setHeader('cache-control', 'no-store'), res.setHeader('content-type', f.endsWith('.html') ? 'text/html' : 'text/plain'), res.end(d)));
}).listen(E.PORT || 3000, () => console.log('http://localhost:' + (E.PORT || 3000)));
