/* ================= 他 / 设定集 ================= */
function blankChar() {
  return {
    id: '', name: '', gender: '', persona: '', jung: '', mbti: '', background: '',
    taboo: '', refDialogue: '', greeting: '', callMe: '', iCall: '', schedule: 'always',
    speechHabit: '', avatarId: '', primary: false, modelId: '',
    tools: { memory: true, workbenchRead: true, workbenchWrite: false, fileRead: false, fileWrite: false, image: false, web: false },
    room: { bgId: '', bubbleCss: '', css: '', font: '', narratage: false, proactive: false },
    createdAt: 0
  };
}
function ensureCharShape(c) {
  const b = blankChar();
  Object.keys(b).forEach(k => { if (c[k] === undefined) c[k] = b[k]; });
  c.tools = Object.assign({}, b.tools, c.tools || {});
  c.room = Object.assign({}, b.room, c.room || {});
  return c;
}

const PageChars = {
  data() { return { pressTimer: null, moved: false, held: false }; },
  computed: {
    chars() { return S.data.chars; },
    mainId() { return (mainChar() || {}).id; }
  },
  methods: {
    charStatus, charLastMsg, nav, openSheet, fmtRel, daysTogether,
    open(c) { if (this.held) { this.held = false; return; } nav('charEdit', { id: c.id }); },
    add() { nav('charEdit', { id: '' }); },
    down(e, c) {
      this.moved = false;
      clearTimeout(this.pressTimer);
      this.pressTimer = setTimeout(() => { if (!this.moved) { this.held = true; openSheet('charActions', { charId: c.id }); } }, 520);
    },
    move() { this.moved = true; clearTimeout(this.pressTimer); },
    up() { clearTimeout(this.pressTimer); }
  },
  template: `<div class="page">
    <c-page-head title="他" sub="角色目录 · 设定随角色隔离">
      <template #actions><button class="icon-btn round" @click="add" aria-label="新建角色"><c-icon name="plus" :size="18"/></button></template>
    </c-page-head>
    <div class="page-body">
      <div v-if="!chars.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="bunny" :size="36" :sw="1.2"/></div>
        <div>这里还没有人。</div>
        <div class="hint" style="margin-top:6px">建一个他：头像、名字、人设，别的都可以留空。</div>
        <button class="btn small" style="margin-top:12px" @click="add">新建他</button>
      </div>
      <div v-for="c in chars" :key="c.id" class="card pad" style="margin-bottom:10px;cursor:pointer"
        @pointerdown="down($event,c)" @pointermove="move" @pointerup="up" @click="open(c)">
        <div class="row">
          <c-avatar :id="c.avatarId" :name="c.name" :size="52"/>
          <div class="grow" style="min-width:0">
            <div class="row" style="gap:6px">
              <span class="serif" style="font-size:16px;letter-spacing:.03em">{{c.name || '未命名'}}</span>
              <span v-if="c.id===mainId" class="primary-mark">主伴侣</span>
            </div>
            <div class="tiny muted ellipsis" style="margin-top:2px">
              {{c.gender || '未写性别'}} · {{charStatus(c).label}} · {{charLastMsg(c.id) ? '最近说过话' : '还没说话'}}
            </div>
          </div>
          <c-model-badge :char="c"/>
        </div>
        <div class="hint clamp2" style="margin-top:9px">{{c.persona || '还没有写人设，点进去写。'}}</div>
      </div>
      <div v-if="chars.length" class="hint" style="margin-top:8px">轻点编辑，长按可设主伴侣或删除。主伴侣决定桌面明信片、状态栏和生活头图。</div>
    </div>
  </div>`
};

const PageCharEdit = {
  data() {
    return { tab: 'base', draft: blankChar(), isNew: true, savedId: '', entry: null };
  },
  computed: {
    models() { return S.data.models; },
    entries() { return S.data.settingsEntries.filter(e => e.charId === (this.savedId || this.draft.id)); },
    order() { return S.data.promptOrder; },
    orderLabels() { return ORDER_LABELS; },
    winCount() { return this.draft.id ? windowsOf(this.draft.id).filter(w => !w.closed).length : 0; },
    routeId() { return (S.route.params || {}).id || ''; }
  },
  watch: {
    routeId() { this.init(); }
  },
  mounted() { this.init(); },
  methods: {
    nav, openSheet, toast, touch, windowsOf, imgOf,
    init() {
      const id = (S.route.params || {}).id;
      if (id) {
        const c = charById(id);
        if (c) { ensureCharShape(c); this.draft = clone(c); this.isNew = false; this.savedId = c.id; return; }
      }
      this.draft = blankChar(); this.isNew = true; this.savedId = '';
    },
    save() {
      if (!this.draft.name.trim()) { toast('先给他起个名字'); return; }
      const d = this.draft;
      const wasNew = this.isNew;
      if (this.isNew) {
        d.id = uid('ch'); d.createdAt = now();
        d.primary = !mainChar();
        const obj = clone(d);
        S.data.chars.push(obj);
        if (!S.data.wb.life.him[d.id]) S.data.wb.life.him[d.id] = { status: '', doing: '', owes: [], unsaid: '', music: '', updatedAt: 0 };
        this.savedId = d.id; this.isNew = false;
      } else {
        const c = charById(d.id);
        if (c) Object.assign(c, clone(d));
      }
      touch(); toast('存好了');
      if (wasNew) nav('chars');
    },
    addEntry() {
      if (!this.savedId) { toast('先保存角色，再加设定'); return; }
      openSheet('setEntry', { charId: this.savedId, isNew: true });
    },
    editEntry(e) { openSheet('setEntry', { charId: this.savedId, entryId: e.id }); },
    delEntry(e) {
      askConfirm({ title: '删掉这条设定？', text: e.title || e.text.slice(0, 40), ok: '删掉', danger: true }).then(ok => {
        if (!ok) return;
        S.data.settingsEntries = S.data.settingsEntries.filter(x => x.id !== e.id); touch();
      });
    },
    moveOrder(key, dir) {
      const arr = S.data.promptOrder; const i = arr.indexOf(key); const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return;
      arr.splice(i, 1); arr.splice(j, 0, key); touch();
    },
    async deleteChar() {
      const ok = await askConfirm({ title: '删掉这个他？', text: '他的窗口、记忆、设定集都会一起离开。他的记忆不是聊天记录那么简单，删了就真没了。', ok: '删掉', danger: true });
      if (!ok) return;
      const id = this.draft.id;
      S.data.chars = S.data.chars.filter(x => x.id !== id);
      if (!mainChar() && S.data.chars.length) S.data.chars[0].primary = true;
      S.data.windows = S.data.windows.filter(w => w.charId !== id);
      Object.keys(S.data.nodes).forEach(nid => { const n = S.data.nodes[nid]; const w = S.data.windows.find(x => x.id === n.windowId); if (!w) delete S.data.nodes[nid]; });
      S.data.settingsEntries = S.data.settingsEntries.filter(e => e.charId !== id);
      ['confirmed', 'candidates', 'quotes', 'summaries', 'archives', 'emotions'].forEach(k => { S.data.mem[k] = S.data.mem[k].filter(m => m.charId !== id); });
      S.data.wb.tasks = S.data.wb.tasks.filter(t => t.charId !== id);
      S.data.wb.cards = S.data.wb.cards.filter(t => t.charId !== id);
      S.data.wb.files = S.data.wb.files.filter(t => t.charId !== id);
      delete S.data.wb.life.him[id];
      Object.keys(S.session.tempModel || {}).forEach(k => { delete S.session.tempModel[k]; });
      touch(); toast('删掉了'); goBack();
    },
    setMain() {
      S.data.chars.forEach(c => c.primary = false);
      const c = charById(this.draft.id); if (c) c.primary = true; this.draft.primary = true; touch(); toast('设成主伴侣了');
    },
    pickModel(id) { this.draft.modelId = id; },
    changeAvatar() { },
    setSched(v) { this.draft.schedule = v; },
    async pickRoomBg() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'room-bg');
      if (id) { this.draft.room.bgId = id; toast('背景换好了'); }
    }
  },
  template: `<div class="page">
    <c-page-head :title="isNew ? '新建他' : (draft.name || '他')" :sub="isNew ? '只有名字是必需的' : (winCount + ' 扇窗 · ' + (draft.primary ? '主伴侣' : '普通角色'))">
      <template #actions>
        <button v-if="!isNew" class="icon-btn ghost" @click="deleteChar" aria-label="删除"><c-icon name="trash" :size="17"/></button>
        <button class="btn small primary" @click="save">保存</button>
      </template>
    </c-page-head>
    <div class="page-body">
      <div class="tabs">
        <button :class="{on:tab==='base'}" @click="tab='base'">基本</button>
        <button :class="{on:tab==='settings'}" @click="tab='settings'">设定集</button>
        <button :class="{on:tab==='tools'}" @click="tab='tools'">模型与工具</button>
        <button :class="{on:tab==='room'}" @click="tab='room'">房间</button>
      </div>

      <template v-if="tab==='base'">
        <div class="row" style="gap:14px;align-items:flex-start;margin-bottom:14px">
          <c-avatar-picker v-model="draft.avatarId" :size="78"/>
          <div class="grow">
            <div class="field" style="margin-bottom:8px"><span class="label">名字</span><input class="inp" v-model="draft.name" placeholder="他会怎么被叫"></div>
            <div class="field" style="margin-bottom:0"><span class="label">性别 / 呈现</span><input class="inp" v-model="draft.gender" placeholder="可以写，也可以不写"></div>
          </div>
        </div>
        <div class="row" style="gap:8px;margin-bottom:12px">
          <button class="btn small" :style="draft.primary ? 'border-color:var(--accent);color:var(--accent)' : ''" @click="setMain">{{draft.primary ? '已是主伴侣' : '设为主伴侣'}}</button>
          <span class="tiny muted">全机唯一</span>
        </div>
        <div class="field"><span class="label">人设（无字数上限）</span>
          <textarea class="ta" v-model="draft.persona" style="min-height:150px" placeholder="他是谁、怎么说话、在意什么、怕什么…"></textarea></div>
        <div class="field"><span class="label">角色背景</span>
          <textarea class="ta" v-model="draft.background" placeholder="经历、关系、世界设定"></textarea></div>
        <div class="field-row">
          <div class="field"><span class="label">荣格八维</span><input class="inp" v-model="draft.jung" placeholder="例如 Ti-Ne"></div>
          <div class="field"><span class="label">十六型</span><input class="inp" v-model="draft.mbti" placeholder="例如 INTP"></div>
        </div>
        <div class="field"><span class="label">语言习惯</span>
          <input class="inp" v-model="draft.speechHabit" placeholder="口头禅、断句、语气">
        </div>
        <div class="field"><span class="label">扮演禁忌</span>
          <textarea class="ta" v-model="draft.taboo" placeholder="不要做 / 不要提 / 不要替她决定的事"></textarea></div>
        <div class="field"><span class="label">参考对话（只学语感）</span>
          <textarea class="ta" v-model="draft.refDialogue" placeholder="贴几段他说话的样子"></textarea></div>
        <div class="field-row">
          <div class="field"><span class="label">他怎么称呼她</span><input class="inp" v-model="draft.callMe" placeholder="宝贝"></div>
          <div class="field"><span class="label">她怎么称呼他</span><input class="inp" v-model="draft.iCall" placeholder="小笨笨"></div>
        </div>
        <div class="field"><span class="label">开场白</span>
          <textarea class="ta" v-model="draft.greeting" placeholder="加进私语时自动发的第一句。留空就发一句自然的「嗯，在。」"></textarea></div>
        <div class="field"><span class="label">作息</span>
          <div class="seg">
            <button :class="{on:draft.schedule==='always'}" @click="draft.schedule='always'">常在线</button>
            <button :class="{on:draft.schedule==='dayoff'}" @click="draft.schedule='dayoff'">白天不回</button>
            <button :class="{on:draft.schedule==='night'}" @click="draft.schedule='night'">深夜在线</button>
          </div>
          <div class="hint" style="margin-top:6px">状态栏的「在线 / 刚才 / 睡着了」由这里决定，不手填。</div>
        </div>
      </template>

      <template v-if="tab==='settings'">
        <div class="notice" style="margin:4px 0 14px"><c-icon name="info" :size="15" style="margin-top:2px"/>
          <span>设定条目独立注入，可以按关键词或概率触发。顺序会真实影响请求，可以在提示词调试里核对。</span></div>
        <div class="row" style="margin-bottom:8px">
          <span class="sect-title" style="margin:0">设定条目</span>
          <button class="btn small" style="margin-left:auto" @click="addEntry"><c-icon name="plus" :size="13"/>加一条</button>
        </div>
        <div v-if="!entries.length" class="empty" style="padding:24px 0">还没有设定条目。关系、约定、雷区、临时发生的事，都可以写在这里。</div>
        <div v-for="e in entries" :key="e.id" class="list-item" style="align-items:flex-start">
          <div class="grow">
            <div class="row" style="gap:6px">
              <span style="font-size:13.5px">{{e.title || '未命名条目'}}</span>
              <span class="tag">{{e.position==='pre'?'前':(e.position==='post'?'后':'中')}}</span>
              <span class="tag">{{e.mode==='always'?'始终':(e.mode==='keyword'?'关键词':'概率' + Math.round((e.prob||0)*100) + '%')}}</span>
              <span v-if="e.expireAt" class="tag">会过期</span>
            </div>
            <div class="tiny muted clamp2" style="margin-top:3px">{{e.text}}</div>
          </div>
          <button class="icon-btn ghost" @click="editEntry(e)"><c-icon name="edit" :size="15"/></button>
          <button class="icon-btn ghost" @click="delEntry(e)"><c-icon name="trash" :size="15"/></button>
        </div>

        <div class="sect-title" style="margin-top:20px"><c-bow :size="13"/><span>拼接顺序</span><span class="sub">真实生效</span></div>
        <div v-for="(k,i) in order" :key="k" class="order-row">
          <span class="num">{{i+1}}</span>
          <span class="nm">{{orderLabels[k] || k}}</span>
          <div class="mv">
            <button class="icon-btn ghost" style="width:26px;height:26px" @click="moveOrder(k,-1)"><c-icon name="up" :size="13"/></button>
            <button class="icon-btn ghost" style="width:26px;height:26px" @click="moveOrder(k,1)"><c-icon name="down" :size="13"/></button>
          </div>
        </div>
        <div class="hint">「最近上下文」始终作为真实消息尾部，不塞进系统提示词。</div>
      </template>

      <template v-if="tab==='tools'">
        <div class="field"><span class="label">绑定模型</span>
          <select class="sel" v-model="draft.modelId">
            <option value="">跟随全局默认</option>
            <option v-for="m in models" :key="m.id" :value="m.id">{{m.name}} · {{m.model}}</option>
          </select>
          <div class="hint" style="margin-top:6px">接口、温度、最大输出、视觉、生图一起随角色保存。切换角色时用他自己的模型。</div>
        </div>
        <div class="sect-title"><c-bow :size="13"/><span>工具权限</span></div>
        <div class="channel-row">
          <div class="grow"><div class="tt">记忆检索</div><div class="dd">可以下钻到原始对话和历史事实</div></div>
          <c-switch v-model="draft.tools.memory"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">工作台只读</div><div class="dd">可以看任务、卡片和她写的近况</div></div>
          <c-switch v-model="draft.tools.workbenchRead"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">工作台写入</div><div class="dd">可以把事落成任务或卡片</div></div>
          <c-switch v-model="draft.tools.workbenchWrite"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">文件读取</div><div class="dd">可以读工作台里的文本文件</div></div>
          <c-switch v-model="draft.tools.fileRead"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">文件写入</div><div class="dd">可以把代码、笔记写进工作台</div></div>
          <c-switch v-model="draft.tools.fileWrite"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">图片视觉</div><div class="dd">需要模型本身支持视觉</div></div>
          <c-switch v-model="draft.tools.image"></c-switch>
        </div>
        <div class="channel-row">
          <div class="grow"><div class="tt">联网</div><div class="dd">目前仅在你配置了可跨域接口时可用</div></div>
          <c-switch v-model="draft.tools.web"></c-switch>
        </div>
        <div class="hint">默认只开记忆检索与工作台只读。工具调用都会在工作台留下证据。</div>
      </template>

      <template v-if="tab==='room'">
        <div class="field"><span class="label">房间字体</span>
          <select class="sel" :value="draft.room.font" @change="draft.room.font=$event.target.value">
            <option value="">跟随全局</option><option value="serif">宋体 / 衬线</option>
            <option value="kai">楷体</option><option value="round">圆体</option>
          </select>
        </div>
        <div class="field"><span class="label">聊天背景图</span>
          <div class="row">
            <button class="btn small" @click="pickRoomBg">选一张</button>
            <button class="btn small ghost" v-if="draft.room.bgId" @click="draft.room.bgId=''">清掉</button>
            <img v-if="draft.room.bgId && imgOf(draft.room.bgId)" :src="imgOf(draft.room.bgId)"
              style="width:56px;height:38px;object-fit:cover;border-radius:8px;border:1px solid var(--line)" alt="">
          </div>
        </div>
        <div class="field"><span class="label">气泡 CSS</span>
          <textarea class="ta" v-model="draft.room.bubbleCss" placeholder="color:#403A3E; border-radius:20px;"></textarea></div>
        <div class="field"><span class="label">聊天室 CSS</span>
          <textarea class="ta" v-model="draft.room.css" placeholder="#chat-xxx .chat-stage { background:#FBF7FA; }"></textarea></div>
        <div class="channel-row"><div class="grow"><div class="tt">这个角色显示旁白</div></div><c-switch v-model="draft.room.narratage"></c-switch></div>
        <div class="channel-row"><div class="grow"><div class="tt">允许他主动发消息</div></div><c-switch v-model="draft.room.proactive"></c-switch></div>
        <div class="hint">旁白的全局默认开关在「设置 · 聊天偏好」。气泡 CSS 会覆盖聊天室 CSS。</div>
      </template>
      <div style="height:26px"></div>
    </div>
  </div>`
};

/* 设定条目弹层 */
defineSheet('setEntry', {
  props: { data: Object },
  data() {
    return {
      f: { title: '', text: '', mode: 'always', keywords: '', prob: 0.3, position: 'mid', expire: '', enabled: true }
    };
  },
  mounted() {
    if (this.data.entryId) {
      const e = S.data.settingsEntries.find(x => x.id === this.data.entryId);
      if (e) this.f = { title: e.title || '', text: e.text || '', mode: e.mode || 'always', keywords: e.keywords || '', prob: e.prob == null ? 0.3 : e.prob, position: e.position || 'mid', expire: e.expireAt ? fmtDate(e.expireAt) : '', enabled: e.enabled !== false };
    }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      if (!this.f.text.trim()) { toast('内容不能空着'); return; }
      const base = {
        charId: this.data.charId, title: this.f.title.trim(), text: this.f.text.trim(),
        mode: this.f.mode, keywords: this.f.keywords, prob: Number(this.f.prob),
        position: this.f.position, enabled: this.f.enabled,
        expireAt: this.f.expire ? new Date(this.f.expire + 'T23:59:59').getTime() : 0
      };
      if (this.data.entryId) {
        const e = S.data.settingsEntries.find(x => x.id === this.data.entryId);
        if (e) Object.assign(e, base);
      } else {
        S.data.settingsEntries.push(Object.assign({ id: uid('se'), at: now() }, base));
      }
      touch(); closeSheet(); toast('存好了');
    }
  },
  template: `<div>
    <c-sheet-head title="设定条目" sub="关系 / 约定 / 雷区 / 临时"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">标题（可空）</span><input class="inp" v-model="f.title" placeholder="比如：纪念日"></div>
      <div class="field"><span class="label">内容</span><textarea class="ta" v-model="f.text" placeholder="写清楚，但不写小作文"></textarea></div>
      <div class="field"><span class="label">注入方式</span>
        <div class="seg">
          <button :class="{on:f.mode==='always'}" @click="f.mode='always'">始终</button>
          <button :class="{on:f.mode==='keyword'}" @click="f.mode='keyword'">关键词</button>
          <button :class="{on:f.mode==='prob'}" @click="f.mode='prob'">概率</button>
        </div>
      </div>
      <div class="field" v-if="f.mode==='keyword'"><span class="label">关键词（逗号分隔）</span><input class="inp" v-model="f.keywords" placeholder="雨, 生日, 猫"></div>
      <div class="field" v-if="f.mode==='prob'"><span class="label">触发概率 {{Math.round(f.prob*100)}}%</span>
        <input type="range" min="0" max="1" step="0.05" v-model.number="f.prob" style="width:100%;accent-color:var(--main)"></div>
      <div class="field"><span class="label">注入位置</span>
        <div class="seg">
          <button :class="{on:f.position==='pre'}" @click="f.position='pre'">前</button>
          <button :class="{on:f.position==='mid'}" @click="f.position='mid'">中</button>
          <button :class="{on:f.position==='post'}" @click="f.position='post'">后</button>
        </div>
      </div>
      <div class="field"><span class="label">过期日期（可空）</span><input class="inp" type="date" v-model="f.expire"></div>
      <div class="row"><span class="grow" style="font-size:13px">启用</span><c-switch v-model="f.enabled"></c-switch></div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('charActions', {
  props: { data: Object },
  computed: { c() { return charById(this.data.charId); } },
  methods: {
    closeSheet, nav, toast, touch, openSheet,
    setMain() { S.data.chars.forEach(x => x.primary = false); this.c.primary = true; touch(); closeSheet(); toast('换主伴侣了'); },
    openEdit() { closeSheet(); nav('charEdit', { id: this.data.charId }); },
    newWin() { const w = createWindow(this.c, '新窗口'); touch(); closeSheet(); nav('chat', { charId: this.c.id, winId: w.id }); },
    async del() {
      const ok = await askConfirm({ title: '删掉这个他？', text: '他的窗口、记忆、设定会一起删掉，不能恢复。', ok: '删掉', danger: true });
      if (!ok) return;
      const id = this.data.charId;
      S.data.chars = S.data.chars.filter(x => x.id !== id);
      if (!mainChar() && S.data.chars.length) S.data.chars[0].primary = true;
      S.data.windows = S.data.windows.filter(w => w.charId !== id);
      Object.keys(S.data.nodes).forEach(nid => { if (!S.data.windows.some(w => w.id === S.data.nodes[nid].windowId)) delete S.data.nodes[nid]; });
      S.data.settingsEntries = S.data.settingsEntries.filter(e => e.charId !== id);
      ['confirmed', 'candidates', 'quotes', 'summaries', 'archives', 'emotions'].forEach(k => { S.data.mem[k] = S.data.mem[k].filter(m => m.charId !== id); });
      S.data.wb.tasks = S.data.wb.tasks.filter(t => t.charId !== id);
      S.data.wb.cards = S.data.wb.cards.filter(t => t.charId !== id);
      S.data.wb.files = S.data.wb.files.filter(t => t.charId !== id);
      delete S.data.wb.life.him[id];
      touch(); closeSheet(); toast('删掉了');
    }
  },
  template: `<div>
    <c-sheet-head :title="c ? c.name : ''"></c-sheet-head>
    <div class="sh-body">
      <div class="col gap6">
        <button class="btn block" @click="openEdit">编辑他</button>
        <button class="btn block" @click="newWin">新开窗口</button>
        <button class="btn block" v-if="!c.primary" @click="setMain">设为主伴侣</button>
        <button class="btn block" @click="del" style="color:var(--bad)">删除</button>
      </div>
    </div>
  </div>`
});
