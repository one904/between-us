/* ================= 桌面 ================= */
S.frames = Vue.reactive({});
const APP_TINT = {
  chat: '#FBEEF2', chars: '#F3EEF8', memory: '#EDF1F8', workbench: '#F8F1E7',
  life: '#EDF4EF', pomodoro: '#F8ECE8', shop: '#F9EFE9', notes: '#EFF1F8', dress: '#FBEDF1', settings: '#F2F1F3'
};
const APP_TINT_DARK = {
  chat: '#33222B', chars: '#292333', memory: '#222A35', workbench: '#332B22',
  life: '#223027', pomodoro: '#362925', shop: '#332722', notes: '#252B38', dress: '#33242B', settings: '#262B33'
};
function appTint(id) {
  return (S.data.theme === 'deepsea' ? APP_TINT_DARK : APP_TINT)[id] || (S.data.theme === 'deepsea' ? '#262B33' : 'var(--pink)');
}

async function loadFrame(blobId, id) {
  if (!blobId || S.frames[id] != null) return;
  try {
    const rec = await DB.getBlob(blobId); if (!rec) return;
    S.frames[id] = await rec.blob.text();
  } catch (e) { }
}

const PageDesktop = {
  data() {
    return {
      drag: null, timer: null, lastTap: 0, hintDone: false,
      musicTimer: null, musicPlaying: false
    };
  },
  computed: {
    st() { return S.data; },
    postcard() { return S.data.postcard; },
    user() { return S.data.user; },
    music() { return S.data.music; },
    frames() { return S.frames; },
    primary() { return mainChar(); },
    status() { return charStatus(this.primary); },
    dateLabel() {
      const d = new Date();
      const wd = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getDay()];
      const mo = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()];
      return wd + ', ' + pad2(d.getDate()) + ' ' + mo;
    },
    pages() { return S.data.desktop.pages; },
    dock() { return S.data.desktop.dock; },
    editMode() { return S.ui.editMode; },
    deskPage() { return S.ui.deskPage || 0; },
    showWidgets() { return S.data.prefs.showWidgets; },
    postcardBgStyle() { const u = imgOf(S.data.postcard.bgId); return u ? 'background-image:url(' + u + ')' : ''; },
    polaroid() { return imgOf(S.data.polaroidImg); },
    widgetList() { return S.data.desktop.widgets.filter(w => w.on); },
    customWidgets() { return (S.data.desktop.custom || []).filter(w => w.on); },
    bgStyle() {
      const d = this.st.dress; let s = '';
      if (d.bgGradient) s += 'background-image:' + d.bgGradient + ';';
      if (d.bgColor) s += 'background-color:' + d.bgColor + ';';
      const u = imgOf(d.bgId);
      if (u) s += 'background-image:url(' + u + ');background-size:' + (d.bgMode || 'cover') + ';background-position:center;background-repeat:' + (d.bgMode === 'repeat' ? 'repeat' : 'no-repeat') + ';';
      if (d.bgBlur) s += 'filter:blur(' + d.bgBlur + 'px);transform:scale(1.06);';
      return s;
    },
    dimStyle() {
      const d = this.st.dress; const v = (d.bgDim == null ? 18 : d.bgDim) / 100;
      return 'background:' + (S.data.theme === 'deepsea' ? 'rgba(0,0,0,' + v + ')' : 'rgba(64,58,62,' + v + ')');
    },
    deskVars() {
      const d = this.st.dress;
      return '--icon-size:' + (d.iconSize || 56) + 'px;--icon-radius:' + (d.iconRadius || 18) + 'px;';
    },
    labelsOn() { return this.st.dress.labels !== false; },
    hasWall() { const d = this.st.dress; return !!(d.bgId || d.bgGradient || d.bgColor); },
    fontStyle() { const f = fontCss(this.st.dress.font); return f ? 'font-family:' + f : ''; },
    musicTitle() { return S.data.music.title || '还没有放的歌'; },
    musicPct() { const m = S.data.music; return Math.min(100, (m.played / Math.max(1, m.duration)) * 100); }
  },
  watch: {
    editMode(v) { if (!v) this.drag = null; }
  },
  mounted() {
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    (S.data.desktop.custom || []).forEach(w => { if (w.type === 'html') loadFrame(w.blobId, w.id); });
    if (!S.data.setupDone) return;
    if (!localStorage.getItem('desk-hint-v2') && this.primary) {
      this.hintTimer = setTimeout(() => {
        if (S.route.name !== 'desktop') return;
        toast('长按桌面图标可以整理桌面', 2600);
        try { localStorage.setItem('desk-hint-v2', '1'); } catch (e) { }
      }, 1600);
    }
  },
  beforeUnmount() {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    clearInterval(this.musicTimer);
    clearTimeout(this.hintTimer);
  },
  methods: {
    pad2, imgOf, fmtDur, fmtRel, fmtClock, appById, appList, openApp, goHome, charStatus, daysTogether, windowsOf, pathOf, stripThink, splitBubbles, toast, viewImage,
    iconStyle(id) { return 'background:linear-gradient(150deg,#FFFFFF,#F8F8FA)'; },
    iconImg(id) {
      const bid = (S.data.dress.appIcons || {})[id];
      return bid ? imgOf(bid) : '';
    },
    openChat() { nav('chatList'); },
    openAvatarQuick() { openSheet('avatarQuick', {}); },
    openLastChat() {
      const p = this.primary; if (!p) { nav('chars'); return; }
      const ws = windowsOf(p.id).filter(w => !w.closed);
      const w = ws[0];
      if (w) nav('chat', { charId: p.id, winId: w.id }); else nav('chatList');
    },
    openPrimaryChat() { this.openLastChat(); },
    /* 长按 / 拖拽 */
    onDown(e, kind, id, zone) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      this.moved = false;
      this.drag = { kind, id, zone, x: e.clientX, y: e.clientY, active: false, over: null };
      this.holdTimer = setTimeout(() => {
        if (this.drag && !this.moved) {
          if (kind === 'app') { S.ui.editMode = true; this.drag.active = true; toast('编辑模式，点图标可移动', 1600); }
          else if (kind === 'widget') { this.drag = null; this.openWidgetSheet(id); }
        }
      }, 520);
    },
    onMove(e) {
      const d = this.drag; if (!d) return;
      if (!d.active) {
        if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 8) {
          this.moved = true; d.moved = true;
          if (S.ui.editMode && d.kind === 'app') d.active = true;
          else { clearTimeout(this.holdTimer); this.drag = null; return; }
        } else return;
      }
      if (d.kind === 'app') {
        e.preventDefault && e.preventDefault();
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const appEl = el && el.closest ? el.closest('.app[data-app]') : null;
        d.over = appEl && appEl.dataset.app !== d.id ? { id: appEl.dataset.app, zone: (appEl.closest('.dock') ? 'dock' : 'page') } : null;
        this.dragLabel = d.over ? '放到这里' : '';
      }
    },
    onUp(e) {
      clearTimeout(this.holdTimer);
      const d = this.drag;
      this.drag = null; this.dragLabel = '';
      if (!d) return;
      if (d.active && !d.moved) return;
      if (!d.active) {
        // 单击
        if (d.kind === 'app') {
          if (S.ui.editMode) this.openAppEdit(d.id);
          else this.openApp(d.id);
        } else if (d.kind === 'widget') {
          if (S.ui.editMode) this.openWidgetSheet(d.id); else this.widgetTap(d.id);
        }
        return;
      }
      if (d.kind !== 'app') return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el) return;
      const appEl = el.closest ? el.closest('.app[data-app]') : null;
      if (appEl && appEl.dataset.app !== d.id) {
        this.moveApp(d.id, appEl.closest('.dock') ? 'dock' : 'page', appEl.dataset.app);
      } else if (el.closest('.dock')) {
        this.moveApp(d.id, 'dock', null);
      } else if (el.closest('.app-grid')) {
        this.moveApp(d.id, 'page', null);
      }
    },
    onTapApp(id) {
      if (this.editMode) this.openAppEdit(id); else this.openApp(id);
    },
    moveApp(id, zone, beforeId) {
      const d = S.data.desktop;
      const remove = () => {
        d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
        const j = d.dock.indexOf(id); if (j >= 0) d.dock.splice(j, 1);
      };
      if (zone === 'dock') {
        remove();
        let idx = d.dock.length;
        if (beforeId) { const k = d.dock.indexOf(beforeId); if (k >= 0) idx = k; }
        d.dock.splice(idx, 0, id);
      } else {
        remove();
        let pageIdx = S.ui.deskPage, idx = null;
        if (beforeId) {
          d.pages.forEach((p, i) => { const k = p.indexOf(beforeId); if (k >= 0) { pageIdx = i; idx = k; } });
        }
        const page = d.pages[pageIdx] || d.pages[0];
        if (idx == null) idx = page.length;
        d.pages[pageIdx] = page;
        page.splice(idx, 0, id);
        S.ui.deskPage = pageIdx;
      }
      touch();
    },
    openAppEdit(id) {
      openSheet('appEdit', { id });
    },
    removeApp(id) {
      const d = S.data.desktop;
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      const j = d.dock.indexOf(id); if (j >= 0) d.dock.splice(j, 1);
      touch(); toast('已从桌面收起，可在小铺放回');
    },
    addToPage(id) {
      const d = S.data.desktop;
      if (d.pages.some(p => p.includes(id)) || d.dock.includes(id)) { this.moveApp(id, 'page', null); return; }
      const page = d.pages[S.ui.deskPage] || d.pages[0];
      page.push(id); touch();
    },
    finishEdit() { S.ui.editMode = false; },
    openWidgetSheet(id) {
      if (id.indexOf('custom:') === 0) { openSheet('customWidgetCfg', { id: id.slice(7) }); return; }
      if (id === 'postcard') openSheet('postcardCfg', {});
      else if (id === 'polaroid') this.pickPolaroid();
      else if (id === 'music') openSheet('musicCfg', {});
    },
    widgetTap(id) {
      if (id === 'postcard') { this.openLastChat(); return; }
      if (id.indexOf('custom:') === 0) {
        const cw = (S.data.desktop.custom || []).find(x => x.id === id.slice(7));
        if (cw && cw.type === 'image') viewImage(cw.blobId);
        return;
      }
      if (id === 'postcard') this.openLastChat();
      else if (id === 'polaroid') { if (this.polaroid) viewImage(S.data.polaroidImg); else this.pickPolaroid(); }
      else if (id === 'music') this.toggleMusic();
    },
    async pickPolaroid() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'polaroid');
      if (id) { S.data.polaroidImg = id; touch(); toast('照片换好了'); }
    },
    toggleMusic() {
      const m = S.data.music;
      if (!m.title) { openSheet('musicCfg', {}); return; }
      this.musicPlaying = !this.musicPlaying;
      clearInterval(this.musicTimer);
      if (this.musicPlaying) {
        this.musicTimer = setInterval(() => {
          m.played = (m.played || 0) + 1;
          if (m.played >= m.duration) { m.played = 0; this.musicPlaying = false; clearInterval(this.musicTimer); }
        }, 1000);
      }
    },
    pageGo(i) { S.ui.deskPage = i; },
    logoutHint() { }
  },
  template: `
  <div class="desk" :style="fontStyle + deskVars">
    <div class="desk-bg" :style="bgStyle"></div>
    <div v-if="hasWall" class="desk-dim" :style="dimStyle"></div>
    <div class="desk-scroll" @click.self="editMode && finishEdit()">
      <header class="desk-head">
        <div>
          <div class="eyebrow">{{dateLabel}} · ENTRE NOUS</div>
          <div class="desk-brand">我们之间的爱<small>所以你和我</small></div>
        </div>
        <div class="row" style="gap:2px">
          <button class="icon-btn" @click.stop="nav('search')" aria-label="搜索">
            <c-icon name="search" :size="19" :sw="1.5"/>
          </button>
          <button class="icon-btn" @click.stop="openAvatarQuick" aria-label="更换头像">
            <c-icon name="camera" :size="20" :sw="1.5"/>
          </button>
        </div>
      </header>
      <div v-if="showWidgets && widgetList.length && primary" class="widgets">
        <div v-if="widgetList.some(w=>w.id==='postcard')" class="widget w-postcard" @pointerdown="onDown($event,'widget','postcard')">
          <div class="pc-cover" :style="postcardBgStyle">
            <span class="pc-copy">写给日常的一封信</span>
            <span class="pc-stamp"><c-icon name="bunny" :size="20" :sw="1.35"/></span>
          </div>
          <div class="pc-person">
            <div class="pc-avatars">
              <c-avatar :size="76" cls="ring pc-av" :id="primary && primary.avatarId" :name="primary && primary.name"/>
              <c-avatar v-if="postcard.mode==='dual'" :size="52" cls="ring pc-av second" :id="user.avatarId" :name="user.name"/>
            </div>
            <div class="pc-name serif">{{primary ? primary.name : '还没有主伴侣'}}</div>
            <div class="pc-sign">所以你和我</div>
          </div>
        </div>

        <div v-if="widgetList.some(w=>w.id==='polaroid')" class="widget w-polaroid" @pointerdown="onDown($event,'widget','polaroid')">
          <div class="polaroid-stack">
            <div class="polaroid b">
              <img v-if="polaroid" :src="polaroid" alt="">
              <div v-else style="width:100%;aspect-ratio:1/1;background:var(--pink);display:flex;align-items:center;justify-content:center;border-radius:2px;color:var(--gray)"><c-icon name="image" :size="26"/></div>
              <div class="cap">留一张给你</div>
            </div>
            <div class="polaroid a">
              <img v-if="polaroid" :src="polaroid" alt="">
              <div v-else style="width:100%;aspect-ratio:1/1;background:var(--pink);display:flex;align-items:center;justify-content:center;border-radius:2px;color:var(--gray)"><c-icon name="plus" :size="22"/></div>
              <div class="cap">{{polaroid ? '一起' : '点我放照片'}}</div>
            </div>
          </div>
        </div>

        <div v-if="widgetList.some(w=>w.id==='music')" class="widget w-music" @pointerdown="onDown($event,'widget','music')">
          <div>
            <div class="m-title ellipsis">{{musicTitle}}</div>
            <div class="m-artist-row">
              <span class="m-artist ellipsis">{{music.artist || (music.title ? '未署名' : '点一下设置')}}</span>
              <span class="tag">他放的</span>
            </div>
          </div>
          <div class="m-row">
            <button class="play" @click.stop="toggleMusic" :aria-label="musicPlaying?'暂停':'播放'">
              <c-icon :name="musicPlaying?'pause':'play'" :size="14"/>
            </button>
            <div class="m-bar"><i :style="'width:'+musicPct+'%'"></i></div>
            <span class="tiny muted nowrap">{{fmtDur(music.played||0)}}</span>
          </div>
        </div>

        <div v-for="cw in customWidgets" :key="cw.id" class="widget w-custom" @pointerdown="onDown($event,'widget','custom:'+cw.id)">
          <template v-if="cw.type==='image'">
            <img :src="imgOf(cw.blobId)" style="width:100%;height:100%;object-fit:cover;border-radius:14px" alt="">
          </template>
          <iframe v-else-if="cw.type==='html' && frames[cw.id]" :srcdoc="frames[cw.id]" sandbox="allow-scripts" style="pointer-events:none"></iframe>
          <template v-else><c-icon name="grid" :size="24"/><span class="tiny muted">{{cw.name}}</span></template>
        </div>
      </div>

      <div v-if="!primary" class="desk-empty">
        <div style="margin-bottom:8px"><c-bow :size="18"/></div>
        桌面还空着。去「他」里建一个角色，再把他设成主伴侣，明信片和天数就会自己醒过来。
        <div style="margin-top:10px"><button class="btn small" @click="openApp('chars')">去建他</button></div>
      </div>

      <div v-for="(page,pi) in pages" :key="pi" v-show="pi===deskPage">
        <div class="app-grid">
          <div v-for="id in page" :key="id" class="app" :class="{jiggle: editMode, dragging: drag && drag.active && drag.id===id, 'drop-target': drag && drag.over && drag.over.id===id}"
            :data-app="id" @pointerdown.prevent="onDown($event,'app',id,'page')">
            <button v-if="editMode" class="del" @click.stop="removeApp(id)" aria-label="移除"><c-icon name="close" :size="11"/></button>
            <div class="app-ico" :style="iconStyle(id)">
              <img v-if="iconImg(id)" :src="iconImg(id)" alt="">
              <c-icon v-else :name="appById(id).icon" :size="24" :sw="1.4"/>
            </div>
            <div v-if="labelsOn" class="app-label">{{appById(id).name}}</div>
          </div>
        </div>
      </div>

      <div class="desk-pager">
        <small>your everyday</small>
        <div class="page-dots" v-if="pages.length>1">
          <i v-for="(p,i) in pages" :key="i" :class="{on:i===deskPage}" @click="pageGo(i)"></i>
        </div>
      </div>

      <div v-if="editMode" class="desk-edit-bar">
        <span class="tiny muted">拖动图标可以排序，松手到 Dock 就放进去</span>
        <button class="btn small" @click="finishEdit">完成</button>
      </div>
    </div>

    <div class="dock" :class="{'drop-target': false}">
      <div v-for="id in dock" :key="id" class="app" :class="{jiggle: editMode, dragging: drag && drag.active && drag.id===id, 'drop-target': drag && drag.over && drag.over.id===id}"
        :data-app="id" @pointerdown.prevent="onDown($event,'app',id,'dock')">
        <div class="app-ico" :style="iconStyle(id)">
          <img v-if="iconImg(id)" :src="iconImg(id)" alt="">
          <c-icon v-else :name="appById(id).icon" :size="21" :sw="1.4"/>
        </div>
        <div v-if="labelsOn" class="app-label">{{appById(id).name}}</div>
      </div>
    </div>
  </div>`
};

/* 桌面相关弹层 */
defineSheet('appEdit', {
  props: { data: Object },
  computed: {
    app() { return appById(this.data.id); },
    inDock() { return S.data.desktop.dock.includes(this.data.id); },
    onDesk() { return S.data.desktop.pages.some(p => p.includes(this.data.id)) || this.inDock; }
  },
  methods: {
    closeSheet, toast, touch,
    toPage() {
      const d = S.data.desktop, id = this.data.id;
      d.dock = d.dock.filter(x => x !== id);
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      const page = d.pages[S.ui.deskPage] || d.pages[0];
      page.push(id); touch(); closeSheet(); toast('已放到第 ' + (S.ui.deskPage + 1) + ' 页');
    },
    prevPage() {
      const d = S.data.desktop, id = this.data.id;
      const cur = S.ui.deskPage;
      if (cur <= 0) { toast('已经是第一页'); return; }
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      d.dock = d.dock.filter(x => x !== id);
      d.pages[cur - 1].push(id); S.ui.deskPage = cur - 1; touch(); closeSheet();
    },
    nextPage() {
      const d = S.data.desktop, id = this.data.id;
      const cur = S.ui.deskPage;
      if (cur >= d.pages.length - 1) d.pages.push([]);
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      d.dock = d.dock.filter(x => x !== id);
      d.pages[cur + 1].push(id); S.ui.deskPage = cur + 1; touch(); closeSheet();
    },
    toDock() {
      const d = S.data.desktop, id = this.data.id;
      d.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      if (!d.dock.includes(id)) d.dock.push(id);
      touch(); closeSheet(); toast('已放进 Dock');
    },
    remove() {
      const id = this.data.id;
      S.data.desktop.pages.forEach(p => { const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); });
      S.data.desktop.dock = S.data.desktop.dock.filter(x => x !== id);
      touch(); closeSheet(); toast('已收起，可在小铺放回');
    }
  },
  template: `<div>
    <c-sheet-head :title="'整理 · ' + (app ? app.name : '')"></c-sheet-head>
    <div class="sh-body">
      <div class="hint" style="margin-bottom:12px">桌面图标和页面标题是同一个名字，删掉只是收起，不会丢数据。</div>
      <div class="col gap6">
        <button class="btn block" @click="prevPage">移到上一页</button>
        <button class="btn block" @click="nextPage">移到下一页</button>
        <button class="btn block" v-if="!inDock" @click="toDock">放进 Dock</button>
        <button class="btn block" v-else @click="toPage">放回桌面</button>
        <button class="btn block" @click="remove">从桌面收起</button>
      </div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">好</button></div>
  </div>`
});

defineSheet('postcardCfg', {
  props: { data: Object },
  computed: {
    mode() { return S.data.postcard.mode; },
    bgUrl() { return imgOf(S.data.postcard.bgId); }
  },
  methods: {
    closeSheet, toast, touch, imgOf,
    async pickBg() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'postcard-bg');
      if (id) { S.data.postcard.bgId = id; touch(); }
    },
    clearBg() { S.data.postcard.bgId = ''; touch(); },
    setMode(m) { S.data.postcard.mode = m; touch(); }
  },
  template: `<div>
    <c-sheet-head title="明信片" sub="三层：底色 / 上三分之二 / 大白边头像"></c-sheet-head>
    <div class="sh-body">
      <span class="label">头像排布</span>
      <div class="seg" style="margin-bottom:14px">
        <button :class="{on:mode==='single'}" @click="setMode('single')">单人头像</button>
        <button :class="{on:mode==='dual'}" @click="setMode('dual')">双人并排错位</button>
      </div>
      <span class="label">上方背景</span>
      <div class="row" style="margin-bottom:10px">
        <div style="width:84px;height:48px;border-radius:10px;overflow:hidden;border:1px solid var(--line);background:var(--pink)">
          <img v-if="bgUrl" :src="bgUrl" style="width:100%;height:100%;object-fit:cover" alt="">
        </div>
        <button class="btn small" @click="pickBg">换图片</button>
        <button class="btn small ghost" v-if="bgUrl" @click="clearBg">清掉</button>
      </div>
      <div class="hint">上方背景会在明信片上做一层渐变过渡，头像保留白边。</div>
    </div>
    <div class="sh-foot"><button class="btn primary grow" @click="closeSheet">好了</button></div>
  </div>`
});

defineSheet('avatarQuick', {
  props: { data: Object },
  computed: {
    me() { return S.data.user; },
    primary() { return mainChar(); }
  },
  methods: {
    closeSheet, nav, touch, toast, imgOf,
    async pickMine() {
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'avatar');
      if (id) { S.data.user.avatarId = id; touch(); toast('我的头像换好了'); }
    },
    async pickHis() {
      if (!this.primary) { toast('先有一个主伴侣'); return; }
      const f = await pickFile('image/*'); if (!f) return;
      const id = await putBlob(f, 'avatar');
      if (id) { this.primary.avatarId = id; touch(); toast('他的头像换好了'); }
    },
    goDress() { closeSheet(); nav('dress'); }
  },
  template: `<div>
    <c-sheet-head title="换一张脸" sub="只存在这台手机"></c-sheet-head>
    <div class="sh-body">
      <div class="aq-row">
        <c-avatar :id="me.avatarId" :name="me.name" :size="58" cls="ring"/>
        <div class="grow"><strong>我的头像</strong><small>{{me.name || '还没起名字'}}</small></div>
        <button class="btn small" @click="pickMine">更换</button>
      </div>
      <div class="aq-row">
        <c-avatar :id="primary && primary.avatarId" :name="primary && primary.name" :size="58" cls="ring"/>
        <div class="grow"><strong>他的头像</strong><small>{{primary ? primary.name : '还没有主伴侣'}}</small></div>
        <button class="btn small" :disabled="!primary" @click="pickHis">更换</button>
      </div>
      <div class="hint" style="margin-top:10px">图片会压成方形存进本机；所有角色都能在美化里换。</div>
    </div>
    <div class="sh-foot">
      <button class="btn grow" @click="goDress">去美化</button>
      <button class="btn primary grow" @click="closeSheet">好了</button>
    </div>
  </div>`
});

defineSheet('musicCfg', {
  props: { data: Object },
  data() { return { f: { title: S.data.music.title, artist: S.data.music.artist, duration: S.data.music.duration } }; },
  methods: {
    closeSheet, touch,
    save() {
      S.data.music.title = this.f.title.trim();
      S.data.music.artist = this.f.artist.trim();
      const d = parseInt(this.f.duration, 10);
      S.data.music.duration = isNaN(d) || d < 10 ? 214 : Math.min(3600, d);
      S.data.music.played = 0; touch(); closeSheet(); toast('音乐箱换好了');
    }
  },
  template: `<div>
    <c-sheet-head title="音乐箱" sub="不播真实音乐"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">歌名</span><input class="inp" v-model="f.title" placeholder="他放的那首"></div>
      <div class="field"><span class="label">署名</span><input class="inp" v-model="f.artist" placeholder="歌手 / 谁点的"></div>
      <div class="field"><span class="label">时长（秒）</span><input class="inp" type="number" v-model="f.duration" placeholder="214"></div>
      <div class="hint">角标固定写「他放的」，播放只是界面进度，不接真实音频。</div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button><button class="btn primary grow" @click="save">保存</button></div>
  </div>`
});

defineSheet('customWidgetCfg', {
  props: { data: Object },
  data() { return { name: '' }; },
  computed: { cw() { return (S.data.desktop.custom || []).find(x => x.id === this.data.id); } },
  mounted() { if (this.cw) this.name = this.cw.name; },
  methods: {
    closeSheet, touch, toast,
    saveName() { if (this.cw && this.name.trim()) { this.cw.name = this.name.trim(); touch(); toast('名字改了'); closeSheet(); } },
    toggle() { if (this.cw) { this.cw.on = !this.cw.on; touch(); closeSheet(); } },
    async del() {
      const ok = await askConfirm({ title: '删掉这个组件？', text: this.cw ? this.cw.name : '', ok: '删掉', danger: true });
      if (!ok) return;
      S.data.desktop.custom = S.data.desktop.custom.filter(x => x.id !== this.data.id);
      touch(); closeSheet(); toast('删掉了');
    }
  },
  template: `<div v-if="cw">
    <c-sheet-head :title="cw.name" sub="自定义组件"></c-sheet-head>
    <div class="sh-body">
      <div class="field"><span class="label">名字</span><input class="inp" v-model="name"></div>
      <div class="row" style="margin-top:8px"><span class="grow" style="font-size:13px">放在桌面上</span>
        <c-switch :model-value="cw.on" @update:model-value="toggle"></c-switch></div>
    </div>
    <div class="sh-foot"><button class="btn grow" @click="closeSheet">取消</button>
      <button class="btn grow" @click="del">删除</button>
      <button class="btn primary grow" @click="saveName">保存</button></div>
  </div>`
});
