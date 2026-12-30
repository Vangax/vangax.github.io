(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = matchMedia('(max-width: 760px)');

  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem('xg.' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('xg.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  (function () {
    var v = $('#xg-bg-video'), c = navigator.connection || {};
    if (!v || calm || small.matches || c.saveData) return;
    v.src = v.dataset.src;
    v.play().catch(function () {});
  })();

  (function () {
    if (!root.classList.contains('intro')) return;
    var bar = $('#xg-intro .bar i'), pct = $('#xg-intro-pct'), start = performance.now(), done = false;
    function end() { if (done) return; done = true; root.classList.remove('intro'); }
    $('#xg-intro button').addEventListener('click', end);
    addEventListener('keydown', function k(e) { if (e.key === 'Escape' || e.key === 'Enter') { end(); removeEventListener('keydown', k); } });
    (function tick(now) {
      var p = Math.min(1, Math.max(0, (now - start) / 1500));
      p = p < 0.6 ? p * 1.25 : 0.75 + (p - 0.6) * 0.625;
      bar.style.width = p * 100 + '%'; pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
      if (p >= 1) setTimeout(end, 160); else if (!done) requestAnimationFrame(tick);
    })(start);
    setTimeout(end, 2600);
  })();

  var PANES = ['pane-music', 'pane-news', 'pane-info', 'pane-term'];
  var openByDefault = small.matches ? ['pane-music'] : ['pane-music', 'pane-news', 'pane-info'];
  var layout = store.get('layout', {});
  function saveLayout() {
    if (small.matches) return;
    PANES.forEach(function (id) {
      var p = $('#' + id);
      layout[id] = { open: !p.hidden, min: p.classList.contains('minimized'), left: p.style.left, top: p.style.top };
    });
    store.set('layout', layout);
  }
  function setPane(id, open) {
    var p = $('#' + id); p.hidden = !open;
    if (open && window.xgRaise) window.xgRaise(p);
    var b = $('.xg-dock-btn[data-pane="' + id + '"]'); if (b) b.setAttribute('aria-pressed', open);
    saveLayout();
  }
  PANES.forEach(function (id) {
    var p = $('#' + id), s = small.matches ? null : layout[id];
    p.hidden = s ? !s.open : openByDefault.indexOf(id) < 0;
    if (s) {
      p.classList.toggle('minimized', !!s.min);
      var x = parseFloat(s.left), y = parseFloat(s.top), st = p.offsetParent || $('.xg-stage-window');
      if (!isNaN(x) && x > -60 && x < st.clientWidth - 60 && y > -60 && y < 1200) { p.style.left = s.left; p.style.top = s.top; p.style.right = 'auto'; }
    }
    var b = $('.xg-dock-btn[data-pane="' + id + '"]');
    b.setAttribute('aria-pressed', !p.hidden);
    b.addEventListener('click', function () {
      setPane(id, p.hidden);
      if (id === 'pane-term' && !p.hidden) $('#xg-term-in').focus({ preventScroll: true });
    });
  });
  window.closePane = function (id) { setPane(id, false); };
  window.toggleMinimize = function (id) { $('#' + id).classList.toggle('minimized'); saveLayout(); };
  document.addEventListener('xg:moved', saveLayout);
  function resetLayout() {
    layout = {};
    PANES.forEach(function (id) {
      var p = $('#' + id); p.removeAttribute('style'); p.classList.remove('minimized');
      setPane(id, openByDefault.indexOf(id) >= 0);
    });
  }

  var clock = $('#xg-clock');
  function tick() { clock.textContent = 'ist ' + new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' }); }
  tick(); setInterval(tick, 1000);
  (function () {
    var n = store.get('visits', 0), seen;
    try { seen = sessionStorage.getItem('xg.seen'); sessionStorage.setItem('xg.seen', '1'); } catch (e) {}
    if (!seen) store.set('visits', ++n);
    $('#xg-visits').textContent = 'your visits ' + String(n || 1).padStart(4, '0');
  })();

  (function () {
    var cv = $('#xg-viz'), g = cv.getContext('2d'), an, data, peaks = [], lvl = 0, ctx;
    function hook() {
      if (an || !window.xgMusic) return;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = ctx || new AC();
      ctx.resume().then(function () {
        if (an || ctx.state !== 'running') return;
        var src = ctx.createMediaElementSource(window.xgMusic.audio);
        an = ctx.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = 0.78;
        data = new Uint8Array(an.frequencyBinCount);
        src.connect(an); an.connect(ctx.destination);
      }).catch(function () {});
    }
    ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, hook); });
    window.xgLevel = function () { return lvl; };
    var cols = 24, rows = 7;
    (function frame() {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      if (an) {
        an.getByteFrequencyData(data);
        var low = 0; for (var i = 1; i < 6; i++) low += data[i];
        lvl = window.xgMusic.playing() ? Math.pow(low / 5 / 255, 2.2) : 0;
      }
      if (!cv.clientWidth) return;
      var dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var ink = getComputedStyle(root), on = ink.getPropertyValue('--lcd-ink'), off = ink.getPropertyValue('--lcd-dim');
      g.clearRect(0, 0, w, h);
      var cw = w / cols, rh = h / rows;
      for (var c = 0; c < cols; c++) {
        var v = an ? data[Math.floor(1 + c * 1.6)] / 255 * rows : 0;
        peaks[c] = Math.max(v, (peaks[c] || 0) - 0.07);
        for (var r = 0; r < rows; r++) {
          var lit = r < Math.round(v), top = r === Math.round(peaks[c]) - 1;
          g.globalAlpha = lit || top ? 1 : 0.18; g.fillStyle = lit || top ? on : off;
          g.fillRect(c * cw + dpr, h - (r + 1) * rh + dpr, cw - 2 * dpr, rh - 1.5 * dpr);
        }
      }
      g.globalAlpha = 1;
    })();
  })();

  var index;
  function plain(html) { var t = document.createElement('template'); t.innerHTML = html; return t.content.textContent.replace(/\s+/g, ' ').trim(); }
  function getIndex() {
    if (index) return index;
    index = [
      ['home', '#/home', 'bio, what i am working on now'], ['research', '#/research', 'interests and timeline'],
      ['reflections', '#/reflections', 'thoughts and transitions'], ['art', '#/art', 'paintings and fanart'],
      ['contact', '#/contact', 'email, github, linkedin, x'], ['the prism', 'garden/', 'the blog'], ['cv', 'assets/vang aug.pdf', 'resume, pdf']
    ].map(function (p) { return { kind: 'page', name: p[0], href: p[1], sub: p[2], text: p[2] }; });
    projectKeys.forEach(function (k, i) {
      index.push({ kind: 'project', key: k, name: allEntries[i].label, href: '#/project/' + k, sub: projectData[k].stack, text: plain(projectData[k].content) });
    });
    $$('.xg-tab-row .xg-tab').forEach(function (t) { index.push({ kind: 'research', name: t.textContent.trim(), href: '#/research/' + t.dataset.tab, sub: 'research timeline', text: $('#research-' + t.dataset.tab).textContent.replace(/\s+/g, ' ') }); });
    $$('.xg-reflect-card').forEach(function (c) { index.push({ kind: 'reflection', name: $('h3', c).textContent, href: '#/reflections', el: c, sub: $('.xg-ref-date', c).textContent, text: c.textContent.replace(/\s+/g, ' ') }); });
    $$('.xg-art').forEach(function (c) { var im = $('img', c), d = $('figcaption', c).textContent; index.push({ kind: 'art', name: im.dataset.cap, href: '#/art', el: c, sub: d, text: d + ' ' + im.alt }); });
    return index;
  }
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q) return getIndex().slice(0, 14);
    var words = q.split(/\s+/);
    return getIndex().map(function (it) {
      var n = it.name.toLowerCase(), s = it.sub.toLowerCase(), t = it.text.toLowerCase(), score = 0, at = -1;
      var ok = words.every(function (w) {
        if (n.indexOf(w) === 0) score += 12; else if (n.indexOf(w) > 0) score += 8; else if (s.indexOf(w) >= 0) score += 4;
        else { at = t.indexOf(w); if (at < 0) return false; score += 1; }
        return true;
      });
      return ok ? { it: it, score: score, snip: at < 0 ? it.sub : '... ' + it.text.slice(Math.max(0, at - 30), at + 70) + ' ...' } : null;
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 14).map(function (r) { return Object.assign({}, r.it, { sub: r.snip }); });
  }
  function visit(it) {
    location.href = it.href;
    if (it.el) setTimeout(function () { filterReflect('all', $('.xg-pill')); it.el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }, 60);
  }

  var find = $('#xg-find'), findIn = $('input', find), findList = $('.xg-find-list', find), hits = [], sel = 0, back;
  function paintFind() {
    findList.textContent = '';
    if (!hits.length) { var none = document.createElement('li'); none.className = 'xg-find-none'; none.textContent = 'nothing here for that. try "eeg", "cyberpunk" or "honeypot".'; findList.appendChild(none); return; }
    hits.forEach(function (h, i) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
      a.href = h.href; a.textContent = h.kind + ' / ' + h.name; s.textContent = h.sub; a.appendChild(s); li.appendChild(a);
      li.className = i === sel ? 'on' : '';
      a.addEventListener('click', function (e) { e.preventDefault(); closeFind(); visit(h); });
      findList.appendChild(li);
    });
    var on = $('.on', findList); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function openFind() { back = document.activeElement; find.hidden = false; findIn.value = ''; hits = search(''); sel = 0; paintFind(); findIn.focus(); }
  function closeFind() { if (find.hidden) return; find.hidden = true; if (back && back.focus) back.focus({ preventScroll: true }); }
  findIn.addEventListener('input', function () { hits = search(findIn.value); sel = 0; paintFind(); });
  findIn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; paintFind(); } }
    else if (e.key === 'Enter' && hits[sel]) { e.preventDefault(); var h = hits[sel]; closeFind(); visit(h); }
  });
  find.addEventListener('pointerdown', function (e) { if (e.target === find) closeFind(); });
  $('#xg-find-btn').addEventListener('click', openFind);

  var light = $('#xg-light'), lightImg = $('img', light), shots = [], shot = 0;
  function showShot(i) {
    shot = (i + shots.length) % shots.length;
    lightImg.src = shots[shot].dataset.full || shots[shot].currentSrc || shots[shot].src; lightImg.alt = shots[shot].alt;
    $('#xg-light-cap').textContent = (shots[shot].dataset.cap || shots[shot].alt) + ' (' + (shot + 1) + ' of ' + shots.length + ')';
  }
  var lightBack;
  function closeLight() { light.hidden = true; lightImg.removeAttribute('src'); if (lightBack) lightBack.focus({ preventScroll: true }); lightBack = null; }
  $$('.xg-art-open').forEach(function (b, i, all) {
    b.addEventListener('click', function () {
      shots = all.map(function (x) { return $('img', x); });
      lightBack = b; light.hidden = false; showShot(i); $('button', light).focus();
    });
  });
  $('#drawerBody').addEventListener('click', function (e) {
    if (e.target.tagName !== 'IMG') return;
    shots = $$('img', this).filter(function (im) { return im.style.display !== 'none'; });
    light.hidden = false; showShot(shots.indexOf(e.target)); $('button', light).focus();
  });
  light.addEventListener('click', function (e) {
    var a = e.target.dataset.act;
    if (a === 'prev') showShot(shot - 1); else if (a === 'next') showShot(shot + 1); else closeLight();
  });

  var body = $('#drawerBody');
  body.addEventListener('scroll', function () { $('.xg-read i').style.width = body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight) * 100 + '%'; }, { passive: true });
  $('#drawerCopy').addEventListener('click', function () {
    var b = this, said = function (t) { b.textContent = t; setTimeout(function () { b.textContent = '[ copy link ]'; }, 1600); };
    if (!navigator.clipboard) return said('[ copy it from the address bar ]');
    navigator.clipboard.writeText(location.href).then(function () { said('[ copied ]'); }, function () { said('[ copy it from the address bar ]'); });
  });

  addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (find.hidden) openFind(); else closeFind(); return; }
    if (e.key === 'Escape') {
      if (!find.hidden) closeFind(); else if (!light.hidden) closeLight(); else if (!snake) closeDrawer();
      return;
    }
    if (!light.hidden) { if (e.key === 'ArrowLeft') showShot(shot - 1); if (e.key === 'ArrowRight') showShot(shot + 1); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || !find.hidden) return;
    if (document.body.classList.contains('drawer-open')) { if (e.key === 'ArrowLeft') navigateDrawer(-1); if (e.key === 'ArrowRight') navigateDrawer(1); return; }
    if (e.key === '`') { e.preventDefault(); setPane('pane-term', true); termIn.focus(); }
    else if (e.key === '/') { e.preventDefault(); openFind(); }
  });

  var screen = $('#xg-term'), form = $('#xg-term-form'), termIn = $('#xg-term-in'), hist = [], hp = 0, snake = null;
  function say(text, cls) {
    String(text).split('\n').forEach(function (t) { var d = document.createElement('div'); d.className = 'ln ' + (cls || ''); d.textContent = t; screen.insertBefore(d, form); });
    screen.scrollTop = screen.scrollHeight;
  }
  var PAGES = ['home', 'research', 'reflections', 'art', 'contact'];
  function match(q) {
    q = (q || '').toLowerCase().replace(/[\s.]/g, '');
    if (!q) return -1;
    var exact = projectKeys.indexOf(q);
    return exact >= 0 ? exact : allEntries.findIndex(function (e) { return e.label.toLowerCase().replace(/[\s.]/g, '').indexOf(q) >= 0; });
  }
  var CMD = {
    help: function () {
      say('ls               projects and pages\nopen <name>      open a project or page\nfind <words>     search everything\nplay pause next prev   the music\nvol <0-100>      volume\nsnake            you know what this is\nreset            put the panels back\nabout, contact, cv, random, neofetch, clear');
    },
    ls: function () { say(projectKeys.join('  ')); say(PAGES.join('  ') + '  prism  cv', 'dim'); },
    open: function (a) {
      var q = a.join(' ').toLowerCase();
      if (!q) return say('open what? try: open mirage', 'err');
      if (PAGES.indexOf(q) >= 0) { say('opening ' + q); return go('/' + q); }
      if (q === 'prism' || q === 'garden' || q === 'blog') return void (location.href = 'garden/');
      if (q === 'cv') return CMD.cv();
      var i = match(q); if (i < 0) return say('no project called "' + q + '". try ls', 'err');
      say('opening ' + allEntries[i].label); openDrawer(i);
    },
    find: function (a) {
      if (!a.length) return openFind();
      var r = search(a.join(' ')).slice(0, 6);
      if (!r.length) return say('nothing found', 'err');
      r.forEach(function (h) { say(h.kind + ' / ' + h.name, 'hi'); say('  ' + h.sub.slice(0, 110), 'dim'); });
    },
    play: function () { xgMusic.play(); say('playing ' + xgMusic.name()); },
    pause: function () { xgMusic.pause(); say('paused'); },
    next: function () { xgMusic.next(); say('now: ' + xgMusic.name()); },
    prev: function () { xgMusic.prev(); say('now: ' + xgMusic.name()); },
    vol: function (a) { var n = parseFloat(a[0]); if (isNaN(n)) return say('volume ' + Math.round(xgMusic.audio.volume * 100)); n = Math.max(0, Math.min(100, n)); xgMusic.vol(n / 100); say('volume ' + n); },
    about: function () { say('vang. 19. builds things that probably should not exist yet,\nfigures out the theory after. ai, bci, security, space.'); },
    contact: function () { $$('.xg-contact-val').forEach(function (c) { say(c.textContent); }); },
    cv: function () { say('opening cv'); window.open('assets/vang aug.pdf', '_blank'); },
    random: function () { var i = Math.floor(Math.random() * projectKeys.length); say('rolled: ' + allEntries[i].label); openDrawer(i); },
    neofetch: function () { say('   /\\      vangax.com', 'hi'); say('  /  \\     projects  ' + projectKeys.length + '\n / /\\ \\\n/_/  \\_\\   screen    ' + innerWidth + 'x' + innerHeight + '\n           music     ' + xgMusic.name()); },
    reset: function () { resetLayout(); setPane('pane-term', true); say('panels back where they started'); },
    date: function () { say(new Date().toString()); },
    echo: function (a) { say(a.join(' ')); },
    whoami: function () { say('a visitor. a good one, you opened the terminal.'); },
    sudo: function () { say('nice try.', 'err'); },
    rm: function () { say('this is a personal website. there is nothing to delete but memories.', 'err'); },
    clear: function () { $$('.ln', screen).forEach(function (n) { n.remove(); }); },
    exit: function () { setPane('pane-term', false); },
    snake: function () { startSnake(); }
  };
  CMD.cd = CMD.open; CMD.cat = CMD.open; CMD.mirage = function () { CMD.open(['mirage']); };
  form.addEventListener('submit', function (e) {
    e.preventDefault(); var v = termIn.value.trim(); termIn.value = ''; if (!v) return;
    hist.push(v); hp = hist.length; say('> ' + v, 'hi');
    var a = v.split(/\s+/), name = a.shift().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(CMD, name)) CMD[name](a);
    else if (match(name) >= 0 && name.length > 2) CMD.open([name]);
    else say(name + ': not a command. try help', 'err');
  });
  termIn.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); hp = Math.max(0, Math.min(hist.length, hp + (e.key === 'ArrowUp' ? -1 : 1))); termIn.value = hist[hp] || ''; }
    else if (e.key === 'Tab' && termIn.value) {
      var p = termIn.value.split(' '), w = p[p.length - 1].toLowerCase();
      var pool = p.length === 1 ? Object.keys(CMD) : projectKeys.concat(PAGES);
      var m = pool.filter(function (x) { return x.indexOf(w) === 0; });
      if (m.length) { e.preventDefault(); if (m.length === 1) { p[p.length - 1] = m[0]; termIn.value = p.join(' ') + ' '; } else say(m.join('  '), 'dim'); }
    }
  });
  screen.addEventListener('click', function () { if (!snake && !String(getSelection())) termIn.focus({ preventScroll: true }); });
  say('vang.sh', 'hi'); say('type help. or just: open mirage', 'dim');

  function startSnake() {
    if (snake) return;
    var W = 24, H = 13, S = 16, cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = W * S; cv.height = H * S; cv.className = 'xg-snake'; cv.tabIndex = 0; cv.setAttribute('aria-label', 'snake game');
    say('arrows or wasd, swipe on a phone. q to quit.', 'dim'); screen.insertBefore(cv, form); form.style.visibility = 'hidden';
    var b = [[8, 6], [7, 6], [6, 6]], dir = [1, 0], turns = [], food, score = 0, touch;
    function drop() { do { food = [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]; } while (b.some(function (s) { return s[0] === food[0] && s[1] === food[1]; })); }
    function turn(d) { var l = turns.length ? turns[turns.length - 1] : dir; if (d[0] !== -l[0] || d[1] !== -l[1]) if (turns.length < 2) turns.push(d); }
    function end() {
      clearInterval(snake); snake = null; cv.remove(); form.style.visibility = '';
      var best = Math.max(score, store.get('snake', 0)); store.set('snake', best); say('score ' + score + ', best ' + best); termIn.focus({ preventScroll: true });
    }
    function step() {
      if (turns.length) dir = turns.shift();
      var h = [(b[0][0] + dir[0] + W) % W, (b[0][1] + dir[1] + H) % H];
      if (b.slice(0, -1).some(function (s) { return s[0] === h[0] && s[1] === h[1]; })) return end();
      b.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { score++; drop(); } else b.pop();
      var css = getComputedStyle(root); g.clearRect(0, 0, cv.width, cv.height);
      g.fillStyle = css.getPropertyValue('--lcd-ink'); b.forEach(function (s) { g.fillRect(s[0] * S + 1, s[1] * S + 1, S - 2, S - 2); });
      g.fillStyle = '#ffffff'; g.fillRect(food[0] * S + 3, food[1] * S + 3, S - 6, S - 6);
    }
    var K = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
    cv.addEventListener('keydown', function (e) { if (K[e.key]) { e.preventDefault(); e.stopPropagation(); turn(K[e.key]); } else if (e.key === 'q' || e.key === 'Escape') { e.stopPropagation(); end(); } });
    cv.addEventListener('pointerdown', function (e) { touch = [e.clientX, e.clientY]; cv.focus({ preventScroll: true }); });
    cv.addEventListener('pointerup', function (e) { if (!touch) return; var x = e.clientX - touch[0], y = e.clientY - touch[1]; if (Math.abs(x) + Math.abs(y) > 20) turn(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); });
    drop(); snake = setInterval(step, 115); screen.scrollTop = screen.scrollHeight; cv.focus({ preventScroll: true });
  }
})();
