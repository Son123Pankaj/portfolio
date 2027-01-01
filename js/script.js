'use strict';

const menuBtn = document.getElementById('menuBtn');
const navLinks = document.getElementById('navLinks');

function setMenu(open) {
  navLinks.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Close' : 'Menu';
}

menuBtn.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks.addEventListener('click', e => { if (e.target.closest('a, button')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && navLinks.classList.contains('open')) {
    setMenu(false);
    menuBtn.focus();
  }
});

// Each check returns what is wrong in words the visitor can act on, or nothing
const checks = {
  name: v => !v ? 'Enter your name.' : !/\p{L}.*\p{L}/u.test(v) ? 'Enter your full name, using letters.' : '',
  email: v => !v ? 'Enter your email so I can reply.' : !/^[^\s@,;]+@[^\s@.,;]+(\.[^\s@.,;]+)*\.[a-z]{2,}$/i.test(v) ? 'Enter a full email address, like name@example.com.' : '',
  subject: v => !v ? 'Enter a subject.' : v.length < 3 ? 'Make the subject at least 3 characters.' : '',
  message: v => !v ? 'Write your message.' : v.length < 10 ? 'Make the message at least 10 characters.' : ''
};
function checkField(field) {
  const problem = checks[field.id](field.value.trim());
  field.setAttribute('aria-invalid', String(!!problem));
  document.getElementById(field.id + 'Error').textContent = problem;
  return !problem;
}
const fields = Object.keys(checks).map(id => document.getElementById(id));
fields.forEach(field => {
  field.addEventListener('blur', () => { if (field.value) checkField(field); });
  field.addEventListener('input', () => { if (field.getAttribute('aria-invalid') === 'true') checkField(field); });
});

// With a Web3Forms key in data-key, messages are emailed to me directly and the visitor stays on the page.
// Until there is a key, WhatsApp opens with every detail filled in, so nothing is lost.
document.getElementById('contactForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const note = document.getElementById('formNote');
  const button = form.querySelector('button');
  const wrong = fields.filter(field => !checkField(field));
  if (wrong.length) { wrong[0].focus(); return; }
  const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  if (data.botcheck) return;

  const details = `Name: ${data.name}\nEmail: ${data.email}\nSubject: ${data.subject}\n\n${data.message}`;
  const link = (text, href) => Object.assign(document.createElement('a'), { className: 'link', textContent: text, href, target: '_blank', rel: 'noopener noreferrer' });
  const whatsapp = link('open WhatsApp', `https://wa.me/918305006343?text=${encodeURIComponent(`New message from your portfolio\n\n${details}`)}`);
  const gmail = link('send it with Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=pankaj.thapak2002@gmail.com&su=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(details)}`);
  // Opened straight from the click, before any waiting, so browsers don't block it
  if (!form.dataset.key) whatsapp.click();

  let emailed = false;
  if (form.dataset.key) {
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const reply = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...data, access_key: form.dataset.key, subject: `Portfolio: ${data.subject}`, from_name: data.name }),
        signal: AbortSignal.timeout(15000)
      });
      emailed = reply.ok && (await reply.json()).success;
    } catch { /* WhatsApp and Gmail are still offered below */ }
    button.disabled = false;
    button.textContent = 'Send message';
  }
  if (emailed) {
    form.reset();
    fields.forEach(field => field.removeAttribute('aria-invalid'));
    note.textContent = "Message sent. Thank you, I'll reply soon.";
  } else {
    note.replaceChildren(form.dataset.key ? "That didn't go through. Your message is still here, so you can " : 'Your message is ready in WhatsApp. Press send there to finish. If it did not open: ', whatsapp, ' or ', gmail, '.');
  }
});

document.getElementById('year').textContent = new Date().getFullYear();

/* Motion. Everything below is skipped when the visitor asks for reduced motion. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const all = sel => [...document.querySelectorAll(sel)];

// Progress bar, back-to-top button and current section
const nav = document.querySelector('.nav');
const toTop = document.getElementById('toTop');
const sectionLinks = all('.nav-links a[href^="#"]');
const sections = sectionLinks.map(a => document.querySelector(a.getAttribute('href')));
let scrollQueued = false;

function onScroll() {
  scrollQueued = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  nav.style.setProperty('--p', max > 0 ? Math.min(scrollY / max, 1) : 0);
  toTop.classList.toggle('show', scrollY > innerHeight * 0.8);
  // A fast scroll can outrun the observer, so nothing already passed stays hidden
  all('.reveal:not(.in), .bounce:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight * 0.6) el.classList.add('in'); });
  let current = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) current = i; });
  sectionLinks.forEach((a, i) => {
    if (i === current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', () => {
  if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(onScroll); }
}, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

function once(elements, threshold, run) {
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    run(e.target);
  }), { threshold });
  elements.forEach(el => seen.observe(el));
}

if (!calm) {
  // Headings bounce in letter by letter. Words stay whole for line breaks, and screen readers get the plain text.
  const headings = all('.hero h1, main section h2');
  headings.forEach(heading => {
    const text = heading.textContent;
    let i = 0;
    heading.setAttribute('aria-label', text);
    heading.classList.add('bounce');
    heading.replaceChildren(...text.split(' ').flatMap(word => {
      const whole = document.createElement('span');
      whole.className = 'w';
      whole.setAttribute('aria-hidden', 'true');
      whole.append(...[...word].map(letter => {
        const span = document.createElement('span');
        span.textContent = letter;
        span.style.setProperty('--i', i++);
        return span;
      }));
      return [whole, ' '];
    }));
  });
  once(headings, 0.4, el => el.classList.add('in'));

  // Content arrives as it is scrolled to; siblings follow one another
  const groups = ['.portrait', '.stats > div', '.edu li', '.projects .lead', '.live article', '.works article', '.resize .lead', '.demo', '.jobs > li', '.skill-row li', '.contact-grid > *'];
  const items = groups.flatMap(sel => all(sel).map((el, i) => {
    el.classList.add('reveal');
    const across = { '.stats > div': 4, '.edu li': 3, '.live article': 2, '.works article': 2, '.skill-row li': 3 }[sel];
    if (across) el.style.setProperty('--d', `${(i % across) * 110}ms`);
    return el;
  }));
  once(items, 0.12, el => el.classList.add('in'));

  // Counters
  once(all('[data-count]'), 0.6, el => {
    const target = Number(el.dataset.count);
    const start = performance.now();
    (function tick(now) {
      const t = Math.min(Math.max(now - start, 0) / 1200, 1);
      el.textContent = Math.round(target * (1 - (1 - t) ** 3)) + (t === 1 ? el.dataset.suffix || '' : '');
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  });

  // Typed roles: one pass through the list, then rest on the first
  const typed = document.getElementById('typed');
  const roles = ['Full-Stack Developer', 'React.js Developer', 'MERN Stack Developer', 'React Native Developer', 'Full-Stack Developer'];
  const wait = ms => new Promise(done => setTimeout(done, ms));
  (async () => {
    typed.classList.add('typing');
    for (let r = 1; r < roles.length; r++) {
      await wait(1800);
      while (typed.textContent) { typed.textContent = typed.textContent.slice(0, -1); await wait(28); }
      for (const ch of roles[r]) { typed.textContent += ch; await wait(55); }
    }
    await wait(1500);
    typed.classList.remove('typing');
  })();

  // Cards swing up from the distance as they are scrolled to, then lean towards the pointer
  const cards = all('.projects article, .skill-row li, .jobs > li, .demo, #contactForm').map(el => ({ el, top: 0, last: -1 }));
  cards.forEach(({ el }) => el.classList.add('card3d'));
  function swing() {
    for (const card of cards) {
      const far = Math.min(1, Math.max(0, (card.top - scrollY - innerHeight * 0.6) / (innerHeight * 0.4)));
      if (far === card.last) continue;
      card.last = far;
      card.el.style.setProperty('--far', far.toFixed(3));
    }
  }
  // Positions in the page, without the cards' own movement
  function measure() {
    for (const card of cards) {
      card.top = 0;
      for (let el = card.el; el; el = el.offsetParent) card.top += el.offsetTop;
    }
    swing();
  }
  new ResizeObserver(measure).observe(document.body);
  window.addEventListener('scroll', swing, { passive: true });
  window.addEventListener('resize', measure);

  if (finePointer) {
    all('.projects article, .skill-row li').forEach(card => {
      const most = card.matches('li') ? 16 : 11;
      card.addEventListener('pointermove', e => {
        const b = card.getBoundingClientRect();
        card.style.setProperty('--ry', ((e.clientX - b.left) / b.width - 0.5) * most + 'deg');
        card.style.setProperty('--rx', (0.5 - (e.clientY - b.top) / b.height) * most + 'deg');
      });
      card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
    });
  }

  // Connected particles behind the hero; paused when off screen or in a background tab
  const canvas = document.getElementById('particles');
  const ctx = canvas.getContext('2d');
  const mouse = { x: -999, y: -999 };
  const reach = 130;
  let w = 0, h = 0, dots = [], frame = 0, visible = false;

  const ink = () => document.documentElement.dataset.theme === 'dark' ? '255, 165, 92' : '184, 58, 8';

  function size() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    dots = Array.from({ length: w < 700 ? 24 : 54 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4
    }));
  }
  function line(a, b, strength) {
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > reach) return;
    ctx.strokeStyle = `rgba(${ink()}, ${(1 - d / reach) * strength})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(${ink()}, .32)`;
    dots.forEach((p, i) => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      line(p, mouse, 0.5);
      for (let j = i + 1; j < dots.length; j++) line(p, dots[j], 0.2);
    });
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  size();
  new ResizeObserver(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) size(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect();
    mouse.x = e.clientX - b.left;
    mouse.y = e.clientY - b.top;
  }, { passive: true });
}

/* A short spoken welcome, once per visit. Browsers allow sound only after a tap, click or key press, so it waits for the first one. */
(() => {
  const voice = window.speechSynthesis;
  if (!voice || !window.SpeechSynthesisUtterance) return;
  const btn = document.getElementById('soundBtn');
  const note = document.getElementById('welcome');
  const tries = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  const store = (box, key, value) => { try { return value === undefined ? window[box].getItem(key) : window[box].setItem(key, value); } catch (e) { return null; } };
  let muted = store('localStorage', 'portfolio-muted') === '1';
  let line = null;
  voice.getVoices(); // starts loading the list

  function show() {
    btn.setAttribute('aria-pressed', String(muted));
  }
  function stopWaiting() {
    tries.forEach(type => document.removeEventListener(type, first, true));
  }
  function speak() {
    if (line) return;
    line = new SpeechSynthesisUtterance("Welcome to Pankaj's portfolio.");
    const voices = voice.getVoices();
    line.voice = voices.find(v => /^en[-_]IN/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)) || null;
    line.lang = line.voice ? line.voice.lang : 'en-IN';
    line.volume = 0.55;
    line.rate = 0.95;
    line.onstart = () => {
      store('sessionStorage', 'portfolio-welcomed', '1');
      stopWaiting();
    };
    line.onend = line.onerror = () => { line = null; }; // if it was refused, the next tap tries again
    voice.speak(line);
    note.classList.add('show');
    setTimeout(() => note.classList.remove('show'), 3800);
  }
  function first(e) {
    if (muted || btn.contains(e.target)) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    speak();
  }

  btn.hidden = false;
  show();
  btn.addEventListener('click', () => {
    muted = !muted;
    store('localStorage', 'portfolio-muted', muted ? '1' : '0');
    show();
    if (muted) { voice.cancel(); note.classList.remove('show'); } else speak();
  });
  if (!store('sessionStorage', 'portfolio-welcomed')) tries.forEach(type => document.addEventListener(type, first, { capture: true, passive: true }));
})();

/* Light and dark themes. The first paint is set by the small script in <head>. */
(() => {
  const root = document.documentElement;
  const btn = document.getElementById('themeBtn');
  const bar = document.querySelector('meta[name="theme-color"]');

  function apply(theme) {
    root.dataset.theme = theme;
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
    bar.content = theme === 'dark' ? '#170e09' : '#fffaf3';
  }
  apply(root.dataset.theme);
  btn.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('portfolio-theme', theme); } catch (e) { /* private mode: just don't remember it */ }
    if (document.startViewTransition && !calm) document.startViewTransition(() => apply(theme));
    else apply(theme);
  });
})();

/* Responsive demo: one site, any width from phone to desktop */
(() => {
  const demo = document.getElementById('demo');
  const stage = document.getElementById('stage');
  const frame = document.getElementById('frame');
  const handle = document.getElementById('handle');
  const size = document.getElementById('demoSize');
  const shots = [...frame.querySelectorAll('img')];
  const MIN = 390, MAX = 1440, NARROW = 0.3;
  let width = MAX, touched = false;

  function setWidth(px, glide) {
    width = Math.round(Math.min(MAX, Math.max(MIN, px)));
    const share = NARROW + (width - MIN) / (MAX - MIN) * (1 - NARROW);
    stage.classList.toggle('glide', Boolean(glide) && !calm);
    stage.style.setProperty('--w', share * 100 + '%');
    const device = width < 600 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
    shots.forEach(s => s.classList.toggle('on', s.dataset.size === device));
    size.textContent = width + ' px';
    handle.setAttribute('aria-valuenow', width);
    handle.setAttribute('aria-valuetext', width + ' pixels, ' + device);
  }

  handle.addEventListener('pointerdown', e => {
    touched = true;
    handle.setPointerCapture(e.pointerId);
    e.preventDefault();
    handle.focus({ preventScroll: true });
  });
  handle.addEventListener('pointermove', e => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const box = stage.getBoundingClientRect();
    // The frame is centred, so each side moves by half
    const share = Math.abs(e.clientX - box.left - box.width / 2) * 2 / box.width;
    setWidth(MIN + (share - NARROW) / (1 - NARROW) * (MAX - MIN));
  });
  handle.addEventListener('keydown', e => {
    const step = { ArrowLeft: -50, ArrowDown: -50, ArrowRight: 50, ArrowUp: 50 }[e.key];
    const to = e.key === 'Home' ? MIN : e.key === 'End' ? MAX : step && width + step;
    if (!to) return;
    touched = true;
    e.preventDefault();
    setWidth(to, true);
  });
  demo.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    touched = true;
    if (b.dataset.width) return setWidth(Number(b.dataset.width), true);
    demo.querySelectorAll('[data-site]').forEach(t => t.setAttribute('aria-pressed', String(t === b)));
    const where = { desktop: 'on a desktop screen', tablet: 'on a tablet', mobile: 'on a phone' };
    shots.forEach(s => {
      const k = s.dataset.size;
      s.src = 'images/shot-' + b.dataset.site + (k === 'desktop' ? '' : '-' + k) + '.webp';
      s.alt = b.dataset.name + ' ' + where[k];
    });
  });

  // Play it through once so the idea is obvious, unless the visitor gets there first
  if (!calm) [[1800, 820], [3200, 390], [5000, 1440]].forEach(([t, px]) => setTimeout(() => { if (!touched) setWidth(px, true); }, t));
})();

/* The character who introduces each section */
(() => {
  const hosts = all('.host');
  // Used by scene.js when the browser cannot show 3D
  window.drawFlatCharacter = () => {
    if (document.querySelector('.scene svg')) return;
    const drawing = document.getElementById('character').content;
    all('.scene').forEach(scene => scene.append(drawing.cloneNode(true)));
  };
  if (calm) return;
  once(hosts, 0.25, host => host.classList.add('on'));
})();

/* Filters for projects and skills */
function setUpFilter(id, itemSelector, after) {
  const bar = document.getElementById(id);
  const items = all(itemSelector);
  bar.addEventListener('click', e => {
    const chosen = e.target.closest('button');
    if (!chosen) return;
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === chosen)));
    const update = () => {
      items.forEach(item => { item.hidden = chosen.dataset.show !== 'all' && !item.dataset.kind.split(' ').includes(chosen.dataset.show); });
      if (after) after();
      onScroll();
    };
    if (document.startViewTransition && !calm) document.startViewTransition(update);
    else update();
  });
}
setUpFilter('projectFilter', '.projects article', () => {
  const any = sel => all(sel).some(item => !item.hidden);
  document.querySelector('.live').hidden = !any('.live article');
  document.querySelector('.second').hidden = document.querySelector('.works').hidden = !any('.works article');
});
setUpFilter('skillFilter', '.skill-row');

/* Inspect mode: hover anything to see its element, size and type */
(() => {
  const btn = document.getElementById('inspectBtn');
  const box = document.getElementById('inspector');
  const tag = box.firstElementChild;
  let active = false, last = null;

  function show(el) {
    el = el.closest('h1, svg') || el;
    last = el;
    const b = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    box.hidden = false;
    box.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px';
    box.classList.toggle('inside', b.top < 110);
    const name = el.tagName.toLowerCase() + (el.classList[0] && el.classList[0] !== 'reveal' ? '.' + el.classList[0] : '');
    tag.textContent = name + '  ' + Math.round(b.width) + ' × ' + Math.round(b.height) + '  ' + parseFloat(s.fontSize).toFixed(0) + 'px/' + s.fontWeight;
  }
  function set(on) {
    active = on;
    btn.setAttribute('aria-pressed', String(on));
    if (!on) { box.hidden = true; last = null; }
  }
  btn.addEventListener('click', () => set(!active));
  document.addEventListener('pointerover', e => { if (active && e.target instanceof Element && e.target !== document.documentElement) show(e.target); });
  addEventListener('scroll', () => { if (active && last) show(last); }, { passive: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && active) set(false); });
})();
