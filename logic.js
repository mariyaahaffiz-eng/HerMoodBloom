// Pure date and prediction rules. No DOM, so they can be tested with Node.
(function (root) {
  const DAY = 86400000;
  const LUTEAL = 14;

  const toNum = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
  const toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
  const addDays = (iso, k) => toIso(toNum(iso) + k);
  const diff = (a, b) => toNum(b) - toNum(a);
  const median = xs => {
    const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  };
  const sorted = periods => [...periods].sort((a, b) => toNum(a.start) - toNum(b.start));

  function periodEnd(p, settings) {
    return p.end || addDays(p.start, settings.periodLength - 1);
  }

  // A cycle marked "excluded" is the one that starts with that period.
  function cycleLengths(periods) {
    const s = sorted(periods), out = [];
    for (let i = 0; i < s.length - 1; i++) {
      if (!s[i].excluded) out.push(diff(s[i].start, s[i + 1].start));
    }
    return out;
  }

  function predict(periods, settings) {
    if (!periods.length) return null;
    const last = sorted(periods).at(-1);
    const recent = cycleLengths(periods).slice(-6);
    const length = recent.length ? median(recent) : settings.cycleLength;
    const irregular = recent.length >= 2 && Math.max(...recent) - Math.min(...recent) > 7;
    const next = addDays(last.start, length);
    const result = {
      lastStart: last.start, length, next, irregular,
      early: recent.length < 3,
      earliest: irregular ? addDays(last.start, Math.min(...recent)) : next,
      latest: irregular ? addDays(last.start, Math.max(...recent)) : next,
      ovulation: null, fertileStart: null, fertileEnd: null
    };
    if (!irregular) {
      result.ovulation = addDays(next, -LUTEAL);
      result.fertileStart = addDays(result.ovulation, -5);
      result.fertileEnd = addDays(result.ovulation, 1);
    }
    return result;
  }

  // What we can say about one date, given the logged periods and "today".
  function dayInfo(date, periods, settings, today) {
    const info = { cycleDay: null, phase: null, logged: false, predicted: false, fertile: false };
    const s = sorted(periods);
    let i = -1;
    while (i + 1 < s.length && diff(s[i + 1].start, date) >= 0) i++;
    if (i < 0) return info;

    const current = s[i], following = s[i + 1], p = predict(periods, settings);
    info.cycleDay = diff(current.start, date) + 1;

    if (diff(date, periodEnd(current, settings)) >= 0) {
      // Without an end date, only days up to today count as logged.
      if (current.end || diff(date, today) >= 0) info.logged = true;
      else info.predicted = true;
      info.phase = 'Menstrual';
      return info;
    }

    let next;
    if (following) {
      next = following.start;
      if (current.excluded) return info;
    } else {
      if (p.irregular) {
        info.predicted = diff(p.earliest, date) >= 0 && diff(date, p.latest) >= 0 && diff(today, date) > 0;
        return info;
      }
      next = p.next;
      if (diff(next, date) >= 0) {
        // Future cycles are projected; today and the past are not (the period is late).
        if (diff(today, date) <= 0) return info;
        const k = diff(next, date);
        if (k >= p.length * 3) return info;
        info.cycleDay = null;
        info.predicted = k % p.length < settings.periodLength;
        return info;
      }
    }

    const ovulation = addDays(next, -LUTEAL);
    const fromOvulation = diff(ovulation, date);
    info.phase = fromOvulation < -1 ? 'Follicular' : fromOvulation <= 1 ? 'Ovulation' : 'Luteal';
    info.fertile = fromOvulation >= -5 && fromOvulation <= 1;
    return info;
  }

  function daysLate(periods, settings, today) {
    const p = predict(periods, settings);
    return p ? Math.max(0, diff(p.latest, today)) : 0;
  }

  // Returns an error message, or null if the period can be saved.
  function validatePeriod(period, others, settings, today) {
    if (!period.start) return 'Choose a start date.';
    if (diff(period.start, today) < 0) return 'The start date cannot be in the future.';
    if (period.end) {
      if (diff(period.end, today) < 0) return 'The end date cannot be in the future.';
      if (diff(period.start, period.end) < 0) return 'The end date is before the start date.';
      if (diff(period.start, period.end) > 14) return 'That period is over 15 days. Check the dates.';
    }
    const end = periodEnd(period, settings);
    const clash = others.some(o =>
      diff(o.start, end) >= 0 && diff(period.start, periodEnd(o, settings)) >= 0);
    return clash ? 'These dates overlap a period you already logged.' : null;
  }

  function needsDoctorNote(periods) {
    const odd = cycleLengths(periods).slice(-6).filter(n => n < 24 || n > 38).length;
    const long = sorted(periods).slice(-6).filter(p => p.end && diff(p.start, p.end) + 1 > 8).length;
    return odd >= 2 || long >= 2;
  }

  // Quote every cell, and stop spreadsheet apps running text as a formula.
  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  const api = { addDays, diff, median, cycleLengths, predict, dayInfo, daysLate,
    validatePeriod, needsDoctorNote, periodEnd, sorted, csvCell };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Bloom = api;
})(this);
