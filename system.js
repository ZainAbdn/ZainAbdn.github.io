// The diagram remains fully visible without JavaScript.
(() => {
  const figure = document.querySelector('.arch');
  if (!figure) return;
  const map = figure.querySelector('.arch-map');
  const links = map.querySelector('.arch-links');
  const nodes = [...map.querySelectorAll('.arch-node')];
  const controls = figure.querySelectorAll('[data-part]');
  const reset = figure.querySelector('.arch-reset');
  const status = figure.querySelector('[role="status"]');
  const core = map.querySelector('.arch-core');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const scenarios = {
    data: ['Data paused', 'Without data, reports and model predictions stop updating.'],
    automation: ['Manual mode', 'Without automation, people must process each task manually.'],
    cloud: ['Offline', 'Without cloud infrastructure, hosted services go offline.'],
    delivery: ['Rollout paused', 'Without delivery, new features stay out of users’ hands.'],
    security: ['Access blocked', 'Without identity checks, the system blocks access.'],
    ai: ['Operational', 'Without AI, rules and workflows still run, but model predictions stop.']
  };
  const welcome = status.textContent;
  const paths = [...nodes, figure.querySelector('.arch-ai')].map(button => {
    const path = document.createElementNS(links.namespaceURI, 'path');
    path.setAttribute('pathLength', '1');
    path.dataset.link = button.dataset.part;
    links.append(path);
    return path;
  });

  // Route between the inner edges on desktop and the top/bottom rows on phones.
  function route() {
    const x = map.clientWidth / 2, y = map.clientHeight / 2;
    const stacked = nodes[0].offsetWidth > x * .8;
    nodes.forEach((node, i) => {
      const left = node.offsetLeft, top = node.offsetTop;
      const w = node.offsetWidth, h = node.offsetHeight;
      const endX = stacked ? left + w / 2 : left + (left < x ? w : 0);
      const endY = stacked ? top + (top < y ? h : 0) : top + h / 2;
      const bend = stacked ? (endY + y) / 2 : (endX + x) / 2;
      const curve = stacked ? `${x} ${bend} ${endX} ${bend}` : `${bend} ${y} ${bend} ${endY}`;
      paths[i].setAttribute('d', `M${x} ${y} C${curve} ${endX} ${endY}`);
    });
    paths[4].setAttribute('d', `M${x} 0 V${y}`);
  }
  route();
  new ResizeObserver(route).observe(map);

  const animations = [];
  let observer;
  function settle() {
    observer?.disconnect();
    animations.splice(0).forEach(animation => animation.cancel());
  }
  function play() {
    if (motion.matches) return;
    function cue(target, frames, delay, duration, fill = 'backwards') {
      animations.push(target.animate(frames, {
        delay, duration, fill, easing: 'cubic-bezier(.22,1,.36,1)'
      }));
    }
    const draw = [{strokeDasharray:'1', strokeDashoffset:1}, {strokeDasharray:'1', strokeDashoffset:0}];
    const fade = [{opacity:0}, {opacity:1}];
    cue(figure.querySelector('.arch-edge rect'), draw, 0, 850);
    cue(figure.querySelector('.arch-security'), fade, 0, 500);
    nodes.forEach((node, i) => {
      cue(node, [{opacity:0, transform:'translateY(12px)'}, {opacity:1, transform:'none'}], 350+i*115, 480);
      cue(paths[i], draw.slice().reverse(), 1050, 600);
      cue(paths[i], [{strokeDasharray:'.1 1', strokeDashoffset:.1, stroke:'#fff2c7',strokeWidth:3},
        {strokeDasharray:'.1 1',strokeDashoffset:-1,stroke:'#fff2c7',strokeWidth:3}], 2520, 780, 'none');
      cue(node, [{borderColor:'#b5d0ef33'}, {borderColor:'#e3c593'}, {borderColor:'#b5d0ef33'}], 2850, 780);
    });
    cue(core, [{opacity:0, scale:'.9'}, {opacity:1, scale:'1'}], 1320, 500);
    cue(figure.querySelector('.arch-ai'), fade, 1650, 600);
    cue(figure.querySelector('.arch-ai svg'), [{rotate:'-45deg'}, {rotate:'0deg'}], 1650, 1650);
    cue(figure.querySelector('.arch-gate'), fade, 1930, 420);
    cue(paths[4], draw, 2180, 510);
    cue(core, [{filter:'brightness(1)'}, {filter:'brightness(1.45)'}, {filter:'brightness(1)'}], 2410, 680);
  }
  function select(part) {
    settle();
    if (part) figure.dataset.off = part;
    else delete figure.dataset.off;
    controls.forEach(button => button.setAttribute('aria-pressed', String(part === button.dataset.part)));
    paths.forEach(path => path.classList.toggle('offline', part === path.dataset.link || part === 'security'));
    const [state, detail] = scenarios[part] || ['Operational', welcome];
    core.querySelector('small').textContent = state;
    status.textContent = detail;
    reset.disabled = !part;
  }
  controls.forEach(button => {
    button.disabled = false;
    button.setAttribute('aria-label', 'Simulate removal of ' + (button.dataset.part === 'ai' ? 'AI' : button.dataset.part));
    button.addEventListener('click', () => select(figure.dataset.off === button.dataset.part ? null : button.dataset.part));
  });
  figure.querySelector('figcaption').hidden = false;
  reset.addEventListener('click', () => {
    figure.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    select(null);
  });
  select(null);
  figure.addEventListener('focusin', settle);
  motion.addEventListener('change', settle);
  if (!motion.matches && 'IntersectionObserver' in window && figure.animate) {
    observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .25) return;
      observer.disconnect();
      play();
    }, {threshold:.25});
    observer.observe(figure);
  }
})();
