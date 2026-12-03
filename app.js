(function () {
  const B = window.Bloom;
  const KEY = 'hermoodbloom.v1';
  const MOODS = ['Calm', 'Happy', 'Irritable', 'Anxious', 'Sad', 'Angry', 'Low energy'];
  const SYMPTOMS = ['Cramps', 'Headache', 'Bloating', 'Tender breasts', 'Acne', 'Poor sleep'];
  const $ = id => document.getElementById(id);

  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');

  const empty = () => ({ settings: null, periods: [], moods: [], days: {} });
  let state = load();
  let month = today.slice(0, 7);

  function load() {
    try { return Object.assign(empty(), JSON.parse(localStorage.getItem(KEY))); }
    catch { return empty(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); $('storage-warning').hidden = true; }
    catch { $('storage-warning').hidden = false; }
  }
  const nice = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, onClick) => {
    const b = el('button', text, 'secondary small');
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  const FACES = { Calm: '😌', Happy: '😊', Irritable: '😤', Anxious: '😟', Sad: '😢', Angry: '😠', 'Low energy': '😴' };

  function show(view) {
    document.querySelectorAll('[data-view]').forEach(s => s.hidden = s.dataset.view !== view);
    document.querySelectorAll('.tabs button').forEach(b => {
      if (b.dataset.go === view) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  // One petal for each day of the current cycle, coloured by phase.
  function renderBloom(p) {
    const svg = $('bloom');
    const length = p ? p.length : 28;
    const todayIndex = p ? B.diff(p.lastStart, today) : -1;
    const width = Math.min(15, 330 / length);
    svg.replaceChildren(...Array.from({ length }, (_, i) => {
      let phase = p ? B.dayInfo(B.addDays(p.lastStart, i), state.periods, state.settings, today).phase : null;
      if (state.settings.hideFertility && phase === 'Ovulation') phase = 'Follicular';
      const petal = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      const isToday = i === todayIndex;
      petal.setAttribute('cx', 0);
      petal.setAttribute('cy', isToday ? -118 : -112);
      petal.setAttribute('rx', width);
      petal.setAttribute('ry', isToday ? 39 : 31);
      petal.setAttribute('transform', `rotate(${i * 360 / length})`);
      petal.setAttribute('class', `petal ${phase ? phase.toLowerCase() : 'unknown'}${isToday ? ' is-today' : ''}`);
      return petal;
    }));
    const marked = svg.querySelector('.is-today');
    if (marked) svg.append(marked);
  }

  function chips(container, names, type, group) {
    names.forEach(name => {
      const label = el('label');
      const input = el('input');
      input.type = type; input.name = group; input.value = name;
      const text = el('span');
      if (FACES[name]) {
        const face = el('i', FACES[name]);
        face.setAttribute('aria-hidden', 'true');
        text.append(face);
      }
      text.append(name);
      label.append(input, text);
      $(container).append(label);
    });
  }

  function renderToday() {
    const { settings, periods } = state;
    const p = B.predict(periods, settings);
    const hide = settings.hideFertility;
    $('fertile').hidden = $('fertile-warning').hidden = $('legend-fertile').hidden = $('key-ovulation').hidden = hide;
    $('doctor-note').hidden = !B.needsDoctorNote(periods);
    renderBloom(p);
    if (!p) {
      $('phase').textContent = 'No period logged yet';
      ['cycle-day', 'next-period', 'fertile', 'notes-estimate'].forEach(id => $(id).textContent = '');
      return;
    }
    const info = B.dayInfo(today, periods, settings, today);
    const late = B.daysLate(periods, settings, today);
    let phase = info.phase;
    if (hide && phase === 'Ovulation') phase = 'Mid-cycle';
    $('phase').textContent = late ? `Period is ${late} day${late === 1 ? '' : 's'} late`
      : phase ? `${phase} phase (${info.logged ? 'logged' : 'estimated'})` : 'Phase not estimated';
    $('cycle-day').replaceChildren(el('small', 'Cycle day'), el('strong', String(info.cycleDay)));
    const until = B.diff(today, p.next);
    $('next-period').textContent = p.irregular
      ? `Next period expected between ${nice(p.earliest)} and ${nice(p.latest)}`
      : `Next period expected ${nice(p.next)}` + (until > 0 ? ` (in ${until} day${until === 1 ? '' : 's'})` : until === 0 ? ' (today)' : '');
    $('fertile').hidden = hide || p.irregular;
    $('fertile').textContent = p.irregular ? ''
      : `Estimated fertile window ${nice(p.fertileStart)} to ${nice(p.fertileEnd)}; ovulation around ${nice(p.ovulation)}`;
    $('notes-estimate').textContent = p.irregular
      ? 'Your cycle lengths vary by more than 7 days, so only a date range is shown.'
      : p.early ? 'Early estimate: it improves after 3 completed cycles.' : '';
  }

  function renderCalendar() {
    const first = month + '-01';
    const [y, m] = month.split('-').map(Number);
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7;
    $('month-title').textContent = new Date(first + 'T00:00:00Z')
      .toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const grid = $('calendar');
    grid.replaceChildren(...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => el('span', d, 'dow')));
    for (let i = 0; i < offset; i++) grid.append(el('span'));
    for (let d = 0; d < count; d++) {
      const date = B.addDays(first, d);
      const info = B.dayInfo(date, state.periods, state.settings, today);
      const fertile = info.fertile && !state.settings.hideFertility;
      const logged = state.days[date] || state.moods.some(x => x.date === date);
      const marks = (info.logged ? '●' : info.predicted ? '○' : fertile ? '✿' : '') + (logged ? '♡' : '');
      const cell = el('button', undefined, 'day');
      cell.type = 'button';
      cell.append(el('span', String(d + 1)), el('small', marks));
      if (info.logged) cell.classList.add('period');
      else if (info.predicted) cell.classList.add('predicted');
      else if (fertile) cell.classList.add('fertile');
      if (date === today) cell.classList.add('now');
      cell.setAttribute('aria-label', [nice(date), info.logged && 'period', info.predicted && 'predicted period',
        fertile && 'estimated fertile', logged && 'has entries'].filter(Boolean).join(', '));
      cell.disabled = date > today;
      cell.addEventListener('click', () => {
        $('log-date').value = date;
        loadDay();
        show('log');
      });
      grid.append(cell);
    }
  }

  // Fill the day-level fields and list the mood entries for the chosen date.
  function loadDay() {
    const date = $('log-date').value;
    const day = state.days[date] || {};
    $('flow').value = day.flow || '';
    $('sleep').value = day.sleep ?? '';
    $('note').value = day.note || '';
    document.querySelectorAll('input[name=symptom]').forEach(i => i.checked = (day.symptoms || []).includes(i.value));
    renderEntries();
  }

  function renderEntries() {
    const date = $('log-date').value;
    $('day-entries').replaceChildren(...state.moods.filter(x => x.date === date).map(entry => {
      const li = el('li');
      li.append(el('span', `${entry.time ? entry.time + ' · ' : ''}${entry.mood}, ${entry.intensity}/5`),
        button('Remove', () => { state.moods.splice(state.moods.indexOf(entry), 1); save(); render(); }));
      return li;
    }));
  }

  function renderPeriods() {
    const list = B.sorted(state.periods).reverse();
    $('period-list').replaceChildren(...list.map((period, index) => {
      const li = el('li');
      const length = index > 0 ? `, ${B.diff(period.start, list[index - 1].start)}-day cycle${period.excluded ? ' (skipped)' : ''}` : '';
      li.append(el('span', `${nice(period.start)} to ${period.end ? nice(period.end) : 'not set'}${length}`));
      if (index > 0) li.append(button(period.excluded ? 'Include' : 'Skip cycle',
        () => { period.excluded = !period.excluded; save(); render(); }));
      li.append(button('Remove', () => {
        if (!confirm('Remove this period?')) return;
        state.periods.splice(state.periods.indexOf(period), 1); save(); render();
      }));
      return li;
    }));
  }

  function render() {
    const ready = Boolean(state.settings);
    $('onboarding').hidden = ready;
    $('app').hidden = !ready;
    if (!ready) return;
    $('hide-fertility').checked = Boolean(state.settings.hideFertility);
    renderToday(); renderCalendar(); renderPeriods(); renderEntries();
  }

  chips('moods', MOODS, 'radio', 'mood');
  chips('symptoms', SYMPTOMS, 'checkbox', 'symptom');
  ['ob-start', 'log-date', 'period-start', 'period-end'].forEach(id => $(id).max = today);
  $('log-date').value = today;

  $('onboarding-form').addEventListener('submit', e => {
    e.preventDefault();
    const settings = { cycleLength: Number($('ob-cycle').value), periodLength: Number($('ob-period').value), hideFertility: false };
    const period = { start: $('ob-start').value, end: null };
    const error = B.validatePeriod(period, [], settings, today);
    $('ob-error').textContent = error || '';
    if (error) return;
    state.settings = settings;
    state.periods = [period];
    save(); loadDay(); render(); show('today');
  });

  $('period-form').addEventListener('submit', e => {
    e.preventDefault();
    const start = $('period-start').value;
    const existing = state.periods.find(p => p.start === start);
    const period = { start, end: $('period-end').value || null, excluded: existing?.excluded };
    const error = B.validatePeriod(period, state.periods.filter(p => p !== existing), state.settings, today);
    $('period-error').textContent = error || '';
    if (error) return;
    if (existing) Object.assign(existing, period); else state.periods.push(period);
    e.target.reset(); save(); render();
  });

  $('log-form').addEventListener('submit', e => {
    e.preventDefault();
    const date = $('log-date').value;
    const mood = document.querySelector('input[name=mood]:checked');
    if (mood) {
      const time = date === today ? new Date().toTimeString().slice(0, 5) : '';
      state.moods.push({ date, time, mood: mood.value, intensity: Number($('intensity').value) });
      mood.checked = false;
    }
    const day = {
      flow: $('flow').value, sleep: $('sleep').value, note: $('note').value.trim(),
      symptoms: [...document.querySelectorAll('input[name=symptom]:checked')].map(i => i.value)
    };
    if (day.flow || day.sleep || day.note || day.symptoms.length) state.days[date] = day;
    else delete state.days[date];
    save(); render();
    $('log-status').textContent = 'Saved.';
  });

  $('log-date').addEventListener('change', () => { $('log-status').textContent = ''; loadDay(); });
  $('intensity').addEventListener('input', e => $('intensity-out').textContent = e.target.value);
  $('hide-fertility').addEventListener('change', e => { state.settings.hideFertility = e.target.checked; save(); render(); });

  const shiftMonth = by => {
    const [y, m] = month.split('-').map(Number);
    month = new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
    renderCalendar();
  };
  $('prev-month').addEventListener('click', () => shiftMonth(-1));
  $('next-month').addEventListener('click', () => shiftMonth(1));

  $('export').addEventListener('click', () => {
    const rows = [['type', 'date', 'end_or_time', 'value', 'intensity', 'flow', 'sleep', 'symptoms', 'note']];
    state.periods.forEach(p => rows.push(['period', p.start, p.end || '']));
    state.moods.forEach(m => rows.push(['mood', m.date, m.time, m.mood, m.intensity]));
    Object.entries(state.days).forEach(([date, d]) => rows.push(['day', date, '', '', '', d.flow, d.sleep, d.symptoms.join('; '), d.note]));
    const link = el('a');
    link.href = URL.createObjectURL(new Blob([rows.map(r => r.map(B.csvCell).join(',')).join('\n')], { type: 'text/csv' }));
    link.download = 'hermoodbloom-data.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  $('delete').addEventListener('click', () => {
    if (!confirm('Delete all your data from this browser? This cannot be undone.')) return;
    try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ }
    location.reload();
  });

  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));

  if (state.settings) loadDay();
  render();
  show('today');
})();
