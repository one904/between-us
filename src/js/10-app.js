/* ================= 根组件 ================= */
const PAGE_MAP = {
  desktop: PageDesktop,
  chatList: PageChatList,
  chat: PageChat,
  chars: PageChars,
  charEdit: PageCharEdit,
  memory: PageMemory,
  workbench: PageWorkbench,
  life: PageLife,
  pomodoro: PagePomodoro,
  shop: PageShop,
  notes: PageNotes,
  dress: PageDress,
  settings: PageSettings,
  debug: PageDebug,
  setup: PageSetup,
  search: PageSearch
};

const App = {
  data() { return { ready: false, bootTip: '' }; },
  computed: {
    routeName() { return S.route.name; },
    params() { return S.route.params || {}; },
    page() { return PAGE_MAP[S.route.name] || PageDesktop; },
    routeKey() {
      const p = this.params;
      return [S.route.name, p.charId || '', p.winId || '', p.id || ''].join('|');
    },
    showStatus() { return S.ready && S.route.name !== 'setup' && S.data.prefs.statusbar; },
    primary() { return mainChar(); },
    status() { return charStatus(this.primary); },
    fontStyle() { const f = fontCss(S.data.dress.font); return f ? 'font-family:' + f : ''; },
    dbOk() { return S.dbOk; },
    bootError() { return S.bootError; }
  },
  mounted() {
    this.$options._app = this;
    boot().then(() => {
      this.ready = true;
      if (S.route.name === 'setup' && S.data.setupDone) replaceNav('desktop', {});
      this.applyDress();
      this.syncMedia();
    });
    this._proactiveTick = setInterval(() => { proactiveSweep(); }, 240000);
    setTimeout(() => { proactiveSweep(); }, 25000);
    this._themeWatch = setInterval(() => {
      if (document.body.getAttribute('data-theme') !== (S.data.theme || 'lace')) applyTheme();
    }, 800);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.applyDress(); });
  },
  beforeUnmount() { clearInterval(this._themeWatch); clearInterval(this._proactiveTick); },
  watch: {
    routeName() { this.applyDress(); this.syncMedia(); },
    routeKey() { this.applyDress(); this.syncMedia(); }
  },
  methods: {
    nav, goHome, goBack, pad2, toast,
    openChatList() { nav('chatList'); },
    statusClick() { if (this.primary) this.openChatList(); else nav('chars'); },
    applyDress() {
      const css = S.data.dress.css || '';
      let el = document.getElementById('dress-css');
      if (!el) { el = document.createElement('style'); el.id = 'dress-css'; document.head.appendChild(el); }
      el.textContent = (S.route.name === 'desktop') ? css : '';
      if (S.route.name === 'desktop') {
        const js = S.data.dress.js || '';
        const sig = js.trim();
        if (sig && this._lastJs !== sig) {
          this._lastJs = sig;
          try { new Function(js)(); } catch (e) { console.warn('桌面 JS', e); }
        }
      }
    },
    syncMedia() {
      try {
        const theme = (S.route.name === 'desktop' && S.data.dress.font) ? S.data.dress.font : '';
        document.documentElement.style.fontFamily = theme ? fontCss(theme) : '';
      } catch (e) { }
    },
    async resetAll() {
      const ok = await askConfirm({ title: '清空全部数据？', text: '聊天、记忆、角色、工作台、图片、模型配置都会删掉。建议先导出备份。', ok: '清空', danger: true });
      if (!ok) return;
      const ok2 = await askConfirm({ title: '再确认一次', text: '清空后不能恢复。', ok: '真的要清空', danger: true });
      if (!ok2) return;
      await DB.clear().catch(() => { });
      try { localStorage.clear(); } catch (e) { }
      location.reload();
    }
  },
  template: `<div class="phone" :style="fontStyle">
    <div v-if="!ready" class="setup" style="justify-content:center;align-items:center">
      <div class="brand">
        <div class="mark"><c-icon name="bunny" :size="42" :sw="1.2"/></div>
        <div class="t">我们之间的爱</div>
        <div class="s">正在打开本机数据…</div>
      </div>
    </div>
    <template v-else>
      <div v-if="showStatus" class="statusbar">
        <c-clock/>
        <span class="status-mid">entre nous</span>
        <span class="status-right">
          <c-icon name="signal" :size="15" :sw="1.4"/>
          <c-icon name="wifi" :size="15" :sw="1.4"/>
          <c-icon name="battery" :size="15" :sw="1.4"/>
        </span>
      </div>
      <component :is="page" :key="routeKey"/>
      <together-fab/>
      <div v-if="!dbOk" class="notice warn" style="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 36px);z-index:90;box-shadow:var(--shadow)">
        <c-icon name="info" :size="15" style="margin-top:2px"/>
        <span>本地数据库不可用，这次的内容不会保存。换一个浏览器或在设置里检查。</span>
      </div>
      <c-sheet-host/>
      <c-viewer/>
      <c-toast/>
    </template>
  </div>`
};

function mountApp() {
  const app = Vue.createApp(App);
  registerBase(app);
  app.component('page-desktop', PageDesktop);
  app.component('page-chat-list', PageChatList);
  app.component('page-chat', PageChat);
  app.component('page-chars', PageChars);
  app.component('page-char-edit', PageCharEdit);
  app.component('page-memory', PageMemory);
  app.component('page-workbench', PageWorkbench);
  app.component('page-life', PageLife);
  app.component('page-shop', PageShop);
  app.component('page-notes', PageNotes);
  app.component('page-dress', PageDress);
  app.component('page-settings', PageSettings);
  app.component('page-debug', PageDebug);
  app.component('page-setup', PageSetup);
  app.component('page-search', PageSearch);
  app.component('together-fab', TogetherFab);
  app.mount('#app');
  window.__XIAOSHOUJI = { S, DB, saveNow };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountApp);
else mountApp();
