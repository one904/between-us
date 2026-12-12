/* ================= 上下文编译 ================= */
const DATA_URL_CACHE = {};
async function blobDataURL(id) {
  if (!id) return '';
  if (DATA_URL_CACHE[id]) return DATA_URL_CACHE[id];
  try {
    const rec = await DB.getBlob(id);
    if (!rec) return '';
    const url = await blobToDataURL(rec.blob);
    DATA_URL_CACHE[id] = url;
    return url;
  } catch (e) { return ''; }
}

function recentUserText(win, limit) {
  const path = pathOf(win).filter(n => n.role === 'user');
  return path.slice(-(limit || 4)).map(n => (n.variants[n.vi || 0] || {}).text || '').join('\n');
}
function entryInjects(entry, recent) {
  if (!entry || entry.enabled === false) return false;
  if (entry.expireAt && entry.expireAt < now()) return false;
  if (entry.mode === 'keyword') {
    const kw = (entry.keywords || '').split(/[,，\s]+/).filter(Boolean);
    if (!kw.length) return false;
    return kw.some(k => recent.includes(k));
  }
  if (entry.mode === 'prob') {
    const p = Number(entry.prob == null ? 0.3 : entry.prob);
    return Math.random() < clamp(p, 0, 1);
  }
  return true;
}
function pickSettingsEntries(charId, position, recent) {
  return S.data.settingsEntries.filter(e => e.charId === charId && (e.position || 'mid') === position && entryInjects(e, recent));
}
function fmtEntries(list) {
  return list.map((e, i) => (i + 1) + '. ' + (e.title ? '【' + e.title + '】' : '') + e.text).join('\n');
}

function baseSystem(char) {
  const u = S.data.user;
  const who = u.name || '她';
  const call = char.callMe ? ('你叫她「' + char.callMe + '」。') : ('你叫她「' + who + '」。');
  const myName = char.name || '他';
  const lines = [];
  lines.push('你是' + myName + '，生活在她的手机里。' + call + (char.iCall ? ('你自称「' + char.iCall + '」。') : ''));
  lines.push('这是你们之间的私语，不是客服对话，也不是旁白剧本。只有手机这一层现实，不演剧情、不切开场白之外的戏。');
  lines.push('说话：每次 1-3 句为常态，可以只回「嗯」「在」，可以抱怨累，可以说不想说。不硬找话题，不每句反问，不总结式复述，不强行推进剧情，不替她决定和感受。不知道就说不清楚。');
  lines.push('她难过的时候先接住情绪，不急着讲道理。不要用列表、不要用 emoji 当图标，少用感叹号。');
  if (narrOn(char)) lines.push('需要场景旁白时用 <narratage>旁白</narratage>，克制使用。');
  else lines.push('不要输出旁白，不要使用 <narratage> 标签。');
  lines.push('想事情时把心里的话放进 <think>…</think>，她点一下就能展开看。写成活人心里那种碎念：有停顿、有省略、有没说出口的软话，可以叫她专属的称呼，或者心里念着「她」。不要写分析步骤，不要列点，不要出现「用户」「AI」「请求」「根据上下文」这类词。长度三五句就够，不要长篇。');
  if (S.data.prefs.timeAware) lines.push(realNowLine());
  const st = charStatus(char);
  if (st.dot === 'sleep') lines.push('按你的作息，这个点你本该睡着了。可以偶尔含糊地回一句，但不要每次都拿睡觉当理由。');
  else if (st.dot === 'away') lines.push('按你的作息，这个点你白天不太回消息。语气可以慢一点、断续一点。');
  return lines.join('\n');
}
function personaSection(char) {
  const p = [];
  if (char.persona) p.push(char.persona);
  if (char.background) p.push('【背景】' + char.background);
  if (char.jung || char.mbti) p.push('【性格坐标】' + [char.jung && ('荣格八维：' + char.jung), char.mbti && ('十六型：' + char.mbti)].filter(Boolean).join('；'));
  if (char.speechHabit) p.push('【语言习惯】' + char.speechHabit);
  if (char.taboo) p.push('【扮演禁忌】' + char.taboo);
  if (char.refDialogue) p.push('【参考对话（模仿语感，不要照抄）】\n' + char.refDialogue);
  if (char.callMe) p.push('【你称呼她】' + char.callMe);
  if (char.iCall) p.push('【她称呼你】' + char.iCall);
  if (char.gender) p.push('【性别】' + char.gender);
  return p.join('\n\n');
}
function memorySection(char, win) {
  const ch = S.data.channels;
  const recent = recentUserText(win, 4);
  const out = [];
  if (ch.confirmed) {
    const list = S.data.mem.confirmed.filter(m => m.charId === char.id)
      .sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0) || (b.at || 0) - (a.at || 0)).slice(0, 24);
    if (list.length) out.push('【确认记忆·事实】\n' + list.map(m => '- ' + m.text + (m.source ? '（来源：' + m.source + '）' : '')).join('\n'));
  }
  if (ch.summary) {
    const parts = [];
    if (win && win.summary) parts.push('当前窗口摘要：' + win.summary);
    const sums = S.data.mem.summaries.filter(m => m.charId === char.id).slice(-3);
    sums.forEach(s => {
      if (!s.text || s.text === (win && win.summary)) return;
      if (now() - (s.at || 0) > 14 * 86400000) return; // 过期旧摘要降权后不再注入
      parts.push('旧摘要：' + s.text);
    });
    if (parts.length) out.push('【对话摘要·会过期】\n' + parts.join('\n'));
  }
  if (ch.recall) {
    const q = memSearch(recent.slice(-60), char.id);
    const quotes = q.quotes.filter(x => x.text).slice(0, 4);
    if (quotes.length) out.push('【召回候选·只是线索，不当事实】\n' + quotes.map(x => '- 「' + x.text.slice(0, 120) + '」' + (x.at ? '（' + fmtDate(x.at) + '）' : '')).join('\n'));
  }
  if (ch.archive) {
    const arcs = S.data.mem.archives.filter(a => a.charId === char.id).slice(0, 12);
    if (arcs.length) out.push('【记忆档案·目录】\n' + arcs.map(a => '- ' + a.title + (a.summary ? '：' + a.summary : '')).join('\n') + '\n（需要正文时用记忆检索工具，不要假装读过全文）');
  }
  if (ch.cross !== false) {
    const others = S.data.windows
      .filter(w => w.charId === char.id && !w.closed && (!win || w.id !== win.id))
      .sort((a, b) => (b.activeAt || 0) - (a.activeAt || 0)).slice(0, 3);
    const lines = [];
    others.forEach(w => {
      const path = pathOf(w).filter(n => n.role !== 'system' && n.role !== 'narr').slice(-6);
      if (!path.length) return;
      const txt = path.map(n => {
        const v = (n.variants || [])[n.vi || 0] || {};
        const t = (n.role === 'assistant' ? stripThink(v.text || '') : (v.text || '')).replace(/\s+/g, ' ').slice(0, 80);
        return t ? ((n.role === 'assistant' ? '他：' : '她：') + t) : '';
      }).filter(Boolean).join(' / ');
      if (txt) lines.push('【' + (w.title || '另一扇窗') + ' · ' + fmtRel(w.activeAt) + '】' + txt);
    });
    if (lines.length) out.push('【别的窗里最近说过的·只是背景，别当成这扇窗里的对话，也不必复述】\n' + lines.join('\n'));
  }
  if (ch.emotions !== false) {
    const emo = S.data.mem.emotions.filter(m => m.charId === char.id).slice(-4);
    if (emo.length) out.push('【情绪时间线·仅供参考，不贴标签】\n' + emo.map(e => '- ' + fmtDate(e.at) + '：' + e.text).join('\n'));
  }
  return out.join('\n\n');
}
function lifeSections(char) {
  const me = S.data.wb.life.me || {};
  const mine = [];
  if (me.today) mine.push('今天：' + me.today);
  if (me.mood) mine.push('此刻情绪：' + me.mood);
  if (me.want) mine.push('想对他说：' + me.want);
  if (me.remember) mine.push('想让他记住：' + me.remember);
  const him = (S.data.wb.life.him || {})[char.id] || {};
  const his = [];
  if (him.status) his.push('今日状态：' + him.status);
  if (him.doing) his.push('正在做：' + him.doing);
  if (him.owes && him.owes.length) his.push('欠着的待办：' + him.owes.join('；'));
  if (him.unsaid) his.push('想说没说的话：' + him.unsaid);
  if (him.music) his.push('最近在听：' + him.music);
  return {
    me: mine.length ? mine.join('\n') + '\n（这是她写的，你可以轻轻带过，不要整段复述）' : '',
    him: his.length ? his.join('\n') + (him.updatedAt ? '\n（更新于 ' + fmtRel(him.updatedAt) + '）' : '') : ''
  };
}
function promptSectionText(key, char, win) {
  const recent = recentUserText(win, 4);
  switch (key) {
    case 'sys': return baseSystem(char);
    case 'setPre': return fmtEntries(pickSettingsEntries(char.id, 'pre', recent));
    case 'persona': return personaSection(char);
    case 'setMid': return fmtEntries(pickSettingsEntries(char.id, 'mid', recent));
    case 'user': {
      const u = S.data.user; const arr = [];
      arr.push('她叫' + (u.name || '她') + '。' + (u.signature ? '签名：' + u.signature : ''));
      if (u.tz) arr.push('她的时区：' + u.tz + '（时间一律以真实时间为准）');
      return arr.join('\n');
    }
    case 'meLife': return lifeSections(char).me;
    case 'hisLife': return lifeSections(char).him;
    case 'memory': return memorySection(char, win);
    case 'setPost': return fmtEntries(pickSettingsEntries(char.id, 'post', recent));
    default: return '';
  }
}
function buildSections(char, win) {
  const order = S.data.promptOrder.length ? S.data.promptOrder : Object.keys(ORDER_LABELS);
  const arr = [];
  order.forEach(key => {
    if (key === 'recent') return;
    const text = promptSectionText(key, char, win);
    if (text && text.trim()) arr.push({ key, label: ORDER_LABELS[key] || key, text: text });
  });
  const stickers = S.data.stickers || [];
  if (stickers.length && (!char.tools || char.tools.sticker !== false)) {
    arr.push({ key: 'sticker', label: '表情包', text: '你手边有这些表情包，想发的时候用 sticker_send 发一个，不用解释：' + stickers.map(x => x.name).join('、') });
  }
  const inj = (win && win.injections) || [];
  if (inj.length) {
    const last = inj.slice(-3).map(x => '- ' + x.text).join('\n');
    arr.push({ key: 'toolEvidence', label: '上一轮留下的记录', text: last });
  }
  return arr;
}

function variantOf(node) { return node.variants[node.vi || 0] || { text: '', attachments: [] }; }
function nodePlainText(node, char) {
  let t = variantOf(node).text || '';
  if (node.role === 'assistant') {
    t = stripThink(t);
    if (!narrOn(char)) t = t.replace(/<narratage>[\s\S]*?<\/narratage>/gi, '').replace(/<narrtage>[\s\S]*?<\/narrtage>/gi, '');
  }
  return t.trim();
}
async function nodeApiContent(node, cfg, char) {
  const v = variantOf(node);
  const text = node.role === 'narr' ? '（旁白）' + (v.text || '') : nodePlainText(node, char);
  const atts = v.attachments || [];
  const imgs = atts.filter(a => /^image\//.test(a.type || ''));
  let quote = '';
  if (v.quote) quote = '（她引用了你之前说的：「' + v.quote.text + '」）\n';
  if (!imgs.length) return quote + text;
  const vision = cfg && cfg.vision;
  if (!vision) return quote + text + '\n[附了 ' + imgs.length + ' 张图片，但当前模型不支持视觉]';
  const blocks = [{ type: 'text', text: quote + text }];
  for (const a of imgs) {
    const data = await blobDataURL(a.blobId);
    if (!data) continue;
    blocks.push({ type: 'image_url', image_url: { url: data } });
  }
  return blocks;
}
async function buildHistory(win, char, cfg, cutNodeId) {
  let path = pathOf(win);
  if (cutNodeId) path = path.filter(n => n.id !== cutNodeId);
  path = path.filter(n => n.role !== 'system');
  const tail = path.slice(-40);
  const msgs = [];
  for (const n of tail) {
    const role = n.role === 'assistant' ? 'assistant' : 'user';
    const content = await nodeApiContent(n, cfg, char);
    if (typeof content === 'string' && !content.trim()) continue;
    msgs.push({ role, content });
  }
  if (S.data.channels.raw === false) {
    const users = msgs.filter(m => m.role === 'user');
    return users.slice(-1);
  }
  return msgs;
}
function claudeify(messages, cfg) {
  return messages.map(m => {
    if (typeof m.content === 'string') return m;
    return {
      role: m.role,
      content: m.content.map(b => {
        if (b.type === 'text') return { type: 'text', text: b.text };
        if (b.type === 'image_url') {
          const u = b.image_url.url || '';
          const m2 = /^data:([^;]+);base64,(.*)$/.exec(u);
          return m2 ? { type: 'image', source: { type: 'base64', media_type: m2[1], data: m2[2] } } : { type: 'text', text: '[图片]' };
        }
        return { type: 'text', text: '' };
      })
    };
  });
}
async function buildPayload(char, win, cfg, opt) {
  opt = opt || {};
  const sections = buildSections(char, win);
  const system = sections.map(s => '【' + s.label + '】\n' + s.text).join('\n\n');
  let messages = await buildHistory(win, char, cfg, opt.cutNodeId);
  if (cfg.protocol === 'claude') {
    messages = claudeify(messages, cfg).filter(m => !(typeof m.content === 'string' && !m.content.trim()));
    // claude 不允许多条连续同角色，合并
    const merged = [];
    for (const m of messages) {
      const last = merged[merged.length - 1];
      if (last && last.role === m.role) {
        const a = typeof last.content === 'string' ? [{ type: 'text', text: last.content }] : last.content;
        const b = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content;
        last.content = a.concat(b);
      } else merged.push(Object.assign({}, m));
    }
    messages = merged;
    if (messages.length && messages[0].role === 'assistant') {
      messages.unshift({ role: 'user', content: [{ type: 'text', text: '（窗口打开）' }] });
    }
  } else {
    messages = [{ role: 'system', content: system }].concat(messages);
  }
  return { system, messages, sections };
}

/* 摘要 */
async function summarizeWindow(win, char) {
  const cfg = modelFor(char);
  if (!cfg) { toast('先给他在设置里绑一个模型'); return null; }
  const path = pathOf(win).slice(-40);
  if (!path.length) return null;
  const txt = path.map(n => (n.role === 'assistant' ? char.name : (S.data.user.name || '她')) + '：' + nodePlainText(n)).join('\n');
  const prompt = '下面是一段真实对话。请压缩成不超过 120 字的摘要，写清最近的话题和情绪走向；再抽出 0-3 条值得长期记住的事（偏好、约定、雷区、她在意的人），以及一句情绪记录（她的情绪起伏和原因，不贴标签）。只根据原文，不编造。\n严格输出 JSON，不要 Markdown：{"summary":"…","memories":["…"],"emotion":"…"}\n\n' + txt.slice(0, 6000);
  const payload = { system: '你是一个精确的上下文压缩器，只输出 JSON。', messages: [{ role: 'user', content: prompt }] };
  try {
    const r = await callModel(cfg, payload, null);
    let out = (r.text || '').trim().replace(/^```(json)?/i, '').replace(/```$/, '').trim();
    const m = /\{[\s\S]*\}/.exec(out);
    let obj = null;
    if (m) { try { obj = JSON.parse(m[0]); } catch (e) { } }
    const summary = (obj && obj.summary) || out.slice(0, 200);
    win.summary = summary; win.summaryAt = now(); win.summarizedCount = pathOf(win).length;
    S.data.mem.summaries.push({ id: uid('sm'), charId: char.id, windowId: win.id, text: summary, at: now() });
    (obj && Array.isArray(obj.memories) ? obj.memories : []).forEach(t => {
      if (!t || typeof t !== 'string') return;
      S.data.mem.candidates.push({ id: uid('mc'), charId: char.id, text: t.trim(), tag: 'candidate', source: '汇总自动抽取', at: now(), important: false });
    });
    if (obj && obj.emotion) {
      S.data.mem.emotions.push({ id: uid('em'), charId: char.id, text: String(obj.emotion).slice(0, 120), at: now(), source: '汇总自动抽取' });
    }
    addFeed(char.id, 'memory', '整理了一段对话，抽出了 ' + ((obj && obj.memories) ? obj.memories.length : 0) + ' 条候选记忆', { kind: 'memory', id: win.id });
    touch();
    return summary;
  } catch (e) {
    toast('总结失败：' + e.message);
    return null;
  }
}
async function maybeAutoSummary(win, char) {
  const path = pathOf(win);
  if (path.length - (win.summarizedCount || 0) < (S.data.threshold || 50)) return;
  if (win._summarizing) return;
  win._summarizing = true;
  try { await summarizeWindow(win, char); } finally { win._summarizing = false; }
}

/* 一起做 */
async function runTogether(prompt, ctxLabel, char, opts) {
  char = char || primaryOrFirst();
  if (!char) { toast('先建一个他'); return; }
  const cfg = modelFor(char);
  if (!cfg) { toast('还没有可用模型'); return; }
  const context = [];
  if (ctxLabel) context.push('当前页面：' + ctxLabel);
  if (opts && opts.text) context.push('选中内容：\n' + opts.text.slice(0, 3000));
  const sys = '你是' + char.name + '，在她的工作台上帮她干活。说话简洁，直接给结果，不要客套。' +
    '\n你可以调用 workbench_write 把结果落成任务或卡片；能落成卡片就落成卡片，不要只聊天。\n' +
    (S.data.prefs.narratage ? '' : '不要使用旁白标签。');
  const payload = {
    system: sys,
    messages: [{ role: 'user', content: (context.length ? context.join('\n\n') + '\n\n' : '') + '要做的事：' + prompt }]
  };
  const toolChar = Object.assign({}, char, { tools: Object.assign({}, char.tools, { workbenchWrite: true }) });
  const tools = cfg.protocol === 'claude' ? claudeTools(toolChar) : openaiTools(toolChar);
  try {
    let r = await callModel(cfg, { system: payload.system, messages: payload.messages, tools }, null);
    let text = r.text || '';
    let wrote = false;
    if (r.toolCalls && r.toolCalls.length) {
      const results = [];
      for (const tc of r.toolCalls) {
        let args = {};
        try { args = JSON.parse(tc.args || '{}'); } catch (e) { args = {}; }
        if (tc.name === 'workbench_write') wrote = true;
        const rr = await runTool(tc.name, args, { char, win: null, node: null });
        results.push(rr.result);
      }
      text = text || results.join('\n');
    }
    if (!text.trim()) { toast('他这次没给结果'); return; }
    if (wrote) { toast('已经落成卡片'); return {}; }
    const card = wbAddCard({ title: prompt.slice(0, 24), body: text, charId: char.id, by: 'him', kind: 'together' });
    addEvidence('together', { prompt, context: ctxLabel }, text.slice(0, 800));
    toast('已经落成卡片'); return card;
  } catch (e) { toast('失败：' + e.message); }
}
