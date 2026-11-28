/* ==========================================================================
   practice.js — التدريب الفردي: منطق بلا رسم
   --------------------------------------------------------------------------
   سؤال من حرف عشوائي، بفئة ومستوى يختارهما اللاعب، وأربعة اختيارات تُصحَّح
   فوراً. لا لوحة ولا فريقان ولا أونلاين. الرسم في ui.js (`UI.renderPractice`).

   ⚠️ لا يكتب في ذاكرة الأسئلة المشتركة (`SEEN`): التدريب وحده لا يجب أن
   «يستهلك» أسئلة المباريات العائلية. له ذاكرته في الجلسة فقط، فلا يتكرّر
   سؤال حتى تنفد أسئلة الاختيار.
   ========================================================================== */

const Practice = (function () {

  const state = {
    cat: 'all',      // 'all' أو مفتاح فئة من بنك الأسئلة
    level: 'mixed',  // easy | medium | hard | mixed
    q: null,         // السؤال الحالي { letter, q, a, options, ... }
    picked: null,    // رقم الاختيار المضغوط، أو null
    right: 0,
    total: 0,
    streak: 0,
    best: 0,
  };
  let asked = new Set();

  /** أسئلة الاختيار الحالي: [{ letter, item }] */
  function pool() {
    const tiers = (LEVEL_TIERS[state.level] || LEVEL_TIERS.mixed).flat();
    const out = [];
    Object.keys(BANK).forEach(letter => {
      BANK[letter].forEach(item => {
        if (state.cat !== 'all' && item.cat !== state.cat) return;
        if (!tiers.includes(item.d || 2)) return;
        out.push({ letter, item });
      });
    });
    return out;
  }

  /** عدد الأسئلة المتاحة لاختيار معيّن — يظهر بجانب كل فئة */
  function count(cat) {
    const keep = state.cat;
    state.cat = cat;
    const n = pool().length;
    state.cat = keep;
    return n;
  }

  /** السؤال التالي: حرف عشوائي ممّا لم يُسأل في هذه الجلسة */
  function next() {
    const all = pool();
    if (!all.length) { state.q = null; return null; }
    let fresh = all.filter(x => !asked.has(x.item.q));
    if (!fresh.length) { asked = new Set(); fresh = all; }   // نفدت: دورة جديدة
    const pick = fresh[Math.floor(Math.random() * fresh.length)];
    asked.add(pick.item.q);
    const q = Object.assign({ letter: pick.letter }, pick.item);
    q.options = buildOptions(q, BANK[pick.letter]);
    state.q = q;
    state.picked = null;
    return q;
  }

  /** يسجّل الاختيار مرة واحدة لكل سؤال. يُرجع: هل أصاب؟ */
  function choose(i) {
    if (!state.q || state.picked !== null) return null;
    if (i < 0 || i >= state.q.options.length) return null;
    state.picked = i;
    const right = state.q.options[i] === state.q.a;
    state.total += 1;
    if (right) {
      state.right += 1;
      state.streak += 1;
      state.best = Math.max(state.best, state.streak);
    } else {
      state.streak = 0;
    }
    return right;
  }

  /** تغيير الفئة أو المستوى يبدأ حساباً جديداً */
  function setFilter(cat, level) {
    if (cat !== undefined) state.cat = cat;
    if (level !== undefined) state.level = level;
    state.right = state.total = state.streak = 0;
    asked = new Set();
  }

  return { state, next, choose, setFilter, count, pool };
})();
