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
  let visible = true, frame, last = 0;
  const start = performance.now();
  function loop(now) {
    if (now - last > 32) {
      draw(now - start);
      last = now;
    }
    frame = requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) frame = requestAnimationFrame(loop);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(target);
  }
  document.addEventListener('visibilitychange', sync);
  sync();
  return () => draw(performance.now() - start);
}

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}return v;}
`;

/* ---------- navy "silk" field: hero ---------- */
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
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * 0.5;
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
  menu.addEventListener('focusout', e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget) && e.relatedTarget !== toggle) set(false);
  });
  window.addEventListener('resize', () => { if (!toggle.offsetWidth) set(false); });
  toggle.addEventListener('click', () => set(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); toggle.focus(); } });
})();

/* ---------- hero: live agent demo (illustrative scenarios) ---------- */
(function agentDemo() {
  const root = $('[data-demo]');
  if (!root) return;
  const S = [
    { title: 'access review', 
      guard: 'Least privilege · PII redaction · audit trail',
      steps: [['Plan', 'Find dormant privileged accounts'], ['Retrieve', 'Identity provider · 1,204 accounts'], ['Reason', '37 flagged, with evidence'], ['Approve', 'Security lead sign-off'], ['Act', 'Revoke approved access and log it']] },
    { title: 'invoice triage', 
      guard: 'Read-only mailbox · amount limits · audit trail',
      steps: [['Plan', 'Classify inbound supplier invoices'], ['Retrieve', 'Shared mailbox · 312 PDFs'], ['Reason', 'Matched to POs · 9 exceptions'], ['Approve', 'Finance reviews exceptions'], ['Act', 'Post approved invoices to the ERP']] },
    { title: 'policy Q&A', 
      guard: 'Cited sources only · PII redaction · audit trail',
      steps: [['Plan', 'Question: remote access rules?'], ['Retrieve', 'Policy library · 4 sources cited'], ['Reason', 'Draft answer, PII redacted'], ['Approve', 'Reviewer checks citations'], ['Act', 'Reply in Teams + log']] },
  ];
  const tabs = $$('.hv-tabs button', root);
  const action = $('#demo-action'), list = $('.hv-steps', root);
  const live = $('.hv-live', root);
  const results = ['Access decision logged', 'Invoices processed', 'Cited reply sent'];
  let scenario = 0, stage = 0, timer;
  $('.hv-tabs', root).hidden = action.hidden = false;

  function state(label, button, mode) {
    live.textContent = label;
    action.textContent = button;
    action.dataset.mode = mode;
  }

  function advance() {
    clearTimeout(timer);
    const rows = [...list.children];
    rows.forEach((row, i) => {
      row.className = i < stage ? 'done' : i > stage ? 'pending' : stage === 3 ? 'wait' : 'run';
    });
    tabs[scenario].style.setProperty('--prog', stage / rows.length);
    if (stage === rows.length) {
      state(results[scenario], 'Replay', 'replay');
    } else if (stage === 3) {
      state('Awaiting approval', 'Approve demo', 'approve');
    } else {
      state('Running', 'Pause', 'pause');
      timer = setTimeout(() => { stage++; advance(); }, 1050);
    }
  }

  function start(index) {
    scenario = index;
    stage = REDUCE_MOTION ? 3 : 0;
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === index));
    });
    $('#scenario').setAttribute('aria-labelledby', tabs[index].id);
    const example = S[index];
    $('.hv-guard', root).textContent = example.guard;
    list.textContent = '';
    for (const [name, description] of example.steps) {
      const row = el('li');
      row.append(el('span', null, name), el('em', null, description));
      list.append(row);
    }
    advance();
  }

  action.addEventListener('click', () => {
    switch (action.dataset.mode) {
      case 'pause':
        clearTimeout(timer);
        $('.run', list).className = 'paused';
        state('Paused', 'Resume', 'resume');
        break;
      case 'resume': advance(); break;
      case 'approve': stage = REDUCE_MOTION ? 5 : 4; advance(); break;
      case 'replay': start(scenario); break;
    }
  });
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => start(i));
    tab.addEventListener('keydown', e => {
      const next = {ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length,
        Home:0, End:tabs.length-1}[e.key];
      if (next === undefined) return;
      e.preventDefault();
      tabs[next].focus();
      start(next);
    });
  });
  start(0);
})();

const copyMail = $('.copy-mail');
if (navigator.clipboard && window.isSecureContext) {
  copyMail.hidden = false;
  copyMail.addEventListener('click', async () => {
    const email = $('.contact-cards .cc-val').textContent;
    try {
      await navigator.clipboard.writeText(email);
      $('#copied').textContent = 'Email copied';
    } catch {
      $('#copied').textContent = email;
    }
  });
}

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
