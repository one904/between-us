/* ================= 生活 / 小铺 / 纸条 / 美化 / 设置 / 首次 ================= */
const PageLife = {
  computed: {
    primary() { return mainChar(); },
    status() { return charStatus(this.primary); },
    days() { return daysTogether(S.data.startDate); },
    feed() { return S.data.feed.slice(0, 60); },
    capsuleHint() {
      const cs = S.data.capsules || [];
      if (!cs.length) return '还没写过';
      const ready = cs.filter(capsuleReady).length;
      if (ready) return ready + ' 封能开了';
      return '还有 ' + Math.min.apply(null, cs.map(capsuleDays)) + ' 天';
    },
    voiceCount() { return (S.data.voices || []).length; },
    favCount() { return (S.data.favs || []).length; },
    diaryHint() {
      const c = this.primary; if (!c) return '空的';
      return diaryOf(c.id, dayKey(new Date())) ? '今天写了' : '今天还没写';
    },
    boxHint() {
      const b = S.data.box || {};
      return b.date === dayKey(new Date()) ? '今天开过了' : '今天还没开';
    },
    char() { return (f) => charById(f.charId) || this.primary; }
  },
  methods: {
    fmtRel, imgOf, nav, openSheet, toast, charStatus,
    actor(f) { const c = this.char(f); return c ? c.name : '他'; },
    look(f) {
      if (!f.ref) { toast(f.text); return; }
      if (f.ref.kind === 'task') { nav('workbench'); return; }
      if (f.ref.kind === 'card') { const c = S.data.wb.cards.find(x => x.id === f.ref.id); if (c) openSheet('cardRead', { id: c.id }); return; }
      if (f.ref.kind === 'chat') { const w = S.data.windows.find(x => x.id === f.ref.id); if (w) nav('chat', { charId: w.charId, winId: w.id }); return; }
      if (f.ref.kind === 'memory') { nav('memory'); return; }
      if (f.ref.kind === 'life') { nav('workbench'); return; }
      toast(f.text);
    },
    reply(f) {
      const c = this.char(f); if (!c) { toast('先建一个他'); return; }
      const ws = windowsOf(c.id).filter(w => !w.closed);
      const w = ws[0] || createWindow(c, '第一扇窗');
      S.session.quote = { text: f.text.slice(0, 100) };
      nav('chat', { charId: c.id, winId: w.id });
    },
    goChars() { nav('chars'); },
    doing() { return nowDoing(this.primary); },
    openCapsules() { openSheet('capsuleList', {}); },
    openDiary() { openSheet('diaryBox', {}); },
    openBox() { openSheet('moodBox', {}); },
    openFavs() { openSheet('favList', {}); },
    openVoices() { openSheet('voiceBox', {}); },
    replay() {
      const r = memoryReplay();
      if (!r) { toast('还没有可以翻的旧话'); return; }
      openSheet('replay', { title: r.win.title, at: r.nodes[0].at, ids: r.nodes.map(n => n.id) });
    }
  },
  template: `<div class="page">
    <c-page-head title="生活" :sub="'他与她的一点点动静'">
      <template #actions><button class="icon-btn ghost" @click="nav('workbench')" aria-label="工作台"><c-icon name="workbench" :size="18"/></button></template>
    </c-page-head>
    <div class="page-body">
      <div class="life-hero" @click="primary && nav('chatList')">
        <c-avatar :id="primary && primary.avatarId" :name="primary && primary.name" :size="56" cls="ring"/>
        <div style="position:relative;z-index:1;min-width:0">
          <div class="row" style="gap:6px"><span class="serif" style="font-size:16px">{{primary ? primary.name : '还没有主伴侣'}}</span>
            <span class="tag">{{status.label}}</span></div>
          <div class="tiny muted" style="margin-top:3px">
            <template v-if="primary">主伴侣</template>
            <template v-else>去「他」里建一个</template>
          </div>
          <div v-if="primary" class="tiny" style="margin-top:1px;color:var(--main)">{{doing()}}</div>
        </div>
      </div>

      <div class="row" style="gap:8px;margin:14px 0 4px;align-items:stretch">
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="openCapsules">
          <c-icon name="lock" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">时间胶囊</div>
          <div class="tiny muted">{{capsuleHint}}</div>
        </div>
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="openVoices">
          <c-icon name="speaker" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">语音信箱</div>
          <div class="tiny muted">{{voiceCount ? voiceCount + ' 条' : '空的'}}</div>
        </div>
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="replay">
          <c-icon name="memory" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">翻一页那天</div>
          <div class="tiny muted">随机</div>
        </div>
      </div>

      <div class="row" style="gap:8px;margin:8px 0 4px;align-items:stretch">
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="openDiary">
          <c-icon name="editBox" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">他的日记</div>
          <div class="tiny muted">{{diaryHint}}</div>
        </div>
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="openBox">
          <c-icon name="star" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">心情盲盒</div>
          <div class="tiny muted">{{boxHint}}</div>
        </div>
        <div class="card pad grow" style="padding:10px 8px;text-align:center;cursor:pointer" @click="openFavs">
          <c-icon name="heart" :size="18" :sw="1.3"/>
          <div class="tiny" style="margin-top:4px">收藏</div>
          <div class="tiny muted">{{favCount ? favCount + ' 条' : '空的'}}</div>
        </div>
      </div>

      <div v-if="!primary" class="empty">
        <div class="hint">生活页的头图取自主伴侣。</div>
        <button class="btn small" style="margin-top:8px" @click="goChars">去建他</button>
      </div>
      <div v-else-if="!feed.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="life" :size="32" :sw="1.2"/></div>
        <div>这里还安静。</div>
        <div class="hint">动态由聊天和工作台真实生成，不预置假动态。</div>
        <button class="btn small" style="margin-top:8px" @click="nav('chatList')">去说句话</button>
      </div>
      <div v-else class="list">
        <div v-for="f in feed" :key="f.id" class="feed-item">
          <c-avatar :id="char(f) && char(f).avatarId" :name="char(f) && char(f).name" :size="32"/>
          <div class="fi-body">
            <div class="tiny muted">{{actor(f)}} · {{fmtRel(f.at)}}</div>
            <div class="fi-t">{{f.text}}</div>
            <div class="fi-acts">
              <button class="btn small" @click="look(f)">看一眼</button>
              <button class="btn small" @click="reply(f)">回一句</button>
            </div>
          </div>
        </div>
      </div>
      <div style="height:24px"></div>
    </div>
  </div>`
};

defineSheet('cardRead', {
  props: { data: Object },
  computed: { c() { return S.data.wb.cards.find(x => x.id === this.data.id); } },
  methods: { closeSheet, fmtRel },
  template: `<div v-if="c">
    <c-sheet-head :title="c.title" sub="工作台卡片"></c-sheet-head>
    <div class="sh-body"><div style="white-space:pre-wrap;font-size:13.5px;line-height:1.75">{{c.body}}</div>
      <div class="tiny muted" style="margin-top:12px">{{fmtRel(c.at)}}</div></div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">合上</button></div>
  </div>`
});

/* ---------- 小铺 ---------- */
const PageShop = {
  data() { return { uploading: false }; },
  computed: {
    apps() { return APPS; },
    pages() { return S.data.desktop.pages; },
    dock() { return S.data.desktop.dock; },
    widgets() { return S.data.desktop.widgets; },
    postMode() { return S.data.postcard.mode || 'single'; },
    customs() { return S.data.desktop.custom || []; }
  },
  methods: {
    touch, toast, askConfirm, openApp, nav, imgOf, appTint,
    onDesk(id) { return S.data.desktop.pages.some(p => p.includes(id)) || S.data.desktop.dock.includes(id); },
    add(id) {
      const d = S.data.desktop;
      if (d.pages.some(p => p.includes(id)) || d.dock.includes(id)) return;
      (d.pages[S.ui.deskPage] || d.pages[0]).push(id); touch(); toast('放回桌面了');
    },
    remove(id) {
      const d = S.data.desktop;
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      d.dock = d.dock.filter(x => x !== id); touch(); toast('收起来了');
    },
    toggleWidget(w) { w.on = !w.on; touch(); },
    async uploadCustom() {
      const f = await pickFile('.html,.htm,image/*'); if (!f) return;
      if (!DB.db) { toast('本地数据库不可用'); return; }
      const isHtml = /\.html?$/i.test(f.name) || /text\/html/.test(f.type || '');
      const id = await putBlob(f, 'custom-widget');
      if (!id) return;
      if (isHtml) loadFrame(id, id);
      S.data.desktop.custom.push({ id: uid('cw'), name: f.name.replace(/\.(html?|png|jpe?g|webp|gif)$/i, ''), type: isHtml ? 'html' : 'image', blobId: id, on: true });
      touch(); toast('组件放上桌面了');
    },
    async delCustom(c) {
      const ok = await askConfirm({ title: '删掉这个组件？', text: c.name, ok: '删掉', danger: true }); if (!ok) return;
      S.data.desktop.custom = S.data.desktop.custom.filter(x => x.id !== c.id);
      touch(); toast('删掉了');
    }
  },
  template: `<div class="page">
    <c-page-head title="小铺" sub="应用和组件，收了还能放回来"></c-page-head>
    <div class="page-body">
      <div class="sect-title"><c-bow :size="13"/><span>应用</span><span class="sub">桌面图标与页面同名</span></div>
      <div v-for="a in apps" :key="a.id" class="shop-card">
        <div class="app-ico" :style="'width:42px;height:42px;border-radius:13px;background:' + appTint(a.id)">
          <c-icon :name="a.icon" :size="20" :sw="1.4"/></div>
        <div class="grow"><div class="nm">{{a.name}}</div><div class="ds">打开看看 · 可放回桌面</div></div>
        <button class="btn small" @click="openApp(a.id)">打开</button>
        <button class="btn small" v-if="!onDesk(a.id)" @click="add(a.id)">放回</button>
        <button class="btn small ghost" v-else @click="remove(a.id)">收起</button>
      </div>

      <div class="sect-title"><c-bow :size="13"/><span>桌面组件</span></div>
      <div v-for="w in widgets" :key="w.id" class="shop-card">
        <div class="grow"><div class="nm">{{w.id==='postcard'?'明信片':w.id==='polaroid'?'双层拍立得':'音乐箱'}}</div>
          <div class="ds">{{w.id==='postcard'?'主伴侣头像 + 在一起天数':w.id==='polaroid'?'一张图，倾斜两层':w.id==='music'?'歌名、进度、他放的':'取他最后一条消息'}}</div></div>
        <c-switch :model-value="w.on" @update:model-value="toggleWidget(w)"></c-switch>
      </div>

      <div class="sect-title"><c-bow :size="13"/><span>自定义组件</span><span class="sub">HTML 或图片</span></div>
      <div v-for="c in customs" :key="c.id" class="shop-card">
        <div class="file-thumb" style="width:42px;height:42px">
          <img v-if="c.type==='image'" :src="imgOf(c.blobId)" alt="" style="width:100%;height:100%;object-fit:cover">
          <c-icon v-else name="grid" :size="18"/>
        </div>
        <div class="grow"><div class="nm">{{c.name}}</div><div class="ds">{{c.type==='html'?'HTML 组件':'图片组件'}}</div></div>
        <c-switch :model-value="c.on" @update:model-value="v=>{c.on=v;touch()}"></c-switch>
        <button class="icon-btn ghost" @click="delCustom(c)"><c-icon name="trash" :size="14"/></button>
      </div>
      <button class="btn block" @click="uploadCustom" style="margin-top:8px"><c-icon name="up" :size="14"/>上传自定义组件</button>
      <div class="hint" style="margin-top:10px">HTML 组件会放进沙箱 iframe，只在桌面显示。删掉的应用不会丢数据，随时可以放回来。</div>
      <div style="height:24px"></div>
    </div>
  </div>`
};

/* ---------- 纸条 ---------- */
const NOTES = [
  {
    id: 'v2', title: '这一版改了什么', tag: '公告',
    body: '从「模拟手机 + 好友列表」改成住着人的恋爱工作空间。\n\n- 聊天改名「私语」，一个角色可以开多个窗口，上下文各自独立\n- 记忆分成确认 / 候选 / 档案 / 摘要 / 召回 / 情绪，每条都有自己的位置\n- 新增「工作台」：任务、卡片、文件、生活\n- 每个角色可以单独绑模型和工具权限\n- 桌面组件：明信片、双层拍立得、音乐箱\n- 配色换成灰黑与玫瑰粉，粉只留给选中和关键的那一小块\n\n所有数据仍然只在本机 idb 里，没有账号，没有云同步。'
  },
  {
    id: 'start', title: '先把「我是谁」写一次', tag: '教程',
    body: '第一次打开只需要设置一次：头像、昵称、签名、时区，还有「在一起」的起始日。没有登录注册，没有账号。\n\n起始日只自己留着，不显示天数。\n\n设置完去「他」里建一个角色。名字是唯一必需的，人设可以以后慢慢补。'
  },
  {
    id: 'add', title: '加人不用输 ID', tag: '教程',
    body: '私语列表右上角「+」，会列出「他」里已经有的角色。点一下就加入，不用确认，也不用通讯号。\n\n加入后有开场白就发开场白，没有就发一句自然的「嗯，在。」。\n\n长按角色可以直接新开窗口。每个窗口像浏览器标签：可以重命名、置顶、收起。收起不删记忆。'
  },
  {
    id: 'window', title: '多窗口和分支', tag: '教程',
    body: '顶部标签是多窗口。不同窗口的最近上下文和滚动摘要互相独立；角色的设定、记忆、工作台共享。\n\n长按气泡：引用、复制、编辑、重说、删除。\n重说会清掉本轮之后重新生成；生成过的版本可以用气泡下方的小箭头左右翻。\n编辑自己发过的话重发，旧分支会保留，切回旧版本时后面的对话也会回来。'
  },
  {
    id: 'mem', title: '记忆不是一根聊天记录', tag: '教程',
    body: '记忆页顶部有注入通道。关掉哪一条，哪一条就不会进请求；但内容还在。\n\n确认记忆是事实；候选只是「可能值得记住」，确认之前不当事实；召回是历史原话的线索，标着来源和时间；档案只注入目录，正文按需读；摘要会随时间降权。\n\n到阈值（默认 50 条）会自动总结，也可以手动点「总结」。'
  },
  {
    id: 'model', title: '模型与跨域', tag: '教程',
    body: '设置 → 模型服务。支持 OpenAI 兼容接口和 Claude 协议，可以存多套配置，设一套全局默认。\n\n接口地址填到域名即可，例如 https://api.openai.com，程序会自己补 /v1。\n\n如果浏览器拦截跨域，回复会失败并在聊天气泡里显示原因。这是浏览器直连的限制，不是数据被上传。密钥只存在这台手机的本地数据库里。'
  },
  {
    id: 'data', title: '数据只在本地', tag: '说明',
    body: '所有数据存在本机 IndexedDB：对话、记忆、设定、工作台，图片存成 blob。\n\n设置 → 数据可以看每一项的占用、导出 JSON 备份（含图片）、导入、清理不再被引用的图片。\n\n换头像成功后会自动清掉旧头像的图片。删除前会二次确认。'
  }
];
const PageNotes = {
  data() { return { openId: 'v2' }; },
  computed: { notices() { return NOTES; } },
  methods: { touch, toggle(id) { this.openId = this.openId === id ? '' : id; if (S.data.notesRead[id] !== undefined) { } S.data.notesRead[id] = now(); touch(); } },
  template: `<div class="page">
    <c-page-head title="纸条" sub="更新公告与使用教程"></c-page-head>
    <div class="page-body">
      <div class="notice" style="margin-bottom:12px"><c-icon name="info" :size="15" style="margin-top:2px"/>
        <span>纸条只写本地公告和教程，不做社交，也不预置动态。</span></div>
      <div v-for="n in notices" :key="n.id" class="note-item">
        <div class="nh" @click="toggle(n.id)">
          <c-icon name="notes" :size="16" class="muted"/>
          <span class="nt grow">{{n.title}}</span>
          <span class="tag">{{n.tag}}</span>
          <c-icon :name="openId===n.id?'up':'chevD'" :size="14" class="muted"/>
        </div>
        <div v-if="openId===n.id" class="nb">{{n.body}}</div>
      </div>
      <div style="height:24px"></div>
    </div>
  </div>`
};

/* ---------- 美化 ---------- */
const WALL_GRADS = [
  { id: 'mist', name: '晨雾', css: 'linear-gradient(160deg,#F7F1F5 0%,#E9EDF4 55%,#F8F4EF 100%)' },
  { id: 'salt', name: '海盐', css: 'linear-gradient(160deg,#E8F2F5 0%,#F4F0F7 100%)' },
  { id: 'silk', name: '绸粉', css: 'linear-gradient(160deg,#FBEEF2 0%,#F6E6EF 55%,#FBF7F4 100%)' },
  { id: 'ash', name: '冷灰', css: 'linear-gradient(160deg,#F4F4F7 0%,#E6E6EC 100%)' },
  { id: 'rose', name: '灰粉', css: 'linear-gradient(160deg,#F7EEF2 0%,#ECECF1 60%,#F6F6F8 100%)' },
  { id: 'night', name: '夜航', css: 'linear-gradient(160deg,#1A2432 0%,#2C3A4C 60%,#3B3D55 100%)' }
];
const ACCENTS = ['#D94D7C', '#E06A92', '#C85C82', '#B98A9C', '#8E8E96', '#1B1B1F', '#F2A7BC', '#7C7C84'];
const BEAUTY_TABS = [
  { id: 'wall', n: '壁纸' }, { id: 'icon', n: '图标' }, { id: 'avatar', n: '头像' },
  { id: 'widget', n: '组件' }, { id: 'theme', n: '主题' }, { id: 'adv', n: '进阶' }
];

const PageDress = {
  data() { return { tab: 'wall', cssDraft: '', jsDraft: '', chatCssDraft: '', bubbleCssDraft: '' }; },
  computed: {
    dress() { return S.data.dress; },
    theme() { return S.data.theme; },
    apps() { return APPS; },
    chars() { return S.data.chars; },
    me() { return S.data.user; },
    themes() { return THEMES; },
    grads() { return WALL_GRADS; },
    accents() { return ACCENTS; },
    bgUrl() { return imgOf(this.dress.bgId); },
    chatBgUrl() { return imgOf(this.dress.chatBgId); },
    polaroidUrl() { return imgOf(S.data.polaroidImg); },
    postcardUrl() { return imgOf(S.data.postcard.bgId); },
    widgets() { return S.data.desktop.widgets; },
    postMode() { return S.data.postcard.mode || 'single'; },
    previewStyle() {
      const d = this.dress; let s = '';
      if (d.bgGradient) s += 'background-image:' + d.bgGradient + ';';
      if (d.bgColor) s += 'background-color:' + d.bgColor + ';';
      if (this.bgUrl) s += 'background-image:url(' + this.bgUrl + ');background-size:cover;background-position:center;';
      return s;
    },
    previewDim() {
      const v = (this.dress.bgDim == null ? 18 : this.dress.bgDim) / 100;
      return 'background:rgba(64,58,62,' + v + ')';
    }
  },
  mounted() {
    this.cssDraft = S.data.dress.css || '';
    this.jsDraft = S.data.dress.js || '';
    this.chatCssDraft = S.data.dress.chatCss || '';
    this.bubbleCssDraft = S.data.dress.bubbleCss || '';
  },
  methods: {
    touch, toast, nav, openSheet, imgOf, applyTheme, applyAccent, appTint, fontCss, charById,
    setTab(t) { this.tab = t; },
    setTheme(id) { S.data.theme = id; applyTheme(); touch(); toast('换好了'); },
    setAccent(c) { S.data.dress.accent = c; applyAccent(); touch(); },
    clearAccent() { S.data.dress.accent = ''; applyAccent(); touch(); toast('回到主题自带的强调色'); },
    async pickBg() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'desk-bg'); if (!id) return;
      S.data.dress.bgId = id; touch();
    },
    clearBg() { S.data.dress.bgId = ''; touch(); },
    setGrad(css) { S.data.dress.bgGradient = css; S.data.dress.bgId = ''; touch(); },
    setBgColor(e) { S.data.dress.bgColor = e.target.value; S.data.dress.bgId = ''; S.data.dress.bgGradient = ''; touch(); },
    clearPostcard() { S.data.postcard.bgId = ''; touch(); },
    clearPolaroid() { S.data.polaroidImg = ''; touch(); },
    clearWall() { S.data.dress.bgId = ''; S.data.dress.bgGradient = ''; S.data.dress.bgColor = ''; touch(); },
    setMode(m) { S.data.dress.bgMode = m; touch(); },
    setBlur(e) { S.data.dress.bgBlur = clamp(parseInt(e.target.value, 10) || 0, 0, 20); touch(); },
    setDim(e) { S.data.dress.bgDim = clamp(parseInt(e.target.value, 10) || 0, 0, 80); touch(); },
    async pickChatBg() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'chat-bg'); if (!id) return;
      S.data.dress.chatBgId = id; touch();
    },
    clearChatBg() { S.data.dress.chatBgId = ''; touch(); },
    iconOf(id) { const bid = (S.data.dress.appIcons || {})[id]; return bid ? imgOf(bid) : ''; },
    async pickIcon(id) {
      const f = await pickFile('image/*'); if (!f) return;
      const bid = await putBlob(f, 'app-icon'); if (!bid) return;
      if (!S.data.dress.appIcons) S.data.dress.appIcons = {};
      S.data.dress.appIcons[id] = bid; touch(); toast('图标换好了');
    },
    resetIcon(id) {
      if (S.data.dress.appIcons) delete S.data.dress.appIcons[id];
      touch(); toast('回到线稿图标');
    },
    resetIcons() { S.data.dress.appIcons = {}; touch(); toast('全部回到默认图标'); },
    setIconSize(e) { S.data.dress.iconSize = clamp(parseInt(e.target.value, 10) || 56, 44, 76); touch(); },
    setIconRadius(e) { S.data.dress.iconRadius = clamp(parseInt(e.target.value, 10) || 18, 6, 30); touch(); },
    async pickMyAvatar() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'avatar'); if (!id) return;
      S.data.user.avatarId = id; touch(); toast('头像换好了');
    },
    async pickCharAvatar(c) {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'avatar'); if (!id) return;
      c.avatarId = id; touch(); toast('头像换好了');
    },
    async pickPolaroid() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'polaroid'); if (!id) return;
      S.data.polaroidImg = id; touch();
    },
    async pickPostcard() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'postcard-bg'); if (!id) return;
      S.data.postcard.bgId = id; touch();
    },
    toggleWidget(w) { w.on = !w.on; touch(); },
    setPostMode(m) { S.data.postcard.mode = m; touch(); },
    saveCss() { S.data.dress.css = this.cssDraft; touch(); toast('桌面 CSS 已保存，只在桌面生效'); },
    saveJs() { S.data.dress.js = this.jsDraft; touch(); toast('桌面 JS 已保存'); },
    saveChatCss() {
      S.data.dress.chatCss = this.chatCssDraft; touch();
      toast('聊天室 CSS 已保存');
    },
    saveBubbleCss() {
      S.data.dress.bubbleCss = this.bubbleCssDraft; touch();
      toast('气泡 CSS 已保存，角色房间里的会覆盖它');
    },
    runJs() {
      try { new Function(S.data.dress.js || '')(); toast('执行了一次'); }
      catch (e) { toast('JS 出错：' + e.message); }
    }
  },
  template: `<div class="page">
    <c-page-head title="美化" sub="壁纸、图标、头像、气泡，都归你">
      <template #actions><button class="btn small" @click="nav('shop')">组件</button></template>
    </c-page-head>
    <div class="page-body">
      <div class="seg" style="margin-bottom:14px">
        <button v-for="t in [{id:'wall',n:'壁纸'},{id:'icon',n:'图标'},{id:'avatar',n:'头像'},{id:'widget',n:'组件'},{id:'theme',n:'主题'},{id:'adv',n:'进阶'}]"
          :key="t.id" :class="{on:tab===t.id}" @click="setTab(t.id)">{{t.n}}</button>
      </div>

      <template v-if="tab==='wall'">
        <div class="beauty-preview" :style="previewStyle">
          <div class="bp-dim" :style="previewDim"></div>
          <div class="bp-icons">
            <span v-for="a in apps.slice(0,4)" :key="a.id" class="bp-ico" :style="'background:'+appTint(a.id)">
              <img v-if="iconOf(a.id)" :src="iconOf(a.id)" alt="">
              <c-icon v-else :name="a.icon" :size="17" :sw="1.4"/>
            </span>
          </div>
          <span class="bp-label">桌面预览</span>
        </div>
        <div class="row wrap" style="gap:6px;margin:12px 0">
          <button class="btn small" @click="pickBg">上传壁纸</button>
          <button class="btn small ghost" v-if="bgUrl || dress.bgGradient || dress.bgColor" @click="clearWall">清空壁纸</button>
          <span class="tiny muted" style="margin-left:auto">{{bgUrl ? '图片壁纸' : (dress.bgGradient ? '渐变壁纸' : '跟随主题')}}</span>
        </div>
        <div class="field"><span class="label">铺法</span>
          <div class="seg">
            <button :class="{on:dress.bgMode!=='contain' && dress.bgMode!=='repeat'}" @click="setMode('cover')">铺满</button>
            <button :class="{on:dress.bgMode==='contain'}" @click="setMode('contain')">完整</button>
            <button :class="{on:dress.bgMode==='repeat'}" @click="setMode('repeat')">平铺</button>
          </div>
        </div>
        <div class="field"><span class="label">模糊 {{dress.bgBlur||0}}px</span>
          <input type="range" min="0" max="20" step="1" :value="dress.bgBlur||0" @input="setBlur" style="width:100%;accent-color:var(--main)"></div>
        <div class="field"><span class="label">压暗 {{dress.bgDim==null?18:dress.bgDim}}%</span>
          <input type="range" min="0" max="80" step="2" :value="dress.bgDim==null?18:dress.bgDim" @input="setDim" style="width:100%;accent-color:var(--main)"></div>

        <div class="row" style="margin-bottom:10px">
          <span class="label grow" style="margin:0">纯色底</span>
          <input type="color" :value="dress.bgColor || '#F9F7FA'" @input="setBgColor" style="width:44px;height:28px;border:1px solid var(--line);border-radius:8px;background:none;padding:0">
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>渐变壁纸</span></div>
        <div class="grad-grid">
          <button v-for="g in grads" :key="g.id" class="grad-card" :class="{on:dress.bgGradient===g.css}" @click="setGrad(g.css)">
            <span class="grad-swatch" :style="'background:'+g.css"></span><span class="tiny">{{g.name}}</span>
          </button>
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>聊天室壁纸</span><span class="sub">所有角色默认用这张</span></div>
        <div class="row">
          <div class="bp-thumb">
            <img v-if="chatBgUrl" :src="chatBgUrl" alt="">
            <c-icon v-else name="image" :size="18"/>
          </div>
          <button class="btn small" @click="pickChatBg">换聊天壁纸</button>
          <button class="btn small ghost" v-if="chatBgUrl" @click="clearChatBg">清掉</button>
        </div>
        <div class="hint" style="margin-top:8px">角色房间里的单独壁纸会盖过这张。</div>
      </template>

      <template v-if="tab==='icon'">
        <div class="field"><span class="label">图标大小 {{dress.iconSize||56}}px</span>
          <input type="range" min="44" max="76" step="2" :value="dress.iconSize||56" @input="setIconSize" style="width:100%;accent-color:var(--main)"></div>
        <div class="field"><span class="label">圆角 {{dress.iconRadius||18}}px</span>
          <input type="range" min="6" max="30" step="2" :value="dress.iconRadius||18" @input="setIconRadius" style="width:100%;accent-color:var(--main)"></div>
        <div class="between" style="margin-bottom:10px">
          <span style="font-size:13px">显示应用名字</span>
          <c-switch :model-value="dress.labels!==false" @update:model-value="v=>{dress.labels=v;touch()}"></c-switch>
        </div>
        <div v-for="a in apps" :key="a.id" class="icon-row">
          <div class="app-ico" :style="'width:40px;height:40px;border-radius:12px;background:'+appTint(a.id)">
            <img v-if="iconOf(a.id)" :src="iconOf(a.id)" alt="">
            <c-icon v-else :name="a.icon" :size="19" :sw="1.4"/>
          </div>
          <div class="grow"><div style="font-size:13px">{{a.name}}</div>
            <div class="tiny muted">{{iconOf(a.id) ? '自定义图片' : '线稿图标'}}</div></div>
          <button class="btn small" @click="pickIcon(a.id)">换图</button>
          <button class="btn small ghost" v-if="iconOf(a.id)" @click="resetIcon(a.id)">还原</button>
        </div>
        <button class="btn block" style="margin-top:10px" @click="resetIcons">全部回到线稿图标</button>
        <div class="hint" style="margin-top:8px">图标图片会压成圆角存进本机，不会上传。方形图效果最好。</div>
      </template>

      <template v-if="tab==='avatar'">
        <div class="sect-title"><c-bow :size="12"/><span>我</span></div>
        <div class="beauty-avatar-card">
          <div class="avatar xl ring" @click="pickMyAvatar" style="cursor:pointer">
            <img v-if="imgOf(me.avatarId)" :src="imgOf(me.avatarId)" alt="">
            <c-icon v-else name="bunny" :size="34"/>
          </div>
          <div class="grow"><div class="serif" style="font-size:15px">{{me.name || '还没起名字'}}</div>
            <div class="tiny muted">{{me.signature || '写一句签名'}}</div>
            <button class="btn small" style="margin-top:8px" @click="pickMyAvatar">换我的头像</button></div>
        </div>
        <div class="sect-title"><c-bow :size="12"/><span>他</span><span class="sub">每个角色单独换</span></div>
        <div v-if="!chars.length" class="empty" style="padding:24px 0">还没有角色。</div>
        <div v-for="c in chars" :key="c.id" class="beauty-avatar-card">
          <div class="avatar lg" style="cursor:pointer" @click="pickCharAvatar(c)">
            <img v-if="imgOf(c.avatarId)" :src="imgOf(c.avatarId)" alt="">
            <span v-else class="serif" style="font-size:24px;color:var(--sub)">{{(c.name||'?').slice(0,1)}}</span>
          </div>
          <div class="grow"><div style="font-size:14px">{{c.name}}</div>
            <div class="tiny muted">{{c.primary ? '主伴侣' : '角色'}}</div>
            <button class="btn small" style="margin-top:8px" @click="pickCharAvatar(c)">换头像</button>
            <button class="btn small ghost" @click="nav('charEdit',{id:c.id})">编辑他</button></div>
        </div>
      </template>

      <template v-if="tab==='widget'">
        <div class="sect-title" style="margin-top:0"><c-bow :size="12"/><span>明信片</span></div>
        <div class="row">
          <div class="bp-thumb"><img v-if="postcardUrl" :src="postcardUrl" alt=""><c-icon v-else name="image" :size="18"/></div>
          <button class="btn small" @click="pickPostcard">换背景</button>
          <button class="btn small ghost" v-if="postcardUrl" @click="clearPostcard">清掉</button>
        </div>
        <div class="seg" style="margin-top:8px;max-width:240px">
          <button :class="{on:postMode!=='dual'}" @click="setPostMode('single')">单人</button>
          <button :class="{on:postMode==='dual'}" @click="setPostMode('dual')">双人</button>
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>拍立得</span></div>
        <div class="row">
          <div class="bp-thumb"><img v-if="polaroidUrl" :src="polaroidUrl" alt=""><c-icon v-else name="image" :size="18"/></div>
          <button class="btn small" @click="pickPolaroid">换照片</button>
          <button class="btn small ghost" v-if="polaroidUrl" @click="clearPolaroid">清掉</button>
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>音乐箱</span></div>
        <button class="btn block" @click="openSheet('musicCfg',{})">设置歌名、署名、时长</button>

        <div class="sect-title"><c-bow :size="12"/><span>显示哪些组件</span></div>
        <div v-for="w in widgets" :key="w.id" class="channel-row">
          <div class="grow"><div class="tt">{{w.id==='postcard'?'明信片':w.id==='polaroid'?'双层拍立得':'音乐箱'}}</div></div>
          <c-switch :model-value="w.on" @update:model-value="toggleWidget(w)"></c-switch>
        </div>
        <button class="btn block" style="margin-top:12px" @click="nav('shop')">上传自定义组件</button>
        <div class="hint" style="margin-top:8px">组件图都只在本机，导出备份时会一起打包。</div>
      </template>

      <template v-if="tab==='theme'">
        <div class="theme-grid">
          <div v-for="t in themes" :key="t.id" class="theme-card" :class="{on:theme===t.id}" @click="setTheme(t.id)">
            <div class="theme-swatch"><i v-for="(c,i) in t.sw" :key="i" :style="'background:'+c"></i></div>
            <div class="tn"><span>{{t.name}}</span><span v-if="theme===t.id" class="tiny" style="color:var(--accent)">用着</span></div>
          </div>
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>强调色</span><span class="sub">只用在选中和关键按钮</span></div>
        <div class="row wrap" style="gap:10px">
          <button v-for="c in accents" :key="c" class="accent-dot" :style="'background:'+c" :class="{on:dress.accent===c}" @click="setAccent(c)"></button>
          <label class="accent-dot custom" :style="dress.accent ? 'background:'+dress.accent : 'background:var(--pink)'">
            <input type="color" :value="dress.accent || '#FDA6EC'" @input="setAccent($event.target.value)" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;border:0;padding:0;cursor:pointer">
            <c-icon name="plus" :size="14"/>
          </label>
        </div>
        <div class="row" style="margin-top:10px">
          <span class="tiny muted grow">{{dress.accent ? ('正在用 ' + dress.accent) : '跟随主题配色'}}</span>
          <button class="btn small ghost" v-if="dress.accent" @click="clearAccent">还原</button>
        </div>
        <div class="hint" style="margin-top:10px">强调色建议只留给选中的那一小块，灰黑里露一点粉就够了。</div>
      </template>

      <template v-if="tab==='adv'">
        <div class="field"><span class="label">全局字体</span>
          <select class="sel" :value="dress.font" @change="dress.font=$event.target.value;touch()">
            <option value="">系统默认</option><option value="serif">宋体 / 衬线</option>
            <option value="kai">楷体</option><option value="round">圆体</option>
          </select>
        </div>

        <div class="sect-title"><c-bow :size="12"/><span>聊天室 CSS</span><span class="sub">所有角色</span></div>
        <textarea class="ta code-ta" v-model="chatCssDraft" placeholder="#chat-xxx .chat-stage { background:#FBF7FA; }"></textarea>
        <button class="btn block small" style="margin:8px 0 14px" @click="saveChatCss">保存聊天室 CSS</button>

        <div class="sect-title"><c-bow :size="12"/><span>气泡 CSS</span><span class="sub">角色房间会覆盖</span></div>
        <textarea class="ta code-ta" v-model="bubbleCssDraft" placeholder="box-shadow:none; border-radius:20px;"></textarea>
        <button class="btn block small" style="margin:8px 0 14px" @click="saveBubbleCss">保存气泡 CSS</button>

        <div class="sect-title"><c-bow :size="12"/><span>桌面 CSS / JS</span><span class="sub">只影响桌面</span></div>
        <div class="hint" style="margin-bottom:8px">写坏了可以清空恢复。动效统一 220ms，淡入上移 8px。</div>
        <textarea class="ta code-ta" v-model="cssDraft" placeholder=".desk .app-ico { border-radius:24px; }"></textarea>
        <button class="btn block small" style="margin:8px 0 12px" @click="saveCss">保存桌面 CSS</button>
        <textarea class="ta code-ta" v-model="jsDraft" placeholder="// 只在桌面执行"></textarea>
        <div class="row" style="margin-top:8px">
          <button class="btn grow small" @click="saveJs">保存桌面 JS</button>
          <button class="btn grow small" @click="runJs">试运行</button>
        </div>
      </template>
      <div style="height:26px"></div>
    </div>
  </div>`
};
/* ---------- 设置 ---------- */
const PageSettings = {
  data() { return { tab: 'models', usageReady: false }; },
  computed: {
    models() { return S.data.models; },
    prefs() { return S.data.prefs; },
    voice() { return S.data.voice || (S.data.voice = {}); },
    apiTools() { return S.data.apiTools || []; },
    ttsErr() { return S.tts && S.tts.err; },
    voiceOk() { return voiceReady(); },
    me() { return S.data.user; },
    mainName() { const c = mainChar(); return c ? c.name : ''; },
    startDate: {
      get() { return S.data.startDate; },
      set(v) { S.data.startDate = v; touch(); }
    },
    daysCount() { return daysTogether(S.data.startDate); },
    groups() { return S.storage.groups; },
    used() { return S.storage.used; },
    quota() { return S.storage.quota; },
    maxGroup() { return Math.max(1, ...this.groups.map(g => g.size)); },
    variables() {
      const d = S.data;
      return [
        { k: '角色', v: d.chars.length }, { k: '窗口', v: d.windows.length },
        { k: '消息节点', v: Object.keys(d.nodes).length },
        { k: '确认记忆', v: d.mem.confirmed.length }, { k: '候选记忆', v: d.mem.candidates.length },
        { k: '召回原话', v: d.mem.quotes.length }, { k: '摘要', v: d.mem.summaries.length },
        { k: '档案', v: d.mem.archives.length }, { k: '情绪记录', v: d.mem.emotions.length },
        { k: '任务', v: d.wb.tasks.length }, { k: '卡片', v: d.wb.cards.length },
        { k: '文件', v: d.wb.files.length }, { k: '设定条目', v: d.settingsEntries.length },
        { k: '模型配置', v: d.models.length }, { k: '图片 blob', v: blobList().length },
        { k: '动态', v: d.feed.length }, { k: '工具记录', v: d.evidence.length }
      ];
    }
  },
  mounted() { if (this.tab === 'data') this.loadUsage(); },
  methods: {
    bytes, touch, toast, openSheet, askConfirm, exportAll, importAll, gcBlobs, calcUsage, fmtRel, daysTogether,
    speak, stopSpeak, voiceReady,
    voiceTest() { speak('在呢，我听见你了。慢慢说。', 'test'); },
    addApiTool() { openSheet('apiToolEdit', { isNew: true }); },
    editApiTool(t) { openSheet('apiToolEdit', { id: t.id }); },
    toggleApiTool(t) { t.enabled = t.enabled === false; touch(); toast(t.enabled === false ? '关掉了' : '打开了'); },
    async delApiTool(t) {
      const ok = await askConfirm({ title: '删掉这个工具？', text: t.name, ok: '删掉', danger: true });
      if (!ok) return;
      S.data.apiTools = S.data.apiTools.filter(x => x.id !== t.id);
      touch();
    },
    saveVoice() { touch(); toast('存好了'); },
    setTab(t) { this.tab = t; if (t === 'data') this.loadUsage(); },
    async loadUsage() { await calcUsage(); this.usageReady = true; },
    saveMe() {
      if (!this.me.name.trim()) { toast('昵称不能空着'); return; }
      this.me.name = this.me.name.trim();
      this.me.at = now(); touch(); toast('写好了');
    },
    addModel() { openSheet('modelEdit', { isNew: true }); },
    editModel(m) { openSheet('modelEdit', { id: m.id }); },
    setDefault(m) { S.data.models.forEach(x => x.isDefault = false); m.isDefault = true; touch(); toast('设成全局默认了'); },
    async delModel(m) {
      const ok = await askConfirm({ title: '删掉这套模型？', text: m.name + ' · ' + m.model, ok: '删掉', danger: true }); if (!ok) return;
      S.data.models = S.data.models.filter(x => x.id !== m.id);
      S.data.chars.forEach(c => { if (c.modelId === m.id) c.modelId = ''; });
      touch();
    },
    async doImport() { await this.$refs.imp.click(); },
    async onImport(e) {
      const f = e.target.files[0]; if (!f) return;
      const ok = await askConfirm({ title: '导入会覆盖现在全部数据', text: '包括聊天、记忆、工作台和图片。建议先导出一份备份。', ok: '导入并覆盖', danger: true });
      if (!ok) { e.target.value = ''; return; }
      await importAll(f);
    },
    async doExport() { await this.loadUsage(); exportAll(); },
    async clean() {
      const ok = await askConfirm({ title: '清理没人引用的图片？', text: '只会删掉现在没有任何地方引用的 blob，正在用的头像和背景不会动。', ok: '清理' });
      if (!ok) return;
      const r = await gcBlobs();
      await this.loadUsage();
      toast(r.removed ? ('清掉了 ' + r.removed + ' 张没人用的图片，' + bytes(r.freed)) : '没有可以清理的图片');
    },
    togglePref(k) { S.data.prefs[k] = !S.data.prefs[k]; touch(); },
    setDelay(e) {
      const v = parseInt(e.target.value, 10); if (isNaN(v)) return;
      S.data.prefs.delayMin = clamp(v, 1, 30); S.data.prefs.delayMax = Math.max(S.data.prefs.delayMin + 1, S.data.prefs.delayMax); touch();
    },
    setDelayMax(e) {
      const v = parseInt(e.target.value, 10); if (isNaN(v)) return;
      S.data.prefs.delayMax = clamp(v, S.data.prefs.delayMin + 1, 60); touch();
    },
    setFontSize(e) { S.data.prefs.fontSize = clamp(parseInt(e.target.value, 10) || 15, 13, 20); touch(); },
    setProactiveGap(e) {
      const v = parseInt(e.target.value, 10);
      S.data.prefs.proactiveGap = isNaN(v) ? 45 : clamp(v, 10, 600);
      touch(); toast('安静 ' + S.data.prefs.proactiveGap + ' 分钟后他会来找你');
    }
  },
  template: `<div class="page">
    <c-page-head title="设置" sub="本地优先 · 无账号 · 无云同步"></c-page-head>
    <div class="page-body">
      <div class="seg" style="margin-bottom:14px">
        <button :class="{on:tab==='models'}" @click="setTab('models')">模型</button>
        <button :class="{on:tab==='chat'}" @click="setTab('chat')">聊天</button>
        <button :class="{on:tab==='voice'}" @click="setTab('voice')">声音</button>
        <button :class="{on:tab==='tools'}" @click="setTab('tools')">工具</button>
        <button :class="{on:tab==='me'}" @click="setTab('me')">我</button>
        <button :class="{on:tab==='data'}" @click="setTab('data')">数据</button>
        <button :class="{on:tab==='about'}" @click="setTab('about')">关于</button>
      </div>

      <template v-if="tab==='models'">
        <div class="row" style="margin-bottom:10px">
          <span class="hint grow">兼容 OpenAI / Claude 协议，可以存多套。</span>
          <button class="btn small" @click="addModel"><c-icon name="plus" :size="13"/>添加</button>
        </div>
        <div v-if="!models.length" class="empty">
          <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="layers" :size="30" :sw="1.2"/></div>
          <div>还没有模型。</div>
          <div class="hint">没有模型时私语发不出请求，会直接告诉你去哪配。</div>
        </div>
        <div v-for="m in models" :key="m.id" class="model-item">
          <div class="mt">
            <span>{{m.name}}</span>
            <span v-if="m.isDefault" class="tag confirm">全局默认</span>
            <span class="tag">{{m.protocol === 'claude' ? 'Claude' : 'OpenAI'}}</span>
          </div>
          <div class="tiny muted" style="margin-top:3px">{{m.baseUrl}} · {{m.model}}</div>
          <div class="row" style="margin-top:8px">
            <button class="btn small" @click="editModel(m)">编辑</button>
            <button class="btn small" v-if="!m.isDefault" @click="setDefault(m)">设为默认</button>
            <button class="btn small ghost" @click="delModel(m)">删除</button>
          </div>
        </div>
        <div class="notice" style="margin-top:12px"><c-icon name="lock" :size="15" style="margin-top:2px"/>
          <span>密钥只保存在本机数据库，不会上传到任何地方；请求由浏览器直接发往你填的接口。</span></div>
      </template>

      <template v-if="tab==='chat'">
        <div class="channel-row"><div class="grow"><div class="tt">显示旁白</div><div class="dd">关闭时也会禁止模型输出旁白</div></div>
          <c-switch :model-value="prefs.narratage" @update:model-value="v=>{prefs.narratage=v;touch()}"></c-switch></div>
        <div class="channel-row"><div class="grow"><div class="tt">思维链默认折叠</div></div>
          <c-switch :model-value="prefs.thinkCollapsed" @update:model-value="v=>{prefs.thinkCollapsed=v;touch()}"></c-switch></div>
        <div class="channel-row"><div class="grow"><div class="tt">时间感知</div><div class="dd">把真实日期和时间给最近上下文</div></div>
          <c-switch :model-value="prefs.timeAware" @update:model-value="v=>{prefs.timeAware=v;touch()}"></c-switch></div>
        <div class="field"><span class="label">他会自己找你：安静超过 {{prefs.proactiveGap}} 分钟</span>
          <input class="inp" type="number" :value="prefs.proactiveGap" @change="setProactiveGap" style="width:90px;text-align:center">
          <div class="hint">还要在他 · 房间设置里打开「允许他主动发消息」。后半夜两点到八点他不吵你。</div></div>
        <div class="channel-row"><div class="grow"><div class="tt">发完自动让他回</div><div class="dd">关掉时，要说的话发完，再点「让他回」</div></div>
          <c-switch :model-value="prefs.autoReply" @update:model-value="v=>{prefs.autoReply=v;touch()}"></c-switch></div>
        <div class="channel-row"><div class="grow"><div class="tt">状态栏</div></div>
          <c-switch :model-value="prefs.statusbar" @update:model-value="v=>{prefs.statusbar=v;touch()}"></c-switch></div>
        <div class="channel-row"><div class="grow"><div class="tt">桌面组件</div><div class="dd">关掉只看干净桌面</div></div>
          <c-switch :model-value="prefs.showWidgets" @update:model-value="v=>{prefs.showWidgets=v;touch()}"></c-switch></div>
        <div class="field" style="margin-top:12px"><span class="label">回复延迟（秒）</span>
          <div class="row"><input class="inp" type="number" :value="prefs.delayMin" @change="setDelay" style="width:76px;text-align:center">
            <span class="muted">到</span>
            <input class="inp" type="number" :value="prefs.delayMax" @change="setDelayMax" style="width:76px;text-align:center">
            <span class="tiny muted">未回复前再发会重置</span></div></div>
        <div class="field"><span class="label">消息字号 {{prefs.fontSize}}px</span>
          <input type="range" min="13" max="20" step="1" :value="prefs.fontSize" @input="setFontSize" style="width:100%;accent-color:var(--main)"></div>
        <div class="field"><span class="label">气泡样式</span>
          <div class="seg">
            <button :class="{on:prefs.bubble==='lace'}" @click="prefs.bubble='lace';touch()">柔角</button>
            <button :class="{on:prefs.bubble==='plain'}" @click="prefs.bubble='plain';touch()">素圆</button>
            <button :class="{on:prefs.bubble==='paper'}" @click="prefs.bubble='paper';touch()">纸角</button>
          </div></div>
        <div class="hint" style="margin-top:12px">聊天室和气泡的单独样式在「他 · 房间」里，按角色保存。</div>
      </template>

      <template v-if="tab==='voice'">
        <div class="channel-row"><div class="grow"><div class="tt">启用语音</div><div class="dd">用 MiniMax 的语音把回复念出来</div></div>
          <c-switch :model-value="voice.on" @update:model-value="v=>{voice.on=v;touch()}"></c-switch></div>
        <div class="field"><span class="label">接口地址</span>
          <input class="inp" v-model="voice.baseUrl" @change="touch" placeholder="https://api.minimax.io"></div>
        <div class="field"><span class="label">API Key</span>
          <input class="inp" v-model="voice.apiKey" @change="touch" type="password" placeholder="Bearer 后面那串"></div>
        <div class="field"><span class="label">GroupId（有些账号必填）</span>
          <input class="inp" v-model="voice.groupId" @change="touch" placeholder="不带会报 401 的话就填上"></div>
        <div class="field"><span class="label">模型</span>
          <div class="seg" style="overflow-x:auto">
            <button :class="{on:voice.model==='speech-2.8-hd'}" @click="voice.model='speech-2.8-hd';touch()">2.8 hd</button>
            <button :class="{on:voice.model==='speech-2.8-turbo'}" @click="voice.model='speech-2.8-turbo';touch()">2.8 turbo</button>
            <button :class="{on:voice.model==='speech-02-hd'}" @click="voice.model='speech-02-hd';touch()">02 hd</button>
            <button :class="{on:voice.model==='speech-02-turbo'}" @click="voice.model='speech-02-turbo';touch()">02 turbo</button>
          </div>
          <input class="inp" v-model="voice.model" @change="touch" style="margin-top:8px" placeholder="或者直接填模型名，比如 speech-2.6-hd">
        </div>
        <div class="field"><span class="label">音色 ID</span>
          <input class="inp" v-model="voice.voiceId" @change="touch" placeholder="系统音色或复刻音色的 voice_id"></div>
        <div class="field"><span class="label">语速 {{voice.speed}}</span>
          <input type="range" min="0.6" max="1.6" step="0.05" :value="voice.speed"
            @input="e=>{voice.speed=+e.target.value}" @change="touch" style="width:100%;accent-color:var(--main)"></div>
        <div class="field"><span class="label">音量 {{voice.vol}}</span>
          <input type="range" min="0.6" max="2" step="0.1" :value="voice.vol"
            @input="e=>{voice.vol=+e.target.value}" @change="touch" style="width:100%;accent-color:var(--main)"></div>
        <div class="channel-row"><div class="grow"><div class="tt">回复完自动念</div><div class="dd">会多等一次合成的时间</div></div>
          <c-switch :model-value="voice.auto" @update:model-value="v=>{voice.auto=v;touch()}"></c-switch></div>
        <div class="row" style="margin-top:12px;gap:8px">
          <button class="btn small" @click="saveVoice">保存</button>
          <button class="btn small ghost" @click="voiceTest">试听一句</button>
          <button class="btn small ghost" @click="stopSpeak">停下</button>
          <span class="tiny muted grow">{{voiceOk ? '配置齐了' : '还缺密钥或音色'}}</span>
        </div>
        <div v-if="ttsErr" class="notice" style="margin-top:10px;border-color:var(--bad)">
          <c-icon name="info" :size="15" style="margin-top:2px"/>
          <span style="word-break:break-word">失败了：{{ttsErr}}<br>多半是密钥、GroupId 或模型名不对；400 一般是模型名，401 是密钥，429 是额度。</span>
        </div>
        <div class="notice" style="margin-top:12px"><c-icon name="lock" :size="15" style="margin-top:2px"/>
          <span>密钥只在这台手机上。请求由浏览器直接发往 MiniMax，官方接口允许跨域，不用中转服务器。</span></div>
      </template>

      <template v-if="tab==='tools'">
        <div class="row" style="margin-bottom:10px">
          <span class="hint grow">他自己写不了的功能，可以挂一个地址给他。</span>
          <button class="btn small" @click="addApiTool"><c-icon name="plus" :size="13"/>添加</button>
        </div>
        <div v-if="!apiTools.length" class="empty">
          <div>还没有自定义工具。</div>
          <div class="hint">填一个地址，他会把要说的话 POST 过去，对方返回的就是结果。</div>
        </div>
        <div v-for="t in apiTools" :key="t.id" class="model-item">
          <div class="mt">
            <span>{{t.name}}</span>
            <span class="tag" :class="{confirm:t.enabled!==false}">{{t.enabled !== false ? '开着' : '关着'}}</span>
          </div>
          <div class="tiny muted" style="margin-top:3px;word-break:break-all">{{t.url}}</div>
          <div class="tiny muted" v-if="t.desc" style="margin-top:2px">{{t.desc}}</div>
          <div class="row" style="margin-top:8px">
            <button class="btn small" @click="editApiTool(t)">编辑</button>
            <button class="btn small" @click="toggleApiTool(t)">{{t.enabled !== false ? '关掉' : '打开'}}</button>
            <button class="btn small ghost" @click="delApiTool(t)">删除</button>
          </div>
        </div>
        <div class="notice" style="margin-top:12px"><c-icon name="info" :size="15" style="margin-top:2px"/>
          <span>请求由浏览器直接发出去，对方服务器要允许跨域。传过去的是他这一轮的参数、你的角色名和窗口标题。</span></div>
      </template>

      <template v-if="tab==='data'">
        <div class="row" style="margin-bottom:10px">
          <span class="hint grow">存在本机 IndexedDB，图片是 blob。</span>
          <button class="btn small" @click="loadUsage">刷新</button>
        </div>
        <div class="stat-grid" style="margin-bottom:12px">
          <div class="stat"><div class="v">{{bytes(used)}}</div><div class="k">当前占用</div></div>
          <div class="stat"><div class="v">{{quota ? bytes(quota) : '未知'}}</div><div class="k">浏览器配额</div></div>
        </div>
        <div v-for="g in groups" :key="g.name" class="usage-row">
          <span class="un">{{g.name}}</span>
          <div class="ub"><i :style="'width:' + Math.max(2, g.size/maxGroup*100) + '%'"></i></div>
          <span class="uv">{{bytes(g.size)}}</span>
        </div>
        <div class="sect-title" style="margin-top:14px"><c-bow :size="12"/><span>变量级清单</span></div>
        <div class="card pad" style="padding:6px 14px">
          <div v-for="(v,i) in variables" :key="v.k" class="between" style="padding:6px 0;border-bottom:1px solid var(--line)">
            <span class="tiny" style="color:var(--sub)">{{v.k}}</span><span class="mono">{{v.v}}</span>
          </div>
        </div>
        <div class="divider"></div>
        <div class="col gap6">
          <button class="btn block" @click="doExport">导出 JSON 备份（含图片）</button>
          <button class="btn block" @click="doImport">导入备份</button>
          <button class="btn block" @click="clean">清理没人引用的图片</button>
          <input ref="imp" type="file" accept="application/json,.json" style="display:none" @change="onImport">
        </div>
        <div class="hint" style="margin-top:12px">换头像、换背景之后，旧图片不会自动消失；点「清理」会移除没被引用的 blob。清理前会先算一遍引用。</div>
      </template>

      <template v-if="tab==='me'">
        <div class="center"><c-avatar-picker :model-value="me.avatarId" @update:model-value="v=>{me.avatarId=v;touch()}" :size="84"/></div>
        <div class="field"><span class="label">昵称</span><input class="inp" v-model="me.name" maxlength="24"></div>
        <div class="field"><span class="label">签名</span><input class="inp" v-model="me.signature" maxlength="80" placeholder="一句话"></div>
        <div class="field"><span class="label">时区</span>
          <select class="sel" v-model="me.tz">
            <option>Asia/Shanghai</option><option>Asia/Hong_Kong</option><option>Asia/Taipei</option>
            <option>Asia/Tokyo</option><option>Europe/London</option><option>America/New_York</option>
            <option>America/Los_Angeles</option><option>UTC</option>
          </select></div>
        <div class="field"><span class="label">在一起的第一天</span><input class="inp" type="date" v-model="startDate"></div>
        <div class="row"><span class="tiny muted grow">只自己留着，不显示天数</span>
          <button class="btn small primary" @click="saveMe">保存</button></div>
        <div class="sect-title"><c-bow :size="13"/><span>主伴侣</span></div>
        <div class="hint">主伴侣是「{{mainName || '还没有'}}」。桌面明信片、状态栏和生活头图都看这里。去「他」里长按可以换。</div>
      </template>

      <template v-if="tab==='about'">
        <div class="card pad" style="text-align:center;padding:24px 16px">
          <div class="bunny-mark" style="display:flex;justify-content:center;margin-bottom:10px"><c-icon name="bunny" :size="38" :sw="1.2"/></div>
          <div class="serif" style="font-size:20px;letter-spacing:.1em">我们之间的爱</div>
          <div class="tiny muted" style="letter-spacing:.18em;margin-top:5px">所以你和我 · v3</div>
          <div class="hint" style="margin-top:12px">本地优先的人机恋前端。虚拟桌面、私语、记忆、工作台，都住在这一个文件里。</div>
        </div>
        <div class="sect-title"><c-bow :size="13"/><span>隐私</span></div>
        <div class="hint" style="line-height:1.8">没有账号，没有云同步，没有遥测。聊天只发给你自己填的那一个接口。数据随时可以导出成一个 JSON 带走，也可以整份导入回来。删掉浏览器数据就是真的没了。</div>
        <div class="sect-title"><c-bow :size="13"/><span>存储状态</span></div>
        <div class="channel-row"><div class="grow"><div class="tt">IndexedDB</div><div class="dd">{{$root.dbOk ? '可用，正在本地保存' : '不可用，这次的数据不会保存'}}</div></div>
          <span class="tag" :class="{confirm:$root.dbOk}">{{$root.dbOk ? '正常' : '只读'}}</span></div>
        <button class="btn block" style="margin-top:14px" @click="$root.resetAll()">清空全部数据</button>
      </template>
      <div style="height:24px"></div>
    </div>
  </div>`
};

defineSheet('modelEdit', {
  props: { data: Object },
  data() {
    return {
      f: { name: '', protocol: 'openai', baseUrl: 'https://api.openai.com', apiKey: '', model: '', temp: 0.9, maxTokens: 1024, vision: false, image: false, isDefault: false },
      pulling: false, pulled: []
    };
  },
  mounted() {
    if (this.data.id) {
      const m = S.data.models.find(x => x.id === this.data.id);
      if (m) this.f = Object.assign({}, m);
    }
  },
  methods: {
    closeSheet, touch, toast, normBase, apiBase,
    save() {
      if (!this.f.name.trim() || !this.f.baseUrl.trim() || !this.f.model.trim()) { toast('名字、地址、模型名都要有'); return; }
      const f = Object.assign({}, this.f, {
        name: this.f.name.trim(), baseUrl: this.f.baseUrl.trim(), model: this.f.model.trim(),
        temp: Number(this.f.temp), maxTokens: Number(this.f.maxTokens) || 1024
      });
      if (this.data.id) {
        const m = S.data.models.find(x => x.id === this.data.id);
        if (m) Object.assign(m, f);
      } else {
        f.id = uid('mo');
        if (!S.data.models.length) f.isDefault = true;
        S.data.models.push(f);
      }
      if (f.isDefault) S.data.models.forEach(x => { if (x.id !== (this.data.id || f.id)) x.isDefault = false; });
      touch(); closeSheet(); toast('存好了');
    },
    async pull() {
      if (!this.f.baseUrl.trim()) { toast('先填接口地址'); return; }
      this.pulling = true;
      try {
        const url = normBase(this.f) + '/models';
        const headers = this.f.protocol === 'claude'
          ? { 'x-api-key': this.f.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
          : { 'Authorization': 'Bearer ' + this.f.apiKey };
        const r = await fetch(url, { headers });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        const arr = (j.data || j.models || []).map(x => x.id || x.name).filter(Boolean);
        this.pulled = arr.slice(0, 80);
        if (!this.pulled.length) toast('接口没返回模型列表，手填吧');
      } catch (e) { toast('拉取失败：' + e.message + '（可能是跨域）'); }
      this.pulling = false;
    }
  },
  template: `<div>
    <c-sheet-head :title="data.id ? '编辑模型' : '添加模型'"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">名字</span><input class="inp" v-model="f.name" placeholder="比如：我的小鲸鱼"></div>
      <div class="field"><span class="label">协议</span>
        <div class="seg"><button :class="{on:f.protocol==='openai'}" @click="f.protocol='openai'">OpenAI 兼容</button>
          <button :class="{on:f.protocol==='claude'}" @click="f.protocol='claude'">Claude</button></div></div>
      <div class="field"><span class="label">接口地址</span><input class="inp" v-model="f.baseUrl" placeholder="https://api.openai.com"></div>
      <div class="field"><span class="label">密钥</span><input class="inp" type="password" v-model="f.apiKey" placeholder="sk-…"></div>
      <div class="field"><span class="label">模型名</span>
        <div class="row"><input class="inp grow" v-model="f.model" placeholder="gpt-4o-mini"><button class="btn small" @click="pull" :disabled="pulling">{{pulling?'拉取中':'拉模型'}}</button></div>
        <div v-if="pulled.length" class="scroll-x" style="margin-top:6px;flex-wrap:wrap">
          <button v-for="m in pulled" :key="m" class="chip" :class="{on:f.model===m}" @click="f.model=m">{{m}}</button>
        </div>
      </div>
      <div class="field-row">
        <div class="field"><span class="label">温度</span><input class="inp" type="number" step="0.1" v-model="f.temp"></div>
        <div class="field"><span class="label">最大输出</span><input class="inp" type="number" v-model="f.maxTokens"></div>
      </div>
      <div class="channel-row"><div class="grow"><div class="tt">支持视觉</div><div class="dd">会随图片附件发送</div></div><c-switch v-model="f.vision"></c-switch></div>
      <div class="channel-row"><div class="grow"><div class="tt">支持生图</div><div class="dd">预留能力位</div></div><c-switch v-model="f.image"></c-switch></div>
      <div class="channel-row"><div class="grow"><div class="tt">设为全局默认</div></div><c-switch v-model="f.isDefault"></c-switch></div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

/* ---------- 首次设置 ---------- */
const PageSetup = {
  data() {
    return {
      f: { name: '', signature: '', avatarId: '', tz: 'Asia/Shanghai', startDate: todayISO() },
      step: 1
    };
  },
  computed: {
    tzList() { return ['Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'UTC']; }
  },
  methods: {
    toast, touch,
    start() {
      if (!this.f.name.trim()) { toast('先告诉我怎么叫你'); return; }
      const d = S.data;
      d.user.name = this.f.name.trim();
      d.user.signature = this.f.signature.trim();
      d.user.avatarId = this.f.avatarId;
      d.user.tz = this.f.tz;
      d.startDate = this.f.startDate || todayISO();
      d.setupDone = true;
      touch();
      toast('好了，这是你的手机');
      setTimeout(() => { replaceNav('desktop', {}); }, 260);
    }
  },
  template: `<div class="setup">
    <div class="brand">
      <div class="mark"><c-icon name="bunny" :size="44" :sw="1.2"/></div>
      <div class="t">我们之间的爱</div>
      <div class="s">所以你和我 · ENTRE NOUS</div>
    </div>
    <div class="card pad" style="margin-bottom:14px">
      <div class="serif" style="font-size:15px;margin-bottom:4px">先写一次「我是谁」</div>
      <div class="hint">没有登录，没有注册，没有账号。只在这台手机上留一份。</div>
    </div>
    <div class="center"><c-avatar-picker v-model="f.avatarId" :size="88"/></div>
    <div class="field"><span class="label">昵称</span><input class="inp" v-model="f.name" placeholder="我怎么叫你" maxlength="24"></div>
    <div class="field"><span class="label">签名（可空）</span><input class="inp" v-model="f.signature" placeholder="一句话" maxlength="80"></div>
    <div class="field"><span class="label">时区</span>
      <select class="sel" v-model="f.tz"><option v-for="t in tzList" :key="t" :value="t">{{t}}</option></select></div>
    <div class="field"><span class="label">在一起的第一天</span><input class="inp" type="date" v-model="f.startDate"></div>
    <div class="hint" style="margin-bottom:14px">只自己记着的一个日子，不显示天数，之后也可以改。</div>
    <button class="btn primary block" @click="start" style="min-height:46px">开始</button>
    <div class="hint center" style="margin-top:12px">数据只在本机；需要时可以在设置里导出。</div>
  </div>`
};

/* ---------- 全局搜索 ---------- */
const PageSearch = {
  data() { return { q: '' }; },
  computed: {
    query() { return this.q.trim(); },
    total() { return this.groups.reduce((n, g) => n + g.items.length, 0); },
    groups() {
      const q = this.query;
      if (!q) return [];
      const out = [];
      // 私语
      const hits = [];
      Object.values(S.data.nodes || {}).forEach(n => {
        const w = S.data.windows.find(x => x.id === n.windowId);
        if (!w) return;
        const t = stripThink(textOfNode(n));
        const s = memScore(t, q);
        if (s > 0.2) hits.push({ s, at: n.at, text: t, w, role: n.role });
      });
      hits.sort((a, b) => b.s - a.s);
      if (hits.length) out.push({
        key: 'chat', name: '私语',
        items: hits.slice(0, 20).map((h, i) => ({
          id: 'n' + i, title: h.text.slice(0, 72),
          meta: h.w.title + ' · ' + (h.role === 'user' ? '你说的' : '他说的'),
          at: h.at, go: () => nav('chat', { charId: h.w.charId, winId: h.w.id })
        }))
      });
      // 记忆
      const mh = [];
      [['confirmed', '确认'], ['candidates', '候选'], ['quotes', '召回'], ['summaries', '摘要'], ['archives', '档案'], ['emotions', '情绪']].forEach(([k, label]) => {
        (S.data.mem[k] || []).forEach(m => {
          const text = [m.text, m.title, m.summary, m.body].filter(Boolean).join(' ');
          const s = memScore(text, q);
          if (s > 0.2) mh.push({ s, at: m.at, text: (m.text || m.title || m.summary || ''), label });
        });
      });
      mh.sort((a, b) => b.s - a.s);
      if (mh.length) out.push({
        key: 'mem', name: '记忆',
        items: mh.slice(0, 20).map((h, i) => ({
          id: 'm' + i, title: h.text.slice(0, 72), meta: '记忆 · ' + h.label, at: h.at, go: () => nav('memory')
        }))
      });
      // 工作台
      const wh = [];
      (S.data.wb.tasks || []).forEach(t => { const s = memScore(t.title + ' ' + (t.note || ''), q); if (s > 0.2) wh.push({ s, at: t.at, title: t.title, meta: '任务' }); });
      (S.data.wb.cards || []).forEach(c => { const s = memScore(c.title + ' ' + (c.body || ''), q); if (s > 0.2) wh.push({ s, at: c.at, title: c.title, meta: '卡片' }); });
      wh.sort((a, b) => b.s - a.s);
      if (wh.length) out.push({
        key: 'wb', name: '工作台',
        items: wh.slice(0, 12).map((h, i) => ({ id: 'w' + i, title: h.title, meta: h.meta, at: h.at, go: () => nav('workbench') }))
      });
      // 他
      const cs = (S.data.chars || []).filter(c => memScore(c.name + ' ' + (c.speechHabit || ''), q) > 0.2);
      if (cs.length) out.push({
        key: 'char', name: '他',
        items: cs.slice(0, 8).map((c, i) => ({ id: 'c' + i, title: c.name, meta: '角色', at: 0, go: () => nav('chars') }))
      });
      // 动态
      const fh = (S.data.feed || []).map(f => ({ s: memScore(f.text, q), f })).filter(x => x.s > 0.2).sort((a, b) => b.s - a.s);
      if (fh.length) out.push({
        key: 'feed', name: '动静',
        items: fh.slice(0, 10).map((x, i) => ({ id: 'f' + i, title: x.f.text.slice(0, 72), meta: '动态', at: x.f.at, go: () => nav('life') }))
      });
      return out;
    }
  },
  methods: {
    fmtRel, nav,
    clear() { this.q = ''; }
  },
  template: `<div class="page">
    <c-page-head title="搜索" sub="一次翻遍这台手机"></c-page-head>
    <div class="page-body">
      <div class="row" style="margin-bottom:12px">
        <div class="row grow" style="background:var(--card);border:1px solid var(--line);border-radius:999px;padding:0 12px">
          <c-icon name="search" :size="15" class="muted"/>
          <input v-model="q" placeholder="聊天、记忆、工作台、动态" autofocus
            style="border:0;outline:none;background:transparent;flex:1;padding:9px 6px;font-size:13px">
        </div>
        <button v-if="q" class="btn small" @click="clear">清除</button>
      </div>
      <div v-if="!query" class="hint">打两个字就行，不用打全。「胃疼」也能翻到「胃不舒服」。</div>
      <div v-else-if="!total" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="search" :size="28" :sw="1.2"/></div>
        <div>没有找到。</div>
        <div class="hint">换个说法试试。</div>
      </div>
      <template v-else>
        <div class="hint" style="margin-bottom:10px">共 {{total}} 条</div>
        <div v-for="g in groups" :key="g.key" style="margin-bottom:14px">
          <div class="row" style="margin:2px 2px 8px;gap:6px;align-items:center"><c-bow :size="12"/><span class="tiny muted">{{g.name}} · {{g.items.length}}</span></div>
          <div v-for="it in g.items" :key="it.id" class="mem-item" @click="it.go()" style="cursor:pointer">
            <div class="grow">
              <div class="txt selectable">{{it.title}}</div>
              <div class="row wrap" style="gap:6px;margin-top:4px">
                <span class="src">{{it.meta}}</span>
                <span v-if="it.at" class="src">{{fmtRel(it.at)}}</span>
              </div>
            </div>
            <c-icon name="chevR" :size="14" class="muted"/>
          </div>
        </div>
      </template>
    </div>
  </div>`
};

/* ---------- 时间胶囊 ---------- */
defineSheet('capsuleList', {
  props: { data: Object },
  computed: { list() { return S.data.capsules || []; } },
  methods: {
    closeSheet, capsuleDays, capsuleReady, openSheet,
    write() { openSheet('capsuleNew', {}); },
    myself() { openSheet('capsuleEdit', { isNew: true }); },
    open(c) { openSheet('capsuleRead', { id: c.id }); }
  },
  template: `<div>
    <c-sheet-head title="时间胶囊"></c-sheet-head>
    <div class="sh-body">
      <div class="row" style="margin-bottom:10px">
        <span class="hint grow">写的时候封着，到期那天才能打开。</span>
        <button class="btn small ghost" @click="myself">自己写</button>
      </div>
      <div v-if="!list.length" class="empty"><div>还没有封过东西。</div></div>
      <div v-for="c in list" :key="c.id" class="mem-item" @click="open(c)" style="cursor:pointer">
        <div class="grow">
          <div class="txt">{{c.title}}</div>
          <div class="row wrap" style="gap:6px;margin-top:4px">
            <span class="tag" :class="{confirm:capsuleReady(c)}">{{c.openAt}}</span>
            <span class="src">{{capsuleReady(c) ? '可以打开了' : ('还有 ' + capsuleDays(c) + ' 天')}}</span>
          </div>
        </div>
        <c-icon name="chevR" :size="14" class="muted"/>
      </div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">关掉</button>
      <button class="btn primary grow" @click="write">让他写</button>
    </div>
  </div>`
});

defineSheet('capsuleEdit', {
  props: { data: Object },
  data() { return { title: '', body: '', openAt: '' }; },
  mounted() {
    const d = new Date(); d.setDate(d.getDate() + 30);
    this.openAt = dayKey(d);
    if (!this.data.isNew) {
      const c = (S.data.capsules || []).find(x => x.id === this.data.id);
      if (c) { this.title = c.title; this.body = c.body; this.openAt = c.openAt; }
    }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      if (!this.title.trim()) { toast('给它起个名'); return; }
      if (!this.body.trim()) { toast('里面还空着'); return; }
      if (!this.openAt) { toast('挑一个打开的日子'); return; }
      S.data.capsules.unshift({ id: uid('cp'), title: this.title.trim(), body: this.body, openAt: this.openAt, at: now() });
      touch(); closeSheet(); toast('封好了');
    }
  },
  template: `<div>
    <c-sheet-head :title="data.isNew ? '封一封' : '改一封'"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">名字</span><input class="inp" v-model="title" placeholder="比如：给考完试的你"></div>
      <div class="field"><span class="label">写什么</span><textarea class="ta" v-model="body" style="min-height:150px" placeholder="想对那天的你说的话"></textarea></div>
      <div class="field"><span class="label">哪天打开</span><input class="inp" type="date" v-model="openAt"></div>
      <div class="hint">存好之后就看不见正文了，到期那天点开。只在这台手机上。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">封起来</button></div>
  </div>`
});

defineSheet('capsuleRead', {
  props: { data: Object },
  computed: {
    c() { return (S.data.capsules || []).find(x => x.id === this.data.id) || {}; },
    ready() { return capsuleReady(this.c); },
    days() { return capsuleDays(this.c); }
  },
  methods: {
    closeSheet, touch, toast, askConfirm, fmtDate, openSheet,
    async del() {
      const ok = await askConfirm({ title: '把它删掉？', text: '封着的东西删了就没了。', ok: '删掉', danger: true });
      if (!ok) return;
      S.data.capsules = S.data.capsules.filter(x => x.id !== this.c.id);
      touch(); closeSheet(); toast('删掉了');
    }
  },
  template: `<div>
    <c-sheet-head :title="c.title || '时间胶囊'"></c-sheet-head>
    <div class="sh-body">
      <template v-if="ready">
        <div class="hint" style="margin-bottom:10px">封于 {{fmtDate(c.at)}} · 约定的日子到了</div>
        <div class="card pad" style="white-space:pre-wrap;line-height:1.85;font-size:13.5px">{{c.body}}</div>
      </template>
      <div v-else class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="lock" :size="30" :sw="1.2"/></div>
        <div>还封着。</div>
        <div class="hint">还有 {{days}} 天，{{c.openAt}} 那天自己打开。</div>
      </div>
    </div>
    <div class="sh-foot">
      <button class="btn grow ghost" @click="del">删掉</button>
      <button class="btn primary grow" @click="openSheet('capsuleList', {})">收好</button>
    </div>
  </div>`
});

/* ---------- 语音信箱 ---------- */
defineSheet('voiceBox', {
  props: { data: Object },
  computed: { list() { return S.data.voices || []; } },
  methods: { closeSheet, playVoice, delVoice, fmtRel },
  template: `<div>
    <c-sheet-head title="语音信箱"></c-sheet-head>
    <div class="sh-body">
      <div class="hint" style="margin-bottom:10px">在聊天里长按他说的话，选「存成语音」，就会留一条在这里。</div>
      <div v-if="!list.length" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="speaker" :size="28" :sw="1.2"/></div>
        <div>信箱还是空的。</div>
      </div>
      <div v-for="v in list" :key="v.id" class="mem-item">
        <button class="icon-btn round" style="flex:none" @click="playVoice(v)" aria-label="播放"><c-icon name="speaker" :size="16"/></button>
        <div class="grow" style="min-width:0">
          <div class="txt" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">{{v.text}}</div>
          <div class="row" style="gap:6px;margin-top:4px"><span class="src">{{fmtRel(v.at)}}</span></div>
        </div>
        <button class="icon-btn ghost" style="width:28px;height:28px" @click="delVoice(v)" aria-label="删除"><c-icon name="close" :size="14"/></button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">收好</button></div>
  </div>`
});

/* ---------- 回忆回放 ---------- */
defineSheet('replay', {
  props: { data: Object },
  computed: {
    rows() {
      return (this.data.ids || []).map(id => {
        const n = S.data.nodes[id];
        if (!n) return null;
        const v = (n.variants || [])[n.vi || 0] || {};
        return { id, role: n.role, text: n.role === 'assistant' ? stripThink(v.text || '') : (v.text || ''), at: n.at, winId: n.windowId };
      }).filter(Boolean);
    }
  },
  methods: {
    closeSheet, fmtClock, fmtDate, nav, toast,
    openWin() {
      const row = this.rows[0];
      if (!row) return;
      const w = S.data.windows.find(x => x.id === row.winId);
      closeSheet();
      if (w) nav('chat', { charId: w.charId, winId: w.id });
    }
  },
  template: `<div>
    <c-sheet-head :title="'那天 · ' + (data.title || '')"></c-sheet-head>
    <div class="sh-body">
      <div class="hint" style="margin-bottom:10px">{{fmtDate(data.at)}}，你们说过这些。</div>
      <div v-for="r in rows" :key="r.id" style="margin-bottom:12px">
        <div class="tiny muted" style="margin-bottom:3px">{{r.role==='user' ? '你' : '他'}} · {{fmtClock(r.at)}}</div>
        <div class="bubble" :style="r.role==='user' ? 'background:#2B2B31;color:#fff;max-width:100%;display:inline-block;white-space:pre-wrap' : 'max-width:100%;display:inline-block;white-space:pre-wrap'">{{r.text}}</div>
      </div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="openWin">回到那扇窗</button>
      <button class="btn primary grow" @click="closeSheet">收好了</button>
    </div>
  </div>`
});

/* ---------- 他的日记 ---------- */
defineSheet('diaryBox', {
  props: { data: Object },
  data() { return { busy: false }; },
  computed: {
    char() { return mainChar(); },
    today() { return this.char ? diaryOf(this.char.id, dayKey(new Date())) : null; },
    list() {
      const c = this.char;
      if (!c) return [];
      return (S.data.diaries || []).filter(x => x.charId === c.id).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    }
  },
  mounted() { if (this.char && !this.today && modelFor(this.char)) this.write(); },
  methods: {
    closeSheet, openSheet, toast, fmtRel,
    async write() {
      if (this.busy) return;
      this.busy = true;
      await writeDiaryNow(this.char);
      this.busy = false;
    },
    open(d) { openSheet('diaryRead', { id: d.id }); }
  },
  template: `<div>
    <c-sheet-head title="他的日记"></c-sheet-head>
    <div class="sh-body">
      <div v-if="busy" class="empty">
        <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="editBox" :size="28" :sw="1.2"/></div>
        <div>他正在写今天的……</div>
        <div class="hint">写完会自动存进来。</div>
      </div>
      <div v-else-if="!list.length" class="empty">
        <div>还没有日记。</div>
        <div class="hint">说过话之后，他每天写一封。</div>
      </div>
      <div v-for="d in list" :key="d.id" class="mem-item" @click="open(d)" style="cursor:pointer">
        <div class="grow" style="min-width:0">
          <div class="row" style="gap:6px"><span class="serif" style="font-size:13.5px">{{d.date}}</span>
            <span v-if="d.date === (today && today.date)" class="tag confirm">今天</span></div>
          <div class="tiny muted" style="margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">{{d.text}}</div>
        </div>
        <c-icon name="chevR" :size="14" class="muted"/>
      </div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">关掉</button>
      <button v-if="!today" class="btn primary grow" @click="write" :disabled="busy">写今天的</button>
    </div>
  </div>`
});

defineSheet('diaryRead', {
  props: { data: Object },
  computed: {
    d() { return (S.data.diaries || []).find(x => x.id === this.data.id) || {}; }
  },
  methods: {
    closeSheet, openSheet, touch, toast, askConfirm,
    async del() {
      const ok = await askConfirm({ title: '删掉这一封？', text: '删了就没了。', ok: '删掉', danger: true });
      if (!ok) return;
      S.data.diaries = S.data.diaries.filter(x => x.id !== this.data.id);
      touch(); openSheet('diaryBox', {}); toast('删掉了');
    }
  },
  template: `<div>
    <c-sheet-head :title="d.date || '日记'"></c-sheet-head>
    <div class="sh-body">
      <div class="card pad" style="white-space:pre-wrap;line-height:1.95;font-size:13.5px">{{d.text}}</div>
      <div class="hint" style="margin-top:8px">他自己写的，不一定会给你看第二遍。</div>
    </div>
    <div class="sh-foot">
      <button class="btn grow ghost" @click="del">删掉</button>
      <button class="btn primary grow" @click="openSheet('diaryBox', {})">收好</button>
    </div>
  </div>`
});

/* ---------- 心情盲盒 ---------- */
defineSheet('moodBox', {
  props: { data: Object },
  data() { return { busy: false, cur: null, voiceNote: '' }; },
  computed: { todayKey() { return dayKey(new Date()); } },
  mounted() {
    const b = S.data.box || {};
    if (b.date === this.todayKey && b.text) this.cur = b;
  },
  methods: {
    closeSheet, toast, touch, saveVoice, voiceReady, openSheet,
    draw() {
      const c = mainChar();
      const cid = c ? c.id : '';
      const mems = (S.data.mem.confirmed || []).filter(m => !cid || m.charId === cid);
      const quotes = (S.data.mem.quotes || []).filter(m => !cid || m.charId === cid);
      const lines = [
        '他把手机翻过来又翻回去，想说什么又没说。',
        '他今天想跟你说一句无关紧要的废话，一直没找到机会。',
        '他想起你笑起来的样子，然后低头接着做事。',
        '他写了一句没发出去的话，删掉了。',
        '他在等你先说话，等得有点久，但没催。'
      ];
      const pool = ['line', 'line'];
      if (mems.length) pool.push('memory');
      if (quotes.length) pool.push('quote');
      if (voiceReady() && (mems.length || quotes.length)) pool.push('voice');
      const kind = pool[Math.floor(Math.random() * pool.length)];
      const pick = a => a[Math.floor(Math.random() * a.length)];
      if (kind === 'memory') {
        const m = pick(mems);
        return { kind, title: '他想起一件事', text: m.text };
      }
      if (kind === 'quote') {
        const q = pick(quotes);
        return { kind, title: '他翻到一句旧话', text: '「' + String(q.text).slice(0, 120) + '」' };
      }
      if (kind === 'voice') {
        const m = pick(mems.concat(quotes));
        return { kind, title: '他留了一条语音', text: String(m.text).slice(0, 80), say: String(m.text).slice(0, 160) };
      }
      return { kind: 'line', title: '今天的小事', text: pick(lines) };
    },
    async open() {
      if (this.busy) return;
      const b = S.data.box || {};
      if (b.date === this.todayKey && b.text) { this.cur = b; return; }
      this.busy = true;
      try {
        let cur = null;
        const c = mainChar();
        if (c) {
          try { cur = await drawBoxByHim(c); } catch (e) { cur = null; }
          if (cur) cur.kind = voiceReady() && Math.random() < 0.3 ? 'voice' : 'line';
        }
        if (!cur) cur = this.draw();
        cur.date = this.todayKey;
        cur.at = now();
        S.data.box = cur;
        touch();
        this.cur = cur;
        if (cur.kind === 'voice') cur.say = cur.say || cur.text;
        if (cur.kind === 'voice' && cur.say) {
          this.voiceNote = '正在录…';
          await saveVoice(cur.say, (mainChar() || {}).id || '');
          this.voiceNote = '录好了，在语音信箱里';
        }
      } finally { this.busy = false; }
    }
  },
  template: `<div>
    <c-sheet-head title="心情盲盒"></c-sheet-head>
    <div class="sh-body">
      <template v-if="!cur">
        <div class="empty" style="padding:20px 0">
          <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="star" :size="34" :sw="1.2"/></div>
          <div>一天只能开一次。</div>
          <div class="hint">里面是什么，他自己定。</div>
        </div>
      </template>
      <template v-else>
        <div class="card pad" style="text-align:center;padding:22px 16px;display:flex;flex-direction:column;align-items:center">
          <c-icon :name="cur.kind==='voice' ? 'speaker' : (cur.kind==='quote' ? 'quote' : (cur.kind==='memory' ? 'memory' : 'heart'))" :size="26" :sw="1.2"/>
          <div class="serif" style="font-size:14px;margin:10px 0 6px">{{cur.title}}</div>
          <div style="font-size:13px;line-height:1.85;color:var(--text)">{{cur.text}}</div>
          <div v-if="cur.kind==='voice'" class="tiny muted" style="margin-top:8px">{{voiceNote}}</div>
        </div>
        <div class="hint" style="margin-top:10px">今天开过了，明天再来。</div>
      </template>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">收好</button>
      <button v-if="!cur" class="btn primary grow" @click="open" :disabled="busy">{{busy ? '开着…' : '开一下'}}</button>
      <button v-else-if="cur.kind==='voice'" class="btn primary grow" @click="openSheet('voiceBox', {})">去听</button>
    </div>
  </div>`
});


/* ---------- 让他写一封 ---------- */
defineSheet('capsuleNew', {
  props: { data: Object },
  data() {
    const d = new Date(); d.setDate(d.getDate() + 60);
    return { openAt: dayKey(d), hint: '', title: '', busy: false };
  },
  computed: { char() { return mainChar(); } },
  methods: {
    closeSheet, openSheet, toast,
    async generate() {
      if (this.busy) return;
      if (!this.openAt) { toast('挑一个打开的日子'); return; }
      if (!this.char) { toast('先有一个他'); return; }
      this.busy = true;
      try {
        const rec = await writeCapsuleByHim(this.char, this.openAt, this.hint.trim(), this.title.trim());
        if (rec) { toast('封好了'); openSheet('capsuleList', {}); }
      } finally { this.busy = false; }
    }
  },
  template: `<div>
    <c-sheet-head title="让他写一封"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">哪天打开</span><input class="inp" type="date" v-model="openAt"></div>
      <div class="field"><span class="label">名字（可空）</span><input class="inp" v-model="title" placeholder="不填就叫「给某天的你」"></div>
      <div class="field"><span class="label">想让他写什么（可空）</span>
        <textarea class="ta" v-model="hint" style="min-height:90px" placeholder="比如：写写你现在最想让我知道的事"></textarea>
      </div>
      <div class="hint">他会照你们最近说过的话写，写完就封起来，到日子才给你看。</div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">算了</button>
      <button class="btn primary grow" @click="generate" :disabled="busy">{{busy ? '他正在写…' : '封起来'}}</button>
    </div>
  </div>`
});

/* ---------- 自定义工具 ---------- */
defineSheet('apiToolEdit', {
  props: { data: Object },
  data() { return { name: '', desc: '', url: '', testOut: '', testing: false }; },
  mounted() {
    if (!this.data.isNew) {
      const t = (S.data.apiTools || []).find(x => x.id === this.data.id);
      if (t) { this.name = t.name; this.desc = t.desc || ''; this.url = t.url; }
    }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      const name = this.name.trim(), url = this.url.trim();
      if (!name) { toast('给它起个名'); return; }
      if (!/^https?:\/\//i.test(url)) { toast('地址要以 http 开头'); return; }
      if (this.data.isNew) {
        S.data.apiTools.push({ id: uid('at'), name, desc: this.desc.trim(), url, enabled: true, at: now() });
      } else {
        const t = S.data.apiTools.find(x => x.id === this.data.id);
        if (t) Object.assign(t, { name, desc: this.desc.trim(), url });
      }
      touch(); closeSheet(); toast('存好了');
    },
    async test() {
      const url = this.url.trim();
      if (!/^https?:\/\//i.test(url)) { toast('先填地址'); return; }
      this.testing = true;
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: this.name || 'test', input: '这是一次测试', args: { input: '这是一次测试' } }) });
        const txt = await r.text();
        this.testOut = 'HTTP ' + r.status + '\n' + txt.slice(0, 400);
      } catch (e) {
        this.testOut = '请求失败：' + (e.message || '') + '\n多半是对方没开跨域，或者地址不对。';
      }
      this.testing = false;
    }
  },
  template: `<div>
    <c-sheet-head :title="data.isNew ? '添加工具' : '编辑工具'"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">名字</span><input class="inp" v-model="name" placeholder="比如：查天气"></div>
      <div class="field"><span class="label">描述（他会读到这句）</span><input class="inp" v-model="desc" placeholder="什么时候该用它"></div>
      <div class="field"><span class="label">地址</span><input class="inp" v-model="url" placeholder="https://你的桥接/api"></div>
      <div class="row" style="margin-top:8px"><button class="btn small" @click="test" :disabled="testing">{{testing ? '请求中…' : '试一下'}}</button></div>
      <pre v-if="testOut" class="file-pre" style="margin-top:10px">{{testOut}}</pre>
      <div class="hint" style="margin-top:10px">他会以 POST 发 JSON：{tool, input, args, char, window}。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});
