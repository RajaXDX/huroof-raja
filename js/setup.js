/* ==========================================================================
   setup.js — شاشة الإعدادات والتنقّل والإقلاع
   ========================================================================== */

/* -------------------------------------------- قفل الإعدادات عن الضيف */

/* أونلاين، إعدادات المباراة بيد المقدّم. الضيف يصل لشاشة الإعدادات من
   التبويب، وكان يغيّر فيها المؤقّت والأسماء والحجم كأنها له — فتُطبَّق على
   جهازه وحده (ويُحسب منها وقت السؤال الذي يفتحه). الثيم والصوت يبقيان له. */
function matchSettingsLocked() {
  if (!(Online.active() && !Online.isJudge())) return false;
  uiToast('إعدادات المباراة بيد المقدّم — لك الثيم والصوت فقط');
  return true;
}

/* ------------------------------------------------------- بطاقات الثيم */

function renderThemeGrid() {
  const wrap = $('themeGrid');
  wrap.innerHTML = '';

  Object.keys(THEMES).forEach(key => {
    const t = THEMES[key];
    const btn = el('button', {
      class: 'theme-btn' + (key === SETTINGS.palette ? ' selected' : ''),
      type: 'button',
      style: {
        background: `linear-gradient(160deg, ${t.bg[0]}, ${t.bg[2]})`,
        borderColor: key === SETTINGS.palette ? t.accent : 'rgba(255,255,255,.08)',
      },
    }, `
      <div class="theme-name" style="color:${t.head}">${escapeHtml(t.label)}</div>
      <div class="theme-dots">
        <span class="theme-dot" style="background:${t.accent}"></span>
        <span class="theme-dot" style="background:${t.teams[0]}"></span>
        <span class="theme-dot" style="background:${t.teams[1]}"></span>
      </div>`);

    btn.onclick = () => {
      SETTINGS.palette = key;
      // تبديل الثيم يصفّر ألوان الفريقين إلى افتراضياته — وإلا بقي لون
      // مختار من ثيم سابق لا ينسجم مع اللوحة الجديدة.
      // ⚠️ إلا عند الضيف أونلاين: ألوان الفريقين من المضيف لا منه
      if (!(Online.active() && !Online.isJudge())) {
        SETTINGS.teamA.color = null;
        SETTINGS.teamB.color = null;
      }
      applyTheme(key);
      Sound.select();
      saveSettings();
      renderSetup();
    };

    wrap.appendChild(btn);
  });
}

/* ------------------------------------------------------- ألوان الفرق */

function renderColorPickers() {
  ['A', 'B'].forEach(team => {
    const wrap = $('colors' + team);
    wrap.innerHTML = '';

    const mine = teamColor(team);
    const other = teamColor(otherTeam(team));

    colorSwatches().forEach(value => {
      const dot = el('button', {
        class: 'color-dot' + (value === mine ? ' selected' : ''),
        type: 'button',
        title: value,
        'aria-label': 'لون ' + value,
        style: { background: value },
      });

      dot.onclick = () => {
        if (matchSettingsLocked()) return;
        // لونان متطابقان يجعلان اللوحة غير مقروءة. نمنعه هنا بدل أن
        // يكتشف اللاعبون المشكلة في منتصف الجولة.
        if (value === other) {
          uiToast('اللون مستخدم من الفريق الآخر — اختر غيره');
          return;
        }
        (team === 'A' ? SETTINGS.teamA : SETTINGS.teamB).color = value;
        Sound.select();
        saveSettings();
        renderSetup();
      };

      wrap.appendChild(dot);
    });

    // حدّ الحقل ونقطته يتبعان لون الفريق
    const field = $('nameInput' + team);
    field.style.borderColor = mine;
    field.querySelector('.dot').style.background = mine;
  });
}

/* ------------------------------------------------------ أزرار الخيارات */

function renderChoiceGroup(containerId, options, currentValue, onPick, plain) {
  const wrap = $(containerId);
  wrap.innerHTML = '';

  options.forEach(opt => {
    const btn = el('button', {
      class: 'choice' + (opt.value === currentValue ? ' selected' : ''),
      type: 'button',
    }, escapeHtml(opt.label));

    btn.onclick = () => {
      // `plain`: مجموعة خارج إعدادات المباراة (التدريب) — تُرسم وحدها
      if (plain) {
        Sound.select();
        onPick(opt.value);
        wrap.querySelectorAll('.choice').forEach(x => x.classList.toggle('selected', x === btn));
        return;
      }
      if (matchSettingsLocked()) return;
      Sound.select();
      onPick(opt.value);
      saveSettings();
      renderSetup();
    };
    wrap.appendChild(btn);
  });
}

function renderSetup() {
  $('inputNameA').value = SETTINGS.teamA.name;
  $('inputNameB').value = SETTINGS.teamB.name;
  const locked = Online.active() && !Online.isJudge();
  $('inputNameA').disabled = locked;
  $('inputNameB').disabled = locked;

  renderThemeGrid();
  renderColorPickers();

  renderChoiceGroup('sizeChoices', [
    { label: '٤×٤ صغيرة', value: 4 },
    { label: '٥×٥ متوسطة', value: 5 },
    { label: '٦×٦ كبيرة', value: 6 },
    { label: '٧×٧ ضخمة', value: 7 },
  ], SETTINGS.size, v => { SETTINGS.size = v; });

  renderChoiceGroup('roundChoices', [
    { label: 'جولة واحدة', value: 1 },
    { label: '٣ جولات', value: 3 },
    { label: '٥ جولات', value: 5 },
    { label: '٧ جولات', value: 7 },
  ], SETTINGS.rounds, v => { SETTINGS.rounds = v; });

  renderChoiceGroup('timerChoices', [
    { label: 'بلا مؤقت', value: 0 },
    { label: '١٥ ثانية', value: 15 },
    { label: '٣٠ ثانية', value: 30 },
    { label: '٤٥ ثانية', value: 45 },
  ], SETTINGS.timer, v => { SETTINGS.timer = v; });

  renderChoiceGroup('answerModeChoices', [
    { label: 'المقدّم يحكم', value: 'host' },
    { label: 'اختيارات', value: 'choices' },
  ], SETTINGS.answerMode, v => { SETTINGS.answerMode = v; });

  // مستوى كل فريق — الأطفال «سهل» والكبار «صعب» في نفس المباراة
  const LEVELS = [
    { label: 'سهل', value: 'easy' },
    { label: 'متوسط', value: 'medium' },
    { label: 'صعب', value: 'hard' },
    { label: 'مختلط', value: 'mixed' },
  ];
  renderChoiceGroup('levelChoicesA', LEVELS, SETTINGS.levelA, v => { SETTINGS.levelA = v; });
  renderChoiceGroup('levelChoicesB', LEVELS, SETTINGS.levelB, v => { SETTINGS.levelB = v; });

  renderChoiceGroup('wrongChoices', [
    { label: 'للفريق الآخر', value: 'opponent' },
    { label: 'تُقفل الخلية', value: 'block' },
    { label: 'تبقى متاحة', value: 'free' },
  ], SETTINGS.wrongRule, v => { SETTINGS.wrongRule = v; });

  $('swapToggle').classList.toggle('on', SETTINGS.swapSides);
  $('soundToggle').classList.toggle('on', SETTINGS.sound);
  $('surprisesToggle').classList.toggle('on', !!SETTINGS.surprises);
  $('hintsToggle').classList.toggle('on', !!SETTINGS.hints);
  $('countdownToggle').classList.toggle('on', SETTINGS.countdown !== false);

  renderCatChoices();

  // شدّة الصوت: لا معنى لها والصوت مكتوم
  $('volumeRow').classList.toggle('hidden', !SETTINGS.sound);
  renderChoiceGroup('volumeChoices', [
    { label: 'منخفض', value: 'low' },
    { label: 'متوسط', value: 'mid' },
    { label: 'مرتفع', value: 'high' },
  ], SETTINGS.volume || 'mid', v => { SETTINGS.volume = v; Sound.setVolume(v); });

  updateSetupPreview();
}

/* معاينة مصغّرة تُظهر أثر الحجم واللون قبل البدء */
function updateSetupPreview() {
  const box = $('setupPreview');
  const n = SETTINGS.size;
  const cells = Hive.buildBoard(n, n);
  const lay = Hive.layout(cells, n, n, 30, 4);

  box.innerHTML = '';
  box.style.width = lay.width + 'px';
  box.style.height = lay.height + 'px';

  const t = theme();
  lay.cells.forEach(c => {
    // تلوين توضيحي: الصفان العلوي والسفلي للعمودي، والعمودان للأفقي
    let fill = t.cell;
    if (c.row === 0 || c.row === n - 1) fill = teamColor('A');
    else if (c.col === 0 || c.col === n - 1) fill = teamColor('B');

    box.appendChild(el('div', {
      class: 'mini-hex',
      style: {
        left: c.x + 'px', top: c.y + 'px',
        width: c.w + 'px', height: c.h + 'px',
        background: fill,
      },
    }));
  });

  $('previewNote').textContent = `${n}×${n} — ${n * n} خلية`;
}

/* ------------------------------------------------------------ التبديلات */

function toggleSwapSides() {
  if (matchSettingsLocked()) return;
  SETTINGS.swapSides = !SETTINGS.swapSides;
  Sound.select();
  saveSettings();
  renderSetup();
}

/* فئات الأسئلة: اختيار متعدد. «كل الفئات» يمسح الاختيار، والضغط على فئة
   يضيفها أو يزيلها. لا تُعرض إلا الفئات التي لها أسئلة في البنك فعلاً. */
function renderCatChoices() {
  const box = $('catChoices');
  if (!box) return;
  box.innerHTML = '';
  const counts = catCounts();
  const chosen = SETTINGS.cats || [];
  const add = (label, on, onClick) => {
    const b = el('button', { class: 'choice' + (on ? ' selected' : ''), type: 'button',
                             'aria-pressed': on ? 'true' : 'false' }, escapeHtml(label));
    b.onclick = () => {
      if (matchSettingsLocked()) return;
      Sound.select();
      onClick();
      saveSettings();
      renderCatChoices();
    };
    box.appendChild(b);
  };
  add('كل الفئات', !chosen.length, () => { SETTINGS.cats = []; });
  Object.keys(CATEGORIES).filter(k => counts[k]).forEach(k => {
    const on = chosen.includes(k);
    add(CATEGORIES[k] + ' · ' + counts[k], on, () => {
      SETTINGS.cats = on ? chosen.filter(c => c !== k) : chosen.concat(k);
    });
  });
}

/** مفاتيح تشغيل/إطفاء للإضافات — شأن المباراة، فتُقفل عن الضيف أونلاين */
function toggleSetting(key) {
  // العدّ التنازلي شأن الجهاز وحده (يُعرض عنده فقط)، فلا يُقفل
  if (key !== 'countdown' && matchSettingsLocked()) return;
  SETTINGS[key] = key === 'countdown' ? SETTINGS[key] === false : !SETTINGS[key];
  Sound.select();
  saveSettings();
  renderSetup();
}

function toggleSound() {
  SETTINGS.sound = !SETTINGS.sound;
  Sound.setEnabled(SETTINGS.sound);
  if (SETTINGS.sound) Sound.select();
  saveSettings();
  renderSetup();
}

/* ------------------------------------------------------------- التنقّل */

/* شريط التراجع وإعلان الجولة يخصّان اللوحة: ظهرا فوق الرئيسية بعد
   مغادرتها، والضغط عليهما هناك يقفز باللاعب إلى لوحة لم يطلبها. كل خروج
   من اللوحة يُخفيهما، و`goBoard` يعيد إعلان الجولة. */
function goHome()  { Sound.click(); UI.suspendOverlays(); showScreen('screen-home'); syncTabs(); refreshResumeBox(); refreshLocalResume(); }
function goHowTo() { Sound.click(); UI.suspendOverlays(); showScreen('screen-howto'); UI.renderHowtoDemo(); syncTabs(); }

function goSetup() {
  Sound.click();
  $('quickNote').classList.add('hidden');
  UI.suspendOverlays();
  showScreen('screen-setup');
  renderSetup();
  syncTabs();
}

/* «رجوع» من الإعدادات. أونلاين يرجع للروم: المضيف يفتح الإعدادات من
   الردهة، وكان «رجوع» يرميه في الرئيسية ولا طريق منها للردهة. */
function setupBack() {
  if (Online.active()) { goOnline(); return; }
  goHome();
}

/* ------------------------------------------------------ الجولة السريعة */

/* إعداد جاهز: لوحة ٤×٤ وجولة واحدة، ثم شاشة الإعدادات نفسها ليعدّل من
   شاء قبل البدء. ما كان قبلها يُحفظ، و«رجّع إعداداتي» يعيده. */
let quickBefore = null;

function quickRound() {
  if (Online.active()) { uiToast('الجولة السريعة على جهاز واحد — اخرج من الروم أولاً'); return; }
  if (!quickBefore) quickBefore = { size: SETTINGS.size, rounds: SETTINGS.rounds };
  SETTINGS.size = 4;
  SETTINGS.rounds = 1;
  saveSettings();
  goSetup();
  $('quickNote').classList.remove('hidden');
}

function undoQuickRound() {
  if (quickBefore) {
    SETTINGS.size = quickBefore.size;
    SETTINGS.rounds = quickBefore.rounds;
    quickBefore = null;
    saveSettings();
  }
  $('quickNote').classList.add('hidden');
  renderSetup();
}

/* ------------------------------------------------------ التدريب الفردي */

function goPractice() {
  Sound.click();
  UI.suspendOverlays();
  showScreen('screen-practice');
  syncTabs();
  renderPracticeFilters();
  if (!Practice.state.q || Practice.state.picked !== null) Practice.next();
  UI.renderPractice();
}

function renderPracticeFilters() {
  const counts = catCounts();
  const cats = [{ label: 'كل الفئات', value: 'all' }].concat(
    Object.keys(CATEGORIES).filter(k => counts[k]).map(k => ({ label: CATEGORIES[k], value: k })));
  renderChoiceGroup('practiceCats', cats, Practice.state.cat, v => {
    Practice.setFilter(v, undefined); Practice.next(); UI.renderPractice();
  }, true);
  renderChoiceGroup('practiceLevels', [
    { label: 'سهل', value: 'easy' },
    { label: 'متوسط', value: 'medium' },
    { label: 'صعب', value: 'hard' },
    { label: 'مختلط', value: 'mixed' },
  ], Practice.state.level, v => {
    Practice.setFilter(undefined, v); Practice.next(); UI.renderPractice();
  }, true);
}

function practicePick(i) {
  const right = Practice.choose(i);
  if (right === null) return;
  if (right) Sound.correct(); else Sound.wrong();
  UI.renderPractice();
  $('pNext').focus();
}

function practiceNext() {
  Sound.click();
  Practice.next();
  UI.renderPractice();
}

/** تبويب «اللوحة» يعمل فقط أثناء مباراة قائمة — وإلا فلا لوحة يُرجع إليها */
function goBoard() {
  if (Game.phase === 'idle' || !Game.cells.length) {
    uiToast('ابدأ مباراة أولاً');
    return;
  }
  Sound.click();
  showScreen('screen-game');
  UI.renderBoard();
  UI.renderStatus();
  UI.applyRole();
  syncTabs();
  // الجولة انتهت ولم تبدأ التالية: إعلانها (وزرّ التقدّم فيه) يعود مع اللوحة
  if (Game.phase === 'round-over') UI.showRoundResult();
}

/** يبرز التبويب المطابق للشاشة الظاهرة */
function syncTabs() {
  const active = document.querySelector('.screen.active');
  const id = active ? active.id : '';
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('selected', t.dataset.screen === id);
  });
  const boardTab = document.querySelector('.tab[data-screen="screen-game"]');
  if (boardTab) boardTab.classList.toggle('disabled', Game.phase === 'idle');
}

function commitNames() {
  SETTINGS.teamA.name = $('inputNameA').value.trim() || 'الفريق الأول';
  SETTINGS.teamB.name = $('inputNameB').value.trim() || 'الفريق الثاني';
  saveSettings();
}

/** هل توجد مباراة جارية (لم تنتهِ ولم تُنهَ)؟ */
function matchRunning() {
  return Game.phase === 'playing' || Game.phase === 'round-over';
}

/** هل توجد مباراة محلية جارية يمسحها البدء من جديد؟ */
function matchInProgress() {
  return !Online.active() && matchRunning();
}

async function beginMatch() {
  // قبل commitNames: الضيف كان يكتب الحقلين في SETTINGS ثم يُرفض البدء
  if (!Online.isJudge()) { uiToast('المضيف هو من يبدأ المباراة'); return; }
  /* الإعدادات متاحة في منتصف المباراة، و«ابدأ المباراة» كان يمسحها بلا
     سؤال — ضغطة لتغيير اللون تُضيع جولتين. وأونلاين أيضاً: المضيف كان
     يمسح المباراة على الجميع بضغطة من شاشة الإعدادات. */
  if (matchRunning() && Online.isJudge() &&
      !(await uiConfirm('عندكم مباراة جارية. تبدؤون مباراة جديدة وتُمسح؟'))) return;
  // الحقلان لا يعكسان SETTINGS إلا في شاشة الإعدادات (رُسما عند آخر فتح لها)
  if (UI.isScreen('screen-setup')) {
    commitNames();
    /* اسمان متطابقان يجعلان «دور الفريق…» والنتيجة بلا معنى. نوقف البدء
       ونشير إلى الحقل الثاني بدل أن يكتشفوها في منتصف الجولة. */
    if (normalizeAnswer(SETTINGS.teamA.name) === normalizeAnswer(SETTINGS.teamB.name)) {
      const f = $('inputNameB');
      f.setAttribute('aria-invalid', 'true');
      f.focus();
      uiToast('اسم الفريقين متطابق — غيّر أحدهما');
      return;
    }
    $('inputNameB').removeAttribute('aria-invalid');
  }
  quickBefore = null;   // بدأت المباراة: إعدادات الجولة السريعة صارت إعداداته
  startMatch();
}

/** «مباراة جديدة» من شاشة النهاية: أونلاين يرجع للردهة لتُعاد القسمة */
function newMatch() {
  if (Online.active()) {
    if (!Online.isJudge()) return;
    // الرجوع للردهة يسمح بنقل اللاعبين بين الفريقين ودخول المتأخرين
    forgetVerdict();
    Game.phase = 'idle';
    Online.publish('waiting');
    showScreen('screen-room');
    UI.renderLobby();
    syncTabs();
    return;
  }
  beginMatch();
}

async function quitMatch() {
  // ⚠️ الإنهاء للمقدّم وحده أونلاين — كان أي ضيف ينهي المباراة على الجميع.
  // والزر نفسه مخفي عن الضيف (`is-guest`)؛ هذا الحارس لمن يتجاوز الواجهة.
  if (Online.active() && !Online.isJudge()) { uiToast(Online.msg('not_host')); return; }
  /* بين الجولتين أيضاً: كانت ضغطة «إنهاء» والإعلان ظاهر تمسح مباراة من
     خمس جولات بلا سؤال. */
  const ask = Online.active() ? 'تنهي المباراة على الجميع وترجعون للردهة؟'
                              : 'تنهي المباراة وترجع للإعدادات؟';
  if (matchRunning() && !(await uiConfirm(ask))) return;
  stopTimer();
  Game.phase = 'idle';
  forgetVerdict();
  UI.hideRoundResult();
  UI.closeQuestion();

  // أونلاين: العودة للردهة لا للإعدادات — الروم قائمة والباقون فيها
  if (Online.active()) {
    Online.publish('waiting');
    showScreen('screen-room');
    UI.renderLobby();
    syncTabs();
    return;
  }
  clearLocalMatch();
  goSetup();
}

/* ------------------------------------------------ استئناف مباراة محلية */

function refreshLocalResume() {
  // داخل روم لا تُعرض: استئنافها كان يصبّ مباراة محلية في الروم وتُبثّ للجميع
  const m = Online.active() ? null : savedLocalMatch();
  const box = $('localResumeBox');
  if (!box) return;
  box.classList.toggle('hidden', !m);
  if (m) {
    const s = m.settings || {};
    $('localResumeText').textContent =
      (s.teamA ? s.teamA.name : 'الفريق الأول') + ' ' + m.game.wins.A + ' — ' +
      m.game.wins.B + ' ' + (s.teamB ? s.teamB.name : 'الفريق الثاني') +
      ' · الجولة ' + m.game.round;
  }
}

function resumeLocalMatch() {
  const m = savedLocalMatch();
  if (!m || Online.active()) return;
  // إعدادات المباراة نفسها (الأسماء والحجم والقواعد) — لا ما تغيّر بعدها.
  // الثيم والصوت شأن الجهاز لا المباراة، فيبقيان كما هما الآن.
  const s = Object.assign({}, m.settings || {});
  delete s.palette; delete s.sound;
  Object.assign(SETTINGS, s);
  restoreGame(m.game);
  Game.deadline = 0;
  Sound.click();
  UI.renderRound();
  UI.applyRole();
  if (Game.phase === 'round-over') UI.showRoundResult();
  else if (Game.activeCell !== null) {
    UI.openQuestion(Game.activeCell);
    if (Game.answerShown) UI.showAnswer();
    UI.updateTimer(null);
  }
}

function dropLocalMatch() {
  clearLocalMatch();
  refreshLocalResume();
}

/* ------------------------------------------------------------- الأونلاين */

function goOnline() {
  Sound.click();
  UI.hideUndo();
  $('onlineName').value = Net.savedName();
  showScreen('screen-online');
  syncTabs();
}

/** يمنع ضغطتين متتاليتين من إنشاء رومين — النداء يستغرق ثانية */
async function withBusy(id, fn) {
  const btn = $(id);
  if (btn.disabled) return false;
  btn.disabled = true;
  try { return await fn(); }
  finally { btn.disabled = false; }
}

async function hostCreateRoom() {
  const name = $('onlineName').value.trim();
  if (!name) { uiToast('اكتب اسمك أولاً'); return; }

  await withBusy('createRoomBtn', async () => {
    if (!(await Net.ensureLib())) { uiToast(Online.msg('offline')); return; }
    if (await Online.create(name)) {
      showScreen('screen-room');
      UI.renderLobby();
      syncTabs();
    }
  });
}

async function submitJoinRoom() {
  const name = $('onlineName').value.trim();
  const code = $('joinCode').value.trim().toUpperCase();
  if (!name) { uiToast('اكتب اسمك أولاً'); return; }
  if (code.length !== 6) { uiToast('الكود ست خانات'); return; }

  await withBusy('joinRoomBtn', async () => {
    if (!(await Net.ensureLib())) { uiToast(Online.msg('offline')); return; }
    if (await Online.join(code, name)) {
      showScreen('screen-room');
      UI.renderLobby();
      syncTabs();
    }
  });
}

async function movePlayer(seat, team) {
  const data = await Net.setTeam(seat, team);
  if (data.error) uiToast(Online.msg(data.error));
  else UI.renderLobby();
}

function lobbyStart() {
  commitNames();
  startMatch();
}

async function leaveRoom() {
  if (Online.active() && Game.phase === 'playing' &&
      !(await uiConfirm('تخرج من الروم وتترك المباراة؟'))) return;
  await Online.leave();
  goHome();
}

// عنوان النسخة المنشورة — يلزم داخل التطبيق وحده (انظر `roomLink`)
const WEB_BASE = 'https://rajaxdx.github.io/huroof-raja/';

function roomLink() {
  const r = Net.room();
  /* ⚠️ داخل التطبيق `location.origin` هو `capacitor://localhost` — رابط
     دعوة به لا يفتح عند أحد إطلاقاً. فنرسل عنوان الويب المنشور، وهو يفتح
     عند كل من يستقبله سواء ثبّت التطبيق أو لا. */
  const base = isNativeApp() ? WEB_BASE : location.origin + location.pathname;
  return base + '?room=' + (r ? r.code : '');
}

async function copyRoomCode() {
  const text = roomLink();
  try {
    await navigator.clipboard.writeText(text);
    uiToast('نُسخ الرابط ✅');
  } catch (e) {
    // الحافظة ممنوعة خارج HTTPS — بديل يعمل في كل مكان
    const ta = el('textarea', { style: { position: 'fixed', opacity: '0' } });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    uiToast('نُسخ الرابط ✅');
  }
}

/** هل نحن داخل تطبيق مُحزَّم (Capacitor) لا في متصفح؟ */
function isNativeApp() {
  return !!(window.Capacitor && window.Capacitor.isNativePlatform &&
            window.Capacitor.isNativePlatform());
}

function shareRoom() {
  const r = Net.room();
  const text = 'العب معي صراع الحروف 🔤\nكود الروم: ' + (r ? r.code : '') + '\n' + roomLink();

  if (navigator.share) {
    navigator.share({ title: 'صراع الحروف', text: text }).catch(() => {});
    return;
  }

  /* ⚠️ **لا `window.open` داخل التطبيق.** في WKWebView ينقل الرابط
     العرضَ نفسه إلى صفحة واتساب، فيخرج اللاعب من اللعبة بلا زر رجوع
     ويظنّ التطبيق تعطّل. في المتصفح لا بأس — وهناك الفتحة تبويب جديد. */
  if (isNativeApp()) {
    copyRoomCode();
    return;
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
}

/* مشاركة نتيجة المباراة. يضغطها اللاعب بنفسه، فالأسماء فيها باختياره.
   بلا مشاركة نظامية: ننسخ النص ونقول ذلك. */
function shareResult() {
  const a = Game.wins.A, b = Game.wins.B;
  const head = a === b ? 'تعادلنا في صراع الحروف 🤝'
    : 'فاز «' + teamName(a > b ? 'A' : 'B') + '» في صراع الحروف 🏆';
  const text = [
    head,
    SETTINGS.teamA.name + ' ' + a + ' — ' + b + ' ' + SETTINGS.teamB.name,
    'العبوها: https://rajaxdx.github.io/huroof-raja/',
  ].join(String.fromCharCode(10));
  if (navigator.share) {
    navigator.share({ title: 'صراع الحروف', text: text }).catch(() => {});
    return;
  }
  const done = () => uiToast('نُسخت النتيجة — الصقها حيث تشاء');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => uiToast(text));
  } else uiToast(text);
}

function refreshResumeBox() {
  const s = Net.savedSession();
  const fresh = s && Date.now() - s.at < 6 * 3600 * 1000;
  $('resumeBox').classList.toggle('hidden', !fresh);
  if (fresh) $('resumeCode').textContent = s.code;
}

async function resumeRoom() {
  const s = Net.savedSession();
  if (!s) return;
  if (!(await Net.ensureLib())) { uiToast(Online.msg('offline')); return; }
  if (await Online.resume(s.code)) syncTabs();
  else refreshResumeBox();
}

function dropRoomSession() {
  Net.forgetSession();
  refreshResumeBox();
}

/* --------------------------------------------------------------- الإقلاع */

document.addEventListener('DOMContentLoaded', async () => {
  applyTheme(SETTINGS.palette);
  Sound.setEnabled(SETTINGS.sound);
  Sound.setVolume(SETTINGS.volume || 'mid');

  await loadBank();
  const stats = bankStats();
  $('statLetters').textContent = stats.letters;
  $('statQuestions').textContent = stats.total;
  if (!stats.total) $('bankWarning').classList.remove('hidden');

  renderSetup();
  syncTabs();

  // الكود يُكتب بأحرف كبيرة دائماً، ولا نقبل غير الحروف والأرقام
  $('joinCode').addEventListener('input', e => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  /* رابط دعوة `?room=CODE`: نملأ الكود ونفتح شاشة الأونلاين، وندخل مباشرة
     لمن سبق أن كتب اسمه. ثم يُنظَّف العنوان وإلا تكرّرت المحاولة عند
     كل تحديث للصفحة. */
  const invite = new URLSearchParams(location.search).get('room');
  if (invite) {
    history.replaceState({}, '', location.pathname);
    $('joinCode').value = invite.toUpperCase().slice(0, 6);
    $('onlineName').value = Net.savedName();
    showScreen('screen-online');
    syncTabs();
    if (Net.savedName()) submitJoinRoom();
  } else {
    refreshResumeBox();
  }
  refreshLocalResume();

  /* تحذير قبل إغلاق الصفحة وسط مباراة محلية. المباراة محفوظة وتُستأنف،
     لكن من يغلق بالخطأ يستحق أن يُنبَّه قبل أن يخرج. */
  window.addEventListener('beforeunload', e => {
    if (matchInProgress()) { e.preventDefault(); e.returnValue = ''; }
  });

  // اختصارات المقدّم. لا نربط Escape بالإغلاق عمداً: إغلاق السؤال بلا حكم
  // يعني تهرّباً من الخلية، والدور لا يتقدّم — فتعلق اللعبة.
  document.addEventListener('keydown', (e) => {
    // Ctrl+Z: تراجع عن آخر حكم — يعمل والنافذة مغلقة، فهي تُغلق بعد الحكم
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      undoVerdict();
      return;
    }
    // التدريب: 1–4 تختار، وEnter للسؤال التالي بعد الإجابة
    if (UI.isScreen('screen-practice') && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) {
      if (e.key >= '1' && e.key <= '4') practicePick(Number(e.key) - 1);
      else if (e.key === 'Enter' && Practice.state.picked !== null && e.target === document.body) practiceNext();
      return;
    }
    if (!$('questionModal').classList.contains('show')) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;

    // وضع الاختيارات: الأرقام تختار، و0 «لا نعرف»، ولا حكم يدوي يتجاوز التصحيح الآلي
    if (SETTINGS.answerMode === 'choices') {
      if (e.key >= '1' && e.key <= '4') chooseOption(Number(e.key) - 1);
      else if (e.key === '0') chooseOption(-1);
      return;
    }

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!Game.answerShown) revealAnswer();
      return;
    }
    /* ⚠️ أرقام الحكم لا تعمل قبل كشف الإجابة. كانت ضغطة `1` شاردة والسؤال
       مفتوح تمنح الخلية فوراً، بل قد تُنهي الجولة. */
    if (!Game.answerShown) return;
    if (e.key === '1') resolveAnswer(true);
    else if (e.key === '2') resolveAnswer(false);
    else if (e.key === '3') awardOther();
  });
});
