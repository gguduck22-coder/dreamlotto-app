/* ==========================================================================
   드림로또 조합 보관함 — 화면 동작
   모든 기록은 이 브라우저(localStorage)에만 저장되며 서버로 전송되지 않습니다.
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.DL_DATA || { rounds: [] };
  if (!DATA.rounds.length) return;

  var RANK = ['', '1등', '2등', '3등', '4등', '5등'];

  var KEY_LATEST = 'dl2_latest_round';
  var KEY_FAV = 'dl2_fav_';
  var KEY_BOUGHT = 'dl2_bought_';
  var KEY_CUSTOM = 'dl2_custom_';
  var KEY_WIN = 'dl2_win_';

  var store = {
    ok: (function () { try { var k = '__dl2_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { toast('저장 공간이 부족해 기록을 저장하지 못했어요'); return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys: function () {
      var out = [];
      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k) out.push(k); } } catch (e) {}
      return out;
    }
  };

  var S = { round: null, filter: 'all', win: null };

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function fmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ballClass(n) { return n <= 10 ? 'b1' : n <= 20 ? 'b2' : n <= 30 ? 'b3' : n <= 40 ? 'b4' : 'b5'; }
  function sum(arr) { return arr.reduce(function (a, b) { return a + b; }, 0); }
  function keyOf(nums) { return nums.map(String).join('-'); }
  function sortNums(a) { return a.slice().sort(function (x, y) { return x - y; }); }

  function weekdayOf(iso) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return '일월화수목금토'.charAt(d.getUTCDay());
  }
  function dateLabel(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return (+p[1]) + '/' + (+p[2]) + '(' + weekdayOf(iso) + ')';
  }
  function fullDate(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일(' + weekdayOf(iso) + ')';
  }

  var toastTimer = null;
  function toast(msg, ms) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
  }

  function ballHTML(n, opts) {
    opts = opts || {};
    var cls = 'ball ' + ballClass(n) + (opts.sm ? ' sm' : '') + (opts.lg ? ' lg' : '') + (opts.hit ? ' hit' : '') + (opts.bonus ? ' bonus' : '');
    return '<span class="' + cls + '" aria-label="' + n + '">' + n + '</span>';
  }
  function ballsHTML(nums, win) {
    var hits = win && win.numbers ? win.numbers : [];
    return nums.map(function (n) {
      return ballHTML(n, { hit: hits.indexOf(n) >= 0 });
    }).join('');
  }

  /* ---------- round data ---------- */
  function roundBy(n) {
    for (var i = 0; i < DATA.rounds.length; i++) { if (DATA.rounds[i].round === n) return DATA.rounds[i]; }
    return null;
  }
  function latestRound() {
    var saved = parseInt(store.get(KEY_LATEST), 10);
    if (saved && roundBy(saved)) return saved;
    return DATA.rounds[0].round;
  }
  function userWin(n) {
    var raw = store.get(KEY_WIN + n);
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (o && o.numbers && o.numbers.length === 6) {
        return { numbers: sortNums(o.numbers), bonus: (o.bonus || 0), source: o.source || '직접 입력' };
      }
    } catch (e) {}
    return null;
  }
  function currentWin() {
    if (S.win) return S.win;
    var u = userWin(S.round);
    if (u) return u;
    var r = roundBy(S.round);
    return (r && r.winning) || null;
  }

  /* ---------- marks ---------- */
  function isMarked(prefix, round, nums) { return store.get(prefix + round + '_' + keyOf(nums)) === '1'; }
  function toggleMark(prefix, round, nums) {
    var k = prefix + round + '_' + keyOf(nums);
    if (store.get(k) === '1') { store.del(k); return false; }
    store.set(k, '1'); return true;
  }

  /* ---------- custom combos ---------- */
  function getCustom() {
    var out = [];
    store.keys().forEach(function (k) {
      if (k.indexOf(KEY_CUSTOM) === 0 && k.length > KEY_CUSTOM.length) {
        var raw = store.get(k);
        var nums = null, created = 0;
        try { var o = raw ? JSON.parse(raw) : null; if (o && o.numbers) { nums = o.numbers; created = o.createdAt || 0; } } catch (e) {}
        if (!nums) nums = k.slice(KEY_CUSTOM.length).split('-').map(Number);
        if (nums.length === 6 && nums.every(function (x) { return x >= 1 && x <= 45; })) {
          out.push({ key: k, numbers: sortNums(nums), createdAt: created });
        }
      }
    });
    return out.sort(function (a, b) { return a.createdAt - b.createdAt; });
  }
  function addCustom(nums) {
    var k = KEY_CUSTOM + keyOf(nums);
    if (store.get(k)) { toast('이미 담아 둔 조합이에요'); return false; }
    return store.set(k, JSON.stringify({ numbers: sortNums(nums), createdAt: Date.now() }));
  }

  /* ---------- auto picks (내 자동 조합 뽑기) ---------- */
  var KEY_PICKS = 'dl2_picks_';
  var PICK_MAX = 100;

  function randInt(max) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] % max;
    }
    return Math.floor(Math.random() * max);
  }
  function randomCombo() {
    var pool = [], i, j, tmp;
    for (i = 1; i <= 45; i++) pool.push(i);
    for (i = 0; i < 6; i++) {
      j = i + randInt(45 - i);
      tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    return sortNums(pool.slice(0, 6));
  }
  function getPicks(round) {
    var raw = store.get(KEY_PICKS + round);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      if (arr && arr.length) {
        return arr.filter(function (p) {
          return p && p.n && p.n.length === 6 && p.n.every(function (x) { return x >= 1 && x <= 45; });
        });
      }
    } catch (e) {}
    return [];
  }
  function setPicks(round, list) {
    if (!list.length) { store.del(KEY_PICKS + round); return true; }
    return store.set(KEY_PICKS + round, JSON.stringify(list));
  }
  function drawPicks(count) {
    var list = getPicks(S.round);
    if (list.length >= PICK_MAX) { toast('한 회차에 ' + PICK_MAX + '게임까지 저장할 수 있어요'); return; }
    if (list.length + count > PICK_MAX) count = PICK_MAX - list.length;
    var now = Date.now();
    for (var i = 0; i < count; i++) list.push({ n: randomCombo(), t: now + i });
    if (setPicks(S.round, list)) {
      renderPicks();
      toast('제' + S.round + '회 ' + count + '게임을 뽑아 저장했습니다 (총 ' + list.length + '게임)');
      var box = $('#pickList');
      if (box) box.scrollIntoView({ block: 'nearest' });
    }
  }
  function pickRankHTML(g) {
    if (!g) return '';
    if (g.rank) return '<span class="rank-badge">' + RANK[g.rank] + '</span>';
    if (g.hit === 2) return '<span class="rank-badge near">2개 일치</span>';
    return '<span class="rank-badge zero">낙첨</span>';
  }

  /* ---------- grading ---------- */
  function gradeOf(combo, win) {
    if (!win || !win.numbers || win.numbers.length !== 6) return { rank: 0, hit: 0 };
    var hit = 0;
    for (var i = 0; i < combo.length; i++) { if (win.numbers.indexOf(combo[i]) >= 0) hit++; }
    var bonusHit = win.bonus ? combo.indexOf(win.bonus) >= 0 : false;
    var rank = 0;
    if (hit === 6) rank = 1;
    else if (hit === 5 && bonusHit) rank = 2;
    else if (hit === 5) rank = 3;
    else if (hit === 4) rank = 4;
    else if (hit === 3) rank = 5;
    return { rank: rank, hit: hit };
  }

  /* ---------- render: round chips ---------- */
  function renderChips() {
    var box = $('#roundChips');
    if (!box) return;
    box.innerHTML = DATA.rounds.map(function (r) {
      return '<button type="button" class="chip" data-round="' + r.round + '" aria-pressed="' + (r.round === S.round) + '">' +
        '제' + r.round + '회 <span class="cnt">' + dateLabel(r.drawDate) + '</span></button>';
    }).join('');
  }

  /* ---------- render: stats ---------- */
  function renderStats() {
    var r = roundBy(S.round);
    if (!r) return;
    var win = currentWin();
    var combos = r.combos;
    var odds = combos.filter(function (c) {
      var odd = c.filter(function (n) { return n % 2 === 1; }).length;
      return odd === 3;
    }).length;
    var avgSum = Math.round(sum(combos.map(sum)) / combos.length * 10) / 10;
    var hits = 0, best = 0;
    if (win) {
      combos.forEach(function (c) {
        var g = gradeOf(c, win);
        if (g.rank) hits++;
        if (g.hit > best) best = g.hit;
      });
    }
    var el;
    if ((el = $('#statCount'))) el.textContent = combos.length;
    if ((el = $('#statAvgSum'))) el.textContent = avgSum;
    if ((el = $('#statOdd'))) el.textContent = odds;
    if ((el = $('#statHit'))) {
      el.innerHTML = win ? (hits + '<small>건</small>') : '—';
      el.title = win ? '당첨번호와 대조한 5등 이상 적중 조합 수' : '당첨번호를 입력하면 채점됩니다';
    }
    if ((el = $('#statBest'))) el.textContent = win ? best + '개' : '—';
  }

  /* ---------- render: filters ---------- */
  function counts() {
    var r = roundBy(S.round), win = currentWin();
    var c = { all: r.combos.length, fav: 0, bought: 0, hit: 0 };
    r.combos.forEach(function (nums) {
      if (isMarked(KEY_FAV, S.round, nums)) c.fav++;
      if (isMarked(KEY_BOUGHT, S.round, nums)) c.bought++;
      if (win && gradeOf(nums, win).rank) c.hit++;
    });
    return c;
  }
  function renderFilters() {
    var box = $('#listFilters');
    if (!box) return;
    var c = counts();
    var labels = [['all', '전체'], ['fav', '즐겨찾기'], ['bought', '구매함'], ['hit', '적중']];
    box.innerHTML = labels.map(function (p) {
      return '<button type="button" class="chip" data-filter="' + p[0] + '" aria-pressed="' + (S.filter === p[0]) + '">' +
        p[1] + ' <span class="cnt">' + c[p[0]] + '</span></button>';
    }).join('');
  }

  /* ---------- render: combo list ---------- */
  function matchesFilter(nums, win) {
    if (S.filter === 'all') return true;
    if (S.filter === 'fav') return isMarked(KEY_FAV, S.round, nums);
    if (S.filter === 'bought') return isMarked(KEY_BOUGHT, S.round, nums);
    if (S.filter === 'hit') return !!(win && gradeOf(nums, win).rank);
    return true;
  }

  function renderList() {
    var box = $('#comboList');
    if (!box) return;
    var r = roundBy(S.round), win = currentWin();
    if ($('#listTitle')) $('#listTitle').textContent = '제' + S.round + '회 추천 ' + r.combos.length + '조합';
    var rows = r.combos.map(function (nums, i) { return { nums: nums, idx: i + 1 }; })
      .filter(function (row) { return matchesFilter(row.nums, win); });

    if (!rows.length) {
      box.innerHTML = '<div class="empty">' + (S.filter === 'hit'
        ? '이 회차 조합 중 5등 이상 적중 조합이 없습니다. 당첨번호를 입력하거나 다른 회차를 확인해 보세요.'
        : '해당하는 조합이 없습니다.') + '</div>';
    } else {
      box.innerHTML = rows.map(function (row) {
        var nums = row.nums;
        var fav = isMarked(KEY_FAV, S.round, nums);
        var bought = isMarked(KEY_BOUGHT, S.round, nums);
        var g = win ? gradeOf(nums, win) : null;
        var cls = 'combo' + (fav ? ' is-fav' : '') + (g && g.rank ? ' is-win' : '');
        var rankHTML = '';
        if (g) {
          rankHTML = g.rank
            ? '<span class="rank-badge">' + RANK[g.rank] + '</span>'
            : '<span class="rank-badge zero">' + g.hit + '개</span>';
        }
        return '<div class="' + cls + '" data-idx="' + row.idx + '">' +
            '<span class="idx">' + pad2(row.idx) + '</span>' +
            '<span class="balls">' + ballsHTML(nums, win) + '</span>' +
            '<span class="combo-meta">' +
              rankHTML +
              '<span class="sum">합 ' + sum(nums) + '</span>' +
              '<span class="tools">' +
                '<button type="button" class="icon-btn" data-act="fav" data-key="' + keyOf(nums) + '" aria-pressed="' + fav + '" aria-label="' + row.idx + '번 조합 즐겨찾기" title="즐겨찾기">' + (fav ? '★' : '☆') + '</button>' +
                '<button type="button" class="icon-btn" data-act="bought" data-key="' + keyOf(nums) + '" data-bought="' + bought + '" aria-pressed="' + bought + '" aria-label="' + row.idx + '번 조합 구매 체크" title="구매 체크">' + (bought ? '✓' : '☐') + '</button>' +
              '</span>' +
            '</span>' +
          '</div>';
      }).join('');
    }
    renderSummary();
    renderFilters();
    renderStats();
  }

  function renderSummary() {
    var box = $('#rankSummary');
    if (!box) return;
    var r = roundBy(S.round), win = currentWin();
    var tally = [0, 0, 0, 0, 0, 0], zero = 0;
    if (win) {
      r.combos.forEach(function (c) {
        var g = gradeOf(c, win);
        if (g.rank) tally[g.rank]++; else zero++;
      });
    }
    var html = '';
    for (var i = 1; i <= 5; i++) {
      html += '<div class="' + (tally[i] ? 'has' : '') + '"><b>' + tally[i] + '</b><span>' + RANK[i] + '</span></div>';
    }
    box.innerHTML = html + '<p class="small mt-12" id="summaryNote">' + (win
      ? '제' + S.round + '회 50조합 중 5등 이상 <strong>' + (50 - zero) + '건</strong> · 미당첨 ' + zero + '건 (당첨번호 ' + win.numbers.map(function(n){return n;}).join('·') + (win.bonus ? ', 보너스 ' + win.bonus : '') + ')'
      : '당첨번호를 입력하면 조합별 등수와 함께 이 자리에 등수별 집계가 표시됩니다.') + '</p>';
  }

  /* ---------- render: winning numbers panel ---------- */
  function fillWinInputs() {
    var win = currentWin();
    var inputs = $$('#winForm input[data-win]');
    if (!win) { inputs.forEach(function (i) { i.value = ''; }); return; }
    inputs.forEach(function (i) {
      var f = i.getAttribute('data-win');
      i.value = f === 'bonus' ? (win.bonus || '') : String(win.numbers[+f] || '');
    });
    var src = $('#winSource');
    if (src) {
      src.textContent = win.source === '동행복권 공식 발표'
        ? '현재 적용 중인 당첨번호: 동행복권 공식 발표 (제' + S.round + '회)'
        : '현재 적용 중인 당첨번호: 직접 입력값';
    }
  }

  function readWinInputs() {
    var inputs = $$('#winForm input[data-win]');
    var nums = [], bonus = 0, bad = false;
    inputs.forEach(function (i) {
      var v = parseInt(String(i.value).replace(/[^0-9]/g, ''), 10);
      var f = i.getAttribute('data-win');
      if (f === 'bonus') { bonus = v || 0; return; }
      if (!(v >= 1 && v <= 45)) { bad = true; return; }
      if (nums.indexOf(v) >= 0) { bad = true; }
      nums.push(v);
    });
    if (bad || nums.length !== 6) { toast('1~45 사이 번호 6개를 중복 없이 입력해 주세요'); return null; }
    if (bonus && (bonus < 1 || bonus > 45 || nums.indexOf(bonus) >= 0)) { toast('보너스 번호가 올바르지 않습니다'); return null; }
    return { numbers: sortNums(nums), bonus: bonus, source: '직접 입력' };
  }

  /* ---------- render: my combos ---------- */
  function renderMine() {
    var box = $('#myList');
    if (!box) return;
    var list = getCustom();
    var win = currentWin();
    if (!list.length) {
      box.innerHTML = '<div class="empty">아직 저장한 조합이 없습니다. 구매한 로또 용지의 번호를 그대로 적어 두면 이 브라우저에 남습니다.</div>';
      return;
    }
    box.innerHTML = list.map(function (item, i) {
      var g = win ? gradeOf(item.numbers, win) : null;
      var rankHTML = g ? (g.rank ? '<span class="rank-badge">' + RANK[g.rank] + '</span>' : '<span class="rank-badge zero">' + g.hit + '개</span>') : '';
      return '<div class="combo' + (g && g.rank ? ' is-win' : '') + '">' +
          '<span class="idx">' + pad2(i + 1) + '</span>' +
          '<span class="balls">' + ballsHTML(item.numbers, win) + '</span>' +
          '<span class="combo-meta">' + rankHTML +
            '<span class="sum">합 ' + sum(item.numbers) + '</span>' +
            '<span class="tools"><button type="button" class="icon-btn" data-act="del" data-key="' + item.key + '" aria-label="저장한 조합 삭제" title="삭제">✕</button></span>' +
          '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------- render: my auto picks ---------- */
  function syncPickQuick() {
    var inp = $('#pickCount');
    var v = inp ? parseInt(String(inp.value).replace(/[^0-9]/g, ''), 10) : NaN;
    $$('#pickQuick .chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(parseInt(c.getAttribute('data-games'), 10) === v));
    });
  }

  function renderPicks() {
    var box = $('#pickList');
    if (!box) return;
    var list = getPicks(S.round);
    var win = currentWin();
    var el;

    if ((el = $('#pickRoundNote'))) el.textContent = '제' + S.round + '회 · ' + list.length + '게임';

    var hits = 0, best = 0, bestHit = 0;
    if (win) {
      list.forEach(function (item) {
        var g = gradeOf(item.n, win);
        if (g.rank) { hits++; if (!best || g.rank < best) best = g.rank; }
        if (g.hit > bestHit) bestHit = g.hit;
      });
    }
    if ((el = $('#pickCountSaved'))) el.textContent = list.length;
    if ((el = $('#pickHits'))) {
      el.textContent = win ? hits + '건' : '—';
      if (el.parentNode) el.parentNode.className = hits ? 'has' : '';
    }
    if ((el = $('#pickBest'))) {
      el.textContent = !win ? '—' : best ? RANK[best] : bestHit === 2 ? '2개 일치' : '낙첨';
    }

    var wn = $('#pickWinNote');
    if (wn) {
      if (!win) {
        wn.textContent = '위 ‘당첨번호 대조’에 번호를 넣으면 각 게임의 등수(1~5등·2개 일치·낙첨)가 배지로 표시됩니다.';
      } else {
        wn.textContent = '채점 기준: 제' + S.round + '회 당첨번호 ' + win.numbers.join('·') +
          (win.bonus ? ' + 보너스 ' + win.bonus : '') + ' (' + (win.source || '직접 입력') + ')';
      }
    }

    if (!list.length) {
      box.innerHTML = '<div class="empty">아직 뽑은 조합이 없습니다. 위에서 게임 수를 고르고 <strong>자동 조합 뽑기</strong>를 눌러 보세요.</div>';
      syncPickQuick();
      return;
    }

    box.innerHTML = list.map(function (item, i) {
      var g = win ? gradeOf(item.n, win) : null;
      return '<div class="combo' + (g && g.rank ? ' is-win' : '') + '">' +
          '<span class="idx">' + pad2(i + 1) + '</span>' +
          '<span class="balls">' + ballsHTML(item.n, win) + '</span>' +
          '<span class="combo-meta">' + pickRankHTML(g) +
            '<span class="sum">합 ' + sum(item.n) + '</span>' +
            '<span class="tools"><button type="button" class="icon-btn" data-act="delpick" data-idx="' + i + '" aria-label="' + (i + 1) + '번째 뽑은 조합 삭제" title="삭제">✕</button></span>' +
          '</span>' +
        '</div>';
    }).join('');
    syncPickQuick();
  }

  /* ---------- tax ---------- */
  var LIMIT = 50000, BIG = 300000000;
  function taxOf(amount) {
    if (!(amount > 0)) return { rate: 0, tax: 0, net: 0, label: '금액을 입력하세요' };
    if (amount <= LIMIT) return { rate: 0, tax: 0, net: amount, label: '5만 원 이하 — 비과세' };
    if (amount <= BIG) {
      var t = Math.floor(amount * 0.22);
      return { rate: 22, tax: t, net: amount - t, label: '5만 원 초과 ~ 3억 원 이하 — 22% (소득세 20% + 지방소득세 2%)' };
    }
    var t2 = Math.floor(amount * 0.33);
    return { rate: 33, tax: t2, net: amount - t2, label: '3억 원 초과 — 33% (소득세 30% + 지방소득세 3%)' };
  }
  function renderTax() {
    var input = $('#taxAmount');
    if (!input) return;
    var raw = String(input.value).replace(/[^0-9]/g, '');
    var amount = raw ? parseInt(raw, 10) : 0;
    var r = taxOf(amount);
    if ($('#taxRate')) $('#taxRate').textContent = r.rate ? r.rate + '%' : '—';
    if ($('#taxTax')) $('#taxTax').textContent = r.tax ? fmt(r.tax) + '원' : '—';
    if ($('#taxNet')) $('#taxNet').textContent = r.net ? fmt(r.net) + '원' : '—';
    if ($('#taxLabel')) $('#taxLabel').textContent = r.label;
    if (raw && amount) {
      var pretty = fmt(amount);
      if (input.value !== pretty) input.value = pretty;
    }
  }

  /* ---------- copy ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('클립보드에 복사했습니다'); }, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('클립보드에 복사했습니다'); }
      catch (e) { toast('복사가 차단되었습니다. 조합을 직접 선택해 주세요'); }
      document.body.removeChild(ta);
    }
  }

  /* ---------- events ---------- */
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t) return;

      if (t.matches('#roundChips .chip')) {
        var n = parseInt(t.getAttribute('data-round'), 10);
        if (n && n !== S.round) {
          S.round = n; S.filter = 'all'; S.win = null;
          store.set(KEY_LATEST, String(n));
          renderAll();
          toast('제' + n + '회 조합을 불러왔습니다');
        }
        return;
      }

      if (t.matches('#listFilters .chip')) {
        S.filter = t.getAttribute('data-filter');
        renderList();
        return;
      }

      if (t.matches('#comboList .icon-btn')) {
        var key = t.getAttribute('data-key');
        var nums = key.split('-').map(Number);
        if (t.getAttribute('data-act') === 'fav') {
          var on = toggleMark(KEY_FAV, S.round, nums);
          toast(on ? '즐겨찾기에 담았습니다' : '즐겨찾기에서 뺐습니다');
        } else {
          var b = toggleMark(KEY_BOUGHT, S.round, nums);
          toast(b ? '구매한 조합으로 표시했습니다' : '구매 표시를 해제했습니다');
        }
        renderList();
        return;
      }

      if (t.matches('#pickQuick .chip')) {
        var pickInput0 = $('#pickCount');
        if (pickInput0) pickInput0.value = t.getAttribute('data-games');
        syncPickQuick();
        return;
      }

      if (t.id === 'doPick') {
        var countInput = $('#pickCount');
        var wanted = countInput ? parseInt(String(countInput.value).replace(/[^0-9]/g, ''), 10) : NaN;
        if (!(wanted >= 1 && wanted <= 30)) {
          toast('게임 수는 1~30 사이로 정해 주세요');
          if (countInput) countInput.focus();
          return;
        }
        drawPicks(wanted);
        return;
      }

      if (t.matches('#pickList .icon-btn')) {
        var pickIdx = parseInt(t.getAttribute('data-idx'), 10);
        var pickList = getPicks(S.round);
        if (pickList[pickIdx]) {
          pickList.splice(pickIdx, 1);
          setPicks(S.round, pickList);
          renderPicks();
          toast('뽑은 조합 한 게임을 삭제했습니다');
        }
        return;
      }

      if (t.id === 'copyPicks') {
        var copyList = getPicks(S.round), copyWin = currentWin();
        if (!copyList.length) { toast('복사할 조합이 없습니다'); return; }
        var copyBody = copyList.map(function (item, i) {
          var g = copyWin ? gradeOf(item.n, copyWin) : null;
          var tail = '';
          if (g) tail = g.rank ? '  → ' + RANK[g.rank] : g.hit === 2 ? '  → 2개 일치' : '  → 낙첨';
          return pad2(i + 1) + '. ' + item.n.map(function (x) { return x < 10 ? '0' + x : x; }).join(' ') + ' (합 ' + sum(item.n) + ')' + tail;
        }).join('\n');
        var copyRound = roundBy(S.round);
        copyText('드림로또 내 자동 조합 제' + S.round + '회 ' + copyList.length + '게임' +
          (copyRound ? ' (' + fullDate(copyRound.drawDate) + ' 추첨)' : '') +
          '\n\n' + copyBody + '\n\n출처: 드림로또 조합 보관함');
        return;
      }

      if (t.id === 'clearPicks') {
        if (t.getAttribute('data-armed') !== '1') {
          t.setAttribute('data-armed', '1');
          t.textContent = '한 번 더 누르면 모두 삭제';
          setTimeout(function () { t.removeAttribute('data-armed'); t.textContent = '내 조합 모두 삭제'; }, 5000);
          return;
        }
        t.removeAttribute('data-armed');
        t.textContent = '내 조합 모두 삭제';
        setPicks(S.round, []);
        renderPicks();
        toast('뽑은 조합을 모두 지웠습니다');
        return;
      }

      if (t.matches('#myList .icon-btn')) {
        store.del(t.getAttribute('data-key'));
        toast('저장한 조합을 삭제했습니다');
        renderMine();
        return;
      }

      if (t.id === 'copyAll') {
        var r = roundBy(S.round), win = currentWin();
        var body = r.combos.map(function (c, i) {
          var g = win ? gradeOf(c, win) : null;
          var tail = g ? (g.rank ? '  → ' + RANK[g.rank] : '  → ' + g.hit + '개 일치') : '';
          return pad2(i + 1) + '. ' + c.map(function (x) { return x < 10 ? '0' + x : x; }).join(' ') + ' (합 ' + sum(c) + ')' + tail;
        }).join('\n');
        copyText('드림로또 제' + S.round + '회 조합 ' + r.combos.length + '개 (' + fullDate(r.drawDate) + ' 추첨)\n\n' + body + '\n\n출처: 드림로또 조합 보관함');
        return;
      }

      if (t.id === 'loadOfficial') {
        var rr = roundBy(S.round);
        S.win = null;
        store.del(KEY_WIN + S.round);
        fillWinInputs();
        renderList(); renderMine(); renderPicks();
        toast(rr && rr.winning ? '공식 발표 당첨번호를 적용했습니다' : '이 회차의 공식 당첨번호가 없습니다');
        return;
      }

      if (t.id === 'submitWin') {
        var w = readWinInputs();
        if (!w) return;
        S.win = w;
        store.set(KEY_WIN + S.round, JSON.stringify(w));
        renderList(); renderMine(); renderPicks(); fillWinInputs(); renderStats();
        toast('제' + S.round + '회 조합을 채점했습니다');
        var summary = $('#rankSummary');
        if (summary) summary.scrollIntoView({ block: 'nearest' });
        return;
      }

      if (t.id === 'clearWin') {
        store.del(KEY_WIN + S.round);
        S.win = null;
        fillWinInputs(); renderList(); renderMine(); renderPicks(); renderStats();
        toast('입력한 당첨번호를 지웠습니다');
        return;
      }

      if (t.id === 'addCustom') {
        var raw = ($('#customInput') || {}).value || '';
        var parts = raw.split(/[^0-9]+/).filter(function (x) { return x !== ''; }).map(Number);
        if (parts.length !== 6 || parts.some(function (x) { return !(x >= 1 && x <= 45); }) || new Set(parts).size !== 6) {
          toast('1~45 사이 번호 6개를 입력해 주세요 (예: 3, 19, 20, 30, 34, 44)');
          return;
        }
        if (addCustom(parts)) {
          $('#customInput').value = '';
          renderMine();
          toast('내 조합에 저장했습니다');
        }
        return;
      }

      if (t.matches('[data-tax-preset]')) {
        var amt = parseInt(t.getAttribute('data-tax-preset'), 10);
        $('#taxAmount').value = fmt(amt);
        renderTax();
        return;
      }

      if (t.id === 'resetAll') {
        if (t.getAttribute('data-armed') !== '1') {
          t.setAttribute('data-armed', '1');
          t.textContent = '한 번 더 누르면 전체 삭제';
          setTimeout(function () { t.removeAttribute('data-armed'); t.textContent = '내 기록 모두 지우기'; }, 5000);
          return;
        }
        store.keys().forEach(function (k) { if (k.indexOf('dl2_') === 0) store.del(k); });
        S.filter = 'all'; S.win = null;
        renderAll(); fillWinInputs();
        toast('저장된 기록을 모두 지웠습니다');
        return;
      }
    });

    var taxInput = $('#taxAmount');
    if (taxInput) taxInput.addEventListener('input', renderTax);

    var pickInput = $('#pickCount');
    if (pickInput) {
      pickInput.addEventListener('input', syncPickQuick);
      pickInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var b = $('#doPick');
          if (b) b.click();
        }
      });
    }
  }

  function renderAll() {
    renderChips();
    S.win = userWin(S.round);
    renderList();
    renderMine();
    renderPicks();
    fillWinInputs();
    renderStats();
  }

  function boot() {
    S.round = latestRound();
    bind();
    renderAll();
    renderTax();
    var note = $('#storageNote');
    if (note && !store.ok) {
      note.hidden = false;
      note.textContent = '이 브라우저에서 저장소(localStorage)를 사용할 수 없어 즐겨찾기·구매 체크가 유지되지 않습니다. 시크릿 모드라면 일반 창에서 열어 주세요.';
    }
    if ($('#year')) $('#year').textContent = String(new Date().getFullYear());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
