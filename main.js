/* Zain Abedeen — portfolio interactions + subtle WebGL shaders */

const REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- WebGL helpers ---------- */
function makeProgram(canvas, fragSrc) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = compile(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const pr = gl.createProgram();
  gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) {
    const info = gl.getActiveUniform(pr, i);
    u[info.name] = gl.getUniformLocation(pr, info.name);
  }
  return { gl, u };
}

/* Runs a draw callback only while the element is on screen and the tab is visible.
   With reduced motion, draws a single still frame. */
function animate(target, draw) {
  if (REDUCE_MOTION) { draw(8000); return () => draw(8000); }
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(target);
  }
  const t0 = performance.now();
  const loop = (now) => { if (visible && !document.hidden) draw(now - t0); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return () => {};
}

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
`;

/* ---------- navy "silk" field: hero + contact ---------- */
const FIELD_FRAG = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uSeed;
/* smooth "shader gradient": layered sine domain-warp, no noise speckle */
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=uv; p.x*=uRes.x/uRes.y;
  float t=uTime*.07+uSeed;
  p+=(uMouse-.5)*.12;
  for(int i=1;i<5;i++){
    float fi=float(i);
    p.x+=.42/fi*sin(fi*1.9*p.y+t*.9+fi*1.3);
    p.y+=.36/fi*cos(fi*1.5*p.x-t*.7+fi*.7);
  }
  float a=.5+.5*sin(p.x*1.15+t*.6);
  float b=.5+.5*cos(p.y*1.35-t*.5);
  float c=.5+.5*sin((p.x+p.y)*.9+t*.4);
  vec3 deep =vec3(.024,.063,.125);
  vec3 navy =vec3(.047,.118,.220);
  vec3 royal=vec3(.110,.235,.470);
  vec3 teal =vec3(.090,.330,.400);
  vec3 brass=vec3(.788,.678,.498);
  vec3 col=mix(deep,navy,a);
  col=mix(col,royal,smoothstep(.35,1.,b)*.75);
  col=mix(col,teal,smoothstep(.55,1.,c*a)*.55);
  col+=brass*smoothstep(.86,1.,a*b*c+.25)*.10;
  col*=.82+.25*uv.y;
  col*=1.-.30*pow(length(uv-vec2(.6,.55)),1.6);
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

function fieldShader(canvas, host, seed) {
  if (!canvas) return;
  const ctx = makeProgram(canvas, FIELD_FRAG);
  if (!ctx) { canvas.remove(); return; }
  const { gl, u } = ctx;
  gl.uniform1f(u.uSeed, seed);
  const target = { x: 0.5, y: 0.5 }, m = { x: 0.5, y: 0.5 };
  if (FINE_POINTER) {
    host.addEventListener('pointermove', (e) => {
      const r = host.getBoundingClientRect();
      target.x = (e.clientX - r.left) / r.width;
      target.y = 1 - (e.clientY - r.top) / r.height;
    });
  }
  const draw = (ms) => {
    m.x = lerp(m.x, target.x, 0.02); m.y = lerp(m.y, target.y, 0.02);
    gl.uniform1f(u.uTime, ms / 1000);
    gl.uniform2f(u.uMouse, m.x, m.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2) * 0.5;
    canvas.width = Math.max(2, Math.floor(host.clientWidth * dpr));
    canvas.height = Math.max(2, Math.floor(host.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    redraw();
  };
  const redraw = animate(host, draw);
  resize();
  addEventListener('resize', resize);
}
fieldShader($('#hero-shader'), $('.hero'), 3.0);
fieldShader($('#approach-shader'), $('.approach'), 4.4);
fieldShader($('#contact-shader'), $('.contact'), 11.0);
fieldShader($('#about-shader'), $('.about'), 7.7);

/* ---------- footer year ---------- */
$('#year').textContent = new Date().getFullYear();

/* ---------- hero entrance ---------- */
(function heroIn() {
  if (REDUCE_MOTION) return;
  const items = $$('[data-fade]');
  items.forEach(n => { n.style.opacity = 0; n.style.transform = 'translateY(14px)'; });
  requestAnimationFrame(() => setTimeout(() => {
    items.forEach((n, i) => {
      n.style.transition = `opacity 1s var(--ease) ${i * 0.1}s, transform 1s var(--ease) ${i * 0.1}s`;
      n.style.opacity = 1; n.style.transform = 'none';
    });
  }, 60));
})();

/* ---------- selected work (data in portfolio.js) ---------- */
(function cases() {
  const mount = $('#work-list');
  if (!mount || typeof CASE_STUDIES === 'undefined') return;
  const tone = (s) => {
    const v = s.toLowerCase();
    if (/ready|down|on track/.test(v)) return 'ok';
    if (/high|critical|fail/.test(v)) return 'bad';
    return 'warn';
  };
  CASE_STUDIES.forEach((cs, i) => {
    const art = el('article', 'case reveal' + (i % 2 ? ' case-flip' : ''));

    const body = el('div', 'case-body');
    body.append(el('p', 'case-meta', cs.sampleType.replace(/^Generic sample · /, '')));
    body.append(el('h3', 'case-title', cs.title));
    [['The field problem', cs.scenario], ['What I built', cs.approach], ['Why it matters', cs.whatItShows]].forEach(([label, text]) => {
      const b = el('div', 'case-block');
      b.append(el('h4', null, label), el('p', null, text));
      body.append(b);
    });
    const tags = el('ul', 'case-tags');
    cs.tags.forEach(t => tags.append(el('li', null, t)));
    body.append(tags);
    const link = el('a', 'case-link', cs.ctaLabel || 'Open sample');
    link.href = cs.sampleUrl;
    const arrow = el('span', null, '→'); arrow.setAttribute('aria-hidden', 'true');
    link.append(arrow);
    body.append(link);

    const media = el('div', 'case-media');
    const head = el('div', 'rep-head');
    head.append(el('span', null, 'Deployment output'), el('span', null, 'Sample data'));
    media.append(head, el('p', 'rep-title', cs.title));

    const rows = cs.statusRows || [];
    const counts = { ok: 0, warn: 0, bad: 0 };
    rows.forEach(r => counts[tone(r[2])]++);
    const total = rows.length || 1;
    const C = 2 * Math.PI * 30;
    const cols = { ok: '#5fbf8a', warn: '#d9b46a', bad: '#e07a6a' };
    let off = 0, arcs = '';
    ['ok', 'warn', 'bad'].forEach(k => {
      const len = (counts[k] / total) * C;
      if (len) arcs += `<circle r="30" cx="42" cy="42" stroke="${cols[k]}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 42 42)"/>`;
      off += len;
    });
    const dash = el('div', 'dash');
    const top = el('div', 'dash-top');
    const pct = Math.round((counts.ok / total) * 100);
    top.innerHTML = `<svg class="donut" viewBox="0 0 84 84" role="img" aria-label="${counts.ok} of ${rows.length} items on track"><circle class="trk" r="30" cx="42" cy="42"/>${arcs}<text x="42" y="44" text-anchor="middle">${pct}%</text><text class="sub" x="42" y="55" text-anchor="middle">ON TRACK</text></svg>`;
    const legend = el('ul', 'dash-legend');
    [['ok', 'On track'], ['warn', 'Watch'], ['bad', 'Action needed']].forEach(([k, label]) => {
      const li = el('li'); const sw = el('i'); sw.style.background = cols[k];
      li.append(sw, document.createTextNode(label), el('b', null, String(counts[k])));
      legend.append(li);
    });
    top.append(legend);
    dash.append(top);
    const table = el('table', 'rep-table');
    const thead = el('thead'), hr = el('tr');
    ['Ref', 'Area', 'Status'].forEach(h => { const th = el('th', null, h); th.scope = 'col'; hr.append(th); });
    thead.append(hr);
    const tbody = el('tbody');
    (cs.statusRows || []).forEach(row => {
      const tr = el('tr');
      const s = el('td'); s.append(el('span', 'pill ' + tone(row[2]), row[2]));
      tr.append(el('td', null, row[0]), el('td', null, row[1]), s);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    dash.append(table);
    media.append(dash, el('p', 'rep-foot', 'Illustrative extract from the full sample.'));

    art.append(body, media);
    if (cs.aiPattern) {
      const trio = el('div', 'trio reveal');
      const th = el('div', 'trio-head');
      th.append(el('p', 'trio-label', 'AI deployment pattern'), el('span', 'trio-note', 'How I would extend this with AI · illustrative'));
      const ol = el('ol', 'trio-steps');
      const kinds = [['Problem', 'M12 8v5M12 16.5v.01M10.3 3.9L2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
                     ['AI build', 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z'],
                     ['Guardrail', 'M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6zM8.5 12l2.5 2.5 4.5-5']];
      cs.aiPattern.forEach((st, k) => {
        const li = el('li', 'trio-step trio-' + ['problem', 'build', 'guard'][k]);
        li.style.setProperty('--i', k);
        const ic = el('span', 'trio-ico');
        ic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${kinds[k][1]}"/></svg>`;
        const tx = el('div', 'trio-text');
        tx.append(el('p', 'trio-k', kinds[k][0]), el('h4', null, st.title), el('p', 'trio-d', st.text));
        li.append(ic, tx);
        ol.append(li);
      });
      trio.append(th, ol);
      art.append(trio);
    }
    mount.append(art);
  });
})();

/* ---------- reveal + count-up ---------- */
(function reveal() {
  const items = $$('.reveal');
  const count = (n) => {
    const target = +n.dataset.count, pre = n.dataset.prefix || '', suf = n.dataset.suffix || '';
    if (REDUCE_MOTION) return;
    const start = performance.now(), dur = 1400;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      n.textContent = pre + Math.round(target * (1 - Math.pow(1 - p, 3))) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (!('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      const c = en.target.querySelector('[data-count]');
      if (c && !c._done) { c._done = true; count(c); }
      io.unobserve(en.target);
    });
  }, { threshold: 0.15 });
  items.forEach(i => io.observe(i));
})();

/* ---------- nav: scrolled state, active link, mobile menu ---------- */
(function nav() {
  const navEl = $('#nav');
  const hero = $('.hero');
  const onScroll = () => {
    const limit = hero ? hero.offsetHeight - 80 : 40;
    navEl.classList.toggle('scrolled', scrollY > limit);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = $$('.nav-link');
  const sections = links.map(l => document.getElementById(l.dataset.section)).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) links.forEach(l => l.classList.toggle('active', l.dataset.section === en.target.id));
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    sections.forEach(s => io.observe(s));
  }

  const toggle = $('#menu-toggle'), menu = $('#mobile-menu');
  if (!toggle || !menu) return;
  const set = (open) => {
    menu.classList.toggle('open', open);
    navEl.classList.toggle('menu-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle.addEventListener('click', () => set(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();

/* ---------- parallax: layered, scroll-linked, transform-only ---------- */
(function parallax() {
  const els = $$('[data-parallax]');
  const fades = $$('[data-fadeout]');
  if (REDUCE_MOTION || (!els.length && !fades.length)) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    els.forEach(el => {
      const host = el.parentElement.getBoundingClientRect();
      if (host.bottom < -200 || host.top > vh + 200) return;
      const speed = parseFloat(el.dataset.parallax) || 0;
      const mid = host.top + host.height / 2 - vh / 2;
      el.style.transform = `translate3d(0, ${(mid * -speed).toFixed(1)}px, 0)`;
    });
    fades.forEach(el => {
      const p = Math.min(Math.max(scrollY / (vh * 0.8), 0), 1);
      el.style.opacity = (1 - p * 0.85).toFixed(3);
    });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
})();

/* ---------- logo marquee: drifts, speeds up with scroll velocity ---------- */
(function marquee() {
  const m = $('[data-marquee]');
  if (!m) return;
  const tracks = $$('.marquee-track', m);
  if (REDUCE_MOTION) { m.classList.add('static'); return; }
  let x = 0, last = scrollY, boost = 0, visible = true, raf = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(step); }).observe(m);
  function step() {
    raf = 0;
    const dy = scrollY - last; last = scrollY;
    boost = boost * 0.9 + Math.min(Math.abs(dy), 60) * 0.06;
    const w = tracks[0].offsetWidth;
    x -= 0.45 + boost;
    if (w && -x >= w) x += w;
    tracks.forEach(t => { t.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; });
    if (visible) raf = requestAnimationFrame(step);
  }
})();

/* ---------- hero visual: pointer depth (inner cards, so scroll parallax stays on the layer) ---------- */
(function pointerDepth() {
  const vis = $('.hero-visual');
  if (!vis || REDUCE_MOTION || !matchMedia('(pointer: fine)').matches) return;
  const items = [['.hv-eval', 10], ['.hv-agent', 18], ['.hv-chip', 30]].map(([s, d]) => [$(s, vis), d]).filter(([e]) => e);
  const hero = $('.hero');
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    items.forEach(([el, d]) => { el.style.transform = `translate3d(${(-x * d).toFixed(1)}px, ${(-y * d).toFixed(1)}px, 0) rotateY(${(x * 4).toFixed(2)}deg) rotateX(${(-y * 4).toFixed(2)}deg)`; });
  });
  hero.addEventListener('pointerleave', () => items.forEach(([el]) => { el.style.transform = ''; }));
})();

/* ---------- scroll-built system diagram ---------- */
(function buildSystem() {
  const fig = $('[data-build]');
  if (!fig || REDUCE_MOTION) return;
  const stage = fig.parentElement;
  const steps = $$('.sys-steps li', fig);
  const pinMQ = matchMedia('(min-width: 1001px) and (min-height: 700px)');
  const seg = (p, a, b) => Math.min(Math.max((p - a) / (b - a), 0), 1);
  const ease = t => 1 - Math.pow(1 - t, 3);
  const vars = {
    w: [0.02, 0.24], court: [0.16, 0.3],
    m1: [0.28, 0.38], m2: [0.34, 0.44], m3: [0.40, 0.50], m4: [0.46, 0.56],
    link: [0.56, 0.66], hub: [0.62, 0.70],
    gate: [0.72, 0.78], ai: [0.78, 0.9], orb: [0.82, 0.94], cap: [0.92, 0.98],
  };
  const stepRanges = [[0.02, 0.3], [0.28, 0.56], [0.56, 0.72], [0.72, 0.94]];
  fig.setAttribute('data-building', '');
  let ticking = false;
  function update() {
    ticking = false;
    const vh = innerHeight;
    stage.classList.toggle('pin', pinMQ.matches);
    let p;
    if (pinMQ.matches) {
      const r = stage.getBoundingClientRect();
      p = (vh * 0.45 - r.top) / (r.height - vh * 0.55);
    } else {
      const r = fig.getBoundingClientRect();
      p = (vh * 0.9 - r.top) / (r.height * 0.9);
    }
    p = Math.min(Math.max(p, 0), 1);
    for (const k in vars) fig.style.setProperty('--' + k, ease(seg(p, ...vars[k])).toFixed(3));
    steps.forEach((li, i) => {
      const s = seg(p, ...stepRanges[i]);
      li.style.setProperty('--sp', s.toFixed(3));
      li.classList.toggle('on', s > 0);
    });
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', req);
  pinMQ.addEventListener('change', req);
  update();
})();

/* ---------- hero: live agent demo (illustrative scenarios) ---------- */
(function agentDemo() {
  const root = $('[data-demo]');
  if (!root) return;
  const S = [
    { title: 'access review', metric: 'Flag precision', score: '0.91', bars: [46, 58, 63, 71, 78, 86, 91],
      guard: 'Least privilege · PII redaction · audit trail',
      steps: [['Plan', 'Scope: dormant privileged accounts'], ['Retrieve', 'Identity provider · 1,204 accounts'], ['Reason', '37 flagged, with evidence'], ['Approve', 'Security lead sign-off'], ['Act', 'Revoke + write audit log']] },
    { title: 'invoice triage', metric: 'Extraction accuracy', score: '0.96', bars: [52, 61, 70, 77, 84, 92, 96],
      guard: 'Read-only mailbox · amount limits · audit trail',
      steps: [['Plan', 'Classify inbound supplier invoices'], ['Retrieve', 'Shared mailbox · 312 PDFs'], ['Reason', 'Matched to POs · 9 exceptions'], ['Approve', 'Finance reviews exceptions'], ['Act', 'Post to ERP + notify owners']] },
    { title: 'policy Q&A', metric: 'Grounded answers', score: '0.94', bars: [40, 55, 66, 74, 83, 89, 94],
      guard: 'Cited sources only · PII redaction · audit trail',
      steps: [['Plan', 'Question: remote access rules?'], ['Retrieve', 'Policy library · 4 sources cited'], ['Reason', 'Draft answer, PII redacted'], ['Approve', 'Reviewer checks citations'], ['Act', 'Reply in Teams + log']] },
  ];
  const title = $('.hv-title', root), live = $('.hv-live', root), list = $('.hv-steps', root);
  const metric = $('.hv-metric', root), score = $('.hv-score', root), guard = $('.hv-guard', root);
  const bars = $$('.hv-bars i', root), tabs = $$('.hv-tabs button', root);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let token = 0, visible = true;

  const swap = (node, txt) => {
    if (node.textContent === txt) return;
    node.classList.add('hv-swap');
    setTimeout(() => { node.textContent = txt; node.classList.remove('hv-swap'); }, 300);
  };
  function select(i) {
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; t.style.setProperty('--prog', 0); });
  }
  function setLive(cls, txt) { live.className = 'hv-live' + (cls ? ' ' + cls : ''); live.textContent = txt; }
  function render(i, complete) {
    const s = S[i];
    swap(title, 'Agent run · ' + s.title); swap(metric, s.metric); swap(score, s.score); swap(guard, s.guard);
    bars.forEach((b, k) => b.style.setProperty('--h', s.bars[k] + '%'));
    list.textContent = '';
    s.steps.forEach(([k, d]) => {
      const li = el('li', complete ? 'done' : 'pending');
      li.append(el('span', null, k), el('em', null, complete ? d : ''));
      li.dataset.text = d;
      list.append(li);
    });
    if (complete) setLive('done', 'Completed');
  }

  if (REDUCE_MOTION) {
    tabs.forEach((t, i) => t.addEventListener('click', () => { select(i); render(i, true); }));
    return;
  }

  const waitVisible = async () => { while (!visible || document.hidden) await sleep(250); };
  async function type(em, text, my) {
    for (let c = 1; c <= text.length; c++) { if (my !== token) return; em.textContent = text.slice(0, c); await sleep(22); }
  }
  async function run(i) {
    const my = ++token;
    select(i); render(i, false); setLive('', 'Running');
    const items = $$('li', list), tab = tabs[i];
    const prog = n => tab.style.setProperty('--prog', (n / items.length).toFixed(3));
    await sleep(500);
    for (let n = 0; n < items.length; n++) {
      await waitVisible(); if (my !== token) return;
      const li = items[n], em = $('em', li);
      if (li.firstChild.textContent === 'Approve') {
        li.className = 'wait'; em.textContent = li.dataset.text; setLive('wait', 'Your approval');
        const btn = el('button', 'hv-approve', 'Approve');
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Approve this agent action');
        em.append(btn);
        root.classList.add('awaiting');
        let clicked = false;
        btn.addEventListener('click', e => { e.stopPropagation(); clicked = true; }, { once: true });
        while (!clicked && my === token) await sleep(120);
        root.classList.remove('awaiting');
        if (my !== token) return;
        btn.disabled = true;
        btn.classList.add('pressed'); btn.textContent = 'Approved';
        await sleep(600); if (my !== token) return;
        setLive('', 'Running');
      } else {
        li.className = 'run';
        await type(em, li.dataset.text, my); if (my !== token) return;
        await sleep(260); if (my !== token) return;
      }
      li.className = 'done'; prog(n + 1);
    }
    setLive('done', 'Completed');
    await sleep(2600); await waitVisible();
    if (my === token) run((i + 1) % S.length);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => run(i));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; tabs[n].focus(); run(n); }
    });
  });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  run(0);
})();

/* ---------- system diagram: remove a part to see what breaks ---------- */
(function breakIt() {
  const fig = $('.system');
  if (!fig) return;
  const cap = $('.sys-cap-text', fig);
  const base = cap.textContent;
  const MSG = {
    data: 'No data: models have nothing to learn from, dashboards go blank and automations act on guesses.',
    automation: 'No automation: insight stays stuck in reports and every action is manual, slow and inconsistent.',
    cloud: 'No cloud: nothing to run on. No scale, no environments, no infrastructure as code.',
    delivery: 'No delivery: it ships but nobody adopts it, and the system dies after handover.',
    wall: 'No security wall: every component and the AI are exposed. Nothing should ship like this.',
    ai: 'No AI: the system still works, because the essentials are there. It just loses its superpower.',
  };
  const parts = $$('[data-part]', fig);
  let pinned = null;
  const set = key => {
    if (key) { fig.dataset.broken = key; cap.textContent = MSG[key]; }
    else { delete fig.dataset.broken; cap.textContent = base; }
    parts.forEach(p => p.classList.toggle('is-broken', p.dataset.part === key));
  };
  parts.forEach(p => {
    const key = p.dataset.part;
    p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !pinned) set(key); });
    p.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pinned) set(null); });
    p.addEventListener('focus', () => { if (!pinned) set(key); });
    p.addEventListener('blur', () => { if (!pinned) set(null); });
    p.addEventListener('click', e => {
      e.stopPropagation();
      pinned = pinned === key ? null : key;
      set(pinned);
    });
    p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.click(); } if (e.key === 'Escape') { pinned = null; set(null); } });
  });
  document.addEventListener('click', () => { if (pinned) { pinned = null; set(null); } });
})();

/* ---------- night to day: scroll-driven dawn over the About section ---------- */
(function dawn() {
  const about = $('.about');
  if (!about || REDUCE_MOTION) return;
  const rootStyle = document.documentElement.style;
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = about.getBoundingClientRect(), vh = innerHeight;
    const t = Math.min(Math.max((vh - r.top) / (vh * 0.95), 0), 1);
    const eased = t * t * (3 - 2 * t);
    rootStyle.setProperty('--dawn', eased.toFixed(3));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
})();
