/* ==========================================================================
   ui.js — كل ما يلمس الشاشة
   --------------------------------------------------------------------------
   game.js يقرّر، وهذا الملف يرسم. لا يوجد هنا أي قرار يخص قواعد اللعبة.
   ========================================================================== */

const UI = (function () {

  let layoutCache = null;

  /* ------------------------------------------------------- حجم السداسي */
  /* نحسب الحجم من المساحة المتاحة فعلياً بدل قيمة ثابتة، حتى تعمل اللوحة
     على جوال 360px وعلى شاشة كبيرة بنفس الكود.

     المساحة تُقاس ولا تُخمَّن: الحشوة تُقرأ من التنسيق المطبَّق (تختلف بين
     الجوال والشاشة الكبيرة)، والارتفاع من موضع الحاوية الحقيقي على الصفحة. */
  const GAP = 6;          // الفراغ بين الخلايا — من المواصفة
  const BAND = 10;        // سمك شريط الحافة
  const BAND_GAP = 12;    // المسافة بين الشريط واللوحة
  const FRAME = (BAND + BAND_GAP) * 2;   // ما تستهلكه الأشرطة على كل محور

  /* عرض الخلية المثالي لكل مقاس لوحة — من مواصفة التصميم مباشرة.
     نبدأ منه وننزل فقط إن ضاقت الشاشة، فلا تخرج اللوحة أكبر مما صُمّمت له. */
  const IDEAL_WIDTH = { 4: 106, 5: 94, 6: 82, 7: 72 };
  const MIN_WIDTH = 30;

  function computeHexWidth(rows, cols) {
    const stage = $('boardStage');
    if (!stage) return IDEAL_WIDTH[cols] || 82;

    const cs = getComputedStyle(stage);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);

    const availW = stage.clientWidth - padX - FRAME;

    /* المساحة الرأسية نسألها من الحاوية نفسها لا نحسبها من ارتفاع النافذة.
       الحاوية عنصر مرن (flex: 1) فارتفاعها محسوم قبل أن نرسم اللوحة، وطرح
       الهيدر والتذييل يدوياً كان يخطئ بعشرات البكسلات فيظهر تمرير رأسي
       أثناء اللعب. clientHeight يشمل الحشوة فنطرحها. */
    let availH = stage.clientHeight - padY - FRAME;

    // احتياط لو استُدعيت قبل أن تُحسب أبعاد الحاوية (شاشة مخفية مثلاً)
    if (availH <= 0) {
      availH = window.innerHeight - stage.getBoundingClientRect().top - padY - FRAME;
    }

    // عرض اللوحة = cols×(w+gap) − gap + (w+gap)/2
    const byWidth = (availW + GAP - GAP / 2) / (cols + 0.5) - GAP;
    // ارتفاع اللوحة = ((rows−1)×0.75 + 1) × 1.14 × w
    const byHeight = availH / (((rows - 1) * 0.75 + 1) * 1.14);

    /* على تلفاز أو شاشة كبيرة تكبر الخلية فوق مقاس المواصفة حتى تملأ
       الارتفاع: المواصفة صُمّمت لحاسوب على مكتب، والعائلة تجلس على بعد
       ثلاثة أمتار من التلفاز. نتمدّد بنسبة ارتفاع الشاشة إلى 900. */
    const tv = Math.max(1, Math.min(1.8, window.innerHeight / 900));
    const ideal = (IDEAL_WIDTH[cols] || 82) * tv;
    return Math.max(MIN_WIDTH, Math.floor(Math.min(ideal, byWidth, byHeight)));
  }

  /* ------------------------------------------------------------ اللوحة */

  function renderBoard() {
    const board = $('board');
    clearPathTimers();
    board.innerHTML = '';

    /* نصفّر مقاس اللوحة قبل قياس الحاوية. اللوحة عنصر مرن بمقاس صريح
       بالبكسل، فما دامت تحمل مقاس الرسم السابق تمنع الحاوية من الانكماش
       ونقيس مساحة أكبر من الحقيقية — حلقة تنتهي بتمرير رأسي دائم. */
    board.style.width = '0px';
    board.style.height = '0px';

    const w = computeHexWidth(Game.rows, Game.cols);
    layoutCache = Hive.layout(Game.cells, Game.rows, Game.cols, w, GAP);

    board.style.width  = layoutCache.width + 'px';
    board.style.height = layoutCache.height + 'px';

    layoutCache.cells.forEach(c => {
      /* زر حقيقي لا `div`: يصل إليه المفتاح Tab ويُفتح بـEnter، ويقرؤه
         قارئ الشاشة «حرف ب، متاحة». كانت اللوحة كلها خارج متناول من لا
         يستعمل اللمس أو الفأرة. */
      const hex = el('div', {
        class: 'hex',
        'data-index': c.index,
        role: 'button',
        tabindex: '0',
        style: {
          left:   c.x + 'px',
          top:    c.y + 'px',
          width:  c.w + 'px',
          height: c.h + 'px',
          // مواصفة التصميم: حجم الحرف = عرض الخلية × 0.42
          fontSize: Math.round(c.w * 0.42) + 'px',
        },
      }, escapeHtml(Game.letters[c.index]));

      hex.addEventListener('click', () => selectCell(c.index));
      hex.addEventListener('keydown', e => {
        /* والسؤال مفتوح يبقى التركيز على الخلية خلف النافذة، فالمفتاح هنا
           للنافذة لا للخلية: نتركه يصعد للمستمع العام («مسافة» = اعرض الإجابة).
           كان يُبتلع ويعيد فتح الخلية، فلا تُكشف الإجابة ولا يُحكم أبداً. */
        if (isQuestionOpen()) return;
        if (e.key === 'Enter' || e.key === ' ') {
          /* ⚠️ لا يصعد المفتاح للمستمع العام: النافذة تكون قد فُتحت لحظة
             وصوله، و«مسافة/Enter» هناك تعني «اعرض الإجابة» — ففتح الخلية
             من لوحة المفاتيح كان يكشف إجابتها فوراً. */
          e.preventDefault(); e.stopPropagation();
          selectCell(c.index);
        }
      });
      // ★ الخلية الذهبية: نجمة ونقش، لا لون وحده
      if (Game.golden && Game.golden.includes(c.index)) {
        hex.classList.add('golden');
        hex.appendChild(el('span', { class: 'gold-star', 'aria-hidden': 'true' }, '★'));
      }
      board.appendChild(hex);
      paintCell(c.index);
    });

    drawEdges();
    markStealable();
  }

  /* «سرقة» مفعّلة: خلايا الخصم تومض حتى يُختار منها، والفارغة تخفت */
  function markStealable() {
    const on = Game.stealing && Game.phase === 'playing';
    const foe = otherTeam(Game.turn);
    document.querySelectorAll('.hex').forEach(h => {
      const i = Number(h.dataset.index);
      h.classList.toggle('stealable', on && Game.owners[i] === foe);
      h.classList.toggle('dimmed', on && Game.owners[i] !== foe);
    });
  }

  /** نصّ الخلية لقارئ الشاشة */
  function cellLabel(index) {
    const o = Game.owners[index];
    const state = o === 'A' || o === 'B' ? lam(teamName(o))
      : o === 'blocked' ? 'مقفلة' : 'متاحة';
    const gold = Game.golden && Game.golden.includes(index) && o === null ? '، خلية ذهبية' : '';
    return 'حرف ' + Game.letters[index] + '، ' + state + gold;
  }

  /* أشرطة ملوّنة تحيط اللوحة وتبيّن طرفي كل فريق.
     تُبنى كإخوة للوحة داخل إطار مرن، لا كعناصر مطلقة فوقها: هكذا تتمدّد
     تلقائياً مع اللوحة ولا تحتاج إعادة حساب عند تغيّر المقاس. */
  function drawEdges() {
    const vTeam = Game.axis.A === 'vertical' ? 'A' : 'B';
    const hTeam = otherTeam(vTeam);

    $('edgeTop').style.setProperty('--edge', teamColor(vTeam));
    $('edgeBottom').style.setProperty('--edge', teamColor(vTeam));
    $('edgeStart').style.setProperty('--edge', teamColor(hTeam));
    $('edgeEnd').style.setProperty('--edge', teamColor(hTeam));

    /* الفريق الثاني مخطّط في خلاياه وفي حافتيه — علامة لا تعتمد على اللون.
       بعض الثيمات يتشابه فريقاها عند عمى الألوان (المحيطي، النيون)، وفي
       الليلي تكاد الخلية المأخوذة تشبه الفارغة. */
    ['edgeTop', 'edgeBottom'].forEach(id => $(id).classList.toggle('striped', vTeam === 'B'));
    ['edgeStart', 'edgeEnd'].forEach(id => $(id).classList.toggle('striped', hTeam === 'B'));

    $('boardCol').style.width = layoutCache.width + 'px';
  }

  /** يلوّن خلية واحدة حسب مالكها */
  function paintCell(index) {
    const hex = document.querySelector('.hex[data-index="' + index + '"]');
    if (!hex) return;

    const owner = Game.owners[index];
    hex.classList.remove('owned-a', 'owned-b', 'blocked', 'just-taken');

    if (owner === 'A' || owner === 'B') {
      hex.classList.add(owner === 'A' ? 'owned-a' : 'owned-b');
      hex.style.setProperty('--hex-fill', teamColor(owner));
      hex.classList.add('just-taken');
      setTimeout(() => hex.classList.remove('just-taken'), 450);
    } else if (owner === 'blocked') {
      hex.classList.add('blocked');
      hex.style.removeProperty('--hex-fill');
    } else {
      hex.style.removeProperty('--hex-fill');
    }
    hex.setAttribute('aria-label', cellLabel(index));
  }

  /* مؤقّتات إبراز المسار تُلغى مع كل رسم جديد للوحة. كانت تبقى معلّقة،
     فإن بدأت جولة (أو جاء تراجع) قبل أن تنتهي أضاءت خلايا في اللوحة
     الجديدة لا علاقة لها بأي فوز — وُجدت اللوحة كلها تنبض في منتصف جولة. */
  let pathTimers = [];
  function clearPathTimers() { pathTimers.forEach(clearTimeout); pathTimers = []; }

  function highlightPath(path) {
    clearPathTimers();
    if (!path) return;
    path.forEach((idx, i) => {
      pathTimers.push(setTimeout(() => {
        const hex = document.querySelector('.hex[data-index="' + idx + '"]');
        if (hex) hex.classList.add('win-cell');
      }, i * 110));
    });
  }

  /* ------------------------------------------------------------- الحالة */

  function renderStatus() {
    const cA = teamColor('A'), cB = teamColor('B');

    /* ثلاثة أرقام بثلاث تسميات: الخلايا الآن، والنقاط من الإجابات، والجولات.
       كان رقم الخلايا وحده بلا اسم، فيُقرأ «نتيجة» ويختلط بالجولات. */
    // الرقم كبير والتسمية صغيرة فوقه: «خلايا» و«نقاط»
    const stat = (label, n) => '<small>' + label + '</small>' + n;
    $('scoreA').innerHTML = stat('خلايا', Hive.countCells(Game.owners, 'A'));
    $('scoreB').innerHTML = stat('خلايا', Hive.countCells(Game.owners, 'B'));
    const pts = Game.points || { A: 0, B: 0 };
    $('pointsA').innerHTML = stat('نقاط', pts.A);
    $('pointsB').innerHTML = stat('نقاط', pts.B);
    $('nameA').textContent = SETTINGS.teamA.name;
    $('nameB').textContent = SETTINGS.teamB.name;
    $('winsA').textContent = '🏆 ' + Game.wins.A;
    $('winsB').textContent = '🏆 ' + Game.wins.B;
    $('winsA').setAttribute('aria-label', 'جولات ' + Game.wins.A);
    $('winsB').setAttribute('aria-label', 'جولات ' + Game.wins.B);

    $('teamCardA').style.setProperty('--team-color', cA);
    $('teamCardB').style.setProperty('--team-color', cB);
    $('teamCardA').classList.toggle('is-turn', Game.turn === 'A' && Game.phase === 'playing');
    $('teamCardB').classList.toggle('is-turn', Game.turn === 'B' && Game.phase === 'playing');

    const dirText = t => Game.axis[t] === 'vertical' ? '↕ عمودي' : '↔ أفقي';
    $('dirA').textContent = dirText('A');
    $('dirB').textContent = dirText('B');

    $('roundLabel').textContent = 'الجولة ' + Game.round + ' من ' + SETTINGS.rounds;

    const turnBar = $('turnBar');
    turnBar.textContent = turnText();
    turnBar.style.background = teamColor(Game.turn);
    // تبدّل الدور: الشريط يومض مرة فيلحظه من التفت عن الشاشة
    /* ⚠️ `element.animate` لا إعادة الصنف مع `void offsetWidth`: الأخيرة تجبر
       المتصفح على حساب تخطيط الصفحة كلها في كل حكم، وكانت كلفتها تكبر مع
       طول الجلسة (من 3 إلى 14 مللي ثانية للحكم الواحد في الاختبار). */
    if (lastTurn !== null && lastTurn !== Game.turn && Game.phase === 'playing' && turnBar.animate &&
        !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      turnBar.animate([{ transform: 'scale(.97)', filter: 'brightness(1.35)' }, { transform: 'none', filter: 'none' }],
                      { duration: 500, easing: 'ease' });
    }
    lastTurn = Game.turn;

    renderCardTray();
    markStealable();
    renderLog();

    $('footA').textContent = dirText('A') + ' ' + lam(SETTINGS.teamA.name);
    $('footB').textContent = dirText('B') + ' ' + lam(SETTINGS.teamB.name);
    $('footFree').textContent = Game.owners.filter(o => o === null).length + ' خلية متاحة';
  }

  let lastTurn = null;

  /** نصّ شريط الدور — مع «سرقة» مفعّلة يقول ما المطلوب بالضبط */
  function turnText() {
    const name = teamName(Game.turn);
    if (Game.stealing) return '🎯 ' + name + ': اختاروا خلية للخصم لتسرقوها';
    if (Online.active()) {
      return Net.myTeam() === Game.turn ? 'دوركم — اختر خلية (' + name + ')' : 'دور ' + name + ' — انتظر';
    }
    return 'دور ' + name + ' — اختر خلية';
  }

  /* بطاقات صاحب الدور. «سرقة» وحدها تُستعمل من اللوحة؛ الاثنتان الأخريان
     داخل نافذة السؤال. تظهر كلها هنا حتى يعرف الفريق ما بقي له. */
  function renderCardTray() {
    const tray = $('cardTray');
    if (!tray) return;
    const show = SETTINGS.surprises && Game.phase === 'playing' && Game.cards && Game.cards[Game.turn];
    tray.classList.toggle('hidden', !show);
    if (!show) return;
    const left = Game.cards[Game.turn];
    tray.innerHTML = '';
    tray.appendChild(el('span', { class: 'tray-label', style: { color: teamColor(Game.turn) } },
      escapeHtml('بطاقات ' + teamName(Game.turn) + ':')));
    ['second', 'swap', 'steal'].forEach(k => {
      const info = CARD_INFO[k];
      const n = left[k] || 0;
      if (k === 'steal') {
        const b = el('button', { class: 'btn btn-tool' + (Game.stealing ? ' active' : ''), type: 'button' },
          escapeHtml(Game.stealing ? '✖ ألغِ السرقة' : info.icon + ' ' + info.name + ' ×' + n));
        b.disabled = Game.stealing ? !Online.canPick() : !canUseCard('steal');
        b.onclick = () => Game.stealing ? cancelSteal() : useCard('steal');
        tray.appendChild(b);
      } else {
        tray.appendChild(el('span', { class: 'tray-chip' + (n ? '' : ' used') },
          escapeHtml(info.icon + ' ' + info.name + ' ×' + n)));
      }
    });
  }

  /* تبديل الاتجاهات بين الجولات كان صامتاً، فتظلّ العائلة الجديدة تطارد
     حافتي الجولة الماضية. يُعلن مرة واحدة لكل جولة، ويومض الشريطان. */
  let axisSeen = { round: 0, axisA: null };

  function renderRound() {
    showScreen('screen-game');
    renderBoard();
    renderStatus();
    syncTabs();

    if (Game.round !== axisSeen.round) {
      const changed = axisSeen.axisA && Game.round > 1 && axisSeen.axisA !== Game.axis.A;
      axisSeen = { round: Game.round, axisA: Game.axis.A };
      if (changed) announceSides();
      // عدّ تنازلي لجولة جديدة فعلاً — لا عند استئناف مباراة في منتصف جولتها
      if (Game.phase === 'playing' && !Game.owners.some(o => o !== null)) countdown();
    }
  }

  /* ٣، ٢، ١ فوق اللوحة. لمسة تتخطّاه، ولا يظهر لمن أطفأه أو طلب من جهازه
     تقليل الحركة. لا يوقف شيئاً في المنطق — يغطّي اللوحة لحظات فقط. */
  let cdTimers = [];
  function countdown() {
    skipCountdown();
    if (!SETTINGS.countdown) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('countdown');
    if (!box) return;
    const steps = ['الجولة ' + Game.round, '٣', '٢', '١', 'ابدأوا!'];
    box.classList.remove('hidden');
    steps.forEach((s, i) => {
      cdTimers.push(setTimeout(() => {
        box.textContent = s;
        box.classList.remove('tick'); void box.offsetWidth; box.classList.add('tick');
      }, i * 520));
    });
    cdTimers.push(setTimeout(skipCountdown, steps.length * 520));
  }
  function skipCountdown() {
    cdTimers.forEach(clearTimeout);
    cdTimers = [];
    const box = $('countdown');
    if (box) { box.classList.add('hidden'); box.textContent = ''; }
  }

  function announceSides() {
    const dir = t => Game.axis[t] === 'vertical' ? '↕ من فوق لتحت' : '↔ من اليمين لليسار';
    banner('انتبهوا! تبدّلت الاتجاهات — «' + teamName('A') + '» الآن ' + dir('A'),
           teamColor('A'), 3200);
    ['edgeTop', 'edgeBottom', 'edgeStart', 'edgeEnd'].forEach(id => {
      const e = $(id);
      e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
    });
  }

  /** شريط إعلان قصير فوق اللوحة، ويُقرأ لقارئ الشاشة أيضاً */
  let bannerTimer = null;
  function banner(text, color, ms) {
    const b = $('gameBanner');
    b.textContent = text;
    b.style.setProperty('--banner', color || 'var(--accent)');
    // إعلان ظاهر أصلاً: يتبدّل نصّه ويطول بقاؤه، بلا إعادة حساب للتخطيط —
    // كانت `void offsetWidth` هنا تتضخّم كلفتها مع كل حكم
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), ms || 1500);
    announce(text);
  }

  function announce(text) {
    const live = $('liveRegion');
    if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
  }

  /**
   * من أخذ الخلية ولماذا — للحاضرين حول التلفاز ولمن في الروم. كان الحكم
   * يحدث في ثوانٍ بلا أثر يُرى من بعيد.
   */
  function flashVerdict(index, owner, answering, pts, bonusTurn) {
    const L = Game.letters[index];
    if (owner === 'A' || owner === 'B') {
      const right = owner === answering;
      // أثر الحكم كاملاً: من أخذ الخلية، وكم نقطة، ومن يلعب بعدها
      const extra = (pts ? ' · +' + pts + ' نقطة' : '') + (bonusTurn ? ' · ★ دور إضافي' : '');
      banner((right ? '✔ صح — ' : '✖ خطأ — ') + L + ' ' + lam(teamName(owner)) + extra, teamColor(owner), extra ? 2200 : 0);
    } else if (owner === 'blocked') {
      banner('✖ خطأ — ' + L + ' أُقفلت', 'var(--lock)');
    } else {
      banner('✖ خطأ — ' + L + ' تبقى متاحة', 'var(--muted)');
    }
  }

  /* ------------------------------------------------------------- التراجع */

  let undoTimer = null;
  function offerUndo() {
    const bar = $('undoBar');
    bar.classList.add('show');
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, 7000);
  }
  function hideUndo() {
    clearTimeout(undoTimer);
    const bar = $('undoBar');
    if (bar) bar.classList.remove('show');
  }

  function hideRoundResult() {
    clearTimeout(roundTimer);
    $('roundOverlay').classList.remove('show');
    document.querySelectorAll('.hex.win-cell').forEach(h => h.classList.remove('win-cell'));
  }

  /* يُخفي ما يطفو فوق اللوحة عند مغادرتها، بلا مساس بحالة اللعبة.
     إعلان الجولة نافذة ثابتة الموضع، فكان يبقى راسياً فوق الرئيسية وزرّه
     «الجولة التالية» يقفز باللاعب إلى لوحة لم يطلبها. `goBoard` يعيده. */
  function suspendOverlays() {
    clearTimeout(roundTimer);
    $('roundOverlay').classList.remove('show');
    hideUndo();
  }

  /* ---------------------------------------------------- مثال «كيف نلعب» */

  /* لوحتان صغيرتان بالهندسة نفسها التي تُلعب عليها (`Hive.layout`)، في كل
     واحدة مسار فائز لفريق. لوحتان لا واحدة: مساران كاملان لا يجتمعان على
     لوحة واحدة — وهذا جوهر اللعبة أصلاً. والحروف تُرسم بلا معنى خاص. */
  const DEMO = [
    { team: 'A', text: '↕ من فوق لتحت', path: [[0, 1], [1, 1], [2, 1], [3, 0]], edges: 'v' },
    { team: 'B', text: '↔ من اليمين لليسار', path: [[1, 0], [1, 1], [2, 2], [2, 3]], edges: 'h' },
  ];
  const DEMO_LETTERS = 'بتجدرسعفقكلمنهوي';

  function renderHowtoDemo() {
    const fig = $('howtoDemo');
    if (!fig) return;
    fig.innerHTML = '';
    const rows = 4, cols = 4, w = 30, gap = 3;
    const lay = Hive.layout(Hive.buildBoard(rows, cols), rows, cols, w, gap);

    DEMO.forEach(d => {
      const color = teamColor(d.team);
      const on = new Set(d.path.map(([r, c]) => r * cols + c));
      const board = el('div', { class: 'demo-board demo-' + d.edges, 'aria-hidden': 'true',
        style: { width: lay.width + 'px', height: lay.height + 'px' } });
      board.style.setProperty('--edge', color);   // متغيّر CSS لا يُضبط بـObject.assign
      lay.cells.forEach(c => {
        const mine = on.has(c.index);
        const hex = el('div', {
          class: 'demo-hex' + (mine ? ' mine' : ''),
          style: { left: c.x + 'px', top: c.y + 'px', width: c.w + 'px', height: c.h + 'px' },
        }, DEMO_LETTERS[c.index]);
        if (mine) hex.style.setProperty('--hex-fill', color);
        board.appendChild(hex);
      });
      const cap = el('figcaption', { style: { color: color } },
        escapeHtml(teamName(d.team) + ' ' + d.text));
      const item = el('div', { class: 'demo-item' });
      item.appendChild(board);
      item.appendChild(cap);
      fig.appendChild(item);
    });
  }

  /* ------------------------------------------------- الإبلاغ عن سؤال */

  /* واتساب برسالة فيها الحرف والسؤال والإجابة فقط — لا اسم ولا فريق. */
  function setReportLink(index) {
    const q = Game.questions[index];
    const btn = $('reportQBtn');
    if (!btn) return;
    if (!q) { btn.classList.add('hidden'); return; }
    const text = 'بلاغ عن سؤال في صراع الحروف\n' +
      'الحرف: ' + Game.letters[index] + '\n' +
      'السؤال: ' + q.q + '\n' +
      'الإجابة في اللعبة: ' + q.a + '\n' +
      'الملاحظة: ';
    btn.href = 'https://wa.me/' + SUPPORT_WHATSAPP + '?text=' + encodeURIComponent(text);
  }
  function showReport(show) { const b = $('reportQBtn'); if (b) b.classList.toggle('hidden', !show); }

  /* ------------------------------------------------------- الاحتفال */

  /* مسدسات ملوّنة تتساقط ثانيتين، بلا مكتبة. لا تظهر لمن طلب من جهازه
     تقليل الحركة. والصوت مستقل: كتمه من الإعدادات يكتم صوت الفوز. */
  function celebrate(team) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const old = document.querySelector('.confetti');
    if (old) old.remove();
    const box = el('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colors = team ? [teamColor(team), 'var(--accent)', '#fff'] : [teamColor('A'), teamColor('B'), 'var(--accent)'];
    for (let i = 0; i < 28; i++) {
      box.appendChild(el('i', { style: {
        left: (Math.random() * 100) + '%',
        background: colors[i % colors.length],
        animationDelay: (Math.random() * 0.5) + 's',
        animationDuration: (1.3 + Math.random() * 0.8) + 's',
        transform: 'rotate(' + Math.round(Math.random() * 360) + 'deg)',
      } }));
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 2800);
  }

  function isQuestionOpen() { return $('questionModal').classList.contains('show'); }
  function isScreen(id) { const s = $(id); return !!s && s.classList.contains('active'); }

  /* ------------------------------------------------------ نافذة السؤال */

  function openQuestion(index) {
    const q = Game.questions[index];

    $('qLetter').textContent = Game.letters[index];
    $('qTeam').textContent = teamName(Game.turn);
    $('qTeam').style.color = teamColor(Game.turn);
    $('qText').textContent = q ? q.q : '(لا يوجد سؤال لهذا الحرف)';
    $('qHint').textContent = 'الإجابة تبدأ بحرف « ' + Game.letters[index] + ' »';

    $('qAnswer').textContent = q ? q.a : '—';
    $('qAnswer').classList.add('hidden');
    setReportLink(index);
    showReport(false);
    $('judgeRow').classList.add('hidden');

    // وضع الاختيارات: أربعة أزرار بدل «اعرض الإجابة» وأزرار الحكم
    const choices = SETTINGS.answerMode === 'choices' && q && q.options;
    $('revealBtn').classList.toggle('hidden', !!choices);
    $('qHint').classList.remove('hint-right', 'hint-wrong');
    const row = $('choiceRow');
    row.innerHTML = '';
    row.classList.toggle('hidden', !choices);
    const mine = Online.canPick();
    $('giveUpBtn').classList.toggle('hidden', !(choices && mine));
    $('giveUpBtn').disabled = false;
    if (choices) {
      q.options.forEach((opt, i) => {
        const btn = el('button', { class: 'btn btn-choice', type: 'button' });
        btn.onclick = () => chooseOption(i);
        btn.disabled = !mine;
        btn.appendChild(el('span', { class: 'choice-num' }, String(i + 1)));
        btn.appendChild(document.createTextNode(opt));
        row.appendChild(btn);
      });
      $('qHint').textContent = mine
        ? 'اختاروا الإجابة — ضغطة واحدة فقط'
        : 'بانتظار اختيار ' + teamName(Game.turn) + '…';
    }

    // زر خطف النقطة يسمّي الفريق الآخر ويلبس لونه — «الآخر» وحدها تُربك
    // المقدّم وهو يحكم بسرعة بين فريقين
    const other = otherTeam(Game.turn);
    ['awardOtherBtn', 'awardOtherMcBtn'].forEach(id => {
      $(id).textContent = 'النقطة لـ«' + teamName(other) + '»';
      $(id).style.borderColor = teamColor(other);
    });
    /* في وضع الاختيارات كان الخطف غائباً تماماً: الحكم آلي فلا صف أزرار
       حكم. لكن الفريق الآخر قد يصيح بالإجابة أولاً حول جهاز واحد، فيحتاج
       المقدّم أن يمنحه النقطة. للمقدّم وحده، وقبل أن يُضغط اختيار. */
    $('awardOtherMcBtn').classList.toggle('hidden', !(choices && Online.isJudge()));
    $('awardOtherMcBtn').disabled = false;
    qActions().forEach(b => { b.disabled = false; });

    // الخلية المفتوحة تُميَّز على اللوحة خلف النافذة
    document.querySelectorAll('.hex.selected').forEach(h => h.classList.remove('selected'));
    const hex = document.querySelector('.hex[data-index="' + index + '"]');
    if (hex) hex.classList.add('selected');

    refreshQuestionTools();
    $('questionModal').classList.add('show');
  }

  /* شارات السؤال وأدواته: ذهبية، سرقة، فرصة ثانية، التلميح. تُعاد بعد كل
     تغيّر (بطاقة، تلميح، بثّ) فلا تبقى شارة لا تنطبق. */
  function refreshQuestionTools() {
    const index = Game.activeCell;
    if (index === null) return;
    const q = Game.questions[index];

    const badges = $('qBadges');
    badges.innerHTML = '';
    const badge = (cls, text) => badges.appendChild(el('span', { class: 'q-badge ' + cls }, escapeHtml(text)));
    if (Game.golden.includes(index) && !Game.stolenFrom) {
      badge('gold', Game.hinted ? '★ خلية ذهبية — سقطت مكافأتها بالتلميح' : '★ خلية ذهبية: ٤ نقاط ودور إضافي');
    }
    if (Game.stolenFrom) badge('steal', '🎯 سرقة من «' + teamName(Game.stolenFrom) + '» — الخاطئة تُبقيها له');
    if (Game.armed === 'second') badge('second', '🃏 فرصة ثانية مفعّلة');

    // التلميح: نصّ في «المقدّم يحكم»، وخياران مشطوبان في الاختيارات
    const ht = $('qHintText');
    const textHint = Game.hinted && SETTINGS.answerMode !== 'choices' && q;
    ht.classList.toggle('hidden', !textHint);
    if (textHint) ht.textContent = hintText(q);
    [...$('choiceRow').children].forEach((b, i) => {
      const gone = Game.hiddenOpts.includes(i);
      b.classList.toggle('struck', gone);
      if (gone) b.disabled = true;
    });

    // الأزرار: تظهر حين تكون الإضافة مفعّلة، وتُعطَّل حين لا تنطبق الآن
    const hintOn = SETTINGS.hints && hintAvailable(q);
    const cardsOn = SETTINGS.surprises && Game.cards && Game.cards[Game.turn];
    $('hintBtn').classList.toggle('hidden', !hintOn);
    $('hintBtn').disabled = !canHint();
    $('hintBtn').textContent = Game.hinted ? '💡 استُعمل التلميح' : '💡 تلميح (الإجابة بنقطة)';
    ['second', 'swap'].forEach(k => {
      const b = $(k === 'second' ? 'cardSecondBtn' : 'cardSwapBtn');
      const n = cardsOn ? Game.cards[Game.turn][k] || 0 : 0;
      b.classList.toggle('hidden', !cardsOn);
      b.disabled = !canUseCard(k);
      b.textContent = CARD_INFO[k].icon + ' ' + CARD_INFO[k].name + ' ×' + n;
    });
    $('qTools').classList.toggle('hidden', !(hintOn || cardsOn));
  }

  function showHint() {
    refreshQuestionTools();
    const q = Game.questions[Game.activeCell];
    announce(SETTINGS.answerMode === 'choices' ? 'حُذف خياران خاطئان' : (q ? hintText(q) : ''));
  }

  function qActions() { return document.querySelectorAll('#questionModal .q-actions .btn-text'); }

  function showAnswer() {
    $('qAnswer').classList.remove('hidden');
    $('revealBtn').classList.add('hidden');
    $('judgeRow').classList.remove('hidden');
    showReport(true);
  }

  /** يلوّن الاختيار المضغوط والإجابة الصحيحة، ويقفل الأزرار عند الجميع */
  function showPick() {
    const q = Game.questions[Game.activeCell];
    if (!q || Game.picked === null) return;
    const gaveUp = Game.picked === -1;
    const correct = !gaveUp && q.options[Game.picked] === q.a;

    [...$('choiceRow').children].forEach((btn, i) => {
      btn.disabled = true;
      btn.classList.toggle('is-right', q.options[i] === q.a);
      btn.classList.toggle('is-wrong', i === Game.picked && !correct);
    });
    $('giveUpBtn').disabled = true;
    $('awardOtherMcBtn').disabled = true;   // اختاروا — التسوية جارية
    // و«سؤال آخر» و«أغلق بلا حكم» كذلك — الحارس في game.js، وهذا يقوله للعين
    qActions().forEach(b => { b.disabled = true; });
    $('qHint').textContent = correct ? '✔ إجابة صحيحة!'
      : gaveUp ? 'تخطّيتم — الإجابة: ' + q.a : '✖ إجابة خاطئة — الصحيحة: ' + q.a;
    $('qHint').classList.toggle('hint-right', correct);
    $('qHint').classList.toggle('hint-wrong', !correct);
    showReport(true);
    announce($('qHint').textContent);
  }

  function closeQuestion() {
    $('qHint').classList.remove('hint-right', 'hint-wrong');
    $('questionModal').classList.remove('show');
    document.querySelectorAll('.hex.selected').forEach(h => h.classList.remove('selected'));
  }

  /* الرقم وشريط الوقت معاً. «بلا مؤقت» أو بعد كشف الإجابة: لا هذا ولا ذاك
     — شريط واقف كان سيوحي بوقت لا وجود له. */
  function updateTimer(seconds) {
    const wrap = $('qTimer');
    const bar = $('qTimebar');
    if (seconds === null || !SETTINGS.timer) {
      wrap.classList.add('hidden');
      if (bar) bar.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    $('qTimerText').textContent = seconds;
    wrap.classList.toggle('urgent', seconds <= 5);
    if (bar) {
      bar.classList.remove('hidden');
      bar.classList.toggle('urgent', seconds <= 5);
      $('qTimebarFill').style.width = Math.max(0, Math.min(100, seconds / SETTINGS.timer * 100)) + '%';
    }
  }

  /* ------------------------------------------------------- سجل المباراة */

  const RES_TEXT = {
    right: '✔ صح', wrong: '✖ خطأ', timeout: '⏱ انتهى الوقت', skip: '↷ تخطّوا', other: '⇄ للفريق الآخر',
  };

  /** سطر سجل: من، أي حرف، النتيجة، النقاط — والسؤال وإجابته تحته */
  function logItem(e) {
    if (e.card) {
      const info = CARD_INFO[e.card];
      return el('li', { class: 'log-card' },
        escapeHtml(info.icon + ' ' + teamName(e.t) + ' استعمل «' + info.name + '»'));
    }
    let head = (RES_TEXT[e.res] || e.res) + ' · ' + e.l + ' · ' + teamName(e.t);
    if (e.steal) head += ' · 🎯 سرقة';
    if (e.gold) head += ' · ★';
    if (e.hint) head += ' · 💡';
    if (e.second) head += ' · 🃏 ثم سؤال آخر';
    const li = el('li', { class: 'log-' + (e.res === 'right' || e.res === 'other' ? 'ok' : 'no') });
    li.appendChild(el('div', { class: 'log-top' },
      '<span>' + escapeHtml(head) + '</span>' +
      (e.pts ? '<b style="color:' + teamColor(e.by) + '">+' + e.pts + '</b>' : '')));
    li.appendChild(el('div', { class: 'log-q' }, escapeHtml(e.q) + ' — <b>' + escapeHtml(e.a) + '</b>'));
    return li;
  }

  function fillLog(list, entries) {
    list.innerHTML = '';
    if (!entries.length) { list.appendChild(el('li', { class: 'log-empty' }, 'لا شيء بعد')); return; }
    entries.forEach(e => list.appendChild(logItem(e)));
  }

  function renderLog() {
    const list = $('logList');
    if (!list || !$('logDrawer').classList.contains('open')) return;
    fillLog(list, (Game.log || []).slice().reverse());
  }

  /* ------------------------------------------------------- التدريب الفردي */

  /** يرسم سؤال التدريب الحالي وحالته: الاختيارات، والنتيجة، والعدّاد */
  function renderPractice() {
    const s = Practice.state;
    const q = s.q;
    $('pScore').textContent = s.total
      ? 'صح ' + s.right + ' من ' + s.total + (s.streak > 1 ? ' · متتالية ' + s.streak : '') +
        (s.best > 1 ? ' · أفضل ' + s.best : '')
      : 'ابدأ — لا وقت ولا خصم';
    const row = $('pChoices');
    row.innerHTML = '';
    const fb = $('pFeedback');
    fb.classList.remove('hint-right', 'hint-wrong');
    if (!q) {
      $('pLetter').textContent = '؟';
      $('pText').textContent = 'لا أسئلة بهذه الفئة وهذا المستوى — جرّب اختياراً آخر.';
      fb.textContent = '';
      $('pNext').disabled = true;
      return;
    }
    $('pNext').disabled = false;
    $('pLetter').textContent = q.letter;
    $('pText').textContent = q.q;
    q.options.forEach((opt, i) => {
      const b = el('button', { class: 'btn btn-choice', type: 'button' });
      b.appendChild(el('span', { class: 'choice-num' }, String(i + 1)));
      b.appendChild(document.createTextNode(opt));
      if (s.picked !== null) {
        b.disabled = true;
        b.classList.toggle('is-right', opt === q.a);
        b.classList.toggle('is-wrong', i === s.picked && opt !== q.a);
      }
      b.onclick = () => practicePick(i);
      row.appendChild(b);
    });
    if (s.picked === null) {
      fb.textContent = 'الإجابة تبدأ بحرف « ' + q.letter + ' » — اختر واحدة';
    } else {
      const right = q.options[s.picked] === q.a;
      fb.textContent = right ? '✔ إجابة صحيحة!' : '✖ خطأ — الصحيحة: ' + q.a;
      fb.classList.add(right ? 'hint-right' : 'hint-wrong');
      announce(fb.textContent);
    }
  }

  function toggleLog(force) {
    const d = $('logDrawer');
    const open = force === undefined ? !d.classList.contains('open') : force;
    d.classList.toggle('open', open);
    d.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) renderLog();
  }

  /* ------------------------------------------------------- نهاية الجولة */

  let roundTimer = null;

  function showRoundResult() {
    highlightPath(Game.winPath);

    const isLast = Game.round >= SETTINGS.rounds ||
      Game.wins.A > SETTINGS.rounds / 2 || Game.wins.B > SETTINGS.rounds / 2;

    clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      const w = Game.winner;
      $('roundTitle').textContent = w
        ? 'فاز ' + teamName(w) + ' بالجولة ' + Game.round
        : 'الجولة ' + Game.round + ' انتهت بالتعادل';
      $('roundTitle').style.color = w ? teamColor(w) : 'var(--head)';
      $('roundIcon').textContent = w ? '🎉' : '🤝';

      /* لماذا انتهت؟ مع «تُقفل الخلية» قد تنتهي بلا مسار — يجب أن يُقال
         ذلك صراحةً، وإلا بدا الفوز اعتباطياً. */
      const a = Hive.countCells(Game.owners, 'A'), b = Hive.countCells(Game.owners, 'B');
      let reason = '';
      if (Game.roundReason === 'count') reason = 'لا أحد يستطيع الوصل — حُسمت بعدد الخلايا (' + Math.max(a, b) + ' مقابل ' + Math.min(a, b) + ')';
      else if (Game.roundReason === 'draw') reason = 'لا أحد يستطيع الوصل، وتساوت الخلايا (' + a + ' لكلٍّ)';
      $('roundReason').textContent = reason;
      $('roundReason').classList.toggle('hidden', !reason);

      // تنبيه الجولة القادمة: الاتجاهان سيتبدّلان
      const swapNext = !isLast && SETTINGS.swapSides;
      $('roundNextSides').classList.toggle('hidden', !swapNext);
      if (swapNext) $('roundNextSides').textContent = 'في الجولة القادمة تتبدّل الاتجاهات ↕↔';

      $('roundScore').textContent =
        SETTINGS.teamA.name + ' ' + Game.wins.A + '  —  ' + Game.wins.B + ' ' + SETTINGS.teamB.name;
      $('roundScore').setAttribute('aria-label', 'الجولات: ' + $('roundScore').textContent);

      // أسئلة الجولة ونقاطها — منفصلة عن الجولات أعلاه
      const items = roundLog(Game.round);
      $('roundSummaryHead').textContent = 'أسئلة الجولة (' + items.length + ') · نقاط الجولة: ' +
        SETTINGS.teamA.name + ' ' + roundPoints(Game.round, 'A') + ' — ' +
        roundPoints(Game.round, 'B') + ' ' + SETTINGS.teamB.name;
      fillLog($('roundSummaryList'), items);
      $('roundSummary').open = false;
      $('roundNextBtn').textContent = isLast ? 'النتيجة النهائية' : 'الجولة التالية';

      /* ⚠️ زر التقدّم للمقدّم وحده. `nextRound` محروسة أصلاً، لكن الزر
         يُغلق الإعلان **قبل** أن تُنادى — فكان الضيف يضغط فيختفي الإعلان
         عنده وتبقى المباراة واقفة، ويظنّها معطّلة. */
      const judge = Online.isJudge();
      $('roundNextBtn').classList.toggle('hidden', !judge);
      $('roundWait').classList.toggle('hidden', judge);

      /* شريط التراجع العائم يرسو في نفس الموضع أسفل الشاشة فيغطّي زر
         «الجولة التالية». فيُخفى، ويظهر التراجع داخل الإعلان نفسه. */
      hideUndo();
      $('roundUndoBtn').classList.toggle('hidden', !canUndo());

      /* الإعلان يرسو أسفل الشاشة بلا تعتيم: كان يغطّي اللوحة فلا يرى
         أحد مسار الفوز الذي صنعه لتوّه. */
      $('roundOverlay').classList.add('show', 'docked');
      if (w) celebrate(w);
      announce($('roundTitle').textContent);
    }, (Game.winPath ? Game.winPath.length * 110 : 0) + 900);
  }

  function showMatchResult() {
    $('roundOverlay').classList.remove('show');
    hideUndo();   // شريط «تراجع» يخصّ اللوحة، لا شاشة النهاية
    showScreen('screen-end');
    syncTabs();

    // «مباراة جديدة» و«الإعدادات» للمقدّم وحده — غيره لا يملك بدء شيء
    const judge = Online.isJudge();
    document.querySelectorAll('#screen-end .nav .btn').forEach(b => {
      const home = /الرئيسية/.test(b.textContent);
      b.classList.toggle('hidden', !judge && !home);
    });

    const a = Game.wins.A, b = Game.wins.B;
    const w = a === b ? null : (a > b ? 'A' : 'B');

    $('endIcon').textContent = w ? '🏆' : '🤝';
    $('endTitle').textContent = w ? teamName(w) + ' بطل المباراة!' : 'تعادل!';
    $('endTitle').style.color = w ? teamColor(w) : 'var(--accent)';
    $('endScore').innerHTML =
      '<span style="color:' + teamColor('A') + '">' + escapeHtml(SETTINGS.teamA.name) + ' ' + a + '</span>' +
      '<span class="end-dash">—</span>' +
      '<span style="color:' + teamColor('B') + '">' + b + ' ' + escapeHtml(SETTINGS.teamB.name) + '</span>';

    const pts = Game.points || { A: 0, B: 0 };
    $('endPoints').textContent = 'نقاط الإجابات: ' + SETTINGS.teamA.name + ' ' + pts.A + ' — ' + pts.B + ' ' + SETTINGS.teamB.name;
    fillLog($('endLogList'), (Game.log || []).slice());
    $('endNote').classList.toggle('hidden', !judge);

    celebrate(w);
    Sound.win();
  }

  /* ------------------------------------------------------------ الأونلاين */

  /* يعكس دورك على الشاشة: من يختار، ومن يحكم، ومن يشاهد.
     ⚠️ العرض فقط — المنع الحقيقي في `selectCell` و`resolveAnswer`. لو
     اكتُفي بإخفاء الأزرار لأمكن استدعاء الدوال من الكونسول. */
  function applyRole() {
    const online = Online.active();
    const judge = Online.isJudge();
    const canPick = Online.canPick();

    document.body.classList.toggle('is-online', online);
    document.body.classList.toggle('is-viewer', online && !canPick);
    // الضيف لا يرى «إنهاء» — كان أي ضيف يستطيع إنهاء المباراة على الجميع
    document.body.classList.toggle('is-guest', online && !judge);
    $('questionModal').classList.toggle('role-viewer', online && !judge);

    if (online && Game.phase === 'playing') {
      const bar = $('turnBar');
      bar.textContent = turnText();
      bar.style.background = teamColor(Game.turn);
      renderCardTray();
      if (isQuestionOpen()) refreshQuestionTools();
    }
  }

  /* شريط صغير دائم يقول: أنت في روم كذا، وأنت في فريق كذا */
  function renderRoomBar() {
    const bar = $('roomBar');
    if (!bar) return;

    if (!Online.active()) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');

    const team = Net.myTeam();
    $('roomBarCode').textContent = Net.room().code;
    $('roomBarRole').textContent =
      (Net.isHost() ? 'المقدّم · ' : '') +
      (team ? teamName(team) : 'مشاهد');
    $('roomBarRole').style.color = team ? teamColor(team) : 'var(--muted)';

    // حالة الاتصال: نقطة خضراء، أو تنبيه صريح عند الانقطاع
    const ok = Net.linked();
    $('roomBarNet').textContent = ok ? '● متصل' : '● انقطع — نعيد المحاولة';
    $('roomBarNet').classList.toggle('is-down', !ok);
  }

  function renderLobby() {
    const room = Net.room();
    if (!room) return;

    $('roomCode').textContent = room.code;
    $('lobbyCount').textContent = room.players.length;

    const host = Net.isHost();
    $('lobbyHostBox').classList.toggle('hidden', !host);
    $('lobbyGuestBox').classList.toggle('hidden', host);

    ['A', 'B'].forEach(t => {
      const box = $('teamList' + t);
      box.innerHTML = '';
      $('teamTitle' + t).textContent = teamName(t);
      $('teamTitle' + t).style.color = teamColor(t);

      const members = room.players.filter(p => p.team === t);
      if (!members.length) {
        box.appendChild(el('div', { class: 'lobby-empty' }, 'لا أحد بعد'));
      }

      members.forEach(p => {
        const row = el('div', { class: 'lobby-player' + (p.seat === Net.seat() ? ' is-me' : '') });
        row.appendChild(el('span', { class: 'lp-dot' + (p.online ? ' on' : '') }));
        row.appendChild(el('span', { class: 'lp-name' },
          escapeHtml(p.name) + (p.seat === 0 ? ' <b>· المقدّم</b>' : '') +
          (p.seat === Net.seat() ? ' <i>(أنت)</i>' : '')));

        // المضيف وحده ينقل اللاعبين — والزر لا يظهر لغيره أصلاً
        if (host) {
          // ⚠️ `el` يكتب innerHTML، واسم الفريق نصّ يكتبه لاعب
          const move = el('button', { class: 'btn btn-ghost btn-tiny' },
            escapeHtml(t === 'A' ? '→ ' + teamName('B') : '← ' + teamName('A')));
          move.onclick = () => movePlayer(p.seat, t === 'A' ? 'B' : 'A');
          row.appendChild(move);
        }
        box.appendChild(row);
      });
    });

    const ready = room.players.filter(p => p.team === 'A').length > 0 &&
                  room.players.filter(p => p.team === 'B').length > 0;
    if (host) {
      $('lobbyStartBtn').disabled = !ready;
      $('lobbyHint').textContent = ready
        ? 'الفريقان جاهزان — تقدر تبدأ'
        : 'كل فريق يحتاج لاعباً واحداً على الأقل';
      renderLobbyMode();
    }
  }

  /* طريقة الإجابة يختارها المقدّم من الردهة: الاختيارات لمن لا يسمع بعضهم،
     و«المقدّم يحكم» لمن على مكالمة. لم يكن لها مكان إلا شاشة الإعدادات
     المحلية، والأونلاين يتجاوزها. */
  function renderLobbyMode() {
    const wrap = $('lobbyModeChoices');
    if (!wrap) return;
    wrap.innerHTML = '';
    [['choices', 'اختيارات — بلا مكالمة'], ['host', 'المقدّم يحكم — على مكالمة']].forEach(([v, label]) => {
      const b = el('button', { class: 'choice' + (SETTINGS.answerMode === v ? ' selected' : ''), type: 'button' },
        escapeHtml(label));
      // saveSettings أونلاين لا يحفظ إلا الشخصي، ويبثّ للضيوف وهم في الردهة
      b.onclick = () => { SETTINGS.answerMode = v; Sound.select(); saveSettings(); renderLobbyMode(); };
      wrap.appendChild(b);
    });
  }

  /* ---------------------------------------------------------- استجابة */

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (Game.phase !== 'playing' && Game.phase !== 'round-over') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderBoard();
      if (Game.winPath) highlightPath(Game.winPath);
    }, 150);
  });

  return {
    renderBoard, renderStatus, renderRound, paintCell, highlightPath,
    openQuestion, showAnswer, showPick, closeQuestion, updateTimer,
    showRoundResult, hideRoundResult, suspendOverlays, showMatchResult,
    renderHowtoDemo, celebrate,
    refreshQuestionTools, showHint, toggleLog, skipCountdown, renderPractice,
    applyRole, renderLobby, renderRoomBar,
    flashVerdict, offerUndo, hideUndo, banner,
    isQuestionOpen, isScreen,
  };
})();
