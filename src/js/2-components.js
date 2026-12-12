/* ================= 基础组件 ================= */
const SHEETS = {};
function defineSheet(name, def) { SHEETS[name] = def; }
let _confirmResolve = null;
function askConfirm(opt) {
  return new Promise(res => { _confirmResolve = res; openSheet('__confirm', opt || {}); });
}
function resolveConfirm(v) {
  const r = _confirmResolve; _confirmResolve = null; closeSheet(); if (r) r(v);
}

const C_Icon = {
  props: { name: { type: String, default: 'info' }, size: { default: 20 }, sw: { default: 1.5 } },
  computed: { inner() { return ICONS[this.name] || ICONS.info; } },
  template: `<svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    :stroke-width="sw" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;display:block">
    <g v-html="inner"></g></svg>`
};

const C_Avatar = {
  props: { id: String, name: String, size: { default: 42 }, ring: Boolean, cls: String },
  computed: {
    url() { return imgOf(this.id); },
    letter() { return (this.name || '').trim().slice(0, 1); },
    style() { return 'width:' + this.size + 'px;height:' + this.size + 'px;'; }
  },
  template: `<div class="avatar" :class="[cls, {ring}]" :style="style">
    <img v-if="url" :src="url" alt="">
    <span v-else-if="letter" class="serif" :style="'font-size:'+Math.round(size*0.42)+'px;color:var(--sub)'">{{letter}}</span>
    <c-icon v-else name="bunny" :size="Math.round(size*0.56)"/>
  </div>`
};

const EYEBROW = {
  chatList: 'PRIVATE CONVERSATIONS', chars: 'CHARACTER ARCHIVE', charEdit: 'HIS ARCHIVE',
  memory: 'MEMORY LAYERS', workbench: 'THE WORKBENCH', life: 'LITTLE THINGS',
  shop: 'THE LITTLE SHOP', notes: 'NOTES & LETTERS', dress: 'MAKE IT YOURS',
  settings: 'THE QUIET ROOM', debug: 'REAL PROMPT'
};
const C_PageHead = {
  props: { title: String, sub: String, back: { type: Boolean, default: true }, plain: Boolean },
  computed: { eyebrow() { return EYEBROW[S.route.name] || 'ENTRE NOUS'; } },
  methods: { go() { if (S.stack.length) goBack(); else goHome(); } },
  template: `<div class="page-head-wrap">
    <div class="page-head">
      <button v-if="back" class="head-back" @click="go" aria-label="返回"><c-icon name="back" :size="21"/></button>
      <div class="ph-main">
        <div class="eyebrow">{{eyebrow}}</div>
        <div class="ph-title"><div class="title ellipsis">{{title}}</div><span v-if="sub" class="sub ellipsis">{{sub}}</span></div>
      </div>
      <div class="actions"><slot name="actions"></slot></div>
    </div>
  </div>`
};

const C_Empty = {
  props: { text: String, hint: String, icon: { default: 'bunny' }, action: String },
  emits: ['action'],
  template: `<div class="empty">
    <div class="bunny-mark" style="display:flex;justify-content:center"><c-icon :name="icon" :size="34" :sw="1.2"/></div>
    <div style="font-size:13px;color:var(--sub)">{{text}}</div>
    <div v-if="hint" class="hint" style="margin-top:5px">{{hint}}</div>
    <button v-if="action" class="btn small" style="margin-top:12px" @click="$emit('action')">{{action}}</button>
  </div>`
};

const C_Lace = { template: `<div class="lace-edge"></div>` };

const C_Bow = {
  props: { size: { default: 16 } },
  template: `<span class="bow"><c-icon name="bow" :size="size" :sw="1.4"/></span>`
};

const C_Switch = {
  props: { modelValue: Boolean, accent: Boolean },
  emits: ['update:modelValue'],
  template: `<button class="switch" :class="{on:modelValue,accent}" role="switch" :aria-checked="modelValue"
    @click="$emit('update:modelValue', !modelValue)"></button>`
};

const C_AvatarPicker = {
  props: { modelValue: String, size: { default: 84 } },
  emits: ['update:modelValue'],
  methods: {
    imgOf,
    async pick() {
      const f = await pickFile('image/*');
      if (!f) return;
      const id = await putBlob(f, 'avatar');
      if (id) {
        this.$emit('update:modelValue', id);
        toast('头像已换');
        setTimeout(() => { gcBlobs().catch(() => {}); }, 800);
      }
    }
  },
  template: `<div class="avatar-pick" @click="pick">
    <div class="avatar" :style="'width:'+size+'px;height:'+size+'px;cursor:pointer;position:relative'">
      <img v-if="imgOf(modelValue)" :src="imgOf(modelValue)" alt="">
      <c-icon v-else name="bunny" :size="Math.round(size*0.5)"/>
      <span class="edit-dot"><c-icon name="camera" :size="13"/></span>
    </div>
  </div>`
};

const C_Clock = {
  data() { return { t: new Date() }; },
  methods: { pad2 },
  mounted() { this.tm = setInterval(() => { this.t = new Date(); }, 1000); },
  beforeUnmount() { clearInterval(this.tm); },
  template: `<span class="clock">{{pad2(t.getHours())}}:{{pad2(t.getMinutes())}}</span>`
};

const C_Toast = {
  computed: { msg() { return S.toastMsg; } },
  template: `<div v-if="msg" class="toast">{{msg}}</div>`
};

const C_SheetHost = {
  computed: {
    cur() { return S.sheet; },
    comp() { return this.cur ? SHEETS[this.cur.type] || null : null; }
  },
  methods: { closeSheet, resolveConfirm },
  template: `<div v-if="cur" class="sheet-mask" @click.self="closeSheet">
    <div class="sheet" @click.stop>
      <div class="grab"></div>
      <component v-if="comp" :is="comp" :data="cur.data"></component>
      <div v-else>
        <div class="sh-head"><div class="sh-title">{{cur.data && cur.data.title || '确认'}}</div>
          <button class="icon-btn ghost" @click="closeSheet"><c-icon name="close" :size="17"/></button></div>
        <div class="sh-body" style="font-size:13px;color:var(--sub);line-height:1.7">{{cur.data && cur.data.text}}</div>
        <div class="sh-foot">
          <button class="btn grow" @click="resolveConfirm(false)">{{cur.data && cur.data.cancel || '算了'}}</button>
          <button class="btn grow" :class="cur.data && cur.data.danger ? 'accent' : 'primary'" @click="resolveConfirm(true)">{{cur.data && cur.data.ok || '确定'}}</button>
        </div>
      </div>
    </div>
  </div>`
};

const C_Viewer = {
  computed: { src() { return S.viewer; } },
  template: `<div v-if="src" class="viewer" @click="closeViewer"><img class="img-large" :src="src" alt=""></div>`
};

const C_SectTitle = {
  props: { title: String, sub: String, right: String },
  emits: ['right'],
  template: `<div class="sect-title"><c-bow :size="13"/><span>{{title}}</span>
    <span v-if="sub" class="sub">{{sub}}</span>
    <button v-if="right" class="btn ghost small" style="margin-left:auto" @click="$emit('right')">{{right}}</button>
  </div>`
};

const C_SheetHead = {
  props: { title: String, sub: String },
  template: `<div class="sh-head">
    <div class="sh-title"><c-bow :size="13"/><span>{{title}}</span><span v-if="sub" class="sub" style="font-size:10.5px;color:var(--sub);letter-spacing:.04em">{{sub}}</span></div>
    <button class="icon-btn ghost" @click="closeSheet"><c-icon name="close" :size="17"/></button>
  </div>`
};

const C_ModelBadge = {
  props: { char: Object },
  computed: { m() { return modelFor(this.char); } },
  template: `<span class="tag" v-if="m">{{m.name}}</span><span class="tag" v-else>未绑模型</span>`
};

function registerBase(app) {
  app.component('c-icon', C_Icon);
  app.component('c-avatar', C_Avatar);
  app.component('c-page-head', C_PageHead);
  app.component('c-empty', C_Empty);
  app.component('c-lace', C_Lace);
  app.component('c-bow', C_Bow);
  app.component('c-switch', C_Switch);
  app.component('c-avatar-picker', C_AvatarPicker);
  app.component('c-clock', C_Clock);
  app.component('c-toast', C_Toast);
  app.component('c-sheet-host', C_SheetHost);
  app.component('c-viewer', C_Viewer);
  app.component('c-sect-title', C_SectTitle);
  app.component('c-sheet-head', C_SheetHead);
  app.component('c-model-badge', C_ModelBadge);
}
