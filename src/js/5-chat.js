/* ================= 私语 ================= */
S.session = Vue.reactive({ quote: null, tempModel: {}, streaming: {} });
S.debug = Vue.reactive({ charId: '', winId: '', sections: [], system: '', messages: [], model: '', at: 0 });

function cfgForWin(win, char) {
  const tid = S.session.tempModel[win.id];
  if (tid) { const m = S.data.models.find(x => x.id === tid); if (m) return m; }
  return modelFor(char);
}
function evById(id) { return S.data.evidence.find(e => e.id === id) || null; }

function newNode(win, parent, role, text, extra) {
  extra = extra || {};
  const node = {
    id: uid('n'), windowId: win.id, parentId: parent ? parent.id : null,
    parentVariantId: parent ? ((parent.variants[parent.vi || 0] || {}).id || '') : '',
    role, at: now(), vi: 0, evidence: [],
    variants: [{
      id: uid('v'), text: text || '', at: now(),
      quote: extra.quote || null, attachments: extra.attachments || [],
      sticker: extra.sticker || null, voice: extra.voice || null
    }]
  };
  S.data.nodes[node.id] = node;
  win.leafId = node.id; win.activeAt = now(); win.unread = 0;
  touch();
  return S.data.nodes[node.id];
}
function delSingleNode(nodeId) {
  const node = S.data.nodes[nodeId];
  if (!node) return;
  const win = windowOf(node.windowId);
  const parent = node.parentId ? S.data.nodes[node.parentId] : null;
  const pv = parent ? ((parent.variants[parent.vi || 0] || {}).id || '') : '';
  const kids = nodeChildrenByWin(node.windowId, node.id);
  kids.forEach(k => { k.parentId = parent ? parent.id : null; k.parentVariantId = pv; });
  delete S.data.nodes[nodeId];
  if (win && (win.leafId === nodeId || !S.data.nodes[win.leafId])) {
    if (kids.length) win.leafId = deepestLeaf(kids[kids.length - 1]).id;
    else win.leafId = parent ? parent.id : '';
  }
  touch();
}
function delNodeTree(nodeId) {
  const stack = [nodeId]; const ids = [];
  while (stack.length) {
    const id = stack.pop(); ids.push(id);
    nodeChildrenByWin(S.data.nodes[id] && S.data.nodes[id].windowId, id).forEach(c => stack.push(c.id));
  }
  ids.forEach(id => { delete S.data.nodes[id]; });
  return ids;
}
function nodeChildrenByWin(winId, parentId) {
  return Object.values(S.data.nodes).filter(n => n.windowId === winId && n.parentId === parentId);
}
function deepestLeaf(node) {
  let cur = node, guard = 0;
  while (guard++ < 300) {
    const kids = nodeChildrenByWin(cur.windowId, cur.id);
    if (!kids.length) break;
    const next = kids[kids.length - 1];
    cur = next;
  }
  return cur;
}
function switchVariant(node, dir) {
  const win = windowOf(node.windowId); if (!win) return;
  const n = node.variants.length; if (n < 2) return;
  node.vi = ((node.vi || 0) + dir + n) % n;
  const vid = (node.variants[node.vi] || {}).id;
  const kids = nodeChildrenByWin(win.id, node.id).filter(k => k.parentVariantId === vid);
  win.leafId = kids.length ? deepestLeaf(kids[kids.length - 1]).id : node.id;
  touch();
}
function textOfNode(n) { const v = n.variants[n.vi || 0]; return v ? v.text || '' : ''; }
function setTextNode(n, text) {
  const v = n.variants[n.vi || 0]; if (!v) return;
  v.text = text;
}

function cancelPending(win) {
  if (win._timer) { clearTimeout(win._timer); win._timer = null; }
  if (win._ctrl) { try { win._ctrl.abort(); } catch (e) { } win._ctrl = null; }
  delete S.typingAt[win.id];
}
function scheduleReply(win, opt) {
  opt = opt || {};
  const char = charById(win.charId);
  if (!char) return;
  cancelPending(win);
  S.typingAt[win.id] = now();
  const prefs = S.data.prefs;
  const delay = opt.fast ? 600 : Math.round(rand(Math.max(1, prefs.delayMin) * 1000, Math.max(prefs.delayMin + 1, prefs.delayMax) * 1000));
  win._timer = setTimeout(() => {
    win._timer = null;
    performReply(win, opt);
  }, delay);
}

async function performReply(win, opt) {
  opt = opt || {};
  const char = charById(win.charId); if (!char) return;
  const cfg = cfgForWin(win, char);
  if (!cfg) {
    S.typingAt[win.id] && delete S.typingAt[win.id];
    const last = lastNodeOfWindow(win);
    const n = newNode(win, last, 'system', '还没有能用的模型。去「设置 · 模型服务」里加一套，再回到这里。');
    touch(); return;
  }
  if (!opt.ignoreSleep && isAsleep(char) && !opt.regen) {
    const recent = (now() - (win.lastSleepAt || 0)) < 12 * 3600 * 1000;
    if (!recent) {
      delete S.typingAt[win.id];
      win.lastSleepAt = now();
      const last = lastNodeOfWindow(win);
      newNode(win, last, 'assistant', '睡着了，明天回你。');
      touch(); return;
    }
  }
  const last = lastNodeOfWindow(win);
  const node = newNode(win, last, 'assistant', '');
  node.streaming = true;
  S.session.streaming[win.id] = true;
  await streamInto(node, win, char, cfg, { cutNodeId: node.id });
}

async function streamInto(node, win, char, cfg, opt) {
  opt = opt || {};
  const ctrl = new AbortController();
  win._ctrl = ctrl;
  S.typingAt[win.id] = now();
  node.streaming = true; S.session.streaming[win.id] = true;
  let committed = false;
  try {
    let payload = await buildPayload(char, win, cfg, { cutNodeId: opt.cutNodeId });
    S.debug.charId = char.id; S.debug.winId = win.id; S.debug.sections = payload.sections;
    S.debug.system = payload.system; S.debug.messages = payload.messages; S.debug.model = cfg.name || cfg.model; S.debug.at = now();
    if (win.injections && win.injections.length) { /* 已在 sections 中，清空 */ }
    let messages = payload.messages;
    const tools = cfg.protocol === 'claude' ? claudeTools(char) : openaiTools(char);
    let full = '';
    let think = '';
    let body = '';
    let lastPaint = 0;
    const compose = () => think ? ('<think>' + think.trim() + '</think>\n' + body) : body;
    const paint = (force) => {
      const t = now();
      if (force || t - lastPaint > 60) { lastPaint = t; setTextNode(node, full); }
    };
    const onDelta = (txt, delta, reas) => {
      if (reas != null) think = reas;
      if (txt) body = txt;
      full = compose();
      paint();
    };
    const r1 = await callModel(cfg, { system: payload.system, messages, tools }, onDelta, ctrl.signal);
    body = r1.text || body;
    if (r1.reasoning) think = r1.reasoning;
    full = compose();
    paint(true);
    let calls = r1.toolCalls || [];
    let rounds = 0;
    while (calls.length && rounds < 2) {
      rounds++;
      const results = [];
      for (const tc of calls) {
        let args = {};
        try { args = JSON.parse(tc.args || '{}'); } catch (e) { args = { _参数没解析出来: String(tc.args || '').slice(0, 300) }; }
        const rr = await runTool(tc.name, args, { char, win, node });
        results.push({ id: tc.id || uid('call'), name: tc.name, result: rr.result });
      }
      let nextMsgs;
      if (cfg.protocol === 'claude') {
        nextMsgs = messages.concat([
          { role: 'assistant', content: [{ type: 'text', text: full || '（执行工具）' }].concat(calls.map((c, i) => ({ type: 'tool_use', id: results[i].id, name: c.name, input: (() => { try { return JSON.parse(c.args || '{}'); } catch (e) { return {}; } })() }))) },
          { role: 'user', content: results.map(r => ({ type: 'tool_result', tool_use_id: r.id, content: r.result })) }
        ]);
      } else {
        nextMsgs = messages.concat([
          {
            role: 'assistant', content: full || null,
            tool_calls: calls.map((c, i) => ({ id: results[i].id, type: 'function', function: { name: c.name, arguments: c.args || '{}' } }))
          },
          ...results.map(r => ({ role: 'tool', tool_call_id: r.id, content: r.result }))
        ]);
      }
      const base = full;
      const r2 = await callModel(cfg, { system: payload.system, messages: nextMsgs, tools }, (txt) => { full = base ? base + '\n\n' + txt : txt; paint(); }, ctrl.signal);
      full = (base ? base + '\n\n' : '') + (r2.text || '');
      paint(true);
      calls = r2.toolCalls || [];
      messages = nextMsgs;
    }
    if (!full.trim()) throw new Error('模型没有返回内容');
    setTextNode(node, full);
    committed = true;
    node.streaming = false;
    touch();
    if (node.pendingVoice) {
      const pv = node.pendingVoice;
      delete node.pendingVoice;
      newNode(win, node, 'assistant', '［语音］' + pv.text, { voice: pv });
    }
    if (node.pendingSticker) {
      const st = (S.data.stickers || []).find(x => x.id === node.pendingSticker);
      delete node.pendingSticker;
      if (st) newNode(win, node, 'assistant', '［表情包：' + st.name + '］', { sticker: stickerRef(st) });
    }
    if (S.data.voice && S.data.voice.auto) {
      setTimeout(() => { try { speak(stripThink(full), node.id); } catch (e) { } }, 220);
    }
    const lastChatFeed = S.data.feed.find(f => f.type === 'chat' && f.charId === char.id);
    if (!lastChatFeed || now() - lastChatFeed.at > 2 * 3600 * 1000) {
      const preview = stripThink(full).replace(/\s+/g, ' ').slice(0, 48);
      addFeed(char.id, 'chat', '他说：' + preview, { kind: 'chat', id: win.id });
      touch();
    }
    const himLife = S.data.wb.life.him[char.id] || {};
    if (typeof updateHisLife === 'function' && (!himLife.updatedAt || now() - himLife.updatedAt > 6 * 3600 * 1000) && !char._autoLifeAt) {
      char._autoLifeAt = now();
      setTimeout(() => { try { updateHisLife(char); } catch (e) { } }, 5000);
    }
    if (win.injections && win.injections.length) { win.injections = []; touch(); }
    setTimeout(() => maybeAutoSummary(win, char), 1200);
  } catch (e) {
    node.streaming = false;
    if (e && (e.name === 'AbortError' || /aborted/i.test(e.message || ''))) {
      const stillThere = !!S.data.nodes[node.id];
      if (stillThere && !fullSafe(node) && !nodeChildrenByWin(win.id, node.id).length) {
        const parent = S.data.nodes[node.parentId];
        delete S.data.nodes[node.id];
        if (win.leafId === node.id) win.leafId = parent ? parent.id : '';
      }
    } else {
      if (!fullSafe(node)) {
        const last = S.data.nodes[node.parentId];
        node.role = 'system';
        setTextNode(node, '消息没发出去：' + (e.message || '网络错误') + '。可以在设置里检查接口地址、密钥和跨域。');
        touch();
        toast('回复失败');
      } else {
        toast('回复中断：' + (e.message || ''));
      }
    }
  } finally {
    if (win._ctrl === ctrl) {
      win._ctrl = null;
      delete S.typingAt[win.id];
      delete S.session.streaming[win.id];
    } else if (!win._ctrl && !S.typingAt[win.id]) {
      delete S.session.streaming[win.id];
    }
    node.streaming = false;
    saveSoon();
  }
  function fullSafe(n) { const v = n.variants[n.vi || 0]; return v && (v.text || '').trim().length > 0; }
}

async function regenNode(node, win) {
  const char = charById(win.charId); if (!char) return;
  const cfg = cfgForWin(win, char);
  if (!cfg) { toast('还没有可用模型'); return; }
  cancelPending(win);
  const oldVi = node.vi || 0;
  node.variants.push({ id: uid('v'), text: '', at: now(), quote: null, attachments: [] });
  node.vi = node.variants.length - 1;
  win.leafId = node.id;
  touch();
  await streamInto(node, win, char, cfg, { cutNodeId: node.id });
  if (!(node.variants[node.vi].text || '').trim() && node.role === 'assistant') {
    node.variants.splice(node.vi, 1);
    node.vi = Math.min(oldVi, node.variants.length - 1);
    toast('重说失败，已回到上一版');
  }
}

function pushUserNode(win, text, extra) {
  // 如果上一条是空的 assistant（还在等），先把它收掉，消息挂到它的父节点上
  const last = lastNodeOfWindow(win);
  let parent = last;
  if (last && last.role === 'assistant' && !(textOfNode(last) || '').trim() && !nodeChildrenByWin(win.id, last.id).length) {
    parent = S.data.nodes[last.parentId] || null;
    win.leafId = parent ? parent.id : '';
    delete S.data.nodes[last.id];
  }
  cancelPending(win);
  const n = newNode(win, parent, extra && extra.role || 'user', text, extra);
  return n;
}
function stickerRef(st) { return { name: st.name, kind: st.kind, blobId: st.blobId || '', url: st.url || '' }; }
function sendStickerMsg(win, st) {
  if (!win || !st) return;
  const last = lastNodeOfWindow(win);
  newNode(win, last, 'user', '［表情包：' + st.name + '］', { sticker: stickerRef(st) });
  touch();
  if (S.data.prefs.autoReply) scheduleReply(win);
}
function sendChat(win, text, opts) {
  opts = opts || {};
  const hasAtt = opts.attachments && opts.attachments.length;
  if (!(text || '').trim() && !hasAtt) return;
  pushUserNode(win, text || '', {
    role: opts.role || 'user',
    quote: opts.quote || null,
    attachments: opts.attachments || []
  });
  S.session.quote = null;
  if (opts.reply !== false && S.data.prefs.autoReply) scheduleReply(win);
}

/* ---------- 提示词调试 ---------- */
const PageDebug = {
  computed: {
    D() { return S.debug; },
    char() { return charById(this.D.charId); }
  },
  methods: {
    fmtMsg(m) {
      if (typeof m.content === 'string') return m.content;
      if (Array.isArray(m.content)) return m.content.map(b => b.type === 'text' ? b.text : '[图片 ' + (b.image_url && b.image_url.url ? 'data' : '') + ']').join('\n');
      return '';
    },
    copyAll() {
      const text = this.D.sections.map(s => '【' + s.label + '】\n' + s.text).join('\n\n') + '\n\n—— 最近上下文 ——\n' + this.D.messages.map(m => '[' + m.role + '] ' + this.fmtMsg(m)).join('\n\n');
      navigator.clipboard.writeText(text).then(() => toast('已复制整份提示词')).catch(() => toast('复制失败'));
    }
  },
  template: `<div class="page">
    <c-page-head title="提示词调试" :sub="D.model ? ('上次请求 · ' + D.model) : '还没有发过请求'">
      <template #actions><button class="btn small" @click="copyAll">复制全文</button></template>
    </c-page-head>
    <div class="page-body">
      <div v-if="!D.sections.length" class="empty">发一次消息后，这里会显示真实送出去的提示词。</div>
      <template v-else>
        <div class="notice" style="margin-bottom:12px"><c-icon name="info" :size="15" style="margin-top:2px"/><span>下面的顺序就是实际拼接顺序，改「设定集」或记忆开关会立刻反映在这里。</span></div>
        <div v-for="(s,i) in D.sections" :key="s.key+i" class="debug-sec">
          <div class="dh"><span>{{i+1}} · {{s.label}}</span><span>{{s.text.length}} 字</span></div>
          <div class="dt selectable">{{s.text}}</div>
        </div>
        <div class="sect-title"><c-bow :size="13"/><span>最近上下文</span><span class="sub">{{D.messages.length}} 条消息</span></div>
        <div v-for="(m,i) in D.messages" :key="i" class="debug-sec">
          <div class="dh"><span>{{m.role}}</span><span>{{fmtMsg(m).length}} 字</span></div>
          <div class="dt selectable">{{fmtMsg(m)}}</div>
        </div>
      </template>
    </div>
  </div>`
};

/* ---------- 私语列表 ---------- */
const PageChatList = {
  data() { return { pressTimer: null, pressed: null, held: false }; },
  computed: {
    list() {
      const joined = joinedChars();
      return joined.slice().sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0) || (charLastAt(b.id) || 0) - (charLastAt(a.id) || 0));
    },
    none() { return false; }
  },
  methods: {
    fmtRel, fmtClock, charStatus, charLastMsg, charLastAt, nav, openSheet, touch,
    openChar(char) {
      if (this.held) { this.held = false; return; }
      const ws = windowsOf(char.id).filter(w => !w.closed);
      if (ws.length) { nav('chat', { charId: char.id, winId: ws[0].id }); return; }
      const closed = windowsOf(char.id);
      if (closed.length) { closed[0].closed = false; touch(); nav('chat', { charId: char.id, winId: closed[0].id }); return; }
      const w = createWindow(char, '第一扇窗'); nav('chat', { charId: char.id, winId: w.id });
    },
    addChar() { openSheet('addChar', {}); },
    down(e, char) {
      this.pressed = char.id; this.moved = false; this.held = false;
      this.pressTimer = setTimeout(() => {
        if (!this.moved) { this.held = true; openSheet('charChatMenu', { charId: char.id }); }
      }, 520);
    },
    move() { this.moved = true; clearTimeout(this.pressTimer); },
    up(char) {
      clearTimeout(this.pressTimer);
      if (this.moved) { this.moved = false; return; }
    }
  },
  template: `<div class="page">
    <c-page-head title="私语" :sub="'只有手机这一层现实'">
      <template #actions>
        <button class="icon-btn round" @click="addChar" aria-label="加入角色"><c-icon name="plus" :size="18"/></button>
      </template>
    </c-page-head>
    <div class="page-body">
      <div v-if="!list.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="bunny" :size="36" :sw="1.2"/></div>
        <div>还没有人住进来。</div>
        <div class="hint" style="margin-top:6px">先去「他」里建一个角色，再回到这里点右上角 + 加入。<br>加人不用通讯号，也不输邀请码。</div>
        <button class="btn small" style="margin-top:12px" @click="nav('chars')">去「他」</button>
      </div>
      <div v-else class="list">
        <div v-for="c in list" :key="c.id" class="chat-row" :class="{primary:c.primary}"
          @pointerdown="down($event,c)" @pointermove="move" @pointerup="up(c)" @click="openChar(c)">
          <div class="meta">
            <c-avatar :id="c.avatarId" :name="c.name" :size="44"/>
            <span class="t">{{charLastAt(c.id) ? fmtClock(charLastAt(c.id)) : ''}}</span>
          </div>
          <div class="body">
            <div class="line1">
              <span class="name ellipsis">{{c.name}}</span>
              <span v-if="c.primary" class="primary-mark">主伴侣</span>
              <span class="tiny" style="margin-left:auto;flex:none">
                <span class="online-dot" :class="charStatus(c).dot"></span>
              </span>
            </div>
            <div class="last">{{charLastMsg(c.id) || '还没有说话'}}</div>
          </div>
        </div>
      </div>
      <div style="height:14px"></div>
      <div class="hint center">轻点进入，长按可新开窗口</div>
    </div>
  </div>`
};

/* ---------- 聊天室 ---------- */
const ChatMsg = {
  props: { node: Object, char: Object, win: Object },
  data() { return { openThink: !S.data.prefs.thinkCollapsed, pressTimer: null, moved: false, playingVoice: false }; },
  computed: {
    user() { return S.data.user; },
    prefs() { return S.data.prefs; },
    speaking() { return S.tts.playing === this.node.id; },
    v() { return this.node.variants[this.node.vi || 0] || { text: '', attachments: [] }; },
    me() { return this.node.role === 'user'; },
    rich() {
      const segs = parseRich(this.v.text || '');
      const out = [];
      segs.forEach(s => {
        if (s.type === 'text') {
          splitBubbles(s.text).forEach(t => out.push({ type: 'text', text: t }));
        } else if (s.type === 'narr') {
          if (narrOn(this.char)) out.push({ type: 'narr', text: s.text });
        } else out.push(s);
      });
      return out;
    },
    evidenceList() { return (this.node.evidence || []).map(evById).filter(Boolean); },
    atts() { return this.v.attachments || []; },
    hasVariants() { return this.node.variants.length > 1; },
    viLabel() { return (this.node.vi || 0) + 1; }
  },
  methods: {
    fmtClock, imgOf, fmtRel, openSheet, switchVariant, viewImage, textOfNode, nodePlainText,
    stSrc(st) { return st && (st.kind === 'url' ? st.url : imgOf(st.blobId)); },
    openSticker(st) { const src = this.stSrc(st); if (src) S.viewer = src; },
    openFile(a) { if (a && a.blobId) openSheet('attachView', { blobId: a.blobId, name: a.name, type: a.type }); },
    playV() {
      const v = this.v.voice; if (!v) return;
      playVoiceBlob(v.blobId, (on) => { this.playingVoice = on; });
    },
    speak, stopSpeak, voiceReady,
    speakIt() {
      if (S.tts.playing === this.node.id) { stopSpeak(); return; }
      const t = stripThink(this.v.text || '');
      if (!t.trim()) return;
      speak(t, this.node.id);
    },
    isImg(a) { return /^image\//.test(a.type || ''); },
    thoughtsOpen() { return !S.data.prefs.thinkCollapsed; },
    evOpen(ev) { return ev._open; },
    toggleEv(ev) { ev._open = !ev._open; },
    inject(ev) {
      const win = windowOf(this.node.windowId); if (!win) return;
      ev.injected = true;
      win.injections = (win.injections || []).concat([{ text: '工具 ' + ev.name + ' 的结果：' + String(ev.result).slice(0, 1200), at: now() }]);
      touch(); toast('会带进下一轮');
    },
    down(e) {
      this.moved = false;
      clearTimeout(this.pressTimer);
      this.pressTimer = setTimeout(() => {
        if (!this.moved) openSheet('msgMenu', { nodeId: this.node.id, winId: this.node.windowId });
      }, 520);
    },
    move() { this.moved = true; clearTimeout(this.pressTimer); },
    up() { clearTimeout(this.pressTimer); },
    menu() { openSheet('msgMenu', { nodeId: this.node.id, winId: this.node.windowId }); },
    copy() {
      navigator.clipboard.writeText(this.v.text || '').then(() => toast('已复制')).catch(() => toast('复制失败'));
    }
  },
  template: `<div v-if="node.role==='system'" class="msg" style="justify-content:center">
    <div class="narr" style="max-width:100%">{{v.text}}</div>
  </div>
  <div v-else-if="node.role==='narr'" class="msg" style="justify-content:center">
    <div class="narr">{{v.text}}</div>
  </div>
  <div v-else class="msg" :class="{me:me}" @pointerdown="down" @pointermove="move" @pointerup="up">
    <div class="col-av">
      <c-avatar v-if="me" :id="user.avatarId" :name="user.name" :size="32"/>
      <c-avatar v-else :id="char.avatarId" :name="char.name" :size="32"/>
      <span class="t">{{fmtClock(node.at)}}</span>
    </div>
    <div class="content">
      <div v-if="v.quote" class="quote-block">引用：{{v.quote.text}}</div>
      <div class="bubble-group">
        <template v-if="v.voice">
          <button class="voice-bubble" :class="{'on':playingVoice}" @click.stop="playV">
            <c-icon name="speaker" :size="14"/>
            <span class="vb-wave"><i v-for="n in 9" :key="n" :style="'height:' + (5 + (n * 7 % 13)) + 'px'"></i></span>
            <span class="vb-dur">{{v.voice.dur || 0}}″</span>
          </button>
        </template>
        <template v-else-if="v.sticker">
          <img class="sticker-img" :src="stSrc(v.sticker)" alt="" @click="openSticker(v.sticker)">
        </template>
        <template v-else>
        <template v-for="(seg,i) in rich" :key="i">
          <div v-if="seg.type==='text'" class="bubble" @pointerdown.stop="down" @pointermove="move" @pointerup="up">{{seg.text}}</div>
          <div v-else-if="seg.type==='narr'" class="narr">{{seg.text}}</div>
          <div v-else class="think">
            <div class="th-head" @click.stop="openThink=!openThink" style="user-select:none">
              <c-icon name="branch" :size="13"/><span>思维链</span>
              <span style="margin-left:auto;font-size:10px">{{openThink ? '收起' : '展开'}}</span>
              <c-icon name="chevD" :size="12" :style="openThink ? 'transform:rotate(180deg)' : ''"/>
            </div>
            <div v-if="openThink" class="th-body">{{seg.text}}</div>
          </div>
        </template>
        </template>
        <div v-if="atts.length" class="row wrap" style="gap:6px;margin-top:4px">
          <template v-for="a in atts" :key="a.blobId">
            <img v-if="isImg(a)" :src="imgOf(a.blobId)" @click="viewImage(a.blobId)" alt=""
              style="max-width:170px;border-radius:12px;border:1px solid var(--line)">
            <span v-else class="chip" @click.stop="openFile(a)" style="cursor:pointer"><c-icon name="file" :size="12"/>{{a.name}}</span>
          </template>
        </div>
      </div>
      <div v-if="!me && v.text && !v.sticker && !v.voice" class="row" style="gap:6px;margin:5px 0 0 2px">
        <button class="icon-btn ghost" style="width:26px;height:26px" @click.stop="speakIt"
          :aria-label="speaking ? '停下' : '念给我听'" :title="speaking ? '停下' : '念给我听'">
          <c-icon name="speaker" :size="14"/>
        </button>
        <span v-if="speaking" class="tiny muted">念着…</span>
      </div>
      <div v-for="ev in evidenceList" :key="ev.id" class="evidence">
        <div class="ev-head" @click="toggleEv(ev)">
          <c-icon name="tool" :size="13"/><span class="nm">{{ev.name}}</span>
          <span style="margin-left:auto" class="tiny">{{ev.ms}}ms · {{ev.injected ? '已带进下一轮' : '证据'}}</span>
          <c-icon name="chevD" :size="13" :style="ev._open ? 'transform:rotate(180deg)' : ''"/>
        </div>
        <template v-if="ev._open">
          <div class="ev-body">
            <div class="kv">参数：{{JSON.stringify(ev.args)}}</div>
            <div class="kv">结果：{{String(ev.result).slice(0,700)}}</div>
          </div>
          <div class="ev-foot">
            <span>{{fmtRel(ev.at)}}</span>
            <button class="btn small ghost" v-if="!ev.injected" @click="inject(ev)">带进下一轮</button>
          </div>
        </template>
      </div>
      <div class="row" style="gap:4px;align-items:center" v-if="hasVariants || node.streaming">
        <div class="variants" v-if="hasVariants">
          <button @click="switchVariant(node,-1)" aria-label="上一版"><c-icon name="back" :size="12"/></button>
          <span>{{viLabel}}/{{node.variants.length}}</span>
          <button @click="switchVariant(node,1)" aria-label="下一版"><c-icon name="chevR" :size="12"/></button>
        </div>
        <span v-if="node.streaming" class="tiny muted">正在写</span>
        <button class="icon-btn ghost" style="width:22px;height:22px" @click="menu" aria-label="更多"><c-icon name="more" :size="14"/></button>
      </div>
    </div>
  </div>`
};

const PageChat = {
  components: { ChatMsg },
  data() {
    return {
      winId: '', charId: '', draft: '', drawer: false, narrMode: false,
      pendingAtts: [], pressTab: null, tabTimer: null, tabHeld: false
    };
  },
  computed: {
    char() { return charById(this.charId); },
    win() { return windowOf(this.winId); },
    windows() { return this.char ? windowsOf(this.char.id).filter(w => !w.closed) : []; },
    allWindows() { return this.char ? windowsOf(this.char.id) : []; },
    path() { return this.win ? pathOf(this.win) : []; },
    typing() { return this.win ? !!S.typingAt[this.win.id] : false; },
    status() { return charStatus(this.char); },
    canReply() {
      const w = this.win;
      if (!w || S.typingAt[w.id]) return false;
      const p = pathOf(w);
      const last = p[p.length - 1];
      return !!last && last.role !== 'assistant';
    },
    quote() { return S.session.quote; },
    tempModelName() {
      const id = S.session.tempModel[this.winId]; const m = S.data.models.find(x => x.id === id);
      return m ? m.name : '';
    },
    roomStyle() {
      const c = this.char; if (!c) return '';
      const room = c.room || {};
      let s = '';
      const font = room.font || (S.data.dress && S.data.dress.font);
      if (font) s += 'font-family:' + (fontCss(font) || 'inherit') + ';';
      const bgId = (room.bgId && imgOf(room.bgId)) ? room.bgId : (S.data.dress && S.data.dress.chatBgId);
      if (bgId && imgOf(bgId)) s += 'background-image:url(' + imgOf(bgId) + ');background-size:cover;background-position:center;';
      return s;
    },
    roomCss() {
      const c = this.char; if (!c) return '';
      const room = c.room || {};
      const g = S.data.dress || {};
      let css = (g.chatCss || '') + '\n' + (room.css || '');
      if (g.bubbleCss) css += '\n#chat-' + c.id + ' .bubble{' + g.bubbleCss + '}';
      if (room.bubbleCss) css += '\n#chat-' + c.id + ' .bubble{' + room.bubbleCss + '}';
      return css.trim() ? '<style>' + css + '</style>' : '';
    },
    lastCharAt() { return this.char ? charLastAt(this.char.id) : 0; },
    prefs() { return S.data.prefs; },
    bubbleClass() { return 'bub-' + (S.data.prefs.bubble || 'lace'); },
    chatStyle() { return '--chat-fs:' + (S.data.prefs.fontSize || 15) + 'px;'; }
  },
  watch: {
    typing(v) { if (v) this.scrollBottom(); },
    'path.length'() { this.$nextTick(this.scrollBottom); }
  },
  mounted() {
    this.init();
    this.$nextTick(this.scrollBottom);
    window.addEventListener('resize', this.onResize);
    this._scrollObserver = setInterval(() => { if (this.typing) this.scrollBottom(); }, 700);
    this._proactiveTimer = setTimeout(this.maybeProactive, 12000);

  },
  beforeUnmount() {
    window.removeEventListener('resize', this.onResize);
    clearInterval(this._scrollObserver);
    clearTimeout(this.tabTimer);
    clearTimeout(this._proactiveTimer);
    clearTimeout(this._chatHint);
  },
  methods: {
    pad2, fmtRel, fmtClock, charById, windowsOf, openSheet, nav, goBack, imgOf, viewImage, charStatus, textOfNode,
    init() {
      const p = S.route.params || {};
      this.charId = p.charId || '';
      this.winId = p.winId || '';
      if (!this.char) { goBack(); return; }
      if (!this.win || this.win.charId !== this.char.id) {
        const ws = windowsOf(this.char.id).filter(w => !w.closed);
        if (ws.length) this.winId = ws[0].id;
        else { const w = createWindow(this.char, '第一扇窗'); this.winId = w.id; }
      }
      this.win.activeAt = now(); this.win.unread = 0;
      this.$nextTick(this.scrollBottom);
    },
    onResize() { this.scrollBottom(); },
    stageEl() { return this.$refs.stage; },
    scrollBottom() { const el = this.stageEl(); if (el) el.scrollTop = el.scrollHeight; },
    openTab(w) {
      if (this.tabHeld) { this.tabHeld = false; return; }
      if (w.id === this.winId) return;
      this.winId = w.id; S.route = { name: 'chat', params: { charId: this.charId, winId: w.id } };
      this.init();
    },
    tabDown(e, w) {
      clearTimeout(this.tabTimer); this.tabHeld = false;
      this.tabTimer = setTimeout(() => { this.tabHeld = true; openSheet('windowMenu', { winId: w.id, charId: this.charId }); }, 520);
    },
    tabCancel() { clearTimeout(this.tabTimer); },
    newWindow() { openSheet('newWindow', { charId: this.charId }); },
    openWindows() { openSheet('windowList', { charId: this.charId, winId: this.winId }); },
    openFavs() { openSheet('favList', {}); },
    more() { openSheet('chatMore', { winId: this.winId, charId: this.charId }); },
    toggleDrawer() { this.drawer = !this.drawer; },
    openStickers() { openSheet('stickerPick', { winId: this.winId }); },
    openFiles() { openSheet('filePick', { winId: this.winId }); },
    openVoiceSend() { openSheet('voiceSend', { winId: this.winId, charId: this.charId }); },
    askReply() {
      const w = this.win;
      if (!w) return;
      if (S.typingAt[w.id]) { toast('他正在写…'); return; }
      const p = pathOf(w);
      const last = p[p.length - 1];
      if (!last) return;
      if (last.role === 'assistant') { toast('最后一句是他说的'); return; }
      scheduleReply(w);
    },
    shot() { exportChatImage(this.win, this.char); },
    async attach() {
      const f = await pickFile('image/*,text/*,application/pdf,.doc,.docx,.md,.json');
      if (!f) return;
      const id = await putBlob(f, 'chat-att');
      if (!id) return;
      this.pendingAtts.push({ blobId: id, name: f.name, type: f.type || '' });
    },
    removeAtt(i) { this.pendingAtts.splice(i, 1); },
    clearQuote() { S.session.quote = null; },
    async send() {
      if (!this.win) return;
      const text = this.draft;
      const atts = this.pendingAtts.slice();
      if (!text.trim() && !atts.length) return;
      const quote = S.session.quote;
      const role = this.narrMode ? 'narr' : 'user';
      this.draft = ''; this.pendingAtts = []; this.narrMode = false; this.drawer = false;
      sendChat(this.win, text.trim(), { role, attachments: atts, quote });
      this.$nextTick(this.scrollBottom);
    },
    onInput(e) {
      const el = e.target; el.style.height = 'auto'; el.style.height = Math.min(120, el.scrollHeight) + 'px';
    },
    openModelPick() { openSheet('pickModel', { winId: this.winId, charId: this.charId }); },
    openDebug() { nav('debug', { charId: this.charId, winId: this.winId }); },
    toggleTime() { S.data.prefs.timeAware = !S.data.prefs.timeAware; touch(); toast(S.data.prefs.timeAware ? '已开启时间感知' : '已关闭时间感知'); },
    openRoom() { openSheet('roomCfg', { charId: this.charId }); },
    quoteHint() { toast('长按任意气泡，就能引用或重说'); },
    backToList() { goBack(); },
    maybeProactive() {
      const win = this.win, char = this.char;
      if (!win || !char || !(char.room && char.room.proactive)) return;
      if (!modelFor(char)) return;
      if (S.typingAt[win.id]) return;
      const path = pathOf(win);
      if (path.length < 2) return;
      const last = path[path.length - 1];
      if (!last || last.role !== 'assistant') return;
      if (now() - last.at < 3 * 3600 * 1000) return;
      if (win._proactiveAt && now() - win._proactiveAt < 6 * 3600 * 1000) return;
      if (S.data.windows.some(w => w.id !== win.id && S.typingAt[w.id])) return;
      win._proactiveAt = now();
      win.injections = (win.injections || []).concat([{ text: '（这扇窗安静了很久。你可以主动发一条很短的消息，像真的想起她那样；不要问她“在吗”，不要解释自己是 AI。）', at: now() }]);
      scheduleReply(win, { fast: true });
    }
  },
  template: `<div class="chat" :id="'chat-'+charId">
    <div v-html="roomCss"></div>
    <div class="chat-head">
      <div class="top">
        <button class="head-back" @click="backToList" aria-label="返回"><c-icon name="back" :size="21"/></button>
        <button class="icon-btn" style="width:36px;height:36px;padding:0" @click="openSheet('avatarQuick',{})" aria-label="更换头像">
          <c-avatar :id="char && char.avatarId" :name="char && char.name" :size="34"/>
        </button>
        <div class="who">
          <div class="eyebrow">private correspondence</div>
          <span class="n">{{char ? char.name : ''}}</span>
          <span class="s">
            <template v-if="typing">对方正在输入...</template>
            <template v-else><span class="online-dot" :class="status.dot"></span> {{status.label}}</template>
            <span v-if="tempModelName" style="margin-left:5px">· {{tempModelName}}</span>
          </span>
        </div>
        <div style="margin-left:auto;display:flex;align-items:center;gap:2px">
          <button class="icon-btn ghost" @click="openDebug" aria-label="提示词"><c-icon name="editBox" :size="17"/></button>
          <button class="icon-btn ghost" @click="more" aria-label="更多"><c-icon name="more" :size="18"/></button>
        </div>
      </div>
      <div class="chat-tabs">
        <button class="chat-tab on" @click="openWindows" :title="'切换窗口（' + allWindows.length + '）'">
          <span class="ellipsis" style="max-width:150px">{{win ? win.title : '…'}}</span>
          <c-icon name="chevD" :size="12"/>
        </button>
        <button class="chat-tab add" @click="openWindows" aria-label="所有窗口" :title="'所有窗口（' + allWindows.length + '）'">
          <c-icon name="layers" :size="14"/><span v-if="allWindows.length>1" class="tiny" style="margin-left:2px">{{allWindows.length}}</span>
        </button>
        <button class="chat-tab add" @click="newWindow" aria-label="新窗口"><c-icon name="plus" :size="14"/></button>
      </div>
    </div>
    <div class="chat-stage" ref="stage" :style="roomStyle">
      <div v-if="!path.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="bunny" :size="34" :sw="1.2"/></div>
        <div>这扇窗还空着。</div>
        <div class="hint" style="margin-top:5px">说句话，或者先长按某个气泡看看能做什么。</div>
      </div>
      <chat-msg v-for="n in path" :key="n.id" :node="n" :char="char" :win="win"/>
      <div v-if="typing" class="msg">
        <div class="col-av"><c-avatar :id="char && char.avatarId" :name="char && char.name" :size="32"/><span class="t"></span></div>
        <div class="typing"><i></i><i></i><i></i></div>
      </div>
    </div>
    <div class="composer">
      <div class="drawer fade-in" v-if="drawer">
        <button class="di" @click="narrMode=!narrMode;drawer=false">
          <c-icon name="chat" :size="16"/><span>旁白输入</span><span class="tiny muted" style="margin-left:auto">{{narrMode?'开':'关'}}</span>
        </button>
        <button class="di" @click="toggleTime">
          <c-icon name="clock" :size="16"/><span>时间感知</span>
          <span class="switch" :class="{on:prefs.timeAware}" style="margin-left:auto;transform:scale(.75)"></span>
        </button>
        <button class="di" @click="quoteHint();drawer=false"><c-icon name="quote" :size="16"/><span>引用一段话</span></button>
        <button class="di" @click="attach();drawer=false"><c-icon name="clip" :size="16"/><span>附件</span></button>
        <button class="di" @click="openFiles();drawer=false"><c-icon name="file" :size="16"/><span>工作区文件</span></button>
        <button class="di" @click="openModelPick();drawer=false"><c-icon name="layers" :size="16"/><span>临时换模型</span></button>
        <button class="di" @click="openRoom();drawer=false"><c-icon name="palette" :size="16"/><span>房间设置</span></button>
        <button class="di" @click="openDebug();drawer=false"><c-icon name="editBox" :size="16"/><span>提示词调试</span></button>
        <button class="di" @click="openVoiceSend();drawer=false"><c-icon name="speaker" :size="16"/><span>发条语音</span></button>
        <button class="di" @click="openFavs();drawer=false"><c-icon name="star" :size="16"/><span>收藏</span></button>
        <button class="di" @click="shot();drawer=false"><c-icon name="camera" :size="16"/><span>导出长图</span></button>
      </div>
      <div class="tools">
        <button class="icon-btn" style="width:30px;height:30px" @click="toggleDrawer" aria-label="更多输入选项"><c-icon name="plus" :size="18"/></button>
        <button v-if="!narrMode" class="icon-btn ghost" style="width:30px;height:30px" @click="attach" aria-label="附件"><c-icon name="clip" :size="17"/></button>
        <button v-if="!narrMode" class="icon-btn ghost" style="width:30px;height:30px" @click="openStickers" aria-label="表情包"><c-icon name="star" :size="17"/></button>
        <span v-else class="chip on" style="margin-left:2px">旁白模式</span>
        <button v-if="quote" class="chip on" @click="clearQuote" style="margin-left:2px">引用中 <c-icon name="close" :size="10"/></button>
        <span style="margin-left:auto;display:flex;align-items:center;gap:6px">
          <button v-if="canReply" class="ask-heart" @click="askReply" aria-label="让他回" title="让他回">
            <c-icon name="heart" :size="15" :sw="1.6"/>
          </button>
          <span class="tiny muted">{{charStatus(char).label}}</span>
        </span>
      </div>
      <div v-if="quote" class="quote-bar">
        <c-icon name="quote" :size="13"/><span class="grow ellipsis">{{quote.text}}</span>
        <button @click="clearQuote" aria-label="取消引用"><c-icon name="close" :size="12"/></button>
      </div>
      <div v-if="pendingAtts.length" class="row wrap" style="margin-bottom:6px;gap:6px">
        <span v-for="(a,i) in pendingAtts" :key="a.blobId" class="chip">{{a.name}}
          <button @click="removeAtt(i)" aria-label="移除"><c-icon name="close" :size="10"/></button></span>
      </div>
      <div class="input-row">
        <textarea v-model="draft" rows="1" :placeholder="narrMode ? '写一段旁白…' : '跟他说点什么…'" @input="onInput"></textarea>
        <button class="send" :disabled="!draft.trim() && !pendingAtts.length" @click="send" aria-label="发送"><c-icon name="send" :size="18"/></button>
      </div>
    </div>
  </div>`
};

/* ---------- 聊天相关弹层 ---------- */
defineSheet('addChar', {
  computed: {
    chars() { return S.data.chars; },
    isJoined() { return (c) => joinedChars().some(j => j.id === c.id); }
  },
  methods: {
    closeSheet, nav, avatarChar, charStatus,
    join(c) {
      if (this.isJoined(c)) { toast('已经加入过了'); return; }
      const w = createWindow(c, '第一扇窗');
      if (!c.primary && !mainChar()) { c.primary = true; }
      const greet = (c.greeting || '').trim() || '嗯，在。';
      newNode(w, null, 'assistant', greet);
      addFeed(c.id, 'chat', '他发了第一句话：' + greet.slice(0, 40), { kind: 'chat', id: w.id });
      touch(); closeSheet();
      nav('chat', { charId: c.id, winId: w.id });
    },
    createNew() { closeSheet(); nav('charEdit', { id: '' }); }
  },
  template: `<div>
    <c-sheet-head title="加进来" sub="点一下就加入"></c-sheet-head>
    <div class="sh-body">
      <div v-if="!chars.length" class="empty" style="padding:24px 0">还没有角色。先建一个他。</div>
      <div v-for="c in chars" :key="c.id" class="list-item" @click="join(c)" style="cursor:pointer">
        <c-avatar :id="c.avatarId" :name="c.name" :size="40"/>
        <div class="grow" style="min-width:0">
          <div class="row" style="gap:6px"><span style="font-size:14px">{{c.name}}</span>
            <span v-if="c.primary" class="tag">主伴侣</span></div>
          <div class="tiny muted ellipsis">{{c.persona ? c.persona.slice(0,40) : '还没有写人设'}}</div>
        </div>
        <span v-if="isJoined(c)" class="chip">已加入</span>
        <c-icon v-else name="plus" :size="16" style="color:var(--sub)"/>
      </div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="createNew"><c-icon name="plus" :size="14"/>新建他</button></div>
  </div>`
});

defineSheet('charChatMenu', {
  props: { data: Object },
  computed: {
    c() { return charById(this.data.charId); },
    closedWins() { return windowsOf(this.data.charId).filter(w => w.closed); }
  },
  methods: {
    closeSheet, nav, toast, daysTogether, touch,
    reopen(w) { w.closed = false; touch(); closeSheet(); nav('chat', { charId: w.charId, winId: w.id }); },
    newWin() { const w = createWindow(this.c, '新窗口 ' + (windowsOf(this.c.id).length + 1)); touch(); closeSheet(); nav('chat', { charId: this.c.id, winId: w.id }); },
    latest() {
      const ws = windowsOf(this.c.id).filter(w => !w.closed); closeSheet();
      if (ws.length) nav('chat', { charId: this.c.id, winId: ws[0].id });
    },
    setMain() { S.data.chars.forEach(x => x.primary = false); this.c.primary = true; touch(); closeSheet(); toast('换成了主伴侣'); }
  },
  template: `<div>
    <c-sheet-head :title="c ? c.name : ''"></c-sheet-head>
    <div class="sh-body">
      <div class="col gap6">
        <button class="btn block" @click="newWin">新开一个窗口</button>
        <button class="btn block" @click="latest">打开最近的窗口</button>
        <button class="btn block" v-if="!c.primary" @click="setMain">设为主伴侣</button>
      </div>
      <template v-if="closedWins.length">
        <div class="sect-title" style="margin:14px 0 6px"><c-bow :size="12"/><span>收起中的窗口</span></div>
        <div v-for="w in closedWins" :key="w.id" class="list-item" @click="reopen(w)" style="cursor:pointer">
          <div class="grow"><div style="font-size:13px">{{w.title}}</div><div class="tiny muted">记忆还在</div></div>
          <c-icon name="chevR" :size="14" class="muted"/>
        </div>
      </template>
      <div class="hint" style="margin-top:10px">窗口之间上下文互相独立；他的设定、记忆、工作台是共用的。</div>
    </div>
  </div>`
});

defineSheet('newWindow', {
  props: { data: Object },
  data() { return { title: '' }; },
  computed: { c() { return charById(this.data.charId); } },
  methods: {
    closeSheet, nav, touch,
    create() {
      const w = createWindow(this.c, this.title.trim() || ('窗口 ' + (windowsOf(this.c.id).length + 1)));
      touch(); closeSheet(); nav('chat', { charId: this.c.id, winId: w.id });
    }
  },
  template: `<div>
    <c-sheet-head title="新窗口" sub="话题 / 时段 / 场景"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">窗口名字</span><input class="inp" v-model="title" placeholder="比如：今晚的雨"></div>
      <div class="hint">关掉窗口不会删记忆，只是把它收起来。每个窗口的最近上下文和滚动摘要各自独立。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="create">开窗</button></div>
  </div>`
});

defineSheet('windowMenu', {
  props: { data: Object },
  data() { return { title: '' }; },
  computed: { w() { return windowOf(this.data.winId); } },
  methods: {
    closeSheet, touch, toast, nav, goBack,
    initTitle() { },
    saveTitle() { if (this.w) { this.w.title = this.title.trim() || this.w.title; touch(); } },
    pin() { if (this.w) { this.w.pinned = !this.w.pinned; touch(); closeSheet(); toast(this.w.pinned ? '已置顶' : '取消置顶'); } },
    closeWin() {
      if (!this.w) return;
      this.w.closed = true; this.w.pinned = false; touch();
      const left = windowsOf(this.w.charId).filter(x => !x.closed);
      closeSheet();
      if (left.length) replaceNav('chat', { charId: this.w.charId, winId: left[0].id });
      else goBack();
      toast('窗口已收起，记忆还在');
    }
  },
  mounted() { if (this.w) this.title = this.w.title; },
  template: `<div>
    <c-sheet-head title="窗口"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">重命名</span><input class="inp" v-model="title" @change="saveTitle"></div>
      <div class="col gap6">
        <button class="btn block" @click="pin">{{w && w.pinned ? '取消置顶' : '置顶这个窗口'}}</button>
        <button class="btn block" @click="closeWin">收起窗口（不删记忆）</button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="saveTitle();closeSheet()">好</button></div>
  </div>`
});

defineSheet('chatMore', {
  props: { data: Object },
  computed: { w() { return windowOf(this.data.winId); }, c() { return charById(this.data.charId); } },
  methods: {
    closeSheet, nav, toast, touch, openSheet, summarizeWindow,
    rename() { openSheet('windowMenu', { winId: this.data.winId, charId: this.data.charId }); },
    newWin() { openSheet('newWindow', { charId: this.data.charId }); },
    memory() { closeSheet(); nav('memory', { charId: this.data.charId }); },
    debug() { closeSheet(); nav('debug', { charId: this.data.charId, winId: this.data.winId }); },
    async summarize() { closeSheet(); toast('正在总结…'); const r = await summarizeWindow(this.w, this.c); if (r) toast('已总结，摘要进记忆'); },
    room() { openSheet('roomCfg', { charId: this.data.charId }); },
    charPage() { closeSheet(); nav('charEdit', { id: this.data.charId }); }
  },
  template: `<div>
    <c-sheet-head title="这扇窗" :sub="w ? w.title : ''"></c-sheet-head>
    <div class="sh-body">
      <div class="col gap6">
        <button class="btn block" @click="newWin">新开窗口</button>
        <button class="btn block" @click="rename">重命名 / 置顶 / 收起</button>
        <button class="btn block" @click="summarize">一键总结这扇窗</button>
        <button class="btn block" @click="memory">看记忆</button>
        <button class="btn block" @click="room">房间设置</button>
        <button class="btn block" @click="debug">提示词调试</button>
        <button class="btn block" @click="charPage">他</button>
      </div>
    </div>
  </div>`
});

defineSheet('msgMenu', {
  props: { data: Object },
  computed: {
    node() { return S.data.nodes[this.data.nodeId]; },
    win() { return windowOf(this.data.winId); },
    isAssistant() { return this.node && this.node.role === 'assistant'; }
  },
  methods: {
    closeSheet, openSheet, touch, toast, regenNode, textOfNode, saveVoice,
    quote() {
      S.session.quote = { nodeId: this.node.id, text: textOfNode(this.node).slice(0, 120) };
      closeSheet(); toast('已经引用，去输入框');
    },
    copy() { navigator.clipboard.writeText(textOfNode(this.node)).then(() => { toast('已复制'); closeSheet(); }).catch(() => toast('复制失败')); },
    edit() { openSheet('msgEdit', { nodeId: this.data.nodeId, winId: this.data.winId }); },
    async delOne() {
      const ok = await askConfirm({ title: '只删这一条？', text: '后面的消息会接回上一句，不会跟着消失。', ok: '删这条', danger: true });
      if (!ok) return;
      delSingleNode(this.data.nodeId);
      closeSheet(); toast('已经删掉这一条');
    },
    async del() {
      const ok = await askConfirm({ title: '删这条和它后面所有？', text: '它后面的回复会一起删掉，聊天记录不可撤销。', ok: '全删', danger: true });
      if (!ok) return;
      const win = this.win, node = this.node;
      if (!win || !node) return;
      cancelPending(win);
      const wasLeafOnBranch = !!win.leafId;
      delNodeTree(node.id);
      const parent = S.data.nodes[node.parentId];
      win.leafId = parent ? deepestLeaf(parent).id : '';
      touch(); closeSheet(); toast('已经删掉');
    },
    fav() {
      const n = this.node;
      if (!n) return;
      if ((S.data.favs || []).some(x => x.nodeId === n.id)) { toast('已经收过了'); closeSheet(); return; }
      const v = n.variants[n.vi || 0] || {};
      const win = this.win;
      const text = v.voice ? (v.voice.text || '') : stripThink(v.text || '');
      S.data.favs.unshift({
        id: uid('fv'), charId: win ? win.charId : '', winId: n.windowId, nodeId: n.id,
        at: now(), title: win ? win.title : '', kind: v.voice ? 'voice' : 'text',
        text: text.slice(0, 400), voice: v.voice || null, role: n.role
      });
      touch(); closeSheet(); toast('收进收藏了');
    },
    keepVoice() {
      const t = stripThink(textOfNode(this.node) || '');
      closeSheet();
      if (!t.trim()) { toast('这条没有文字'); return; }
      saveVoice(t, this.win ? this.win.charId : '');
    },
    async again() {
      closeSheet();
      const win = this.win, node = this.node;
      if (!win || !node) return;
      toast('重新生成…');
      await regenNode(node, win);
    }
  },
  template: `<div v-if="node">
    <c-sheet-head title="这条消息"></c-sheet-head>
    <div class="sh-body">
      <div class="quote-block" style="margin-bottom:12px;max-height:120px;overflow:auto">{{textOfNode(node)}}</div>
      <div class="col gap6">
        <button class="btn block" @click="quote">引用</button>
        <button class="btn block" @click="copy">复制</button>
        <button class="btn block" @click="edit">编辑</button>
        <button class="btn block" v-if="isAssistant" @click="again">重说 / 重新生成</button>
        <button class="btn block" v-if="isAssistant" @click="keepVoice">存成语音</button>
        <button class="btn block" @click="fav">收藏这条</button>
        <button class="btn block" @click="delOne" style="color:var(--bad)">只删这一条</button>
        <button class="btn block" @click="del" style="color:var(--bad)">删这条和后面的</button>
      </div>
    </div>
  </div>`
});

defineSheet('msgEdit', {
  props: { data: Object },
  data() { return { text: '' }; },
  computed: {
    node() { return S.data.nodes[this.data.nodeId]; },
    win() { return windowOf(this.data.winId); }
  },
  mounted() { if (this.node) this.text = textOfNode(this.node); },
  methods: {
    closeSheet, touch, toast,
    save() {
      const n = this.node, win = this.win;
      if (!n || !win) return;
      const t = this.text;
      if (!t.trim()) { toast('不能空着'); return; }
      if (n.role === 'assistant') {
        setTextNode(n, t); touch(); closeSheet();
      } else {
        n.variants.push({ id: uid('v'), text: t, at: now(), quote: null, attachments: [] });
        n.vi = n.variants.length - 1;
        win.leafId = n.id;
        touch(); closeSheet();
        scheduleReply(win);
      }
    }
  },
  template: `<div>
    <c-sheet-head title="编辑" :sub="node && node.role==='assistant' ? '只改这一版' : '会保留旧分支'"></c-sheet-head>
    <div class="sh-body"><textarea class="ta" v-model="text" style="min-height:150px"></textarea></div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('pickModel', {
  props: { data: Object },
  computed: {
    models() { return S.data.models; },
    cur() { return S.session.tempModel[this.data.winId] || ''; }
  },
  methods: {
    closeSheet, touch, toast,
    set(id) { S.session.tempModel[this.data.winId] = id; touch(); closeSheet(); toast('这扇窗临时用这个'); },
    reset() { delete S.session.tempModel[this.data.winId]; touch(); closeSheet(); }
  },
  template: `<div>
    <c-sheet-head title="临时换模型" sub="只影响当前窗口"></c-sheet-head>
    <div class="sh-body">
      <div v-if="!models.length" class="empty">还没有保存的模型配置。</div>
      <div v-for="m in models" :key="m.id" class="list-item" @click="set(m.id)" style="cursor:pointer">
        <div class="grow"><div style="font-size:13.5px">{{m.name}}</div><div class="tiny muted">{{m.model}} · {{m.protocol}}</div></div>
        <span v-if="cur===m.id" class="chip on">用着</span>
      </div>
      <button class="btn block" style="margin-top:10px" @click="reset">回到角色绑定 / 全局默认</button>
    </div>
  </div>`
});

defineSheet('roomCfg', {
  props: { data: Object },
  computed: {
    c() { return charById(this.data.charId); },
    room() { return (this.c && this.c.room) || {}; }
  },
  methods: {
    closeSheet, touch, toast, imgOf,
    set(f, v) { if (!this.c.room) this.c.room = {}; this.c.room[f] = v; touch(); },
    async bg() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'room-bg');
      if (id) { this.c.room.bgId = id; touch(); }
    },
    clearBg() { this.c.room.bgId = ''; touch(); }
  },
  template: `<div v-if="c">
    <c-sheet-head :title="'房间 · ' + c.name"></c-sheet-head>
    <div class="sh-body">
      <span class="label">聊天背景</span>
      <div class="row" style="margin-bottom:14px">
        <div style="width:64px;height:44px;border-radius:8px;border:1px solid var(--line);background:var(--pink);overflow:hidden">
          <img v-if="room.bgId && imgOf(room.bgId)" :src="imgOf(room.bgId)" style="width:100%;height:100%;object-fit:cover" alt="">
        </div>
        <button class="btn small" @click="bg">换图</button>
        <button class="btn small ghost" v-if="room.bgId" @click="clearBg">清掉</button>
      </div>
      <span class="label">气泡 CSS（只在这个房间，优先级高于房间 CSS）</span>
      <textarea class="ta" :value="room.bubbleCss" @input="set('bubbleCss', $event.target.value)"
        placeholder="例如：border-radius:20px; background:#FDF3F7;"></textarea>
      <span class="label" style="margin-top:12px">聊天室 CSS（整页，可写完整选择器）</span>
      <textarea class="ta" :value="room.css" @input="set('css', $event.target.value)"
        placeholder="例如：#chat-xxx .chat-stage { background:#FBF7FA; }"></textarea>
      <div class="row" style="margin-top:12px">
        <span class="grow" style="font-size:13px">显示旁白</span>
        <c-switch :model-value="!!room.narratage" @update:model-value="set('narratage', $event)"></c-switch>
      </div>
      <div class="row" style="margin-top:8px">
        <span class="grow" style="font-size:13px">允许他主动发消息</span>
        <c-switch :model-value="!!room.proactive" @update:model-value="set('proactive', $event)"></c-switch>
      </div>
      <div class="hint" style="margin-top:10px">旁白的全局开关在「设置 · 聊天偏好」，这里只管这个角色。</div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">好了</button></div>
  </div>`
});

/* ---------- 对话长图 ---------- */
function canvasWrap(ctx, text, maxW) {
  const lines = [];
  String(text).replace(/\r/g, '').split('\n').forEach(para => {
    if (!para.trim()) { lines.push(''); return; }
    let line = '';
    for (const ch of para) {
      const t = line + ch;
      if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = ch; }
      else line = t;
    }
    if (line) lines.push(line);
  });
  return lines.length ? lines : [''];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function exportChatImage(win, char) {
  if (!win) { toast('先打开一扇窗'); return; }
  const path = pathOf(win);
  if (!path.length) { toast('这扇窗里还没有话'); return; }
  const W = 760, PAD = 34, GAP = 16, LH = 37, FS = 25;
  const FONT = '"Noto Serif CJK SC","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = FS + 'px ' + FONT;
  const MAXB = W - PAD * 2 - 70;

  const rows = [];
  path.forEach(n => {
    const v = (n.variants && n.variants[n.vi || 0]) || {};
    let txt = n.role === 'assistant' ? stripThink(v.text || '') : (v.text || '');
    txt = String(txt).trim();
    const atts = (v.attachments || []).length;
    if (!txt && !atts && n.role !== 'narr' && n.role !== 'system') return;
    const lines = canvasWrap(meas, txt || '［图片］', MAXB - 34);
    rows.push({ role: n.role, lines, at: n.at, h: lines.length * LH + 26 });
  });
  if (!rows.length) { toast('这里没有能导出的文字'); return; }

  const headH = 132, footH = 64;
  const H = headH + rows.reduce((s, r) => s + r.h + GAP, 0) + footH;
  const cv = document.createElement('canvas');
  const k = 2;
  cv.width = W * k; cv.height = H * k;
  const ctx = cv.getContext('2d');
  ctx.scale(k, k);
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#FBFAFB';
  ctx.fillRect(0, 0, W, H);

  const cname = (char && char.name) || '他';
  ctx.fillStyle = '#403A3E';
  ctx.font = '30px "Noto Serif CJK SC","Songti SC",serif';
  ctx.fillText(cname, PAD, 34);
  ctx.font = '12px ' + FONT;
  ctx.fillStyle = '#8A8487';
  const first = rows[0] && rows[0].at;
  ctx.fillText((win.title || '私语') + (first ? ' · ' + fmtDate(first) : ''), PAD, 78);
  ctx.strokeStyle = '#E8E0E4';
  ctx.beginPath(); ctx.moveTo(PAD, 108); ctx.lineTo(W - PAD, 108); ctx.stroke();

  let y = headH;
  rows.forEach(r => {
    const isMe = r.role === 'user';
    const isNarr = r.role === 'narr' || r.role === 'system';
    ctx.font = FS + 'px ' + FONT;
    const tw = Math.max.apply(null, r.lines.map(l => ctx.measureText(l).width));
    if (isNarr) {
      ctx.fillStyle = '#8A8487';
      ctx.font = (FS - 2) + 'px ' + FONT;
      r.lines.forEach((l, i) => {
        const lw = ctx.measureText(l).width;
        ctx.fillText(l, (W - lw) / 2, y + 10 + i * LH);
      });
      y += r.h + GAP;
      return;
    }
    const bw = Math.min(MAXB, tw + 34);
    const bx = isMe ? (W - PAD - 40 - bw) : (PAD + 40);
    // 头像
    ctx.fillStyle = isMe ? '#EAD9E1' : '#2C333D';
    ctx.beginPath(); ctx.arc(isMe ? (W - PAD - 16) : (PAD + 16), y + 17, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isMe ? '#8A6C78' : '#EDEFF3';
    ctx.font = '13px ' + FONT;
    const ini = (isMe ? (S.data.user.name || '我') : cname).slice(0, 1);
    const iw = ctx.measureText(ini).width;
    ctx.fillText(ini, (isMe ? (W - PAD - 16) : (PAD + 16)) - iw / 2, y + 9);
    // 气泡
    ctx.fillStyle = isMe ? '#2B2B31' : '#FFFFFF';
    roundRect(ctx, bx, y, bw, r.h, 16);
    ctx.fill();
    if (!isMe) { ctx.strokeStyle = '#EFE4E8'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.fillStyle = isMe ? '#FFFFFF' : '#3A3438';
    ctx.font = FS + 'px ' + FONT;
    r.lines.forEach((l, i) => ctx.fillText(l, bx + 17, y + 13 + i * LH));
    y += r.h + GAP;
  });

  ctx.fillStyle = '#B0AFB1';
  ctx.font = '11px ' + FONT;
  ctx.fillText('我们之间的爱 · entre nous', PAD, H - 40);

  cv.toBlob(blob => {
    if (!blob) { toast('长图没生成出来'); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '我们之间的爱-' + (win.title || '私语') + '-' + fmtDate(now()) + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('长图存好了');
  }, 'image/png');
}

/* ---------- 表情包 ---------- */
defineSheet('stickerPick', {
  props: { data: Object },
  computed: { list() { return S.data.stickers || []; } },
  methods: {
    closeSheet, openSheet, toast, imgOf,
    send(st) {
      const w = windowOf(this.data.winId);
      if (!w) { toast('先打开一扇窗'); return; }
      sendStickerMsg(w, st);
      closeSheet();
    },
    manage() { openSheet('stickerEdit', {}); }
  },
  template: `<div>
    <c-sheet-head title="表情包"></c-sheet-head>
    <div class="sh-body">
      <div v-if="!list.length" class="empty">
        <div>还没有表情包。</div>
        <div class="hint">可以加手机里的图片，也可以贴图床链接。</div>
      </div>
      <div class="sticker-grid">
        <button v-for="st in list" :key="st.id" class="sticker-cell" @click="send(st)" :aria-label="st.name">
          <img :src="st.kind==='url' ? st.url : imgOf(st.blobId)" :alt="st.name">
          <span>{{st.name}}</span>
        </button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">关掉</button><button class="btn primary grow" @click="manage">管理</button></div>
  </div>`
});

defineSheet('stickerEdit', {
  props: { data: Object },
  computed: { list() { return S.data.stickers || []; } },
  methods: {
    closeSheet, openSheet, toast, touch, askConfirm, imgOf,
    async addLocal() {
      const f = await pickFile('image/*');
      if (!f) return;
      const id = await putBlob(f, 'sticker');
      if (!id) return;
      let name = String(f.name || '表情').replace(/\.[a-z0-9]+$/i, '').slice(0, 10) || '表情';
      const base = name; let n = 1;
      while ((S.data.stickers || []).some(x => x.name === name)) name = base + (++n);
      S.data.stickers.push({ id: uid('st'), name, kind: 'blob', blobId: id, at: now() });
      touch(); toast('加好了');
    },
    async del(st) {
      const ok = await askConfirm({ title: '删掉这个表情包？', text: st.name, ok: '删掉', danger: true });
      if (!ok) return;
      S.data.stickers = S.data.stickers.filter(x => x.id !== st.id);
      touch(); toast('删掉了');
    }
  },
  template: `<div>
    <c-sheet-head title="表情包库"></c-sheet-head>
    <div class="sh-body">
      <div class="row" style="gap:8px;margin-bottom:12px">
        <button class="btn small grow" @click="addLocal"><c-icon name="image" :size="13"/>本地图片</button>
        <button class="btn small grow" @click="openSheet('stickerAdd', {})"><c-icon name="link" :size="13"/>单条链接</button>
        <button class="btn small grow" @click="openSheet('stickerBatch', {})"><c-icon name="layers" :size="13"/>批量</button>
      </div>
      <div v-if="!list.length" class="empty"><div>库还是空的。</div><div class="hint">表情包只是图，不会上传到任何服务器。</div></div>
      <div class="sticker-grid">
        <div v-for="st in list" :key="st.id" class="sticker-cell">
          <img :src="st.kind==='url' ? st.url : imgOf(st.blobId)" :alt="st.name">
          <span>{{st.name}}</span>
          <button class="st-del" @click="del(st)" aria-label="删除"><c-icon name="close" :size="11"/></button>
        </div>
      </div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">收好</button></div>
  </div>`
});

defineSheet('stickerAdd', {
  props: { data: Object },
  data() { return { name: '', url: '' }; },
  methods: {
    closeSheet, touch, toast,
    save() {
      const name = this.name.trim();
      const url = this.url.trim();
      if (!name) { toast('给它起个名'); return; }
      if (!/^https?:\/\//i.test(url)) { toast('链接要以 http 开头'); return; }
      if (S.data.stickers.some(x => x.name === name)) { toast('名字重复了'); return; }
      S.data.stickers.push({ id: uid('st'), name, kind: 'url', url, at: now() });
      touch(); closeSheet(); toast('加好了');
    }
  },
  template: `<div>
    <c-sheet-head title="加一个表情"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">名字</span><input class="inp" v-model="name" placeholder="比如：得意"></div>
      <div class="field"><span class="label">图片链接</span><input class="inp" v-model="url" placeholder="https://图床/path/xx.png"></div>
      <div class="hint">名字是给他看的；他发的时候按名字认。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">加进去</button></div>
  </div>`
});

/* ---------- 工作区文件 ---------- */
defineSheet('filePick', {
  props: { data: Object },
  computed: {
    files() { return (S.data.wb.files || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)); },
    win() { return windowOf(this.data.winId); }
  },
  methods: {
    closeSheet, toast, fmtRel, bytes,
    pick(f) {
      const w = this.win;
      if (!w) { toast('先打开一扇窗'); return; }
      if (w._pendingFiles) { } // 占位
      this.send(f);
    },
    send(f) {
      const w = this.win;
      if (!w) return;
      pushUserNode(w, '［文件：' + f.name + '］', { attachments: [{ blobId: f.blobId, name: f.name, type: f.type || '', size: f.size || 0 }] });
      closeSheet();
      if (S.data.prefs.autoReply) scheduleReply(w);
    }
  },
  template: `<div>
    <c-sheet-head title="工作区文件"></c-sheet-head>
    <div class="sh-body">
      <div class="hint" style="margin-bottom:10px">点一下就把这个文件发给他，他也能读到其中的文字。</div>
      <div v-if="!files.length" class="empty">
        <div>工作台里还没有文件。</div>
        <div class="hint">可以让他在聊天里写一个，或者去工作台上传。</div>
      </div>
      <div v-for="f in files" :key="f.id" class="mem-item" @click="pick(f)" style="cursor:pointer">
        <div class="grow" style="min-width:0">
          <div class="txt ellipsis">{{f.name}}</div>
          <div class="row wrap" style="gap:6px;margin-top:4px">
            <span class="src">{{f.source || '文件'}}</span>
            <span v-if="f.size" class="src">{{bytes(f.size)}}</span>
            <span class="src">{{fmtRel(f.at)}}</span>
          </div>
        </div>
        <c-icon name="arrowR" :size="14" class="muted"/>
      </div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">关掉</button></div>
  </div>`
});

defineSheet('attachView', {
  props: { data: Object },
  data() { return { text: '', loading: true, isText: false, mode: 'preview' }; },
  computed: {
    src() { return imgOf(this.data.blobId); },
    isImage() { return /^image\//.test(this.data.type || ''); },
    isHtml() { return /\.html?$/i.test(this.data.name || ''); },
    showPreview() { return this.isHtml && this.mode === 'preview'; }
  },
  async mounted() {
    try {
      const rec = await DB.getBlob(this.data.blobId);
      if (!rec) { this.loading = false; return; }
      const t = rec.type || '';
      const isTxt = /text|json|md|csv|javascript|xml|plain/i.test(t) || /\.(txt|md|json|js|css|html|py|sh|csv|log|yml|yaml|ts|mjs)$/i.test(this.data.name || '');
      if (isTxt) { this.text = (await rec.blob.text()).slice(0, 20000); this.isText = true; }
    } catch (e) { }
    this.loading = false;
  },
  methods: {
    closeSheet, toast,
    download() {
      const url = this.src; if (!url) { toast('文件丢了'); return; }
      const a = document.createElement('a'); a.href = url; a.download = this.data.name || 'file';
      document.body.appendChild(a); a.click(); a.remove();
    },
    copy() {
      if (!this.text) return;
      navigator.clipboard.writeText(this.text).then(() => toast('已复制')).catch(() => toast('复制失败'));
    }
  },
  template: `<div>
    <c-sheet-head :title="data.name || '文件'"></c-sheet-head>
    <div class="sh-body">
      <img v-if="isImage" :src="src" alt="" style="max-width:100%;border-radius:12px">
      <div v-else-if="loading" class="hint">正在打开…</div>
      <iframe v-else-if="showPreview" :srcdoc="text" sandbox="allow-scripts" class="html-frame"></iframe>
      <pre v-else-if="isText" class="file-pre">{{text}}</pre>
      <div v-else class="empty"><div>这个文件没法直接看。</div><div class="hint">可以下载下来用别的应用打开。</div></div>
    </div>
    <div class="sh-foot">
      <button class="btn grow ghost" @click="closeSheet">关掉</button>
      <button v-if="isHtml" class="btn grow ghost" @click="mode = mode === 'preview' ? 'source' : 'preview'">{{mode === 'preview' ? '看源码' : '看效果'}}</button>
      <button v-if="isText && !showPreview" class="btn grow ghost" @click="copy">复制</button>
      <button class="btn primary grow" @click="download">下载</button>
    </div>
  </div>`
});

/* ---------- 批量加表情 ---------- */
defineSheet('stickerBatch', {
  props: { data: Object },
  data() { return { raw: '' }; },
  methods: {
    closeSheet, touch, toast,
    parse() {
      const out = [];
      String(this.raw || '').split('\n').forEach(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return;
        const m = t.match(/^(?:(.+?)[\s,，\t]+)?(https?:\/\/\S+)$/);
        if (!m) return;
        let name = (m[1] || '').trim();
        const url = m[2].trim();
        if (!name) {
          const file = url.split('?')[0].split('/').pop() || 'sticker';
          name = decodeURIComponent(file).replace(/\.[a-z0-9]+$/i, '').slice(0, 10) || 'sticker';
        }
        out.push({ name, url });
      });
      return out;
    },
    save() {
      const rows = this.parse();
      if (!rows.length) { toast('没认出链接，一行一个就行'); return; }
      let added = 0;
      const used = new Set((S.data.stickers || []).map(x => x.name));
      rows.forEach(r => {
        let name = r.name, n = 1;
        while (used.has(name)) name = r.name + (++n);
        used.add(name);
        S.data.stickers.push({ id: uid('st'), name, kind: 'url', url: r.url, at: now() });
        added++;
      });
      touch(); closeSheet();
      toast('加了 ' + added + ' 个');
    }
  },
  template: `<div>
    <c-sheet-head title="批量加表情"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">一行一个</span>
        <textarea class="ta" v-model="raw" style="min-height:170px;font-size:12px"
          placeholder="https://图床/a.png&#10;得意 https://图床/b.gif&#10;# 井号开头会被忽略"></textarea>
      </div>
      <div class="hint">只写链接也行，名字会自动取文件名。想自己起名就写「名字 空格 链接」。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">加进去</button></div>
  </div>`
});

/* ---------- 他会自己找你 ---------- */
function proactiveSweep() {
  try {
    if (!S.ready || S.route.name === 'setup') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const hour = new Date().getHours();
    if (hour >= 2 && hour < 8) return;              // 后半夜不吵她
    if (Object.keys(S.typingAt || {}).length) return; // 正在写就别插话
    const gapMs = Math.max(10, Number(S.data.prefs.proactiveGap || 45)) * 60000;
    const t = now();
    const cands = [];
    S.data.windows.filter(w => !w.closed).forEach(w => {
      const c = charById(w.charId);
      if (!c || !(c.room && c.room.proactive)) return;
      if (!modelFor(c)) return;
      const path = pathOf(w);
      const last = path[path.length - 1];
      if (!last || last.role !== 'assistant') return;
      const gap = t - (last.at || 0);
      if (gap < gapMs) return;
      if (w.proactiveAt && t - w.proactiveAt < gapMs * 2) return;
      cands.push({ w, c, gap });
    });
    if (!cands.length) return;
    const pick = cands[Math.floor(Math.random() * cands.length)];
    const p = Math.min(0.55, pick.gap / (5 * 3600000));
    if (Math.random() > p) return;
    pick.w.proactiveAt = now();
    pick.w.injections = (pick.w.injections || []).concat([{
      text: '（这扇窗安静了很久。你可以主动发一条很短的消息，像真的想起她那样，一句话就够；不要问“在吗”，不要解释自己是 AI，不要连着追问。）',
      at: now()
    }]);
    touch();
    scheduleReply(pick.w, { fast: true });
  } catch (e) { console.warn('主动消息', e); }
}

/* ---------- 语音条 ---------- */
let voiceBubbleAudio = null;
function playVoiceBlob(blobId, onState) {
  const url = imgOf(blobId);
  if (!url) { toast('这段语音丢了'); return; }
  if (voiceBubbleAudio) { try { voiceBubbleAudio.pause(); } catch (e) { } voiceBubbleAudio = null; }
  const a = new Audio(url);
  voiceBubbleAudio = a;
  const done = () => { if (onState) onState(false); if (voiceBubbleAudio === a) voiceBubbleAudio = null; };
  a.onended = done; a.onerror = done;
  if (onState) onState(true);
  a.play().catch(() => { done(); toast('播放失败'); });
}
async function sendVoiceByHim(win, char, text) {
  if (!voiceReady()) { toast('先去 设置 → 声音 里配好语音服务'); return false; }
  if (!win) return false;
  let line = String(text || '').trim();
  if (!line) {
    const cfg = modelFor(char);
    if (!cfg) { toast('先在设置里配一个模型'); return false; }
    try {
      const talk = recentTalkText(char.id, 12);
      const r = await callModel(cfg, {
        system: '你是' + char.name + '。用一句话对她说点什么，念出来会发成语音条。二十字以内，口语，不要解释、不要标点堆叠、不要括号和引号。',
        messages: [{ role: 'user', content: (talk ? '最近说过的话：\n' + talk + '\n\n' : '') + '说一句。' }]
      });
      line = String(r && r.text || '').replace(/[「」"“”]/g, '').trim().slice(0, 60);
    } catch (e) { line = ''; }
  }
  if (!line) { toast('他没想出说什么'); return false; }
  try {
    toast('正在录…');
    const blob = await ttsFetch(line);
    const id = await putBlob(blob, 'voice');
    if (!id) return false;
    const last = lastNodeOfWindow(win);
    newNode(win, last, 'assistant', '［语音］' + line, { voice: { blobId: id, text: line, dur: Math.max(2, Math.round(line.length * 0.22)) } });
    touch();
    return true;
  } catch (e) { toast('录失败：' + e.message); return false; }
}

/* ---------- 让他发条语音 ---------- */
defineSheet('voiceSend', {
  props: { data: Object },
  data() { return { text: '', busy: false }; },
  computed: {
    win() { return windowOf(this.data.winId); },
    char() { return charById(this.data.charId) || mainChar(); }
  },
  methods: {
    closeSheet, toast,
    async go() {
      if (this.busy) return;
      if (!voiceReady()) { toast('先去 设置 → 声音 里配好 MiniMax'); return; }
      this.busy = true;
      const ok = await sendVoiceByHim(this.win, this.char, this.text.trim());
      this.busy = false;
      if (ok) closeSheet();
    }
  },
  template: `<div>
    <c-sheet-head title="发条语音"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">想让他念什么（不填就让他自己想）</span>
        <textarea class="ta" v-model="text" style="min-height:90px" placeholder="比如：早点睡，我在。"></textarea>
      </div>
      <div class="hint">会合成一条语音发在聊天气泡里，点一下就能听。</div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">算了</button>
      <button class="btn primary grow" @click="go" :disabled="busy">{{busy ? '正在录…' : '录一条'}}</button>
    </div>
  </div>`
});

/* ---------- 所有窗口 ---------- */
function deleteWindow(win) {
  if (!win) return;
  Object.values(S.data.nodes).forEach(n => { if (n.windowId === win.id) delete S.data.nodes[n.id]; });
  S.data.windows = S.data.windows.filter(x => x.id !== win.id);
  touch();
}
defineSheet('windowList', {
  props: { data: Object },
  computed: {
    char() { return charById(this.data.charId); },
    list() { return this.char ? windowsOf(this.char.id) : []; },
    closedCount() { return this.list.filter(w => w.closed).length; }
  },
  methods: {
    closeSheet, touch, toast, askConfirm, fmtRel, nav, replaceNav, goBack, deleteWindow,
    lastText(w) { const t = lastPreview(w.id); return t || '还没有话说'; },
    open(w) {
      if (w.closed) { w.closed = false; touch(); }
      closeSheet();
      replaceNav('chat', { charId: w.charId, winId: w.id });
    },
    openAndGo(w) {
      w.closed = false; touch(); closeSheet();
      replaceNav('chat', { charId: w.charId, winId: w.id });
    },
    toggle(w) {
      w.closed = !w.closed; touch();
      toast(w.closed ? '收起来了，随时能在这里找回来' : '打开了');
    },
    async del(w) {
      const ok = await askConfirm({ title: '删掉「' + w.title + '」？', text: '这扇窗里的所有消息会一起删掉，不能恢复。只是收起的话不会丢。', ok: '删掉', danger: true });
      if (!ok) return;
      const wasCurrent = w.id === this.data.winId;
      deleteWindow(w);
      const left = this.list.filter(x => x.id !== w.id && !x.closed);
      toast('删掉了');
      if (wasCurrent) {
        closeSheet();
        if (left.length) replaceNav('chat', { charId: this.data.charId, winId: left[0].id });
        else goBack();
      }
    }
  },
  template: `<div>
    <c-sheet-head title="所有窗口"></c-sheet-head>
    <div class="sh-body">
      <div class="hint" style="margin-bottom:10px">收起的也在这里，随时能打开。删掉才是真的没了。</div>
      <div v-for="w in list" :key="w.id" class="mem-item">
        <div class="grow" style="min-width:0" @click="open(w)" role="button">
          <div class="row" style="gap:6px">
            <span class="txt ellipsis">{{w.title}}</span>
            <span v-if="w.pinned" class="tag">置顶</span>
            <span v-if="w.closed" class="tag">收起</span>
          </div>
          <div class="row wrap" style="gap:6px;margin-top:4px">
            <span class="src">{{lastText(w)}}</span>
            <span class="src">{{fmtRel(w.activeAt)}}</span>
          </div>
        </div>
        <button v-if="w.closed" class="btn small ghost" @click="openAndGo(w)">打开</button>
        <button v-else class="btn small ghost" @click="toggle(w)">收起</button>
        <button class="icon-btn ghost" style="width:28px;height:28px" @click="del(w)" aria-label="删除"><c-icon name="close" :size="14"/></button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">收好</button></div>
  </div>`
});

/* ---------- 收藏 ---------- */
defineSheet('favList', {
  props: { data: Object },
  computed: { list() { return S.data.favs || []; } },
  methods: {
    closeSheet, toast, touch, fmtRel, nav, openSheet,
    play(f) { if (f.voice) playVoiceBlob(f.voice.blobId); },
    go(f) {
      const w = S.data.windows.find(x => x.id === f.winId);
      if (!w) { toast('那扇窗不在了'); return; }
      closeSheet(); nav('chat', { charId: w.charId, winId: w.id });
    },
    del(f) {
      S.data.favs = S.data.favs.filter(x => x.id !== f.id);
      touch(); toast('拿掉了');
    }
  },
  template: `<div>
    <c-sheet-head title="收藏"></c-sheet-head>
    <div class="sh-body">
      <div v-if="!list.length" class="empty">
        <div>还没收过什么。</div>
        <div class="hint">长按任意一条消息，选「收藏这条」。</div>
      </div>
      <div v-for="f in list" :key="f.id" class="mem-item">
        <button v-if="f.kind==='voice'" class="icon-btn round" style="flex:none" @click="play(f)" aria-label="播放"><c-icon name="speaker" :size="16"/></button>
        <div class="grow" style="min-width:0" @click="go(f)">
          <div class="txt" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">{{f.text || '（空）'}}</div>
          <div class="row wrap" style="gap:6px;margin-top:4px">
            <span class="tag">{{f.kind==='voice' ? '语音' : (f.role==='user' ? '你' : '他')}}</span>
            <span class="src">{{f.title}}</span>
            <span class="src">{{fmtRel(f.at)}}</span>
          </div>
        </div>
        <button class="icon-btn ghost" style="width:28px;height:28px" @click="del(f)" aria-label="取消收藏"><c-icon name="close" :size="14"/></button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">收好</button></div>
  </div>`
});
