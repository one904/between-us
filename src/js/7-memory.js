/* ================= 记忆 ================= */
const MEM_TABS = [
  { id: 'confirmed', name: '确认记忆' },
  { id: 'candidates', name: '候选' },
  { id: 'archives', name: '档案' },
  { id: 'summaries', name: '摘要' },
  { id: 'quotes', name: '召回' },
  { id: 'emotions', name: '情绪' }
];
const MOOD_COLORS = ['', '#B6C3D1', '#CBBFD0', '#E4CDD6', '#EFA8C0', '#E07299'];
function dayKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const PageMemory = {
  data() { return { tab: 'confirmed', q: '', showChannels: true, busy: false, month: '' }; },
  computed: {
    chars() { return S.data.chars; },
    memCharId() {
      if (S.session.memChar && charById(S.session.memChar)) return S.session.memChar;
      return (primaryOrFirst() || {}).id || '';
    },
    char() { return charById(this.memCharId); },
    channels() { return S.data.channels; },
    list() {
      const q = this.q.trim();
      const cid = this.memCharId;
      let arr = [];
      if (this.tab === 'confirmed') arr = S.data.mem.confirmed.filter(m => m.charId === cid);
      else if (this.tab === 'candidates') arr = S.data.mem.candidates.filter(m => m.charId === cid);
      else if (this.tab === 'quotes') arr = S.data.mem.quotes.filter(m => m.charId === cid);
      else if (this.tab === 'summaries') arr = S.data.mem.summaries.filter(m => m.charId === cid);
      else if (this.tab === 'emotions') arr = S.data.mem.emotions.filter(m => m.charId === cid);
      else if (this.tab === 'archives') arr = S.data.mem.archives.filter(m => m.charId === cid);
      if (q) {
        // 页面上也走同一套打分：换个说法、少打两个字也找得到
        arr = arr.map(m => {
          const rel = memScore([m.text, m.title, m.summary, m.body].filter(Boolean).join(' '), q);
          return { m, rel, s: rel + (m.important ? 3 : 0) + memFresh(m) };
        }).filter(x => x.rel > 0.2).sort((a, b) => b.s - a.s).map(x => x.m);
        return arr;
      }
      return arr.slice().sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0) || (b.at || 0) - (a.at || 0));
    },
    counts() {
      const cid = this.memCharId, m = S.data.mem;
      return {
        confirmed: m.confirmed.filter(x => x.charId === cid).length,
        candidates: m.candidates.filter(x => x.charId === cid).length,
        archives: m.archives.filter(x => x.charId === cid).length,
        summaries: m.summaries.filter(x => x.charId === cid).length,
        quotes: m.quotes.filter(x => x.charId === cid).length,
        emotions: m.emotions.filter(x => x.charId === cid).length
      };
    },
    latestWin() { return this.char ? (windowsOf(this.char.id).filter(w => !w.closed)[0] || null) : null; },
    threshold() { return S.data.threshold || 50; },
    nowMs() { return now(); },
    /* ---- 情绪月历 ---- */
    moods() { return (S.data.mem.moods = S.data.mem.moods || {}); },
    todayKey() { return dayKey(new Date()); },
    monthKey() { return this.month || this.todayKey.slice(0, 7); },
    monthTitle() { const p = this.monthKey.split('-'); return p[0] + ' 年 ' + Number(p[1]) + ' 月'; },
    moodDays() {
      const cid = this.memCharId, map = {};
      (S.data.mem.emotions || []).forEach(e => {
        if (cid && e.charId !== cid) return;
        const k = dayKey(new Date(e.at || Date.now()));
        map[k] = (map[k] || 0) + 1;
      });
      return map;
    },
    calendar() {
      const mk = this.monthKey, p = mk.split('-').map(Number);
      const lead = (new Date(p[0], p[1] - 1, 1).getDay() + 6) % 7;
      const days = new Date(p[0], p[1], 0).getDate();
      const tk = this.todayKey, md = this.moods, ed = this.moodDays;
      const cells = [];
      for (let i = 0; i < lead; i++) cells.push({});
      for (let d = 1; d <= days; d++) {
        const k = mk + '-' + String(d).padStart(2, '0');
        cells.push({ d, key: k, mood: md[k] || 0, n: ed[k] || 0, today: k === tk });
      }
      while (cells.length % 7) cells.push({});
      return cells;
    }
  },
  methods: {
    fmtRel, fmtDate, touch, toast, openSheet, askConfirm, nav, imgOf, summarizeWindow,
    shiftMonth(n) {
      const p = this.monthKey.split('-').map(Number);
      const d = new Date(p[0], p[1] - 1 + n, 1);
      this.month = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    },
    moodColor(v) { return MOOD_COLORS[v] || 'var(--line)'; },
    dayInfo(c) {
      if (!c.d) return;
      const cid = this.memCharId;
      const texts = (S.data.mem.emotions || [])
        .filter(e => (!cid || e.charId === cid) && dayKey(new Date(e.at || 0)) === c.key)
        .map(e => e.text);
      if (c.mood) toast('这天点的是 ' + c.mood + ' 档' + (texts.length ? '，还留着：' + texts[0].slice(0, 26) : ''));
      else if (texts.length) toast(texts[0].slice(0, 40));
      else toast('这天没有记录');
    },
    setMood(v) {
      const mm = (S.data.mem.moods = S.data.mem.moods || {});
      const k = this.todayKey;
      mm[k] = (mm[k] === v) ? 0 : v;
      if (!mm[k]) delete mm[k];
      this.month = k.slice(0, 7);
      touch();
      toast(mm[k] ? '记下了' : '取消了');
    },
    setChar(id) { S.session.memChar = id; },
    add() {
      if (!this.char) { toast('先建一个他'); return; }
      if (this.tab === 'summaries') return;
      openSheet('memEdit', { charId: this.char.id, kind: this.tab === 'candidates' ? 'candidate' : (this.tab === 'archives' ? 'archive' : this.tab === 'emotions' ? 'emotion' : this.tab === 'quotes' ? 'quote' : 'confirmed'), isNew: true });
    },
    edit(item) {
      openSheet('memEdit', { charId: item.charId, kind: this.tab === 'candidates' ? 'candidate' : (this.tab === 'archives' ? 'archive' : this.tab === 'emotions' ? 'emotion' : this.tab === 'quotes' ? 'quote' : 'confirmed'), isNew: false, id: item.id });
    },
    async del(item) {
      const ok = await askConfirm({ title: '删掉这条？', text: (item.text || item.title || '').slice(0, 60), ok: '删掉', danger: true });
      if (!ok) return;
      const key = this.tab === 'confirmed' ? 'confirmed' : this.tab === 'candidates' ? 'candidates' : this.tab === 'archives' ? 'archives' : this.tab === 'summaries' ? 'summaries' : this.tab === 'quotes' ? 'quotes' : 'emotions';
      S.data.mem[key] = S.data.mem[key].filter(x => x.id !== item.id);
      touch(); toast('删掉了');
    },
    promote(item) {
      const c = S.data.mem.confirmed.find(x => x.id === item.id);
      if (c) return;
      S.data.mem.candidates = S.data.mem.candidates.filter(x => x.id !== item.id);
      S.data.mem.confirmed.push({
        id: item.id, charId: item.charId, text: item.text, tag: 'confirmed',
        source: item.source || '候选确认', at: now(), important: false
      });
      addFeed(item.charId, 'memory', '确认了一条记忆：' + item.text.slice(0, 32), { kind: 'memory', id: item.id });
      touch(); toast('转成确认记忆了');
    },
    star(item) { item.important = !item.important; touch(); toast(item.important ? '标成重要了' : '取消重要'); },
    toggleChannel(k) {
      S.data.channels[k] = !S.data.channels[k]; touch();
      toast(S.data.channels[k] ? '会注入' : '不注入了');
    },
    setEmotionChannel(v) { S.data.channels.emotions = v; touch(); toast(v ? '会注入' : '不注入了'); },
    setThreshold(e) { const v = parseInt(e.target.value, 10); S.data.threshold = isNaN(v) ? 50 : clamp(v, 10, 400); touch(); },
    async summarizeNow() {
      if (!this.char) return;
      const w = this.latestWin;
      if (!w) { toast('这个他还没有开过窗口'); return; }
      this.busy = true; toast('正在总结…');
      const r = await summarizeWindow(w, this.char);
      this.busy = false;
      if (r) { this.tab = 'summaries'; toast('总结好了，候选记忆也抽出来了'); }
    },
    collectQuotes() {
      const w = this.latestWin; if (!w) { toast('先聊两句'); return; }
      const path = pathOf(w).filter(n => n.role !== 'system' && n.role !== 'narr');
      const picked = path.slice(-8);
      let n = 0;
      picked.forEach(node => {
        const t = stripThink(textOfNode(node)).replace(/\s+/g, ' ').trim();
        if (!t || t.length < 6) return;
        if (S.data.mem.quotes.some(q => q.text === t)) return;
        S.data.mem.quotes.push({
          id: uid('q'), charId: this.memCharId, text: t.slice(0, 160),
          source: (this.char.name || '他') + ' · ' + w.title, at: node.at, tag: 'quote'
        });
        n++;
      });
      touch(); toast(n ? ('从最近的原话里收了 ' + n + ' 条') : '最近没有新的原话');
    },
    openArchive(a) { openSheet('archiveRead', { id: a.id }); },
    merge(item) { openSheet('memMerge', { id: item.id, charId: this.memCharId }); },
    openDebug() { nav('debug', {}); }
  },
  template: `<div class="page">
    <c-page-head title="记忆" :sub="char ? (char.name + ' · 分层上下文') : '还没有角色'">
      <template #actions>
        <button class="btn small" @click="summarizeNow" :disabled="busy">总结</button>
        <button class="icon-btn ghost" @click="openDebug" aria-label="调试"><c-icon name="editBox" :size="17"/></button>
      </template>
    </c-page-head>
    <div class="page-body">
      <div v-if="chars.length>1" class="scroll-x" style="margin-bottom:10px">
        <button v-for="c in chars" :key="c.id" class="chip" :class="{on:c.id===memCharId}" @click="setChar(c.id)">{{c.name}}</button>
      </div>
      <div v-else-if="!chars.length" class="empty">
        <div class="hint">还没有角色，记忆没有归处。</div>
        <button class="btn small" style="margin-top:8px" @click="nav('chars')">去建他</button>
      </div>

      <div class="card pad" style="margin-bottom:12px">
        <div class="between" @click="showChannels=!showChannels" style="cursor:pointer">
          <div class="row"><c-bow :size="14"/><span class="serif" style="font-size:14px">注入通道</span>
            <span class="tiny muted">生成 ≠ 注入</span></div>
          <c-icon :name="showChannels?'up':'chevD'" :size="15" class="muted"/>
        </div>
        <div v-if="showChannels" style="margin-top:8px">
          <div class="channel-row"><div class="grow"><div class="tt">确认记忆</div><div class="dd">事实、偏好、约定、雷区</div></div><c-switch :model-value="channels.confirmed" @update:model-value="toggleChannel('confirmed')"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">记忆档案</div><div class="dd">长资料只注入目录</div></div><c-switch :model-value="channels.archive" @update:model-value="toggleChannel('archive')"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">对话摘要</div><div class="dd">当前窗口 + 最近旧摘要</div></div><c-switch :model-value="channels.summary" @update:model-value="toggleChannel('summary')"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">语义召回</div><div class="dd">历史原话线索，不当事实</div></div><c-switch :model-value="channels.recall" @update:model-value="toggleChannel('recall')"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">情绪时间线</div><div class="dd">起伏与原因，只参考</div></div><c-switch :model-value="channels.emotions!==false" @update:model-value="setEmotionChannel"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">原始尾部</div><div class="dd">最近 40 条原话，不改写</div></div><c-switch :model-value="channels.raw" @update:model-value="toggleChannel('raw')"></c-switch></div>
          <div class="channel-row"><div class="grow"><div class="tt">跨窗记忆</div><div class="dd">别的窗里最近说过的话，当背景带入</div></div><c-switch :model-value="channels.cross!==false" @update:model-value="toggleChannel('cross')"></c-switch></div>
          <div class="row" style="margin-top:10px">
            <span class="tiny muted grow">自动总结阈值（条）</span>
            <input class="inp" type="number" :value="threshold" @change="setThreshold" style="width:76px;padding:6px 8px;text-align:center">
          </div>
        </div>
      </div>

      <div class="row" style="margin-bottom:10px">
        <div class="seg grow" style="overflow-x:auto">
          <button v-for="t in [{id:'confirmed',n:'确认'},{id:'candidates',n:'候选'},{id:'archives',n:'档案'},{id:'summaries',n:'摘要'},{id:'quotes',n:'召回'},{id:'emotions',n:'情绪'}]"
            :key="t.id" :class="{on:tab===t.id}" @click="tab=t.id">
            {{t.n}}<span v-if="counts[t.id]" class="tiny" style="opacity:.6"> {{counts[t.id]}}</span>
          </button>
        </div>
      </div>

      <div v-if="tab==='emotions'" class="card pad" style="margin-bottom:12px;padding:12px 12px 8px">
        <div class="row" style="margin-bottom:6px">
          <button class="icon-btn ghost" style="width:24px;height:24px" @click="shiftMonth(-1)" aria-label="上个月"><c-icon name="back" :size="14"/></button>
          <span class="grow serif" style="font-size:13px;text-align:center">{{monthTitle}}</span>
          <button class="icon-btn ghost" style="width:24px;height:24px" @click="shiftMonth(1)" aria-label="下个月"><c-icon name="chevR" :size="14"/></button>
        </div>
        <div class="cal">
          <span v-for="w in ['一','二','三','四','五','六','日']" :key="w" class="cal-w">{{w}}</span>
          <div v-for="(c,i) in calendar" :key="i" class="cal-cell" @click="dayInfo(c)">
            <template v-if="c.d">
              <span class="cal-d" :class="{today:c.today}" :style="c.mood ? ('background:' + moodColor(c.mood) + ';color:#fff;border-color:transparent') : ''">{{c.d}}</span>
              <i v-if="!c.mood && c.n" class="cal-dot"></i>
            </template>
          </div>
        </div>
        <div class="row" style="margin-top:8px;gap:7px;align-items:center">
          <span class="tiny muted">今天</span>
          <button v-for="v in [1,2,3,4,5]" :key="v" class="mood-pick" :style="'border-color:' + moodColor(v)" @click="setMood(v)"
            :aria-label="'心情 ' + v"><i :style="'background:' + moodColor(v)"></i></button>
          <span class="tiny muted grow" style="text-align:right">{{moods[todayKey] ? '记下了' : '点一下'}}</span>
        </div>
        <div class="hint" style="margin-top:6px">粉色是当天自己点的，小点是有情绪记录的那天。点两下可以取消。</div>
      </div>

      <div class="row" style="margin-bottom:10px">
        <div class="row grow" style="background:var(--card);border:1px solid var(--line);border-radius:999px;padding:0 12px">
          <c-icon name="search" :size="15" class="muted"/>
          <input v-model="q" placeholder="搜记忆" style="border:0;outline:none;background:transparent;flex:1;padding:8px 6px;font-size:13px">
        </div>
        <button v-if="tab!=='summaries'" class="icon-btn round" @click="add" aria-label="新增"><c-icon name="plus" :size="17"/></button>
      </div>

      <div v-if="tab==='confirmed'" class="hint" style="margin-bottom:8px">确认记忆是事实层。她可以手动增删，AI 只能提议。</div>
      <div v-else-if="tab==='candidates'" class="hint" style="margin-bottom:8px">候选只表示「可能值得记住」，确认之前不会当事实注入。</div>
      <div v-else-if="tab==='quotes'" class="row" style="margin-bottom:8px">
        <span class="hint grow">召回候选来自历史原话，标注来源和时间，不冒充确认记忆。</span>
        <button class="btn small" @click="collectQuotes">从最近原话收</button>
      </div>
      <div v-else-if="tab==='archives'" class="hint" style="margin-bottom:8px">档案以目录形式存在，模型只看标题和摘要，需要正文时再下钻。</div>
      <div v-else-if="tab==='summaries'" class="hint" style="margin-bottom:8px">旧摘要会随时间降权；过期摘要仍可查看，但不一定进请求。</div>

      <div v-if="!list.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="memory" :size="30" :sw="1.2"/></div>
        <div>{{tab==='archives'?'这里还很薄。':'这一层还空着。'}}</div>
      </div>

      <div v-for="m in list" :key="m.id" class="mem-item">
        <template v-if="tab==='archives'">
          <div class="grow" @click="openArchive(m)" style="cursor:pointer">
            <div class="row" style="gap:6px"><span class="serif" style="font-size:14px">{{m.title}}</span>
              <span class="tag">目录</span></div>
            <div class="tiny muted" style="margin-top:3px">{{m.summary}}</div>
            <div class="src">目录条目 · {{fmtRel(m.at)}}</div>
          </div>
        </template>
        <template v-else>
          <div class="grow">
            <div class="txt selectable" :style="tab==='quotes'?'font-size:12.5px;color:var(--sub)':''">
              <span v-if="tab==='quotes'" class="muted">「</span>{{m.text}}<span v-if="tab==='quotes'" class="muted">」</span>
            </div>
            <div class="row wrap" style="gap:6px;margin-top:5px">
              <span v-if="tab==='confirmed'" class="tag confirm">确认</span>
              <span v-if="tab==='candidates'" class="tag candidate">候选</span>
              <span v-if="tab==='quotes'" class="tag quote">召回</span>
              <span v-if="tab==='summaries'" class="tag">{{m.at && (nowMs-m.at > 7*86400000) ? '旧摘要 · 降权' : '近期摘要'}}</span>
              <span v-if="m.important" class="tag" style="border-color:var(--main)">重要</span>
              <span v-if="m.source" class="src">{{m.source}}</span>
              <span class="src">{{fmtRel(m.at)}}</span>
            </div>
          </div>
        </template>
        <div class="acts col" style="gap:2px">
          <button v-if="tab==='candidates'" class="btn small" @click="promote(m)" style="min-height:24px;padding:0 8px">确认</button>
          <button class="icon-btn ghost" style="width:28px;height:28px" @click="star(m)" :aria-label="m.important?'取消重要':'标为重要'">
            <c-icon name="star" :size="14" :style="m.important?'color:var(--accent)':''"/></button>
          <button class="icon-btn ghost" style="width:28px;height:28px" @click="edit(m)"><c-icon name="edit" :size="14"/></button>
          <button v-if="tab==='candidates'" class="icon-btn ghost" style="width:28px;height:28px" @click="merge(m)"><c-icon name="layers" :size="14"/></button>
          <button class="icon-btn ghost" style="width:28px;height:28px" @click="del(m)"><c-icon name="trash" :size="14"/></button>
        </div>
      </div>
      <div style="height:20px"></div>
    </div>
  </div>`
};

defineSheet('memEdit', {
  props: { data: Object },
  data() { return { text: '', title: '', summary: '', body: '', source: '', important: false, mode: 'text' }; },
  computed: {
    kind() { return this.data.kind || 'confirmed'; },
    isArchive() { return this.kind === 'archive'; },
    titleText() {
      const map = { confirmed: '确认记忆', candidate: '候选记忆', quote: '召回原话', emotion: '情绪记录', archive: '记忆档案' };
      return (this.data.isNew ? '新增' : '编辑') + ' · ' + (map[this.kind] || '记忆');
    },
    keyName() { return this.kind === 'candidate' ? 'candidates' : this.kind === 'quote' ? 'quotes' : this.kind === 'emotion' ? 'emotions' : this.kind === 'archive' ? 'archives' : 'confirmed'; }
  },
  mounted() {
    if (!this.data.isNew) {
      const arr = S.data.mem[this.keyName] || [];
      const it = arr.find(x => x.id === this.data.id);
      if (it) {
        this.text = it.text || ''; this.title = it.title || ''; this.summary = it.summary || '';
        this.body = it.body || ''; this.source = it.source || ''; this.important = !!it.important;
      }
    }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      const kind = this.kind;
      if (kind === 'archive') {
        if (!this.title.trim()) { toast('档案要有标题'); return; }
      } else if (!this.text.trim()) { toast('内容不能空着'); return; }
      const base = { charId: this.data.charId, at: now() };
      if (kind === 'archive') {
        Object.assign(base, { title: this.title.trim(), summary: this.summary.trim() || this.body.slice(0, 60), body: this.body, text: this.body });
      } else {
        Object.assign(base, { text: this.text.trim(), source: this.source.trim(), important: this.important, tag: kind === 'confirmed' ? 'confirmed' : kind });
      }
      const key = this.keyName;
      if (this.data.isNew) {
        S.data.mem[key].push(Object.assign({ id: uid('m') }, base));
      } else {
        const it = S.data.mem[key].find(x => x.id === this.data.id);
        if (it) Object.assign(it, base);
      }
      touch(); closeSheet(); toast('存好了');
    }
  },
  template: `<div>
    <c-sheet-head :title="titleText"></c-sheet-head>
    <div class="sh-body">
      <template v-if="isArchive">
        <div class="field"><span class="label">标题</span><input class="inp" v-model="title"></div>
        <div class="field"><span class="label">摘要（列表里只看这个）</span><input class="inp" v-model="summary" placeholder="一两句"></div>
        <div class="field"><span class="label">正文</span><textarea class="ta" v-model="body" style="min-height:160px"></textarea></div>
      </template>
      <template v-else>
        <div class="field"><span class="label">内容</span><textarea class="ta" v-model="text" style="min-height:110px"></textarea></div>
        <div class="field"><span class="label">来源（可空）</span><input class="inp" v-model="source" placeholder="比如：她亲口说的 / 2026-01-01 的私语"></div>
        <div class="row" v-if="kind!=='emotion'"><span class="grow" style="font-size:13px">标为重要</span><c-switch v-model="important"></c-switch></div>
      </template>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('archiveRead', {
  props: { data: Object },
  computed: { a() { return S.data.mem.archives.find(x => x.id === this.data.id); } },
  methods: { closeSheet, fmtRel },
  template: `<div v-if="a">
    <c-sheet-head :title="a.title" sub="目录条目 · 正文按需读取"></c-sheet-head>
    <div class="sh-body">
      <div class="tiny muted" style="margin-bottom:8px">{{a.summary}}</div>
      <div style="font-size:13px;white-space:pre-wrap;line-height:1.75">{{a.body || a.text}}</div>
      <div class="tiny muted" style="margin-top:12px">{{fmtRel(a.at)}}</div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">合上</button></div>
  </div>`
});

defineSheet('memMerge', {
  props: { data: Object },
  computed: {
    source() { return S.data.mem.candidates.find(x => x.id === this.data.id); },
    target() { return S.data.mem.confirmed.filter(m => m.charId === this.data.charId); }
  },
  methods: {
    closeSheet, touch, toast,
    mergeTo(m) {
      if (!this.source) return;
      m.text = (m.text || '') + '\n（合并：' + this.source.text + '）';
      S.data.mem.candidates = S.data.mem.candidates.filter(x => x.id !== this.source.id);
      touch(); closeSheet(); toast('合并进那条确认记忆了');
    }
  },
  template: `<div>
    <c-sheet-head title="合并到确认记忆"></c-sheet-head>
    <div class="sh-body">
      <div class="quote-block" style="margin-bottom:10px">{{source ? source.text : ''}}</div>
      <div v-if="!target.length" class="empty" style="padding:20px 0">还没有确认记忆可以合并。</div>
      <div v-for="m in target" :key="m.id" class="list-item" @click="mergeTo(m)" style="cursor:pointer">
        <div class="grow" style="font-size:13px">{{m.text}}</div>
        <c-icon name="chevR" :size="14" class="muted"/>
      </div>
    </div>
  </div>`
});
