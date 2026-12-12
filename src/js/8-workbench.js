/* ================= 工作台 ================= */
const WB_TABS = [{ id: 'tasks', n: '任务' }, { id: 'cards', n: '卡片' }, { id: 'files', n: '文件' }, { id: 'life', n: '生活' }];

async function updateHisLife(char) {
  const cfg = modelFor(char);
  if (!cfg) { toast('先给他绑一个模型'); return false; }
  const him = S.data.wb.life.him[char.id] || {};
  const recent = [];
  S.data.windows.filter(w => w.charId === char.id && !w.closed).forEach(w => {
    pathOf(w).slice(-6).forEach(n => { if (n.role !== 'system') recent.push((n.role === 'assistant' ? char.name : (S.data.user.name || '她')) + '：' + textOfNode(n)); });
  });
  const prompt = '根据最近的对话和下面的旧近况，更新你作为' + char.name + '的「今日近况」。只写真实可推得的内容，不编造具体的线下事件。\n' +
    '旧近况：' + JSON.stringify({ status: him.status || '', doing: him.doing || '', owes: him.owes || [], unsaid: him.unsaid || '', music: him.music || '' }) + '\n' +
    '最近对话：\n' + recent.slice(-12).join('\n').slice(0, 3000) + '\n' +
    '严格输出 JSON，不要 Markdown：{"status":"今日状态，10字内","doing":"正在做的事，20字内","owes":["欠着的待办"],"unsaid":"想说没说的话，30字内","music":"最近在听的歌"}';
  try {
    const r = await callModel(cfg, { system: '你是一个只输出 JSON 的近况更新器。', messages: [{ role: 'user', content: prompt }] }, null);
    let out = (r.text || '').trim().replace(/^```(json)?/i, '').replace(/```$/, '').trim();
    const m = /\{[\s\S]*\}/.exec(out); if (!m) throw new Error('没有返回 JSON');
    const obj = JSON.parse(m[0]);
    S.data.wb.life.him[char.id] = {
      status: String(obj.status || '').slice(0, 40),
      doing: String(obj.doing || '').slice(0, 60),
      owes: Array.isArray(obj.owes) ? obj.owes.slice(0, 5).map(x => String(x).slice(0, 60)) : [],
      unsaid: String(obj.unsaid || '').slice(0, 80),
      music: String(obj.music || '').slice(0, 60),
      updatedAt: now()
    };
    addEvidence('life_update', { char: char.id }, '更新了他的近况');
    addFeed(char.id, 'life', '他更新了自己的近况：' + (obj.status || obj.doing || ''), { kind: 'life', id: char.id });
    touch(); toast('他的近况更新了'); return true;
  } catch (e) { toast('更新失败：' + e.message); return false; }
}

const PageWorkbench = {
  data() {
    return { tab: 'tasks', addOpen: false, lifeChar: '', taskFilter: 'open', uploading: false };
  },
  computed: {
    chars() { return S.data.chars; },
    primary() { return primaryOrFirst(); },
    currentChar() { return charById(this.lifeChar) || this.primary; },
    him() { return this.currentChar ? (S.data.wb.life.him[this.currentChar.id] || {}) : {}; },
    me() { return S.data.wb.life.me; },
    tasks() {
      let arr = S.data.wb.tasks.slice();
      if (this.taskFilter === 'open') arr = arr.filter(t => t.status !== 'done');
      else if (this.taskFilter === 'done') arr = arr.filter(t => t.status === 'done');
      return arr.slice().sort((a, b) => {
        const d = (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0);
        if (d) return d;
        const da = a.due || '9999-99-99', db = b.due || '9999-99-99';
        if (da !== db) return da < db ? -1 : 1;
        return (b.at || 0) - (a.at || 0);
      });
    },
    openTasks() { return S.data.wb.tasks.filter(t => t.status !== 'done'); },
    cards() { return S.data.wb.cards.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.at || 0) - (a.at || 0)); },
    files() { return S.data.wb.files.slice().sort((a, b) => b.at - a.at); },
    taskCounts() {
      const t = S.data.wb.tasks;
      return { todo: t.filter(x => x.status === 'todo').length, doing: t.filter(x => x.status === 'doing').length, done: t.filter(x => x.status === 'done').length };
    },
    recentEvidence() { return S.data.evidence.slice(0, 5); }
  },
  mounted() { if (!this.lifeChar) this.lifeChar = (this.primary || {}).id || ''; },
  methods: {
    fmtRel, fmtDay, fmtDate, touch, toast, openSheet, askConfirm, nav, imgOf, viewImage, charById, primaryOrFirst, updateHisLife,
    addTask() { openSheet('taskAdd', { charId: (this.primary || {}).id || '' }); },
    editTask(t) { openSheet('taskAdd', { charId: t.charId || '', id: t.id }); },
    toggleTask(t) {
      t.status = t.status === 'done' ? 'todo' : 'done';
      if (t.status === 'done') addFeed(t.charId, 'work', '做完了一件：' + t.title, { kind: 'task', id: t.id });
      addEvidence('task_update', { id: t.id, status: t.status }, '任务「' + t.title + '」→ ' + (t.status === 'done' ? '完成' : '待办'));
      touch();
    },
    cycleStatus(t) { t.status = t.status === 'todo' ? 'doing' : (t.status === 'doing' ? 'done' : 'todo'); touch(); },
    async delTask(t) {
      const ok = await askConfirm({ title: '删掉这个任务？', text: t.title, ok: '删掉', danger: true }); if (!ok) return;
      S.data.wb.tasks = S.data.wb.tasks.filter(x => x.id !== t.id); touch();
    },
    addCard() { openSheet('cardEdit', { charId: (this.primary || {}).id || '', isNew: true }); },
    editCard(c) { openSheet('cardEdit', { charId: c.charId, id: c.id, isNew: false }); },
    pinCard(c) { c.pinned = !c.pinned; touch(); toast(c.pinned ? '钉住了' : '取消钉住'); },
    async delCard(c) {
      const ok = await askConfirm({ title: '删掉这张卡片？', text: c.title, ok: '删掉', danger: true }); if (!ok) return;
      S.data.wb.cards = S.data.wb.cards.filter(x => x.id !== c.id); touch();
    },
    cardToMemory(c) {
      S.data.mem.archives.push({ id: uid('ar'), charId: c.charId || (this.primary || {}).id || '', title: c.title, summary: (c.body || '').slice(0, 60), body: c.body || '', text: c.body || '', at: now() });
      touch(); toast('存成记忆档案了');
    },
    cardToChat(c) {
      const char = charById(c.charId) || this.primary;
      if (!char) { toast('先建一个他'); return; }
      const ws = windowsOf(char.id).filter(w => !w.closed);
      const w = ws[0] || createWindow(char, '第一扇窗');
      pushUserNode(w, '（工作台卡片 · ' + c.title + '）\n' + (c.body || ''));
      scheduleReply(w); touch();
      nav('chat', { charId: char.id, winId: w.id });
    },
    async upload() {
      const f = await pickFile('*/*'); if (!f) return;
      if (!DB.db) { toast('本地数据库不可用'); return; }
      this.uploading = true;
      const id = await putBlob(f, 'wb-file');
      this.uploading = false;
      if (!id) return;
      S.data.wb.files.unshift({ id: uid('f'), name: f.name, blobId: id, type: f.type || '', size: f.size || 0, source: '上传', charId: (this.primary || {}).id || '', at: now() });
      addEvidence('file_upload', { name: f.name, size: f.size }, '上传了文件');
      touch(); toast('传上来了');
    },
    async openFile(f) {
      if (!f.blobId) { toast('文件丢了'); return; }
      if (/^image\//.test(f.type || '')) { viewImage(f.blobId); return; }
      if (/pdf/.test(f.type || '') || /\.pdf$/i.test(f.name)) {
        openSheet('pdfView', { name: f.name, url: imgOf(f.blobId) }); return;
      }
      try {
        const rec = await DB.getBlob(f.blobId); if (!rec) { toast('读不到'); return; }
        const text = await rec.blob.text();
        openSheet('fileView', { name: f.name, text: text.slice(0, 20000) });
      } catch (e) { toast('这个文件打不开'); }
    },
    async delFile(f) {
      const ok = await askConfirm({ title: '删掉这个文件？', text: f.name, ok: '删掉', danger: true }); if (!ok) return;
      S.data.wb.files = S.data.wb.files.filter(x => x.id !== f.id);
      addEvidence('file_delete', { name: f.name }, '删除了文件');
      touch();
    },
    saveMine() {
      S.data.wb.life.me.at = now(); touch(); toast('写好了，他能看到');
    },
    async refreshHim() {
      if (!this.currentChar) return;
      toast('让他写一下…');
      await updateHisLife(this.currentChar);
    },
    openEvidence() { openSheet('evidenceList', {}); },
    setLifeChar(id) { this.lifeChar = id; },
    goMemory() { nav('memory', { charId: this.currentChar && this.currentChar.id }); }
  },
  template: `<div class="page">
    <c-page-head title="工作台" :sub="'他能干活，也有自己的生活'">
      <template #actions>
        <button class="icon-btn ghost" @click="openEvidence" aria-label="操作记录"><c-icon name="layers" :size="17"/></button>
        <button class="icon-btn round" @click="tab==='tasks'?addTask():(tab==='cards'?addCard():upload())" aria-label="新增">
          <c-icon :name="tab==='files'?'up':'plus'" :size="17"/></button>
      </template>
    </c-page-head>
    <div class="page-body">
      <div class="seg" style="margin-bottom:14px">
        <button v-for="t in [{id:'tasks',n:'任务'},{id:'cards',n:'卡片'},{id:'files',n:'文件'},{id:'life',n:'生活'}]" :key="t.id"
          :class="{on:tab===t.id}" @click="tab=t.id">
          {{t.n}}<span v-if="t.id==='tasks'&&openTasks.length" class="tiny" style="opacity:.65"> {{openTasks.length}}</span>
        </button>
      </div>

      <template v-if="tab==='tasks'">
        <div class="row" style="margin-bottom:8px">
          <div class="seg grow" style="max-width:240px">
            <button :class="{on:taskFilter==='open'}" @click="taskFilter='open'">没做完</button>
            <button :class="{on:taskFilter==='all'}" @click="taskFilter='all'">全部</button>
            <button :class="{on:taskFilter==='done'}" @click="taskFilter='done'">完成</button>
          </div>
          <span class="tiny muted" style="margin-left:auto">{{taskCounts.todo}} 待办 · {{taskCounts.doing}} 进行</span>
        </div>
        <div v-if="!tasks.length" class="empty">
          <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="workbench" :size="30" :sw="1.2"/></div>
          <div>没有挂着的任务。</div>
          <div class="hint">他在私语里说要替你记住的事，会自动落在这里。</div>
        </div>
        <div v-for="t in tasks" :key="t.id" class="task" :class="{done:t.status==='done'}">
          <button class="chk" @click="toggleTask(t)"><c-icon name="check" :size="12"/></button>
          <div class="grow" @click="cycleStatus(t)">
            <div class="tt">{{t.title}}</div>
            <div class="row wrap meta">
              <span class="chip" :class="{on:t.owner==='me'}">{{t.owner==='me'?'我':'他'}}</span>
              <span class="chip" v-if="t.status==='doing'">进行中</span>
              <span v-if="t.due">截止 {{t.due}}</span>
              <span v-if="t.windowId">关联窗口</span>
              <span>{{fmtRel(t.at)}}</span>
            </div>
          </div>
          <button class="icon-btn ghost" @click="editTask(t)" aria-label="编辑"><c-icon name="edit" :size="14"/></button>
          <button class="icon-btn ghost" @click="delTask(t)" aria-label="删除"><c-icon name="trash" :size="14"/></button>
        </div>
        <div class="hint" style="margin-top:8px">点一下任务主体可以切换「待办 / 进行中 / 完成」。</div>
      </template>

      <template v-if="tab==='cards'">
        <div v-if="!cards.length" class="empty">
          <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="editBox" :size="30" :sw="1.2"/></div>
          <div>他还没交过东西给你。</div>
          <div class="hint">用右下角的「一起做」，结果会直接落成卡片。</div>
        </div>
        <div v-for="c in cards" :key="c.id" class="card-item">
          <div class="ct">
            <c-icon v-if="c.pinned" name="pin" :size="12" style="color:var(--accent)"/>
            <span>{{c.title}}</span>
            <span class="tiny muted" style="margin-left:auto">{{fmtRel(c.at)}}</span>
          </div>
          <div class="cb">{{c.body}}</div>
          <div class="row wrap" style="gap:4px;margin-top:8px">
            <button class="btn small" @click="cardToChat(c)">带回私语</button>
            <button class="btn small" @click="editCard(c)">编辑</button>
            <button class="btn small" @click="pinCard(c)">{{c.pinned?'取消钉住':'钉住'}}</button>
            <button class="btn small" @click="cardToMemory(c)">存为档案</button>
            <button class="btn small ghost" @click="delCard(c)">删除</button>
          </div>
        </div>
      </template>

      <template v-if="tab==='files'">
        <div v-if="!files.length" class="empty">
          <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon name="file" :size="30" :sw="1.2"/></div>
          <div>这里还没有文件。</div>
          <button class="btn small" style="margin-top:10px" @click="upload">传一个</button>
        </div>
        <div v-for="f in files" :key="f.id" class="file-row">
          <div class="file-thumb" @click="openFile(f)">
            <img v-if="/^image\\//.test(f.type||'')" :src="imgOf(f.blobId)" alt="">
            <c-icon v-else :name="/pdf/.test(f.type||'')?'file':'file'" :size="18"/>
          </div>
          <div class="grow" @click="openFile(f)" style="min-width:0">
            <div class="ellipsis" style="font-size:13px">{{f.name}}</div>
            <div class="tiny muted">{{f.source || '上传'}} · {{(f.size/1024).toFixed(0)}} KB · {{fmtRel(f.at)}}</div>
          </div>
          <button class="icon-btn ghost" @click="delFile(f)" aria-label="删除"><c-icon name="trash" :size="14"/></button>
        </div>
        <div class="hint" style="margin-top:10px">图片可以点开看大图，文本会直接展开，PDF 走系统预览。文件有来源和归属。</div>
      </template>

      <template v-if="tab==='life'">
        <div class="sect-title"><c-bow :size="13"/><span>我</span><span class="sub">只有你能改</span></div>
        <div class="life-col mine">
          <div class="life-field"><div class="k">今天</div>
            <textarea class="ta" style="min-height:52px" v-model="me.today" placeholder="今天发生了什么"></textarea></div>
          <div class="life-field"><div class="k">此刻情绪</div>
            <input class="inp" v-model="me.mood" placeholder="可以只是一个词"></div>
          <div class="life-field"><div class="k">想对他说</div>
            <textarea class="ta" style="min-height:52px" v-model="me.want"></textarea></div>
          <div class="life-field" style="margin-bottom:6px"><div class="k">想让他记住</div>
            <textarea class="ta" style="min-height:52px" v-model="me.remember"></textarea></div>
          <div class="between">
            <span class="tiny muted">{{me.at ? ('上次写 ' + fmtRel(me.at)) : '还没写过'}}</span>
            <button class="btn small" @click="saveMine">存一下</button>
          </div>
        </div>

        <div class="sect-title"><c-bow :size="13"/><span>他</span><span class="sub">他自动更新</span></div>
        <div v-if="chars.length>1" class="scroll-x" style="margin-bottom:8px">
          <button v-for="c in chars" :key="c.id" class="chip" :class="{on:c.id===lifeChar}" @click="setLifeChar(c.id)">{{c.name}}</button>
        </div>
        <div class="life-col" v-if="currentChar">
          <div class="lc-head">
            <div class="row" style="gap:8px"><c-avatar :id="currentChar.avatarId" :name="currentChar.name" :size="26"/>
              <span class="lc-title">{{currentChar.name}}</span></div>
            <button class="btn small ghost" @click="refreshHim">让他更新</button>
          </div>
          <div class="life-field"><div class="k">今日状态</div><div class="v" :class="{'empty-v':!him.status}">{{him.status || '还没写'}}</div></div>
          <div class="life-field"><div class="k">正在做</div><div class="v" :class="{'empty-v':!him.doing}">{{him.doing || '还没写'}}</div></div>
          <div class="life-field"><div class="k">欠着的待办</div>
            <div class="v" :class="{'empty-v':!him.owes||!him.owes.length}">{{him.owes && him.owes.length ? him.owes.join('；') : '没有'}}</div></div>
          <div class="life-field"><div class="k">想说没说的话</div><div class="v" :class="{'empty-v':!him.unsaid}">{{him.unsaid || '还没写'}}</div></div>
          <div class="life-field"><div class="k">最近在听</div><div class="v" :class="{'empty-v':!him.music}">{{him.music || '还没写'}}</div></div>
          <div class="tiny muted" style="margin-top:6px">{{him.updatedAt ? ('更新于 ' + fmtRel(him.updatedAt)) : '还没有更新过'}}</div>
        </div>
        <div v-else class="empty">先建一个他。</div>
        <div class="hint" style="margin-top:10px">这两栏会真实进上下文，位置在用户人设之后、记忆之前。他可以用自己的近况，但不许整段复述你写的。</div>

        <div class="sect-title"><c-bow :size="13"/><span>操作记录</span><span class="sub">最近 5 条</span></div>
        <div v-for="ev in recentEvidence" :key="ev.id" class="mem-item" style="padding:8px 0">
          <div class="grow"><div style="font-size:12.5px" class="mono">{{ev.name}}</div>
            <div class="src ellipsis">{{String(ev.result).slice(0,70)}}</div></div>
          <span class="tiny muted">{{fmtRel(ev.at)}}</span>
        </div>
        <button class="btn block" style="margin-top:8px" @click="openEvidence">看全部记录</button>
      </template>
      <div style="height:26px"></div>
    </div>
  </div>`
};

defineSheet('taskAdd', {
  props: { data: Object },
  data() { return { f: { title: '', owner: 'me', status: 'todo', due: '', windowId: '' } }; },
  mounted() {
    if (this.data.id) {
      const t = S.data.wb.tasks.find(x => x.id === this.data.id);
      if (t) this.f = { title: t.title, owner: t.owner, status: t.status, due: t.due || '', windowId: t.windowId || '' };
    }
  },
  computed: {
    wins() { const cid = this.data.charId; return S.data.windows.filter(w => !w.closed && (!cid || w.charId === cid)); }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      if (!this.f.title.trim()) { toast('写个标题'); return; }
      if (this.data.id) {
        const t = S.data.wb.tasks.find(x => x.id === this.data.id);
        if (t) Object.assign(t, { title: this.f.title.trim(), owner: this.f.owner, status: this.f.status, due: this.f.due, windowId: this.f.windowId });
        addEvidence('task_update', { title: this.f.title }, '编辑了任务');
      } else {
        S.data.wb.tasks.unshift({
          id: uid('t'), title: this.f.title.trim(), owner: this.f.owner, status: this.f.status,
          due: this.f.due, windowId: this.f.windowId, charId: this.data.charId, at: now(), by: 'me'
        });
        addEvidence('task_create', { title: this.f.title }, '新建了任务');
      }
      touch(); closeSheet(); toast('存好了');
    }
  },
  template: `<div>
    <c-sheet-head :title="data.id ? '编辑任务' : '新任务'"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">要做的事</span><input class="inp" v-model="f.title" placeholder="一句话说清"></div>
      <div class="field"><span class="label">谁负责</span>
        <div class="seg"><button :class="{on:f.owner==='me'}" @click="f.owner='me'">我</button>
          <button :class="{on:f.owner==='him'}" @click="f.owner='him'">他</button></div></div>
      <div class="field"><span class="label">状态</span>
        <div class="seg"><button :class="{on:f.status==='todo'}" @click="f.status='todo'">待办</button>
          <button :class="{on:f.status==='doing'}" @click="f.status='doing'">进行中</button>
          <button :class="{on:f.status==='done'}" @click="f.status='done'">完成</button></div></div>
      <div class="field"><span class="label">截止时间（可空）</span><input class="inp" type="date" v-model="f.due"></div>
      <div class="field"><span class="label">关联窗口（可空）</span>
        <select class="sel" v-model="f.windowId"><option value="">不关联</option>
          <option v-for="w in wins" :key="w.id" :value="w.id">{{w.title}}</option></select></div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('cardEdit', {
  props: { data: Object },
  data() { return { title: '', body: '' }; },
  mounted() {
    if (this.data.id) { const c = S.data.wb.cards.find(x => x.id === this.data.id); if (c) { this.title = c.title; this.body = c.body; } }
  },
  methods: {
    closeSheet, touch, toast,
    save() {
      if (!this.title.trim() && !this.body.trim()) { toast('写点什么'); return; }
      if (this.data.id) {
        const c = S.data.wb.cards.find(x => x.id === this.data.id);
        if (c) { c.title = this.title.trim() || '未命名卡片'; c.body = this.body; }
        addEvidence('card_update', { title: this.title }, '编辑了卡片');
      } else {
        S.data.wb.cards.unshift({ id: uid('c'), title: this.title.trim() || '未命名卡片', body: this.body, kind: 'text', pinned: false, charId: this.data.charId, at: now(), by: 'me' });
        addEvidence('card_create', { title: this.title }, '新建了卡片');
      }
      touch(); closeSheet(); toast('存好了');
    }
  },
  template: `<div>
    <c-sheet-head :title="data.id ? '编辑卡片' : '新卡片'"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">标题</span><input class="inp" v-model="title"></div>
      <div class="field"><span class="label">正文</span><textarea class="ta" v-model="body" style="min-height:170px"></textarea></div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('pdfView', {
  props: { data: Object },
  methods: { closeSheet },
  template: `<div>
    <c-sheet-head :title="data.name" sub="PDF 预览"></c-sheet-head>
    <div class="sh-body" style="min-height:50dvh">
      <iframe :src="data.url" style="width:100%;height:56dvh;border:1px solid var(--line);border-radius:12px;background:#fff"></iframe>
      <div class="hint" style="margin-top:8px">如果浏览器不内嵌 PDF，可以长按这里在新窗口打开。</div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">合上</button></div>
  </div>`
});

defineSheet('fileView', {
  props: { data: Object },
  data() { return { mode: 'preview' }; },
  computed: {
    isHtml() { return /\.html?$/i.test(this.data.name || ''); },
    showPreview() { return this.isHtml && this.mode === 'preview'; }
  },
  methods: { closeSheet },
  template: `<div>
    <c-sheet-head :title="data.name" :sub="isHtml ? '网页' : '文本预览'"></c-sheet-head>
    <div class="sh-body">
      <template v-if="showPreview">
        <iframe :srcdoc="data.text" sandbox="allow-scripts" class="html-frame"></iframe>
      </template>
      <pre v-else style="white-space:pre-wrap;font-size:12px;line-height:1.7;margin:0;font-family:var(--sans)">{{data.text}}</pre>
    </div>
    <div class="sh-foot">
      <button v-if="isHtml" class="btn grow ghost" @click="mode = mode === 'preview' ? 'source' : 'preview'">{{mode === 'preview' ? '看源码' : '看效果'}}</button>
      <button class="btn primary grow" @click="closeSheet">合上</button>
    </div>
  </div>`
});

defineSheet('evidenceList', {
  data() { return { openId: '' }; },
  computed: { list() { return S.data.evidence.slice(0, 60); } },
  methods: { closeSheet, fmtRel, toggle(id) { this.openId = this.openId === id ? '' : id; }, fmtArgs(a) { try { return JSON.stringify(a); } catch (e) { return ''; } } },
  template: `<div>
    <c-sheet-head title="操作记录" sub="谁做的、做了什么、结果"></c-sheet-head>
    <div class="sh-body">
      <div v-if="!list.length" class="empty">还没有记录。</div>
      <div v-for="ev in list" :key="ev.id" class="mem-item" @click="toggle(ev.id)" style="cursor:pointer">
        <div class="grow">
          <div class="row"><span class="mono">{{ev.name}}</span><span class="tiny muted" style="margin-left:auto">{{fmtRel(ev.at)}}</span></div>
          <div class="src" style="white-space:pre-wrap">{{String(ev.result).slice(0,120)}}</div>
          <div v-if="openId===ev.id" class="kv" style="margin-top:6px">参数：{{fmtArgs(ev.args)}}</div>
        </div>
      </div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">合上</button></div>
  </div>`
});

/* ---------- 一起做 ---------- */
function routeContextLabel() {
  const r = S.route;
  if (r.name === 'chat' || r.name === 'chatList') {
    const c = charById((r.params || {}).charId) || primaryOrFirst();
    const w = windowOf((r.params || {}).winId);
    return '私语' + (c ? (' · ' + c.name) : '') + (w ? (' · 窗口「' + w.title + '」') : '');
  }
  if (r.name === 'workbench') return '工作台';
  if (r.name === 'memory') return '记忆';
  if (r.name === 'charEdit') { const c = charById(r.params.id); return '角色编辑' + (c ? (' · ' + c.name) : ''); }
  if (r.name === 'life') return '生活';
  if (r.name === 'desktop') return '桌面';
  return '手机里';
}
function currentContextText() {
  const r = S.route;
  if (r.name === 'chat') {
    const w = windowOf((r.params || {}).winId);
    if (w) { const p = pathOf(w).slice(-4); return p.map(n => (n.role === 'assistant' ? (charById(w.charId) || {}).name : (S.data.user.name || '她')) + '：' + textOfNode(n)).join('\n'); }
  }
  if (r.name === 'memory') {
    const cid = S.session.memChar || '';
    return memSearch('', cid).confirmed.slice(0, 6).map(m => '- ' + m.text).join('\n');
  }
  if (r.name === 'workbench') {
    return '待办：' + S.data.wb.tasks.filter(t => t.status !== 'done').slice(0, 6).map(t => t.title).join('、');
  }
  return '';
}

const TogetherFab = {
  data() { return { open: false, text: '' }; },
  computed: {
    deskRoute() { return S.route.name === 'desktop'; },
    visible() {
      const n = S.route.name;
      return ['chatList', 'workbench', 'chars', 'life'].includes(n) && !S.sheet && !S.viewer;
    },
    ctx() { return routeContextLabel(); },
    quick() { return ['帮我理一下今天', '写一小段文案', '把这件事记成任务']; }
  },
  methods: {
    closeSheet, toast, nav, runTogether, openSheet,
    openPanel() { this.text = ''; openSheet('together', { ctx: this.ctx }); }
  },
  template: `<button v-if="visible" class="fab" :class="{'fab-desk':deskRoute}" @click="openPanel" aria-label="一起做">
    <c-icon name="tool" :size="20"/>
  </button>`
};

defineSheet('together', {
  props: { data: Object },
  data() { return { text: '', busy: false }; },
  computed: { ctxText() { return currentContextText(); } },
  methods: {
    closeSheet, runTogether, toast, primaryOrFirst, routeContextLabel,
    async go() {
      if (!this.text.trim() || this.busy) return;
      this.busy = true;
      const label = this.data.ctx || routeContextLabel();
      const text = this.text.trim();
      const card = await runTogether(text, label, primaryOrFirst(), { text: this.ctxText });
      this.busy = false;
      if (card) { closeSheet(); toast('落成卡片了，去工作台看'); }
    },
    quick(t) { this.text = t; }
  },
  template: `<div>
    <c-sheet-head title="一起做" :sub="data.ctx"></c-sheet-head>
    <div class="sh-body">
      <div class="row wrap" style="gap:6px;margin-bottom:10px">
        <button v-for="t in ['帮我理一下今天','写一小段文案','把这件事记成任务']" :key="t" class="chip" @click="quick(t)">{{t}}</button>
      </div>
      <textarea class="ta" v-model="text" style="min-height:110px" placeholder="要一起做什么？结果会直接落成工作台的卡片。"></textarea>
      <div v-if="ctxText" class="kv" style="margin-top:10px">会带上当前页面内容：{{ctxText.slice(0,200)}}</div>
      <div class="hint" style="margin-top:10px">用的是主伴侣的模型和工具权限，过程会记进操作记录。</div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="closeSheet">先不做</button>
      <button class="btn primary grow" :disabled="busy||!text.trim()" @click="go">{{busy?'在写…':'让他做'}}</button>
    </div>
  </div>`
});
