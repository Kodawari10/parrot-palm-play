/* Parrot Island — grove, seed reveals, album, and the Coconut Isle puzzle. */
(function () {
  'use strict';
  const L = window.PP_LOGIC;
  const ART = window.PP_ART;
  const AUDIO = window.PP_AUDIO;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  let state = L.loadState(readRaw(), Date.now());
  let view = 'grove';
  let filter = 'all';
  let albumIsland = 'here';
  let dressBird = 'mango';
  let busy = false;
  let revealTile = null;
  let detailId = null;
  let held = null;
  let toastTimer = 0;

  function readRaw() {
    try { return localStorage.getItem(L.CFG.storeKey); } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(L.CFG.storeKey, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function absorbStickers() {
    const got = L.checkStickers(state);
    state = got.state;
    got.unlocked.forEach(st => {
      toast(st.mark + ' ' + st.name + ' — a ' + st.seed + ' seed!');
      AUDIO.play('gift');
    });
  }
  function bond(id, amount) {
    const got = L.addFriendship(state, id, amount);
    state = got.state;
    if (got.leveled) {
      const p = L.PARROTS.filter(x => x.id === id)[0];
      const acc = L.friendProgress(state, id).accessory;
      toast((p ? p.name : 'A parrot') + ' reached level ' + got.level + (acc ? ' and found a ' + acc + '!' : '!'));
      AUDIO.play('complete');
      confetti(18);
      const card = document.querySelector('.parrot-card[data-parrot="' + id + '"]');
      if (card) {
        card.classList.add('levelup');
        const bubble = card.querySelector('.bubble');
        if (bubble) { bubble.textContent = 'Level ' + got.level + '!'; bubble.hidden = false; }
        setTimeout(() => { card.classList.remove('levelup'); if (bubble) bubble.hidden = true; }, 1600);
      }
    }
    const bar = document.querySelector('.parrot-card[data-parrot="' + id + '"] .friend');
    if (bar) {
      const info = L.friendProgress(state, id);
      const fill = bar.querySelector('i');
      const label = bar.querySelector('b');
      if (fill) fill.style.width = info.pct + '%';
      if (label) label.textContent = 'Lv ' + info.level;
    }
    absorbStickers();
  }
  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function announce(msg) {
    const a = $('#announce');
    if (!a) return;
    a.textContent = '';
    setTimeout(() => { a.textContent = msg; }, 20);
  }
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
    announce(msg);
  }
  function confetti(n) {
    if (state.calm || reduced()) return;
    const fx = $('#fx');
    const colors = ['#ff8fb8', '#ffd56a', '#7dce6a', '#c9b6ff', '#9fd7ff', '#fff'];
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i');
      d.style.left = Math.random() * 100 + '%';
      d.style.background = colors[i % colors.length];
      d.style.animationDelay = (Math.random() * 0.25) + 's';
      d.style.transform = 'rotate(' + (Math.random() * 40) + 'deg)';
      fx.appendChild(d);
      setTimeout(() => d.remove(), 1400);
    }
  }
  function buzz(pattern) {
    if (state.calm) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    const focus = el.querySelector('[data-close], .btn.primary, button');
    if (focus) focus.focus();
  }
  function closeModal(el) {
    const node = typeof el === 'string' ? document.getElementById(el) : el;
    if (!node) return;
    node.hidden = true;
    if (node.id === 'how') {
      state.onboarded = true;
      save();
    }
    if (node.id === 'reveal') revealTile = null;
  }
  function anyModal() {
    return $$('.modal').some(m => !m.hidden);
  }

  function showView(name) {
    view = name;
    if (name !== 'grove') {
      $$('.flyer').forEach(el => el.remove());
      $$('.parrot-card').forEach(c => c.classList.remove('away', 'perched'));
    }
    ['grove', 'map', 'album'].forEach(v => {
      const section = $('#view' + v.charAt(0).toUpperCase() + v.slice(1));
      if (section) section.hidden = v !== name;
    });
    $$('[data-view]').forEach(b => {
      const on = b.getAttribute('data-view') === name;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (name === 'map') renderMap();
    if (name === 'album') {
      renderAlbum();
      advanceCoach(3);
    }
    if (name === 'grove') renderGroveBits();
  }

  function updateHud() {
    $('#seedCount').textContent = String(L.totalSeeds(state.seeds));
    const isle = L.activeIsland(state);
    $('#mapCount').textContent = String(L.placedCount(state));
    $('#mapTotal').textContent = String(isle.tiles.length);
    $('#seedPill').setAttribute('aria-label', L.totalSeeds(state.seeds) + ' seeds in your pouch');
    $('#mapPill').setAttribute('aria-label', L.placedCount(state) + ' of ' + isle.tiles.length + ' map tiles placed on ' + isle.name);
    const mute = $('#btnMute');
    mute.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    mute.textContent = state.muted ? '🔇' : '🔊';
    mute.setAttribute('aria-label', state.muted ? 'Unmute sounds' : 'Mute sounds');
    document.documentElement.classList.toggle('calm', !!state.calm);
    AUDIO.setMuted(state.muted);
    AUDIO.setCalm(state.calm);
    const calm = $('#btnCalm');
    if (calm) {
      calm.setAttribute('aria-pressed', state.calm ? 'true' : 'false');
      calm.querySelector('.state').textContent = state.calm ? 'On' : 'Off';
    }
    const music = $('#btnMusic');
    if (music) {
      music.setAttribute('aria-pressed', state.music ? 'true' : 'false');
      music.querySelector('.state').textContent = state.music ? 'On' : 'Off';
    }
    AUDIO.setMusic(!!state.music && !state.muted);
  }

  function renderPalm() {
    $('#palmArt').innerHTML = ART.palm(state.ripe);
    const badge = $('#ripeBadge');
    badge.textContent = state.ripe > 0 ? state.ripe + ' ripe' : '';
    badge.hidden = state.ripe <= 0;
    const palm = $('#btnPalm');
    palm.setAttribute('aria-label', state.ripe > 0
      ? 'Collect ' + state.ripe + ' ripe seed' + (state.ripe > 1 ? 's' : '') + ' from the palm'
      : 'The palm is growing another seed');
  }

  function formatWait(ms) {
    const s = Math.ceil(ms / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
  }
  function updateGrowNote() {
    const note = $('#growNote');
    if (state.ripe >= L.CFG.treeSlots) note.textContent = 'The palm is full — tap it!';
    else if (state.ripe > 0) note.textContent = 'Next seed in ' + formatWait(L.nextGrowIn(state, Date.now()));
    else note.textContent = 'Growing… ' + formatWait(L.nextGrowIn(state, Date.now()));
  }

  function renderSeeds() {
    const row = $('#seedRow');
    row.replaceChildren();
    L.SEED_KINDS.forEach(kind => {
      const n = state.seeds[kind] || 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seed-chip ' + kind;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.seedPick === kind ? 'true' : 'false');
      b.disabled = n <= 0;
      b.innerHTML = '<span class="mini"></span><span class="nm"></span><small></small>';
      b.querySelector('.mini').innerHTML = ART.seed(kind);
      b.querySelector('.nm').textContent = L.SEED_LABEL[kind];
      b.querySelector('small').textContent = kind === 'plain'
        ? L.fruitOfDay(Date.now()) + ' ×' + n
        : '×' + n;
      b.addEventListener('click', () => {
        state.seedPick = kind;
        save();
        AUDIO.play('tap');
        renderSeeds();
        lookAtSeed();
      });
      row.appendChild(b);
    });
  }

  // Keyboard: S picks the next seed kind you have (plain → lucky → golden → plain…)
  function cycleSeed() {
    const kinds = L.SEED_KINDS.filter(k => (state.seeds[k] || 0) > 0);
    if (!kinds.length) { AUDIO.play('no'); toast('No seeds in your pouch yet.'); return; }
    const at = kinds.indexOf(state.seedPick);
    const next = kinds[(at + 1) % kinds.length];
    if (next === state.seedPick && at >= 0) { toast(L.SEED_LABEL[next] + ' seed is your only kind right now.'); return; }
    state.seedPick = next;
    save();
    AUDIO.play('tap');
    renderSeeds();
    lookAtSeed();
    toast(L.SEED_LABEL[next] + ' seed picked');
  }

  function renderParrots() {
    const box = $('#parrots');
    box.replaceChildren();
    L.PARROTS.forEach(p => {
      const open = L.parrotUnlocked(state, p.id);
      if (!open) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'parrot' + (open ? '' : ' locked');
      b.dataset.parrot = p.id;
      b.disabled = !open;
      const wrap = document.createElement('div');
      wrap.className = 'parrot-card' + (open ? '' : ' locked');
      wrap.dataset.parrot = p.id;
      if (state.seedPick) wrap.classList.add('watching');
      b.innerHTML = '<span class="bubble" hidden></span><span class="zzz" aria-hidden="true">z z</span><span class="art"></span><span class="name"></span><span class="title"></span>';
      const bondInfo = L.friendProgress(state, p.id);
      const look = open ? L.lookFor(state, p.id) : '';
      b.querySelector('.art').innerHTML = ART.parrot(p.id, look, open ? bondInfo.accessory : '');
      b.querySelector('.name').textContent = open ? p.name : '???';
      if (open) {
        const friend = document.createElement('span');
        friend.className = 'friend';
        friend.title = 'Friendship level ' + bondInfo.level;
        friend.innerHTML = '<i style="width:' + bondInfo.pct + '%"></i><b>Lv ' + bondInfo.level + '</b>';
        b.appendChild(friend);
      }
      b.querySelector('.title').textContent = open ? p.title : 'Finish ' + (L.islandById(p.needs).name);
      b.setAttribute('aria-label', open ? ('Feed ' + p.name + '. ' + p.line) : (p.name + ' is waiting. Finish ' + L.islandById(p.needs).name + '.'));
      b.addEventListener('click', () => feedParrot(p.id));
      wrap.appendChild(b);
      if (open) {
        const pet = document.createElement('button');
        pet.type = 'button';
        pet.className = 'pet';
        pet.textContent = '♡';
        pet.setAttribute('aria-label', 'Pet ' + p.name);
        pet.addEventListener('click', ev => { ev.stopPropagation(); petParrot(p.id); });
        wrap.appendChild(pet);
      }
      box.appendChild(wrap);
    });
  }

  let lastPoke = Date.now();
  function wake() {
    lastPoke = Date.now();
    $$('.parrot-card').forEach(c => c.classList.remove('sleepy'));
  }
  function burstHearts(el) {
    const host = $('#hearts');
    if (!host || !el) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const h = document.createElement('span');
      h.textContent = i % 2 ? '♡' : '✦';
      h.style.left = (r.left + r.width / 2 + (Math.random() * 36 - 18)) + 'px';
      h.style.top = (r.top + 8) + 'px';
      host.appendChild(h);
      setTimeout(() => h.remove(), 1000);
    }
  }
  function petParrot(id) {
    wake();
    const card = document.querySelector('.parrot-card[data-parrot="' + id + '"]');
    const p = L.PARROTS.filter(x => x.id === id)[0];
    if (!card || !p) return;
    card.classList.add('pet');
    state.pets = (state.pets | 0) + 1;
    const bubble = card.querySelector('.bubble');
    const lines = p.quips || ['Hi!'];
    bubble.textContent = lines[Math.floor(Math.random() * lines.length)];
    bubble.hidden = false;
    bond(id, 1);
    bumpQuest('pet', 1);
    const learned = L.learnFact(state, Date.now());
    if (learned.ok) state = learned.state;
    save();
    AUDIO.play('chirp-' + id);
    burstHearts(card);
    if (learned.ok) {
      showFact(p.name, learned.fact, learned.first);
      renderFacts();
    }
    setTimeout(() => { card.classList.remove('pet'); bubble.hidden = true; }, 1200);
  }
  let factTimer = 0;
  /* Read a fact out loud, for players still learning to read. Only when the browser can speak. */
  function canSpeak() {
    try { return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function'; } catch (e) { return false; }
  }
  function sayFact(text) {
    if (!canSpeak() || !text) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new window.SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.9;
      u.pitch = 1.1;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  function hideFact() {
    const el = $('#factCard');
    if (!el) return;
    clearTimeout(factTimer);
    el.classList.remove('show');
    factTimer = setTimeout(() => { el.hidden = true; }, 220);
  }
  function showFact(who, fact, first) {
    const el = $('#factCard');
    if (!el) return;
    clearTimeout(factTimer);
    $('#factWho').textContent = who + ' knows a real parrot fact';
    $('#factText').textContent = fact.text;
    $('#factNote').textContent = first ? 'New in the fact book. Tap to close.' : 'You heard this one before. Tap to close.';
    const say = $('#factSay');
    if (say) say.hidden = !canSpeak();
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('show'));
    announce(who + ' says: ' + fact.text);
    factTimer = setTimeout(hideFact, 9000);
  }
  function renderFacts() {
    const list = $('#factList');
    if (!list) return;
    const known = L.FACTS.filter(f => state.facts && state.facts[f.id]);
    const sub = $('#factSub');
    if (sub) sub.textContent = known.length + ' of ' + L.FACTS.length + ' heard. Pet a parrot each day to hear a new one.';
    list.replaceChildren();
    known.forEach(f => {
      const li = document.createElement('li');
      li.className = 'fact-item';
      const txt = document.createElement('span');
      txt.textContent = f.text;
      li.appendChild(txt);
      if (canSpeak()) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'fact-hear';
        b.textContent = '🔊';
        b.setAttribute('aria-label', 'Hear it: ' + f.text);
        b.addEventListener('click', () => { if (sayFact(f.text)) toast('🦜 Listen!'); });
        li.appendChild(b);
      }
      list.appendChild(li);
    });
    const left = L.FACTS.length - known.length;
    if (left > 0) {
      const li = document.createElement('li');
      li.className = 'fact-item locked';
      li.textContent = left === 1 ? 'One more fact to hear.' : left + ' more facts to hear.';
      list.appendChild(li);
    }
  }
  function lookAtSeed() {
    $$('.parrot-card').forEach(c => c.classList.add('watching'));
  }

  function renderGift() {
    const b = $('#btnGift');
    if (!b) return;
    const ready = L.giftReady(state, Date.now());
    b.hidden = !ready;
    b.textContent = ready ? (L.clearedCount(state) ? 'Lucky gift' : 'Daily gift') : '';
  }

  function renderStreak() {
    const el = $('#streakPill');
    if (!el) return;
    const n = state.visitStreak | 0;
    el.hidden = n < 1;
    el.textContent = n ? ('Day ' + n + (n >= 7 ? ' · a whole week' : '')) : '';
  }
  let postcardWho = 'mango';
  function paintPostcard() {
    if (!L.parrotUnlocked(state, postcardWho)) postcardWho = 'mango';
    const birds = $('#postcardBirds');
    if (birds) {
      birds.replaceChildren();
      L.PARROTS.forEach(p => {
        if (!L.parrotUnlocked(state, p.id)) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn filter-chip';
        b.textContent = p.name;
        b.setAttribute('aria-pressed', postcardWho === p.id ? 'true' : 'false');
        b.addEventListener('click', () => { postcardWho = p.id; paintPostcard(); });
        birds.appendChild(b);
      });
    }
    const photo = $('#postcardPhoto');
    const look = L.lookFor(state, postcardWho);
    const lookMeta = look && L.lookById(look);
    if (photo) {
      photo.innerHTML = '<img src="img/parrot-' + postcardWho + '.webp" alt="">' +
        (lookMeta ? '<span class="polaroid-look">' + lookMeta.mark + '</span>' : '');
    }
    const line = $('#postcardLine');
    if (line) line.textContent = L.POSTCARD_LINES[postcardWho] || '';
    const meta = $('#postcardMeta');
    if (meta) meta.textContent = L.activeIsland(state).name + ' · ' + L.dateKey(Date.now());
  }
  function renderPostcards() {
    const row = $('#postcardRow');
    const sub = $('#postcardSub');
    if (!row) return;
    const cards = state.postcards || [];
    if (sub) sub.textContent = cards.length ? (cards.length + ' kept') : 'Take one from the grove. The first photo of a friend on an island leaves a seed.';
    row.replaceChildren();
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No postcards yet.';
      row.appendChild(empty);
      return;
    }
    cards.forEach(card => {
      const p = L.PARROTS.filter(x => x.id === card.parrot)[0];
      const isle = L.islandById(card.island);
      const el = document.createElement('article');
      el.className = 'mini-card';
      el.innerHTML = '<img alt=""><b></b><small></small>';
      el.querySelector('img').src = 'img/parrot-' + card.parrot + '.webp';
      el.querySelector('img').alt = p ? p.name : '';
      el.querySelector('b').textContent = (p ? p.name : '') + (card.look && L.lookById(card.look) ? ' ' + L.lookById(card.look).mark : '');
      el.querySelector('small').textContent = isle.name;
      row.appendChild(el);
    });
  }

  function renderSky() {
    const now = Date.now();
    const phase = L.dayPhase(now);
    const grove = $('#viewGrove');
    const lit = phase === 'night' && state.lanternDay === L.nightKey(now);
    if (grove) {
      grove.dataset.phase = phase;
      grove.classList.toggle('lantern-lit', lit);
    }
    const pill = $('#dayPill');
    if (pill) {
      const label = { dawn: 'Dawn', morning: 'Morning', day: 'Day', dusk: 'Dusk', night: 'Night' }[phase] || 'Day';
      pill.textContent = label + ' · ' + L.dayNote(phase);
    }
    const lantern = $('#btnLantern');
    if (lantern) {
      lantern.hidden = phase !== 'night';
      lantern.classList.toggle('lit', lit);
      lantern.disabled = lit;
      lantern.setAttribute('aria-label', lit ? 'The lantern is lit' : 'Light a lantern');
      lantern.textContent = '🏮';
    }
    renderTide();
  }

  function renderTide() {
    renderFacts();
    const now = Date.now();
    const ready = state.lastComb !== L.dateKey(now);
    const find = L.findOfDay(now);
    const btn = $('#btnTide');
    if (btn) {
      btn.hidden = !ready;
      const mark = $('#tideMarkBtn');
      if (mark) mark.textContent = find.mark;
      btn.setAttribute('aria-label', 'Pick up the ' + find.name);
    }
    const grove = $('#viewGrove');
    const winter = L.seasonOf(now) === 'winter';
    if (grove) {
      if (winter) grove.dataset.season = 'winter';
      else delete grove.dataset.season;
    }
    const cocoa = $('#winterPill');
    if (cocoa) cocoa.hidden = !winter;
    const grid = $('#tideGrid');
    if (!grid) return;
    const owned = L.FINDS.filter(f => state.finds && state.finds[f.id]).length;
    const sub = $('#tideSub');
    if (sub) sub.textContent = owned + ' of ' + L.FINDS.length + ' washed ashore. A new one waits each day.';
    grid.replaceChildren();
    L.FINDS.forEach(f => {
      const have = !!(state.finds && state.finds[f.id]);
      const el = document.createElement('article');
      el.className = 'tide-card' + (have ? '' : ' locked');
      el.innerHTML = '<b></b><span></span>';
      el.querySelector('b').textContent = have ? f.mark : '·';
      el.querySelector('span').textContent = have ? f.name : 'Still at sea';
      grid.appendChild(el);
    });
  }

  function renderGroveBits() {
    const isle = L.activeIsland(state);
    const grove = $('#viewGrove');
    if (grove) grove.dataset.island = isle.id;
    const tip = $('#groveTip');
    if (tip) tip.textContent = 'Tap a parrot on the ' + isle.name + ' branches. Every seed hides a piece of the picture.';
    const steal = $('#btnSteal');
    if (steal) steal.hidden = !(state.stolen | 0);
    const combo = $('#comboPill');
    if (combo) {
      combo.hidden = !(state.combo >= 2);
      combo.textContent = state.combo >= 2 ? ('Combo ×' + state.combo) : '';
    }
    renderPalm();
    renderSeeds();
    renderParrots();
    updateGrowNote();
    renderGift();
    renderStreak();
    renderSky();
    renderRush();
    renderQuests();
    renderCoach();
  }
  function bumpQuest(id, amount) {
    const got = L.noteQuest(state, id, amount || 1, Date.now());
    state = got.state;
    if (got.completed) {
      AUDIO.play('gift');
      toast(got.completed.mark + ' ' + got.completed.name + (got.reward ? ' — a ' + got.reward + ' seed!' : ' done!'));
    }
    if (got.bonus) {
      confetti(18);
      toast('All three chores are done. A lucky seed!');
    }
    renderQuests();
  }
  function renderQuests() {
    const host = $('#quests');
    if (!host) return;
    const board = L.normalizeQuests(state.quests, Date.now());
    if (!state.quests || state.quests.day !== board.day) {
      state = Object.assign({}, state, { quests: board });
      save();
    }
    const coach = $('#coach');
    host.hidden = !!(coach && !coach.hidden);
    host.replaceChildren();
    board.list.forEach(q => {
      const def = L.questDef(q.id);
      const el = document.createElement('p');
      el.className = 'quest' + (q.done ? ' done' : '');
      el.textContent = def.mark + ' ' + q.n + '/' + def.goal;
      el.title = def.hint;
      host.appendChild(el);
    });
  }
  function renderRush() {
    const b = $('#btnRush');
    if (!b) return;
    const live = state.rush && state.rush.left > 0 && Date.now() < state.rush.until;
    b.hidden = !!live || !L.rushReady(state, Date.now());
  }
  function launchRush() {
    if (busy) return;
    const began = L.beginRush(state, Math.random(), Date.now());
    if (!began.ok) { AUDIO.play('no'); toast('The palm is resting.'); return; }
    state = began.state;
    save();
    renderRush();
    const palm = document.querySelector('.palm-img');
    const rect = palm ? palm.getBoundingClientRect() : { left: window.innerWidth / 2 - 40, top: 160, width: 80, height: 120 };
    const btn = palm && palm.closest('.palm-btn');
    if (btn) btn.classList.add('picked');
    for (let i = 0; i < began.count; i++) setTimeout(() => dropRushSeed(rect, i), i * (7200 / began.count));
    setTimeout(() => {
      if (!state.rush) return;
      const caught = state.rush.caught | 0;
      state = L.endRush(state, Date.now());
      save();
      toast(caught ? 'Rush over. You caught ' + caught + '.' : 'The seeds sank into the sand.');
      $$('.rush-seed').forEach(el => el.remove());
      renderRush();
      renderSeeds();
      updateHud();
    }, L.RUSH.ms + 400);
  }
  function dropRushSeed(rect, i) {
    if (!state.rush || Date.now() > state.rush.until) return;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'rush-seed';
    el.innerHTML = ART.seed(i % 5 === 0 ? 'lucky' : 'plain');
    el.style.left = (rect.left + rect.width * (0.2 + (i % 5) * 0.14)) + 'px';
    el.style.top = (rect.top + rect.height * 0.22) + 'px';
    el.setAttribute('aria-label', 'Catch the falling seed');
    document.body.appendChild(el);
    const y0 = parseFloat(el.style.top);
    const y1 = Math.min(window.innerHeight - 110, y0 + 280);
    const t0 = performance.now();
    let gone = false;
    function miss(now) {
      if (gone || !el.isConnected) return;
      const t = Math.min(1, (now - t0) / 2600);
      el.style.transform = 'translate3d(0,' + ((y1 - y0) * t) + 'px,0)';
      if (t < 1) requestAnimationFrame(miss);
      else el.remove();
    }
    requestAnimationFrame(miss);
    el.addEventListener('click', () => {
      if (gone) return;
      gone = true;
      const got = L.catchRushSeed(state, Date.now());
      if (got.ok) {
        state = got.state;
        if (got.added) bumpQuest('rush', 1);
        save();
        AUDIO.play(got.combo >= 5 ? 'chirp' : 'collect');
        toast(got.added ? ('Caught! Combo ×' + got.combo) : 'Pouch is full.');
        updateHud();
        renderSeeds();
        sparkAt(el.getBoundingClientRect().left, el.getBoundingClientRect().top);
      }
      el.remove();
    });
  }

  function pip(rarity) {
    const s = document.createElement('span');
    s.className = 'pip ' + rarity;
    s.textContent = L.RARITY_LABEL[rarity];
    return s;
  }

  function renderMap() {
    const isle = L.activeIsland(state);
    const total = isle.tiles.length;
    const placed = L.placedCount(state);
    $('#mapTitle').textContent = isle.name;
    const left = total - placed;
    $('#mapSub').textContent = placed >= total
      ? isle.name + ' is whole. Score ' + (state.score | 0) + '.'
      : placed + ' of ' + total + ' set. ' + L.foundCount(state) + ' in the tray or album. Score ' + (state.score | 0) + '.';
    $('#mapBar').style.width = (placed / total * 100) + '%';
    $('#btnTreasure').hidden = !L.isComplete(state);
    const sw = $('#islandSwitch');
    sw.replaceChildren();
    L.ISLANDS.forEach(cand => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn island-chip';
      b.setAttribute('aria-pressed', cand.id === isle.id ? 'true' : 'false');
      const open = L.isUnlocked(state, cand);
      b.disabled = !open;
      b.textContent = open ? cand.name : 'Locked';
      b.addEventListener('click', () => {
        const moved = L.switchIsland(state, cand.id);
        if (!moved.ok) { toast('Finish the island before this one.'); return; }
        state = moved.state;
        save();
        AUDIO.play('tap');
        renderAll();
      });
      sw.appendChild(b);
    });
    const board = $('#mapBoard');
    board.classList.toggle('picture-done', placed >= total);
    board.classList.toggle('almost', left > 0 && left <= 2);
    board.replaceChildren();
    isle.tiles.forEach(tile => {
      const owned = L.hasTile(state, tile.id);
      const on = !!(state.placed && state.placed[tile.id]);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot rarity-' + tile.rarity + (on ? ' placed' : owned ? ' ready' : ' missing');
      b.dataset.id = tile.id;
      b.setAttribute('role', 'gridcell');
      const art = document.createElement('span');
      art.className = 'art';
      art.innerHTML = ART.tile(tile, !on);
      const name = document.createElement('span');
      name.className = 'slot-name';
      name.textContent = tile.name;
      b.append(art, name, pip(tile.rarity));
      const status = on ? 'placed' : owned ? 'ready to place' : 'not found yet';
      b.setAttribute('aria-label', tile.name + ', ' + L.RARITY_LABEL[tile.rarity] + ', ' + status);
      b.addEventListener('click', () => onSlot(tile.id));
      board.appendChild(b);
    });
    const tray = $('#tray');
    tray.replaceChildren();
    const waiting = L.unplaced(state);
    $('#trayEmpty').hidden = waiting.length > 0 || L.isComplete(state);
    waiting.forEach(tile => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tray-card' + (held === tile.id ? ' held' : '');
      b.dataset.id = tile.id;
      b.innerHTML = '<span class="art"></span><span></span>';
      b.querySelector('.art').innerHTML = ART.tile(tile);
      b.querySelector('span:last-child').textContent = tile.name;
      b.setAttribute('aria-label', (held === tile.id ? 'Selected. ' : 'Pick up ') + tile.name);
      let moved = false;
      b.addEventListener('pointerdown', ev => startDrag(ev, tile.id, () => { moved = true; }));
      b.addEventListener('click', () => {
        if (moved) { moved = false; return; }
        held = held === tile.id ? null : tile.id;
        AUDIO.play('tap');
        renderMap();
      });
      tray.appendChild(b);
    });
    let auto = $('#btnAutoPlace');
    if (!auto) {
      auto = document.createElement('button');
      auto.type = 'button';
      auto.id = 'btnAutoPlace';
      auto.className = 'btn map-done';
      auto.textContent = 'Auto-place all';
      auto.addEventListener('click', () => doAutoPlace());
      tray.parentNode.insertBefore(auto, $('#btnTreasure'));
    }
    auto.hidden = waiting.length === 0;
  }

  function albumTiles() {
    if (albumIsland === 'all') return L.ALL_TILES;
    if (albumIsland === 'here') return L.activeTiles(state);
    const isle = L.islandById(albumIsland);
    return isle ? isle.tiles : L.activeTiles(state);
  }

  function renderStickers() {
    const grid = $('#stickerGrid');
    if (!grid) return;
    grid.replaceChildren();
    L.STICKERS.forEach(st => {
      const on = !!(state.stickers && state.stickers[st.id]);
      const cell = document.createElement('div');
      cell.className = 'sticker' + (on ? ' got' : ' locked');
      cell.innerHTML = '<span class="mark"></span><span class="lbl"></span>';
      cell.querySelector('.mark').textContent = on ? st.mark : '?';
      cell.querySelector('.lbl').textContent = on ? st.name : st.hint;
      grid.appendChild(cell);
    });
  }

  function renderWardrobe() {
    const points = $('#wardrobePoints');
    const birds = $('#wardrobeBirds');
    const grid = $('#lookGrid');
    if (!points || !birds || !grid) return;
    if (!L.parrotUnlocked(state, dressBird)) dressBird = 'mango';
    points.textContent = 'Points to spend: ' + (state.score | 0) + '. Tap a look to buy it and dress ' + (L.PARROTS.filter(p => p.id === dressBird)[0] || L.PARROTS[0]).name + '.';
    birds.replaceChildren();
    L.PARROTS.forEach(p => {
      const open = L.parrotUnlocked(state, p.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn filter-chip';
      b.disabled = !open;
      b.textContent = open ? p.name : '???';
      b.setAttribute('aria-pressed', dressBird === p.id ? 'true' : 'false');
      b.addEventListener('click', () => { dressBird = p.id; renderWardrobe(); });
      birds.appendChild(b);
    });
    grid.replaceChildren();
    const bare = document.createElement('button');
    bare.type = 'button';
    bare.className = 'look-card' + (L.lookFor(state, dressBird) === '' ? ' worn' : '');
    bare.innerHTML = '<span class="mark">🙂</span><span class="lbl">Bare</span><small>Wear</small>';
    bare.addEventListener('click', () => {
      const got = L.wearLook(state, dressBird, '');
      if (!got.ok) return;
      state = got.state;
      save();
      AUDIO.play('tap');
      renderAll();
    });
    grid.appendChild(bare);
    L.LOOKS.forEach(look => {
      const owned = L.canWear(state, look.id);
      const wearing = L.lookFor(state, dressBird) === look.id;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'look-card' + (wearing ? ' worn' : '') + (owned ? '' : ' locked');
      b.innerHTML = '<span class="mark"></span><span class="lbl"></span><small></small>';
      b.querySelector('.mark').textContent = look.mark;
      b.querySelector('.lbl').textContent = look.name;
      b.querySelector('small').textContent = wearing ? 'Wearing' : owned ? 'Wear' : (look.cost + ' pts');
      b.addEventListener('click', () => {
        if (!owned) {
          const got = L.buyLook(state, look.id);
          if (!got.ok) {
            AUDIO.play('no');
            toast(got.reason === 'poor' ? 'Not enough points yet.' : 'That look is already in the closet.');
            return;
          }
          state = got.state;
          toast(got.free ? (look.name + ' is a gift from the island.') : ('Bought ' + look.name + '.'));
          AUDIO.play('gift');
        } else AUDIO.play('tap');
        const wear = L.wearLook(state, dressBird, look.id);
        if (wear.ok) state = wear.state;
        save();
        renderAll();
      });
      grid.appendChild(b);
    });
  }

  function renderAlbum() {
    renderStickers();
    renderPostcards();
    renderTide();
    renderWardrobe();
    const list = albumTiles();
    const found = L.foundCount(state, list);
    $('#albumSub').textContent = found + ' of ' + list.length + ' tiles in this view';
    $('#albumBar').style.width = (found / list.length * 100) + '%';
    const isleRow = $('#islandFilters');
    isleRow.replaceChildren();
    [['here', 'This island'], ['all', 'All islands']].concat(L.ISLANDS.map(i => [i.id, i.name])).forEach(([id, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn filter-chip';
      b.setAttribute('aria-pressed', albumIsland === id ? 'true' : 'false');
      b.textContent = label;
      b.addEventListener('click', () => { albumIsland = id; renderAlbum(); });
      isleRow.appendChild(b);
    });
    const filters = $('#filters');
    const chips = [['all', 'All'], ['found', 'Found'], ['missing', 'Missing'], ['common', 'Common'], ['epic', 'Epic'], ['legendary', 'Legendary'], ['extra', 'Extra']];
    filters.replaceChildren();
    chips.forEach(([id, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn filter-chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', filter === id ? 'true' : 'false');
      b.textContent = label;
      b.addEventListener('click', () => { filter = id; renderAlbum(); });
      filters.appendChild(b);
    });
    const grid = $('#bookGrid');
    grid.replaceChildren();
    const tiles = list.filter(t => {
      const owned = L.hasTile(state, t.id);
      if (filter === 'found') return owned;
      if (filter === 'missing') return !owned;
      if (L.RARITIES.includes(filter)) return t.rarity === filter;
      return true;
    });
    $('#bookEmpty').hidden = tiles.length > 0;
    $('#bookEmpty').textContent = filter === 'missing' ? 'Nothing missing. The album is full!' : 'No tiles in this filter yet.';
    tiles.forEach(tile => {
      const owned = L.hasTile(state, tile.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'book-cell' + (owned ? '' : ' missing') + (owned && tile.rarity !== 'common' ? ' shine-' + tile.rarity : '');
      b.innerHTML = '<span class="art"></span><span class="lbl"></span>';
      b.querySelector('.art').innerHTML = ART.tile(tile, !owned);
      b.querySelector('.lbl').textContent = tile.name;
      b.appendChild(pip(tile.rarity));
      const count = L.ownedCount(state, tile.id);
      const spare = document.createElement('span');
      spare.className = 'count-line';
      spare.textContent = owned ? ('×' + count + (count > 1 ? ' · ' + (count - 1) + ' spare' : ' · no spare')) : 'Missing';
      b.appendChild(spare);
      if (count > 1) {
        const c = document.createElement('span');
        c.className = 'count';
        c.textContent = '×' + count;
        b.appendChild(c);
      }
      b.setAttribute('aria-label', tile.name + ', ' + L.RARITY_LABEL[tile.rarity] + (owned ? ', owned times ' + count : ', missing'));
      b.addEventListener('click', () => openDetail(tile.id));
      grid.appendChild(b);
    });
    renderNest();
    if (detailId && !$('#detail').hidden) paintDetail();
  }

  function renderNest() {
    const box = $('#nestRows');
    box.replaceChildren();
    L.RARITIES.forEach(r => {
      const rule = L.TRADE[r];
      const dupes = L.duplicateCount(state, r);
      const row = document.createElement('div');
      row.className = 'nest-row';
      const info = document.createElement('div');
      const title = document.createElement('b');
      title.textContent = L.RARITY_LABEL[r];
      const p = document.createElement('p');
      p.textContent = dupes + ' spare' + (dupes === 1 ? '' : 's') + ' · ' + rule.label;
      info.append(title, p);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn';
      btn.textContent = dupes >= rule.need ? 'Trade' : 'Need ' + rule.need;
      btn.disabled = dupes < rule.need;
      btn.addEventListener('click', () => doTrade(r));
      row.append(info, btn);
      box.appendChild(row);
    });
  }

  function renderStats() {
    const box = $('#statBox');
    if (!box) return;
    const bits = [
      [state.opens, 'seeds cracked'],
      [L.foundCount(state), 'tiles found'],
      [state.stats.trades || 0, 'trades']
    ];
    box.replaceChildren();
    bits.forEach(([n, label]) => {
      const d = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = String(n);
      const s = document.createElement('span');
      s.textContent = label;
      d.append(b, s);
      box.appendChild(d);
    });
  }

  function renderAll() {
    updateHud();
    renderGroveBits();
    if (view === 'map') renderMap();
    if (view === 'album') renderAlbum();
    renderStats();
  }

  function renderCoach() {
    const el = $('#coach');
    if (!el) return;
    if ((state.coach | 0) >= 4) { el.hidden = true; renderQuests(); return; }
    const steps = [
      'Tap the palm. Ripe seeds fall into your pouch.',
      'Pick a seed, then tap me. I will crack out a map piece.',
      'That piece waits in the tray. Drag it onto its spot, or tap it and then tap the slot.',
      'The sticker book is in the album. Come see what you have earned.'
    ];
    el.hidden = false;
    $('#coachText').textContent = 'Mango: ' + (steps[state.coach] || steps[0]);
    $('#coachStep').textContent = ((state.coach | 0) + 1) + ' / 4';
    renderQuests();
  }
  function advanceCoach(n) {
    if ((state.coach | 0) !== n) return;
    state.coach = Math.min(4, n + 1);
    if (state.coach >= 4) state.onboarded = true;
    save();
    renderCoach();
  }

  function ensurePick() {
    if ((state.seeds[state.seedPick] || 0) > 0) return;
    const next = L.SEED_KINDS.find(k => (state.seeds[k] || 0) > 0);
    if (next) state.seedPick = next;
  }

  const LINES = {
    common: ['Crunch!', 'Yum!', 'Nom!'],
    epic: ['Ooh!', 'Shiny!', 'Sweet!'],
    legendary: ['Whoa!', 'Gold!', 'Legend!'],
    extra: ['EXTRA!', 'The one!', 'No way!']
  };

  function sparkAt(x, y) {
    const el = document.createElement('span');
    el.className = 'catch-spark';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 520);
  }
  function dustAt(x, y) {
    const el = document.createElement('span');
    el.className = 'dust-puff';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 480);
  }
  function flyerFor(card) {
    const img = card && card.querySelector('.parrot-art img');
    if (!img) return null;
    const flyer = document.createElement('img');
    flyer.className = 'flyer';
    flyer.src = img.currentSrc || img.src;
    flyer.alt = '';
    flyer.draggable = false;
    flyer.style.width = Math.max(72, Math.round(card.getBoundingClientRect().width * 0.78)) + 'px';
    document.body.appendChild(flyer);
    return flyer;
  }
  function paintFlyer(flyer, x, y, face, now) {
    const flap = 1 + Math.sin(now / 38) * 0.1;
    const squash = 1 - Math.sin(now / 38) * 0.07;
    flyer.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-55%) scale(' + (face * flap) + ',' + squash + ')';
  }
  function playLeg(flyer, arc, ms) {
    return new Promise(done => {
      const t0 = performance.now();
      function frame(now) {
        const raw = Math.min(1, (now - t0) / ms);
        const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const p = L.quadPoint(arc.p0, arc.p1, arc.p2, t);
        const prev = L.quadPoint(arc.p0, arc.p1, arc.p2, Math.max(0, t - 0.03));
        paintFlyer(flyer, p.x, p.y, (p.x - prev.x) >= 0 ? 1 : -1, now);
        if (raw < 1) requestAnimationFrame(frame);
        else done(p);
      }
      requestAnimationFrame(frame);
    });
  }
  function flyBox() {
    return { left: 16, top: 60, right: window.innerWidth - 16, bottom: window.innerHeight - 80 };
  }
  function flyBird(id, opts) {
    const card = document.querySelector('.parrot-card[data-parrot="' + id + '"]');
    const palm = document.querySelector('.palm-img');
    if (!card || !palm || reduced() || state.calm) {
      if (card) {
        card.classList.add('hop');
        setTimeout(() => card.classList.remove('hop'), 700);
      }
      return Promise.resolve('hop');
    }
    const flyer = flyerFor(card);
    if (!flyer) return Promise.resolve('hop');
    const fr = card.getBoundingClientRect();
    const pr = palm.getBoundingClientRect();
    const start = { x: fr.left + fr.width * 0.5, y: fr.top + fr.height * 0.42 };
    const crown = { x: pr.left + pr.width * 0.5, y: pr.top + pr.height * 0.3 };
    const go = L.flightArc(start, crown, flyBox());
    const back = L.flightArc(crown, start, flyBox());
    card.classList.add('away');
    $$('.parrot-card').forEach(c => { if (c !== card) c.classList.add('watching'); });
    const rare = opts && opts.rare;
    return playLeg(flyer, go, rare ? 760 : 920).then(at => {
      sparkAt(at.x, at.y);
      if (opts && opts.onCatch) opts.onCatch();
      return playLeg(flyer, back, 880);
    }).then(at => {
      flyer.remove();
      card.classList.remove('away');
      card.classList.add('landed');
      dustAt(at.x, at.y + 30);
      $$('.parrot-card').forEach(c => c.classList.remove('watching'));
      setTimeout(() => card.classList.remove('landed'), 480);
      return 'landed';
    }).catch(() => {
      if (flyer) flyer.remove();
      card.classList.remove('away');
      return 'hop';
    });
  }
  function flockLoop() {
    if (reduced() || state.calm) {
      $$('.parrot-card').forEach(c => c.classList.add('cheer'));
      setTimeout(() => $$('.parrot-card').forEach(c => c.classList.remove('cheer')), 1200);
      return;
    }
    const palm = document.querySelector('.palm-img');
    if (!palm) return;
    const pr = palm.getBoundingClientRect();
    const cx = pr.left + pr.width / 2;
    const cy = pr.top + pr.height * 0.45;
    $$('.parrot-card').forEach((card, i) => {
      if (card.classList.contains('away')) return;
      const flyer = flyerFor(card);
      if (!flyer) return;
      card.classList.add('away');
      const radius = 78 + i * 16;
      const t0 = performance.now();
      const phase = i * 1.15;
      function frame(now) {
        const t = Math.min(1, (now - t0) / 1700);
        const a = phase + t * Math.PI * 2;
        const x = cx + Math.cos(a) * radius;
        const y = cy + Math.sin(a) * radius * 0.55;
        paintFlyer(flyer, x, y, -Math.sin(a) >= 0 ? 1 : -1, now);
        if (t < 1) requestAnimationFrame(frame);
        else {
          flyer.remove();
          card.classList.remove('away');
          card.classList.add('landed');
          dustAt(x, y + 24);
          setTimeout(() => card.classList.remove('landed'), 420);
        }
      }
      requestAnimationFrame(frame);
    });
  }
  function perchBird(id) {
    const card = document.querySelector('.parrot-card[data-parrot="' + id + '"]');
    const palm = document.querySelector('.palm-img');
    if (!card || !palm || card.classList.contains('away') || reduced() || state.calm) return;
    const flyer = flyerFor(card);
    if (!flyer) return;
    const fr = card.getBoundingClientRect();
    const pr = palm.getBoundingClientRect();
    const start = { x: fr.left + fr.width * 0.5, y: fr.top + fr.height * 0.4 };
    const spot = { x: pr.left + pr.width * (0.28 + (id.length % 3) * 0.18), y: pr.top + pr.height * 0.22 };
    card.classList.add('away', 'perched');
    playLeg(flyer, L.flightArc(start, spot, flyBox()), 700).then(() => new Promise(done => {
      const t0 = performance.now();
      function bob(now) {
        const k = Math.min(1, (now - t0) / 2800);
        paintFlyer(flyer, spot.x, spot.y + Math.sin(now / 220) * 4, 1, now);
        if (k < 1) requestAnimationFrame(bob);
        else done();
      }
      requestAnimationFrame(bob);
    })).then(() => playLeg(flyer, L.flightArc(spot, start, flyBox()), 700)).then(() => {
      flyer.remove();
      card.classList.remove('away', 'perched');
      card.classList.add('landed');
      dustAt(start.x, start.y + 20);
      setTimeout(() => card.classList.remove('landed'), 400);
    }).catch(() => { flyer.remove(); card.classList.remove('away', 'perched'); });
  }
  function idleFlight() {
    if (busy || reduced() || state.calm || view !== 'grove' || anyModal()) return;
    const cards = $$('.parrot-card').filter(c => !c.classList.contains('away'));
    if (!cards.length) return;
    const id = cards[Math.floor(Math.random() * cards.length)].dataset.parrot;
    if (Math.random() < 0.4) perchBird(id);
    else flyBird(id);
  }

  function playCrack(kind, rarity) {
    const el = $('#crack');
    if (!el) return;
    el.hidden = false;
    el.className = 'crack rarity-' + rarity;
    el.querySelector('.crack-seed').innerHTML = ART.seed(kind);
    document.body.classList.remove('flash-legendary', 'flash-extra');
    if (rarity === 'legendary' || rarity === 'extra') document.body.classList.add('flash-' + rarity);
    const app = $('#app');
    if (app) { app.classList.remove('shake'); if (rarity === 'extra') { void app.offsetWidth; app.classList.add('shake'); } }
    const ms = state.calm || reduced() ? 80 : (rarity === 'extra' ? 860 : rarity === 'legendary' ? 680 : 460);
    setTimeout(() => { el.hidden = true; }, ms);
  }

  function feedParrot(parrotId) {
    if (state.rush && state.rush.left > 0 && Date.now() <= state.rush.until) {
      const seed = document.querySelector('.rush-seed');
      if (seed) seed.click();
      return;
    }
    if (busy || anyModal()) return;
    if (!L.parrotUnlocked(state, parrotId)) {
      AUDIO.play('no');
      toast('That parrot is still on another island.');
      return;
    }
    ensurePick();
    const kind = state.seedPick;
    if ((state.seeds[kind] || 0) < 1) {
      AUDIO.play('no');
      toast(L.totalSeeds(state.seeds) > 0 ? 'Pick a seed you still have.' : 'The pouch is empty. Tap the palm, or trade duplicates.');
      return;
    }
    const result = L.feed(state, { seedKind: kind, parrotId: parrotId });
    if (!result.ok) {
      AUDIO.play('no');
      toast('That seed got away. Try again.');
      return;
    }
    busy = true;
    state = result.state;
    bond(parrotId, 2);
    const stamped = L.noteCombo(state, Date.now());
    state = stamped.state;
    if (stamped.bonus) toast('Combo ×' + stamped.combo + '! A spare seed popped loose.');
    const snatch = L.stealSeed(state, Math.random());
    if (snatch.ok) {
      state = snatch.state;
      toast('A parrot snatched a ripe seed. Tap to take it back!');
    }
    absorbStickers();
    bumpQuest('feed', 1);
    wake();
    advanceCoach(1);
    save();
    const btn = document.querySelector('.parrot[data-parrot="' + parrotId + '"]');
    const rarity = result.roll.rarity;
    const rare = rarity === 'legendary' || rarity === 'extra';
    AUDIO.play('chirp-' + parrotId);
    if (btn) {
      const bubble = btn.querySelector('.bubble');
      const lines = LINES[rarity] || LINES.common;
      bubble.textContent = lines[(state.opens || 0) % lines.length];
      bubble.hidden = false;
      setTimeout(() => { if (!rare) bubble.hidden = true; }, 1200);
    }
    if (rare) {
      const palm = $('#btnPalm');
      if (palm) {
        palm.classList.add('glad');
        setTimeout(() => palm.classList.remove('glad'), 1800);
      }
    }
    playCrack(kind, rarity);
    AUDIO.play('crack');
    const sound = rarity === 'common' ? 'common' : rarity;
    let revealed = false;
    const finish = () => {
      if (revealed) return;
      revealed = true;
      AUDIO.play(sound);
      openReveal(result);
      updateHud();
      renderSeeds();
      renderPalm();
      busy = false;
    };
    if (reduced() || state.calm) {
      if (btn) btn.classList.add('hop');
      setTimeout(() => { if (btn) btn.classList.remove('hop'); finish(); }, state.calm || reduced() ? 60 : 420);
      return;
    }
    // finish() is safe to call twice. A rare drop opens at the catch, and the
    // landing (or an early hop when the flyer never starts) opens it if that
    // catch never ran. The backup clears busy if the flight animation stalls.
    const backup = setTimeout(finish, 4500);
    const done = () => { clearTimeout(backup); finish(); };
    flyBird(parrotId, { rare: rare, onCatch: () => { if (rare) { flockLoop(); done(); } } })
      .then(done, done);
  }

  function openReveal(result) {
    const tile = result.roll.tile;
    revealTile = tile;
    const modal = $('#reveal');
    modal.classList.remove('rarity-common', 'rarity-epic', 'rarity-legendary', 'rarity-extra');
    modal.classList.add('rarity-' + tile.rarity);
    const badge = $('#revealRarity');
    badge.className = 'rarity-badge ' + tile.rarity;
    badge.textContent = tile.rarity === 'extra' ? '★ Extra ★' : L.RARITY_LABEL[tile.rarity];
    $('#revealArt').innerHTML = ART.tile(tile);
    $('#revealName').textContent = tile.name;
    $('#revealBlurb').textContent = tile.blurb;
    const count = L.ownedCount(state, tile.id);
    const isleName = L.islandById(tile.island).name;
    $('#revealDupe').textContent = result.isNew
      ? 'A new piece of ' + isleName + '.'
      : 'Duplicate ×' + count + ' · ' + (count - 1) + ' spare' + (count > 2 ? 's' : '') + '. The nest can trade them.';
    const placed = !!(state.placed && state.placed[tile.id]);
    $('#revealPlace').hidden = placed;
    openModal('reveal');
    if (tile.rarity === 'legendary' || tile.rarity === 'extra') {
      confetti(tile.rarity === 'extra' ? 48 : 28);
      buzz(tile.rarity === 'extra' ? [20, 40, 20] : 16);
    }
    announce((result.isNew ? 'New tile, ' : 'Duplicate, ') + tile.name + ', ' + L.RARITY_LABEL[tile.rarity]);
    document.dispatchEvent(new CustomEvent('pp:reveal', { detail: { id: tile.id, n: tile.n, rarity: tile.rarity } }));
  }

  function doPlace(id, already) {
    const result = already || L.placeTile(state, id);
    if (!result.ok) {
      if (result.reason === 'not-owned') toast('That piece is still inside a seed.');
      else if (result.reason === 'placed') toast('Already on the map.');
      return;
    }
    state = result.state;
    absorbStickers();
    bumpQuest('place', 1);
    advanceCoach(2);
    save();
    AUDIO.play(result.firstClear ? 'complete' : 'snap');
    closeModal('reveal');
    closeModal('detail');
    showView('map');
    renderMap();
    updateHud();
    const slot = document.querySelector('.slot[data-id="' + id + '"]');
    if (slot) {
      slot.classList.add('just');
      const pop = document.createElement('span');
      pop.className = 'fit-pop';
      pop.textContent = 'Fits! +' + (result.points || 0);
      slot.appendChild(pop);
      setTimeout(() => pop.remove(), 900);
    }
    announce(result.tile.name + ' snapped into ' + L.islandById(result.tile.island).name);
    if (result.firstClear) {
      confetti(result.firstClear.id === 'moonpearl' ? 90 : 70);
      buzz([12, 30, 12, 30, 20]);
      const isle = result.firstClear;
      setTimeout(() => openTreasure(isle, result), state.calm || reduced() ? 0 : 420);
    }
  }

  function startDrag(ev, id, markMoved) {
    if (ev.button != null && ev.button !== 0) return;
    const startX = ev.clientX;
    const startY = ev.clientY;
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.innerHTML = ART.tile(L.byId[id]);
    ghost.hidden = true;
    document.body.appendChild(ghost);
    let dragged = false;
    const move = e => {
      if (!dragged && Math.hypot(e.clientX - startX, e.clientY - startY) < 8) return;
      dragged = true;
      ghost.hidden = false;
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
    };
    const up = e => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      ghost.remove();
      if (!dragged) return;
      if (markMoved) markMoved();
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const slot = el && el.closest ? el.closest('.slot') : null;
      held = id;
      if (slot) onSlot(slot.dataset.id);
      else renderMap();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onSlot(id) {
    if (state.placed && state.placed[id]) { openDetail(id); return; }
    if (!held) {
      const tile = L.byId[id];
      AUDIO.play('no');
      toast(L.hasTile(state, id) ? 'Pick ' + tile.name + ' from the tray, then tap this spot.' : tile.name + ' is still inside a seed.');
      return;
    }
    const result = L.tryPlace(state, held, id);
    if (!result.ok) {
      AUDIO.play('no');
      const slot = document.querySelector('.slot[data-id="' + id + '"]');
      if (slot) {
        slot.classList.remove('wobble');
        void slot.offsetWidth;
        slot.classList.add('wobble');
        setTimeout(() => slot.classList.remove('wobble'), 480);
      }
      if (result.reason === 'wrong-slot') toast('That spot is for a different piece.');
      return;
    }
    held = null;
    doPlace(id, result);
  }

  function doAutoPlace() {
    const result = L.autoPlace(state);
    if (!result.placed) { AUDIO.play('no'); toast('Nothing in the tray to place.'); return; }
    held = null;
    state = result.state;
    absorbStickers();
    advanceCoach(2);
    toast('Placed ' + result.placed + ' piece' + (result.placed > 1 ? 's' : '') + '.');
    bumpQuest('place', result.placed);
    save();
    AUDIO.play('snap');
    showView('map');
    renderMap();
    updateHud();
    if (result.firstClear) {
      confetti(40);
      setTimeout(() => openTreasure(result.firstClear, result), state.calm || reduced() ? 0 : 420);
    }
  }

  function doTrade(rarity) {
    const result = L.trade(state, rarity);
    if (!result.ok) {
      AUDIO.play('no');
      toast(result.reason === 'pouch-full' ? 'Your pouch is full.' : 'Not enough duplicates yet.');
      return;
    }
    state = result.state;
    save();
    AUDIO.play('trade');
    toast('Traded for ' + result.granted + ' ' + L.SEED_LABEL[result.kind].toLowerCase() + ' seed' + (result.granted > 1 ? 's' : '') + '.');
    renderAll();
  }

  function collectPalm() {
    state = L.applyGrowth(state, Date.now());
    const result = L.collectRipe(state);
    if (!result.ok) {
      AUDIO.play('no');
      toast(result.reason === 'pouch-full' ? 'Your pouch is full.' : 'No ripe seeds yet.');
      updateGrowNote();
      return;
    }
    state = result.state;
    bumpQuest('palm', result.took);
    advanceCoach(0);
    save();
    const palm = $('#btnPalm');
    if (palm) {
      palm.classList.remove('picked');
      void palm.offsetWidth;
      palm.classList.add('picked');
      setTimeout(() => palm.classList.remove('picked'), 520);
    }
    AUDIO.play('collect');
    toast(result.took === 1 ? 'Caught 1 plain seed.' : 'Caught ' + result.took + ' plain seeds.');
    renderAll();
  }

  function openDetail(id) {
    detailId = id;
    paintDetail();
    openModal('detail');
  }
  function paintDetail() {
    const tile = L.byId[detailId];
    if (!tile) return;
    const owned = L.hasTile(state, tile.id);
    const badge = $('#detailRarity');
    badge.className = 'rarity-badge ' + tile.rarity;
    badge.textContent = L.RARITY_LABEL[tile.rarity];
    $('#detailArt').innerHTML = ART.tile(tile, !owned);
    $('#detailName').textContent = tile.name;
    $('#detailBlurb').textContent = owned ? tile.blurb : 'Still tucked inside a seed.';
    const count = L.ownedCount(state, tile.id);
    const where = state.placed && state.placed[tile.id] ? 'On the map.' : owned ? 'In your album, not placed yet.' : 'Not found yet.';
    $('#detailCount').textContent = (owned ? 'Owned ×' + count + '. ' : '') + where;
    const place = $('#detailPlace');
    place.hidden = !owned || !!(state.placed && state.placed[tile.id]);
  }

  function openTreasure(isle, result) {
    const here = isle || L.activeIsland(state);
    $('#treasureArt').innerHTML = ART.mapFull(here.id);
    confetti(here.id === 'moonpearl' ? 80 : 64);
    $('#treasureTitle').textContent = here.prize;
    $('#treasureBlurb').textContent = here.blurb;
    const next = (result && result.unlockedIsland) || L.ISLANDS.filter(i => i.needs === here.id)[0];
    const bird = result && result.unlockedParrot;
    const note = $('#treasureNext');
    const sail = $('#btnSail');
    const go = next && L.isUnlocked(state, next);
    if (sail) {
      sail.hidden = !go;
      sail.textContent = go ? 'Sail to ' + next.name : '';
      sail.dataset.island = go ? next.id : '';
    }
    if (next && L.isUnlocked(state, next)) {
      note.textContent = next.name + ' is on the horizon' + (bird ? ('. ' + bird.name + ' wants to meet you.') : '.');
    } else if (!next) {
      note.textContent = 'Every island is whole. The flock wears a tiny crown of light.';
    } else note.textContent = '';
    state.seenPrize = Object.assign({}, state.seenPrize, { [here.id]: true });
    state.celebrated = !!state.seenPrize.coconut;
    save();
    openModal('treasure');
    announce(here.name + ' is complete. You found ' + here.prize + '.');
  }

  function dance() {
    $$('.parrot-card').forEach(p => {
      p.classList.add('cheer');
      setTimeout(() => p.classList.remove('cheer'), 1500);
    });
    AUDIO.play('complete');
  }

  function bind() {
    $$('[data-view]').forEach(b => b.addEventListener('click', () => { AUDIO.play('tap'); showView(b.getAttribute('data-view')); }));
    $('#seedPill').addEventListener('click', () => showView('grove'));
    $('#mapPill').addEventListener('click', () => showView('map'));
    $('#btnPalm').addEventListener('click', collectPalm);
    const stealBtn = $('#btnSteal');
    if (stealBtn) stealBtn.addEventListener('click', () => {
      const got = L.recoverSteal(state);
      if (!got.ok) { AUDIO.play('no'); toast(got.reason === 'pouch-full' ? 'Your pouch is full.' : 'Nothing to take back.'); return; }
      state = got.state;
      save();
      AUDIO.play('chirp');
      toast('Got it back, plus a giggle.');
      renderAll();
    });
    $('#logo').addEventListener('click', dance);
    $('#logo').innerHTML = ART.logo();
    $('#btnMute').addEventListener('click', () => {
      state.muted = !state.muted;
      save();
      updateHud();
      if (!state.muted) AUDIO.play('pop');
    });
    $('#btnMenu').addEventListener('click', () => { renderStats(); openModal('menu'); });
    $('#btnMusic').addEventListener('click', () => {
      state.music = !state.music;
      save();
      updateHud();
      if (state.music && !state.muted) AUDIO.play('pop');
      toast(state.music ? 'Cozy music on.' : 'Cozy music off.');
    });
    $('#btnCalm').addEventListener('click', () => {
      state.calm = !state.calm;
      save();
      updateHud();
      toast(state.calm ? 'Gentle mode on.' : 'Gentle mode off.');
    });
    $('#btnHow').addEventListener('click', () => openModal('how'));
    $('#btnReset').addEventListener('click', () => {
      const btn = $('#btnReset');
      if (btn.dataset.arm !== '1') {
        btn.dataset.arm = '1';
        btn.textContent = 'Tap again to erase';
        setTimeout(() => { btn.dataset.arm = ''; btn.textContent = 'Erase progress'; }, 4000);
        return;
      }
      state = L.freshState(Date.now());
      state.onboarded = true;
      state.coach = 4;
      save();
      closeModal('menu');
      showView('grove');
      renderAll();
      toast('A fresh island. The parrots forgot, kindly.');
    });
    $('#revealOk').addEventListener('click', () => closeModal('reveal'));
    $('#revealPlace').addEventListener('click', () => {
      closeModal('reveal');
      showView('map');
      toast('It is in the tray. Drag it onto the matching spot.');
    });
    $('#detailPlace').addEventListener('click', () => {
      if (detailId) held = detailId;
      closeModal('detail');
      showView('map');
    });
    $('#btnTreasure').addEventListener('click', () => openTreasure(L.activeIsland(state)));
    const sailBtn = $('#btnSail');
    if (sailBtn) sailBtn.addEventListener('click', () => {
      const id = sailBtn.dataset.island;
      const moved = L.switchIsland(state, id);
      if (!moved.ok) { AUDIO.play('no'); return; }
      state = moved.state;
      save();
      closeModal('treasure');
      showView('grove');
      AUDIO.play('complete');
      toast(L.islandById(id).name + ' is under your wings.');
      renderAll();
    });
    $('#coachNext').addEventListener('click', () => { advanceCoach(state.coach); });
    $('#coachSkip').addEventListener('click', () => { state.coach = 4; state.onboarded = true; save(); renderCoach(); });
    document.body.addEventListener('click', e => {
      const b = e.target.closest('[data-close]');
      if (!b) return;
      const m = b.closest('.modal');
      if (m) closeModal(m);
    });
    $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) closeModal(m); }));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const open = $$('.modal').filter(m => !m.hidden);
        if (open.length) closeModal(open[open.length - 1]);
        return;
      }
      if (anyModal() || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') feedParrot('mango');
      else if (e.key === '2') feedParrot('pip');
      else if (e.key === '3') feedParrot('nova');
      else if (e.key === '4') feedParrot('lulu');
      else if (e.key === '5') feedParrot('sol');
      else if (e.key === 'g' || e.key === 'G') showView('grove');
      else if (e.key === 'm' || e.key === 'M') showView('map');
      else if (e.key === 'a' || e.key === 'A') showView('album');
      else if (e.key === '?') openModal('how');
      else if ((e.key === 'p' || e.key === 'P') && !e.repeat) { if (view !== 'grove') showView('grove'); collectPalm(); }
      else if ((e.key === 's' || e.key === 'S') && !e.repeat) cycleSeed();
    });
  }

  let floatTimer = 0;
  function scheduleFloaty() {
    clearTimeout(floatTimer);
    floatTimer = setTimeout(() => {
      const el = $('#floaty');
      if (!el || document.hidden) { scheduleFloaty(); return; }
      const butterfly = L.floatyKind(state, Math.random()) === 'butterfly';
      el.dataset.kind = butterfly ? 'butterfly' : 'coconut';
      el.innerHTML = butterfly ? ART.butterfly() : ART.seed('plain');
      el.style.left = (6 + Math.random() * 72) + '%';
      el.style.top = (12 + Math.random() * 48) + '%';
      el.hidden = false;
      el.classList.toggle('falling', !butterfly);
      el.setAttribute('aria-label', butterfly ? 'Tap the golden butterfly' : 'Catch the falling coconut');
      setTimeout(() => { if (!el.hidden) { el.hidden = true; scheduleFloaty(); } }, 9000);
    }, 18000 + Math.random() * 22000);
  }

  function init() {
    const visit = L.noteVisit(state, Date.now());
    state = visit.state;
    save();
    if (visit.reward) {
      setTimeout(() => toast(visit.streak >= 7 ? 'A week of visits. A lucky seed!' : 'Three days in a row. A plain seed!'), 400);
    }
    ensurePick();
    bind();
    if (window.PP_ART && ART.mountMaps) ART.mountMaps();
    renderAll();
    showView('grove');
    renderCoach();
    setInterval(renderSky, 30000);
    const floaty = $('#floaty');
    if (floaty) {
      floaty.addEventListener('click', () => {
        const kind = floaty.dataset.kind || 'coconut';
        const got = L.claimBonus(state, kind);
        floaty.hidden = true;
        if (!got.ok) { AUDIO.play('no'); toast(got.reason === 'pouch-full' ? 'Your pouch is full.' : 'It fluttered away.'); scheduleFloaty(); return; }
        state = got.state;
        absorbStickers();
        save();
        AUDIO.play(kind === 'butterfly' ? 'butterfly' : 'collect');
        toast(kind === 'butterfly' ? 'A golden butterfly left a lucky seed.' : 'You caught a coconut. +1 plain seed.');
        renderAll();
        scheduleFloaty();
      });
    }
    const factCard = $('#factCard');
    if (factCard) factCard.addEventListener('click', hideFact);
    const factSay = $('#factSay');
    if (factSay) factSay.addEventListener('click', e => {
      e.stopPropagation();
      if (sayFact($('#factText').textContent)) {
        clearTimeout(factTimer);
        factTimer = setTimeout(hideFact, 14000);
      }
    });
    const tideBtn = $('#btnTide');
    if (tideBtn) tideBtn.addEventListener('click', () => {
      const got = L.beachcomb(state, Date.now());
      if (!got.ok) {
        AUDIO.play('no');
        toast('The tide already left today’s gift.');
        renderTide();
        return;
      }
      state = got.state;
      save();
      AUDIO.play('gift');
      const mark = $('#tideCardMark');
      const title = $('#tideTitle');
      const line = $('#tideCardLine');
      const extra = $('#tideCardExtra');
      if (mark) mark.textContent = got.find.mark;
      if (title) title.textContent = got.find.name;
      if (line) line.textContent = got.find.line;
      if (extra) {
        extra.textContent = got.first
          ? 'New in the tide book.'
          : (got.reward ? 'You already kept this one. A plain seed washed up too.' : 'You already kept this one. The pouch is full.');
      }
      openModal('tideCard');
      renderAll();
    });
    const lanternBtn = $('#btnLantern');
    if (lanternBtn) lanternBtn.addEventListener('click', () => {
      const got = L.lightLantern(state, Date.now());
      if (!got.ok) {
        AUDIO.play('no');
        toast(got.reason === 'lit' ? 'The lantern is already glowing.' : 'The lantern waits for the stars.');
        renderSky();
        return;
      }
      state = got.state;
      save();
      AUDIO.play('gift');
      toast(got.reward ? 'The lantern glows. A plain seed!' : 'The lantern glows, but the pouch is full.');
      renderAll();
    });
    const postcardBtn = $('#btnPostcard');
    if (postcardBtn) postcardBtn.addEventListener('click', () => { AUDIO.play('tap'); paintPostcard(); openModal('postcard'); });
    const keep = $('#postcardKeep');
    if (keep) keep.addEventListener('click', () => {
      const got = L.takePostcard(state, postcardWho, Date.now());
      if (!got.ok) {
        AUDIO.play('no');
        toast(got.reason === 'today' ? 'Today’s postcard of this friend is already kept.' : 'That parrot is not on this island yet.');
        return;
      }
      state = got.state;
      save();
      AUDIO.play('gift');
      toast(got.reward ? 'Postcard kept. A plain seed!' : 'Postcard updated.');
      renderAll();
    });
    const gift = $('#btnGift');
    if (gift) gift.addEventListener('click', () => {
      const got = L.claimGift(state, Date.now());
      if (!got.ok) { AUDIO.play('no'); toast(got.reason === 'pouch-full' ? 'Your pouch is full.' : 'The gift already opened today.'); renderGift(); return; }
      state = got.state;
      save();
      AUDIO.play('gift');
      toast(got.kind === 'lucky' ? 'Today’s gift is a lucky seed.' : 'Today’s gift is a plain seed.');
      confetti(18);
      renderAll();
    });
    const rushBtn = $('#btnRush');
    if (rushBtn) rushBtn.addEventListener('click', () => { AUDIO.play('tap'); launchRush(); });
    const grove = $('#viewGrove');
    if (grove) grove.addEventListener('click', e => {
      if (e.target.closest('button, a, .parrot-card, .seed-chip, .coach')) return;
      const puff = document.createElement('span');
      puff.className = 'sky-puff';
      puff.style.left = e.clientX + 'px';
      puff.style.top = e.clientY + 'px';
      document.body.appendChild(puff);
      setTimeout(() => puff.remove(), 700);
    });
    scheduleFloaty();
    setInterval(() => {
      if (Date.now() - lastPoke > 28000) $$('.parrot-card').forEach(c => c.classList.add('sleepy'));
    }, 4000);
    setInterval(() => { try { idleFlight(); } catch (e) { /* a hop can wait */ } }, 15000);
    setInterval(() => {
      if (busy || reduced() || view !== 'grove' || anyModal()) return;
      const cards = $$('.parrot-card').filter(c => !c.classList.contains('away'));
      if (!cards.length || Math.random() > 0.55) return;
      const bubble = cards[Math.floor(Math.random() * cards.length)].querySelector('.bubble');
      if (!bubble || !bubble.hidden) return;
      bubble.textContent = ['yum!', '♡', '♪', 'hi!', '✨'][Math.floor(Math.random() * 5)];
      bubble.hidden = false;
      setTimeout(() => { bubble.hidden = true; }, 1300);
    }, 8000);
    const isle = L.activeIsland(state);
    if (L.isComplete(state) && !(state.seenPrize && state.seenPrize[isle.id])) openTreasure(isle);
    setInterval(() => {
      const next = L.applyGrowth(state, Date.now());
      if (next.ripe !== state.ripe) {
        state = next;
        save();
        renderPalm();
      }
      if (view === 'grove') updateGrowNote();
    }, 1000);
    if (!location.search.includes('nosw=1') && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.PP_GAME = {
      getState: () => state,
      ui: { toast: toast, announce: announce, openModal: openModal, closeModal: closeModal, confetti: confetti },
      isComplete: () => L.isComplete(state),
      showView: showView
    };
    if (new URLSearchParams(location.search).get('debug') === '1') {
      window.PP_GAME.debug = {
        fillSeeds: n => { state.seeds.plain = n; save(); renderAll(); },
        grant: id => { if (!L.byId[id]) return; state.owned[id] = (state.owned[id] || 0) + 1; save(); renderAll(); },
        grantAll: () => { L.TILES.forEach(t => { state.owned[t.id] = Math.max(1, state.owned[t.id] || 0); }); save(); renderAll(); },
        reset: () => { state = L.freshState(Date.now()); state.onboarded = true; state.coach = 4; save(); renderAll(); },
        poke: () => { save(); renderAll(); },
        pose: kind => {
          const palm = document.querySelector('.palm-img');
          const pr = palm.getBoundingClientRect();
          if (kind === 'flight' || kind === 'perch') {
            const card = document.querySelector('.parrot-card[data-parrot="mango"]');
            const flyer = flyerFor(card);
            const fr = card.getBoundingClientRect();
            const start = { x: fr.left + fr.width * 0.5, y: fr.top + fr.height * 0.4 };
            const spot = kind === 'perch'
              ? { x: pr.left + pr.width * 0.62, y: pr.top + pr.height * 0.2 }
              : { x: pr.left + pr.width * 0.5, y: pr.top + pr.height * 0.3 };
            const arc = L.flightArc(start, spot, flyBox());
            const p = L.quadPoint(arc.p0, arc.p1, arc.p2, kind === 'perch' ? 1 : 0.45);
            card.classList.add('away');
            if (kind === 'perch') card.classList.add('perched');
            paintFlyer(flyer, p.x, p.y, 1, performance.now());
          }
          if (kind === 'flock') {
            $$('.parrot-card').forEach((card, i) => {
              const flyer = flyerFor(card);
              card.classList.add('away');
              const a = i * 1.2;
              const radius = 90 + i * 18;
              paintFlyer(flyer, pr.left + pr.width / 2 + Math.cos(a) * radius, pr.top + pr.height * 0.4 + Math.sin(a) * radius * 0.5, 1, performance.now());
            });
          }
          if (kind === 'rush') {
            for (let i = 0; i < 5; i++) {
              const el = document.createElement('button');
              el.type = 'button';
              el.className = 'rush-seed';
              el.innerHTML = ART.seed(i === 4 ? 'lucky' : 'plain');
              el.style.left = (pr.left + 10 + i * 34) + 'px';
              el.style.top = (pr.top + 20) + 'px';
              el.style.transform = 'translate3d(0,' + (36 + i * 26) + 'px,0)';
              document.body.appendChild(el);
            }
          }
        }
      };
    }
    document.dispatchEvent(new CustomEvent('pp:ready'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
