/* مذاكرة المواد الشرعية: صفحة ثابتة، البيانات في مجلد data، والتقدم محفوظ على الجهاز فقط */
{
  const app = document.getElementById('app');
  const KEY = 'sharia-study-v1';
  const subjects = [];            // {sid, id, level, title, file, data}
  let quiz = null, deck = null;

  /* ---------- helpers ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ar = n => Number(n).toLocaleString('ar-EG');
  const cnt = (n, [one, two, few, many]) => n === 1 ? one : n === 2 ? two : (n % 100 >= 3 && n % 100 <= 10) ? ar(n) + ' ' + few : ar(n) + ' ' + many;
  const W = { q: ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'], d: ['درس واحد', 'درسان', 'دروس', 'درسًا'], c: ['بطاقة واحدة', 'بطاقتان', 'بطاقات', 'بطاقة'] };
  const pct = n => ar(Math.round(n)) + '٪';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); };

  /* ---------- storage ---------- */
  let store = { ch: {}, ex: {}, last: null };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.ch) store = Object.assign(store, s); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
  const chState = (sid, cid) => (store.ch[sid + '/' + cid] ||= { read: false, known: {}, best: null, last: null, tries: 0, at: null });

  /* ---------- progress math ---------- */
  const chPct = (s, c) => {
    const st = store.ch[s.sid + '/' + c.id];
    if (!st) return 0;
    const known = c.cards.filter(k => st.known[k.f]).length / (c.cards.length || 1);
    return ((st.read ? 1 : 0) + known + (st.best || 0) / 100) / 3 * 100;
  };
  const subjPct = s => s.data.chapters.reduce((a, c) => a + chPct(s, c), 0) / s.data.chapters.length;

  const ring = (v, size = 86) => {
    const r = 38, C = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 86 86" width="${size}" height="${size}" role="img" aria-label="الإنجاز ${pct(v)}">
      <circle class="bgc" cx="43" cy="43" r="${r}"/><circle class="fg" cx="43" cy="43" r="${r}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - v / 100)}"/>
      <text x="43" y="50" text-anchor="middle">${pct(v)}</text></svg>`;
  };

  /* ---------- routing (plain #name) ---------- */
  const go = h => { if (location.hash.slice(1) === h) render(); else location.hash = h; };
  const subjBy = sid => subjects.find(s => s.sid === sid);

  function render() {
    const h = decodeURIComponent(location.hash.slice(1));
    quiz = h.includes('--quiz') || h.endsWith('--exam') ? quiz : null;
    document.querySelectorAll('.nav a').forEach(a => a.toggleAttribute('aria-current', (a.getAttribute('href') === '#progress') === (h === 'progress')));
    document.querySelectorAll('.nav a[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
    if (!h || h === 'home') return home();
    if (h === 'progress') return progressPage();
    const [sid, cid, tab] = h.split('--');
    const s = subjBy(sid);
    if (!s) return home();
    if (!cid) return subjectPage(s);
    if (cid === 'exam') return examPage(s);
    const c = s.data.chapters.find(x => x.id === cid);
    if (!c) return subjectPage(s);
    store.last = h; save();
    chapterPage(s, c, tab || 'sum');
  }

  /* ---------- pages ---------- */
  function home() {
    document.querySelector('.hero').hidden = false;
    const totalQ = subjects.reduce((a, s) => a + s.data.chapters.reduce((b, c) => b + c.quiz.length, 0), 0);
    const totalC = subjects.reduce((a, s) => a + s.data.chapters.length, 0);
    document.getElementById('hero-stats').innerHTML =
      `<div><b>${ar(subjects.length)}</b><span>مادة</span></div><div><b>${ar(totalC)}</b><span>درس</span></div><div><b>${ar(totalQ)}</b><span>سؤال</span></div>`;
    let resume = '';
    if (store.last) {
      const [sid, cid] = store.last.split('--'); const s = subjBy(sid); const c = s?.data.chapters.find(x => x.id === cid);
      if (c) resume = `<div class="resume"><div><small class="note">آخر درس فتحته</small><div><b>${esc(c.title)}</b> · ${esc(s.title)}</div></div><a class="btn primary" href="#${esc(store.last)}">كمّل من هنا</a></div>`;
    }
    app.innerHTML = `
      <h2 class="section-title">المواد</h2>
      <p class="lead">اختر مادة، واقرأ ملخص الدرس، وراجع بالبطاقات، واختبر نفسك.</p>
      <div class="grid">${subjects.map(s => `
        <a class="subj" href="#${s.sid}">
          ${ring(subjPct(s))}
          <div><h3>${esc(s.title)}</h3><small>${esc(s.data.levelTitle)} · ${esc(s.data.book)}</small><small>${esc(s.data.author)} · ${cnt(s.data.chapters.length, W.d)}</small></div>
        </a>`).join('')}
      </div>${resume}`;
  }

  function subjectPage(s) {
    document.querySelector('.hero').hidden = true;
    const d = s.data;
    app.innerHTML = `
      <div class="crumbs"><a href="#home">الرئيسية</a> › ${esc(d.title)}</div>
      <div class="subj-head">
        <div><h1>${esc(d.title)}</h1><div class="note">${esc(d.levelTitle)} · ${esc(d.book)} · ${esc(d.author)}</div></div>
        <div class="row">${ring(subjPct(s), 70)}<a class="btn gold" href="#${s.sid}--exam">اختبار شامل</a></div>
      </div>
      <ol class="chapters">${d.chapters.map((c, i) => {
        const st = store.ch[s.sid + '/' + c.id] || {};
        const known = c.cards.filter(k => st.known?.[k.f]).length;
        const p = chPct(s, c);
        return `<li><a href="#${s.sid}--${c.id}">
          <span class="num ${p >= 99 ? 'done' : ''}">${ar(i + 1)}</span>
          <span><span class="ch-title">${esc(c.title)}</span>
            <span class="pills">
              ${st.read ? '<span class="pill ok">قريته</span>' : ''}
              <span class="pill ${known === c.cards.length ? 'ok' : ''}">البطاقات ${ar(known)}/${ar(c.cards.length)}</span>
              ${st.best != null ? `<span class="pill ${st.best >= 80 ? 'ok' : ''}">أفضل نتيجة ${pct(st.best)}</span>` : `<span class="pill">${cnt(c.quiz.length, W.q)}</span>`}
            </span></span>
          <span class="bar" aria-hidden="true"><i style="width:${p}%"></i></span>
        </a></li>`;
      }).join('')}</ol>
      ${d.note ? `<p class="note" style="margin-top:20px">${esc(d.note)}</p>` : ''}`;
  }

  function chapterPage(s, c, tab) {
    document.querySelector('.hero').hidden = true;
    const chs = s.data.chapters, i = chs.indexOf(c), base = `#${s.sid}--${c.id}`;
    const tabs = [['sum', 'الملخص', base], ['cards', 'البطاقات', base + '--cards'], ['quiz', 'الاختبار', base + '--quiz']];
    app.innerHTML = `
      <div class="crumbs"><a href="#home">الرئيسية</a> › <a href="#${s.sid}">${esc(s.title)}</a> › الدرس ${ar(i + 1)}</div>
      <div class="ch-head"><h1>${esc(c.title)}</h1><div class="meta">${esc(s.data.book)} (${esc(c.pages)})</div></div>
      <nav class="tabs" aria-label="أقسام الدرس">${tabs.map(([k, l, href]) => `<a href="${href}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
      <div id="pane"></div>
      <div class="pager">
        ${i > 0 ? `<a class="btn" href="#${s.sid}--${chs[i - 1].id}">→ ${esc(chs[i - 1].title)}</a>` : '<span></span>'}
        ${i < chs.length - 1 ? `<a class="btn" href="#${s.sid}--${chs[i + 1].id}">${esc(chs[i + 1].title)} ←</a>` : `<a class="btn gold" href="#${s.sid}--exam">الاختبار الشامل ←</a>`}
      </div>`;
    const pane = document.getElementById('pane');
    if (tab === 'cards') return cardsPane(pane, s, c);
    if (tab === 'quiz') return quizPane(pane, s, c.quiz.map(q => ({ ...q, ch: c.id })), s.sid + '/' + c.id, false);
    summaryPane(pane, s, c);
  }

  function summaryPane(pane, s, c) {
    const st = chState(s.sid, c.id);
    pane.innerHTML = `
      ${c.verses ? `<div class="verses">${c.verses.map(v => `<p>${esc(v)}</p>`).join('')}</div>` : ''}
      <div class="sum">${c.summary.map(sec => `<section><h2>${esc(sec.h)}</h2><ul>${sec.p.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${sec.src ? `<p class="src">المصدر: ${esc(sec.src)}</p>` : ''}</section>`).join('')}</div>
      <div class="read-box">
        <span>${st.read ? 'علّمت الدرس إنك قريته.' : 'لما تخلص قراءة الملخص علّم عليه.'}</span>
        <div class="row">
          <button class="btn ${st.read ? '' : 'primary'}" id="readBtn">${st.read ? 'شيل العلامة' : 'قريت الدرس'}</button>
          <a class="btn" href="#${s.sid}--${c.id}--cards">روح للبطاقات</a>
        </div>
      </div>`;
    pane.querySelector('#readBtn').onclick = () => { st.read = !st.read; st.at = today(); save(); summaryPane(pane, s, c); if (st.read) toast('تمام، اتسجل إنك قريت الدرس'); };
  }

  function cardsPane(pane, s, c) {
    const st = chState(s.sid, c.id);
    const key = s.sid + '/' + c.id;
    if (!deck || deck.key !== key) deck = { key, order: shuffle(c.cards.map((_, i) => i)), i: 0, only: false, flip: false };
    const list = deck.only ? deck.order.filter(i => !st.known[c.cards[i].f]) : deck.order;
    const known = c.cards.filter(k => st.known[k.f]).length;
    if (!list.length || deck.i >= list.length) {
      const left = c.cards.length - known;
      pane.innerHTML = `<div class="fc-stage"><div class="score"><div class="big">${ar(known)}/${ar(c.cards.length)}</div>
        <p>${left ? `خلصت الجولة. فاضل ${cnt(left, W.c)} محتاجة مراجعة.` : 'عرفت كل بطاقات الدرس ده. ما شاء الله.'}</p></div>
        <div class="row" style="justify-content:center">
          ${left ? '<button class="btn primary" id="left">راجع اللي لسه بس</button>' : ''}
          <button class="btn" id="again">راجعها كلها تاني</button>
          <a class="btn gold" href="#${s.sid}--${c.id}--quiz">اختبر نفسك</a></div></div>`;
      pane.querySelector('#again').onclick = () => { deck.only = false; deck.i = 0; deck.order = shuffle(deck.order); cardsPane(pane, s, c); };
      pane.querySelector('#left')?.addEventListener('click', () => { deck.only = true; deck.i = 0; deck.order = shuffle(deck.order); cardsPane(pane, s, c); });
      return;
    }
    const card = c.cards[list[deck.i]];
    pane.innerHTML = `<div class="fc-stage">
      <div class="fc-count"><span>البطاقة ${ar(deck.i + 1)} من ${ar(list.length)}</span><span>عرفت ${ar(known)} من ${ar(c.cards.length)}</span></div>
      <button class="fc ${deck.flip ? 'flip' : ''}" id="fc" aria-label="اقلب البطاقة">
        <span class="fc-in"><span class="fc-face fc-front">${esc(card.f)}</span><span class="fc-face fc-back">${esc(card.b)}</span></span>
      </button>
      <div class="fc-hint">اضغط على البطاقة عشان تقلبها، أو استخدم زر المسافة.</div>
      <div class="row" style="justify-content:center">
        <button class="btn bad" id="no">لسه مش حافظها</button>
        <button class="btn good" id="yes">عرفتها</button>
      </div>
      <div class="row" style="justify-content:center">
        <label class="row"><input type="checkbox" id="only" ${deck.only ? 'checked' : ''} style="width:20px;height:20px"> اعرض اللي لسه مش حافظه بس</label>
        <button class="btn" id="mix">لخبط الترتيب</button>
      </div></div>`;
    const next = ok => { st.known[card.f] = ok ? 1 : 0; st.at = today(); save(); deck.flip = false; if (!deck.only || !ok) deck.i++; cardsPane(pane, s, c); };
    pane.querySelector('#fc').onclick = () => { deck.flip = !deck.flip; pane.querySelector('#fc').classList.toggle('flip', deck.flip); };
    pane.querySelector('#yes').onclick = () => next(true);
    pane.querySelector('#no').onclick = () => next(false);
    pane.querySelector('#only').onchange = e => { deck.only = e.target.checked; deck.i = 0; cardsPane(pane, s, c); };
    pane.querySelector('#mix').onclick = () => { deck.order = shuffle(deck.order); deck.i = 0; cardsPane(pane, s, c); };
  }

  function buildQuiz(items, key, isExam) {
    return { key, isExam, src: items, i: 0, right: 0, picked: null, wrong: [], items: shuffle(items).map(q => {
      const opts = q.t === 'tf' ? [{ x: 'صح', ok: q.a === true }, { x: 'خطأ', ok: q.a === false }] : shuffle(q.o.map((x, j) => ({ x, ok: j === q.a })));
      return { q: q.q, w: q.w, t: q.t, ch: q.ch, opts };
    }) };
  }

  function quizPane(pane, s, items, key, isExam) {
    if (!quiz || quiz.key !== key) quiz = buildQuiz(items, key, isExam);
    const Q = quiz;
    if (Q.i >= Q.items.length) return quizDone(pane, s, items, key, isExam);
    const it = Q.items[Q.i], answered = Q.picked != null;
    pane.innerHTML = `<div class="q-box">
      <div class="q-top"><span>السؤال ${ar(Q.i + 1)} من ${ar(Q.items.length)}</span><span>صح ${ar(Q.right)}</span></div>
      <div class="q-prog"><i style="width:${Q.i / Q.items.length * 100}%"></i></div>
      ${isExam ? `<div class="note">من درس: ${esc(s.data.chapters.find(c => c.id === it.ch)?.title)}</div>` : ''}
      <p class="q-text">${it.t === 'tf' ? 'صح أم خطأ: ' : ''}${esc(it.q)}</p>
      <div class="opts">${it.opts.map((o, j) => {
        let cls = ''; if (answered) { if (o.ok) cls = 'right'; else if (j === Q.picked) cls = 'wrong'; }
        return `<button class="opt ${cls}" data-j="${j}" ${answered ? 'disabled' : ''}>${esc(o.x)}</button>`;
      }).join('')}</div>
      ${answered ? `<div class="why ${it.opts[Q.picked].ok ? 'ok' : 'no'}"><b>${it.opts[Q.picked].ok ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}</b>${esc(it.w)}</div>
        <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn primary" id="nextQ">${Q.i === Q.items.length - 1 ? 'شوف النتيجة' : 'السؤال اللي بعده'}</button></div>` : ''}
    </div>`;
    pane.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      Q.picked = +b.dataset.j;
      if (it.opts[Q.picked].ok) Q.right++; else Q.wrong.push(it);
      quizPane(pane, s, items, key, isExam);
      pane.querySelector('#nextQ')?.focus();
    });
    pane.querySelector('#nextQ')?.addEventListener('click', () => { Q.i++; Q.picked = null; quizPane(pane, s, items, key, isExam); window.scrollTo({ top: pane.offsetTop - 80 }); });
  }

  function quizDone(pane, s, items, key, isExam) {
    const Q = quiz, score = Q.right / Q.items.length * 100;
    if (!Q.saved) {
      Q.saved = true;
      const rec = isExam ? (store.ex[key] ||= { best: null, last: null, tries: 0, at: null }) : chState(...key.split('/'));
      rec.last = Math.round(score); rec.best = Math.max(rec.best ?? 0, rec.last); rec.tries = (rec.tries || 0) + 1; rec.at = today(); save();
    }
    const msg = score >= 90 ? 'ممتاز، بارك الله فيك.' : score >= 70 ? 'كويس جدًا، راجع الأسئلة اللي غلطت فيها.' : 'محتاج ترجع للملخص والبطاقات، وبعدين جرّب تاني.';
    pane.innerHTML = `<div class="q-box"><div class="score"><div class="big">${pct(score)}</div><p>${ar(Q.right)} صح من ${ar(Q.items.length)}. ${msg}</p>
      <div class="row" style="justify-content:center"><button class="btn primary" id="retry">أعد الاختبار</button>${isExam ? `<a class="btn" href="#${s.sid}">رجوع للدروس</a>` : `<a class="btn" href="#${key.replace('/', '--')}">رجوع للملخص</a>`}</div></div>
      ${Q.wrong.length ? `<h2 style="font-size:22px">الأسئلة اللي محتاجة مراجعة</h2><ul class="review">${Q.wrong.map(w => `<li><div>${esc(w.q)}</div><div class="ans">الإجابة: ${esc(w.opts.find(o => o.ok).x)}</div><div class="note">${esc(w.w)}</div></li>`).join('')}</ul>` : ''}</div>`;
    pane.querySelector('#retry').onclick = () => { const src = isExam ? examItems(s) : Q.src; quiz = buildQuiz(src, key, isExam); quizPane(pane, s, src, key, isExam); };
  }

  const examItems = s => shuffle(s.data.chapters.flatMap(c => c.quiz.map(q => ({ ...q, ch: c.id })))).slice(0, 20);

  function examPage(s) {
    document.querySelector('.hero').hidden = true;
    const rec = store.ex[s.sid];
    app.innerHTML = `
      <div class="crumbs"><a href="#home">الرئيسية</a> › <a href="#${s.sid}">${esc(s.title)}</a> › الاختبار الشامل</div>
      <div class="ch-head"><h1>الاختبار الشامل: ${esc(s.title)}</h1><div class="meta">٢٠ سؤالًا عشوائيًّا من كل الدروس${rec ? ` · أفضل نتيجة ${pct(rec.best)}` : ''}</div></div>
      <div id="pane" style="margin-top:22px"></div>`;
    const src = quiz && quiz.key === s.sid ? quiz.src : examItems(s);
    quizPane(document.getElementById('pane'), s, src, s.sid, true);
  }

  function progressPage() {
    document.querySelector('.hero').hidden = true;
    const rows = subjects.map(s => {
      const chs = s.data.chapters;
      const read = chs.filter(c => store.ch[s.sid + '/' + c.id]?.read).length;
      const cardsT = chs.reduce((a, c) => a + c.cards.length, 0);
      const cardsK = chs.reduce((a, c) => a + c.cards.filter(k => store.ch[s.sid + '/' + c.id]?.known?.[k.f]).length, 0);
      const quizzed = chs.filter(c => store.ch[s.sid + '/' + c.id]?.best != null);
      const avg = quizzed.length ? quizzed.reduce((a, c) => a + store.ch[s.sid + '/' + c.id].best, 0) / quizzed.length : null;
      return `<tr><td><a href="#${s.sid}">${esc(s.title)}</a></td><td>${pct(subjPct(s))}</td><td>${ar(read)}/${ar(chs.length)}</td><td>${ar(cardsK)}/${ar(cardsT)}</td><td>${avg == null ? '—' : pct(avg)}</td><td>${store.ex[s.sid] ? pct(store.ex[s.sid].best) : '—'}</td></tr>`;
    }).join('');
    app.innerHTML = `
      <div class="crumbs"><a href="#home">الرئيسية</a> › تقدّمي</div>
      <h1 style="font-size:40px">تقدّمي</h1>
      <p class="lead">كل ده محفوظ على الجهاز والمتصفح ده بس.</p>
      <div class="scroll"><table><thead><tr><th>المادة</th><th>الإنجاز</th><th>دروس مقروءة</th><th>بطاقات محفوظة</th><th>متوسط الاختبارات</th><th>الاختبار الشامل</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="panel">
        <h2>انقل تقدّمك لجهاز تاني</h2>
        <p class="note">انسخ الكود ده والصقه في نفس الخانة على الجهاز التاني، أو نزّله كملف.</p>
        <textarea id="dump" readonly>${esc(JSON.stringify(store))}</textarea>
        <div class="row" style="margin-top:10px"><button class="btn" id="copy">انسخ الكود</button><button class="btn" id="dl">نزّل ملف</button></div>
        <h2 style="margin-top:18px">استرجع تقدّم محفوظ</h2>
        <textarea id="imp" placeholder="الصق الكود هنا"></textarea>
        <div class="row" style="margin-top:10px"><button class="btn primary" id="doImp">استرجع</button><label class="btn">اختار ملف<input type="file" id="file" accept=".json,application/json" hidden></label></div>
      </div>
      <div class="panel"><h2>ابدأ من الأول</h2><p class="note">ده بيمسح كل التقدّم المحفوظ على الجهاز ده.</p><button class="btn bad" id="reset">امسح التقدّم</button></div>
      <dialog id="dlg"><p>متأكد إنك عايز تمسح كل التقدّم؟ مش هينفع ترجّعه إلا لو معاك نسخة.</p><div class="row" style="justify-content:flex-end"><button class="btn" id="cancel">لأ</button><button class="btn bad" id="confirm">امسح</button></div></dialog>`;
    const $ = id => document.getElementById(id);
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('dump').value); toast('اتنسخ'); } catch (e) { $('dump').select(); toast('حدد النص وانسخه يدويًا'); } };
    $('dl').onclick = () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('dump').value], { type: 'application/json' })); a.download = 'sharia-study-progress.json'; a.click(); } catch (e) { toast('التنزيل مش متاح هنا، استخدم النسخ'); } };
    const load = txt => { try { const o = JSON.parse(txt); if (!o || typeof o.ch !== 'object') throw 0; store = Object.assign({ ch: {}, ex: {}, last: null }, o); save(); toast('اتسترجع التقدّم'); progressPage(); } catch (e) { toast('الكود ده مش صالح'); } };
    $('doImp').onclick = () => load($('imp').value);
    $('file').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(load); };
    $('reset').onclick = () => { try { $('dlg').showModal(); } catch (e) {} };
    $('cancel').onclick = () => $('dlg').close();
    $('confirm').onclick = () => { store = { ch: {}, ex: {}, last: null }; save(); $('dlg').close(); toast('اتمسح التقدّم'); progressPage(); };
  }

  /* ---------- keyboard for flashcards ---------- */
  addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,button')) return;
    const fc = document.getElementById('fc');
    if (fc && e.key === ' ') { e.preventDefault(); fc.click(); }
  });

  /* ---------- boot ---------- */
  (async () => {
    try {
      const man = await (await fetch('data/subjects.json')).json();
      for (const sub of man.subjects) for (const lv of sub.levels) {
        const data = await (await fetch(lv.file)).json();
        subjects.push({ sid: `${sub.id}-${lv.level}`, id: sub.id, level: lv.level, title: sub.title, file: lv.file, data });
      }
      addEventListener('hashchange', () => { render(); window.scrollTo({ top: 0 }); });
      render();
    } catch (e) {
      app.innerHTML = '<div class="loading">ما قدرتش أحمّل ملفات المواد. لو فاتح الصفحة من ملف على جهازك، افتحها من الرابط على GitHub Pages.</div>';
    }
  })();
}
