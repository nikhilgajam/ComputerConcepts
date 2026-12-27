/* ============================================================================
   i18n, Localization & Design Systems Studio — Pure Engines
   window.I18nEngines (zero dependencies, browser + Node VM compatible)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. TIMEZONE, DST & ISO-8601 ENGINE
     ------------------------------------------------------------------------ */
  const TIMEZONES = [
    { id: 'UTC', label: 'UTC', city: 'Coordinated Universal', note: 'Reference epoch, zero offset, never observes DST' },
    { id: 'America/New_York', label: 'New York', city: 'US Eastern', note: 'EST (-05:00) / EDT (-04:00), 2nd Sun Mar & 1st Sun Nov' },
    { id: 'Europe/London', label: 'London', city: 'UK', note: 'GMT (+00:00) / BST (+01:00), last Sun Mar & last Sun Oct' },
    { id: 'Asia/Kolkata', label: 'Kolkata', city: 'India', note: 'IST (+05:30) half-hour offset, no DST' },
    { id: 'Asia/Tokyo', label: 'Tokyo', city: 'Japan', note: 'JST (+09:00), no DST' },
    { id: 'Australia/Sydney', label: 'Sydney', city: 'Australia NSW', note: 'AEST (+10:00) / AEDT (+11:00), southern hemisphere DST' },
    { id: 'America/Sao_Paulo', label: 'São Paulo', city: 'Brazil', note: 'BRT (-03:00), DST abolished in 2019' },
    { id: 'Pacific/Auckland', label: 'Auckland', city: 'New Zealand', note: 'NZST (+12:00) / NZDT (+13:00), crosses date line ahead' }
  ];

  const DST_PRESETS = [
    { id: 'ny-gap', label: 'NY Spring-Forward Gap (02:30)', tz: 'America/New_York', year: 2026, month: 3, day: 8, hour: 2, minute: 30 },
    { id: 'ny-fold', label: 'NY Fall-Back Ambiguous (01:30)', tz: 'America/New_York', year: 2026, month: 11, day: 1, hour: 1, minute: 30 },
    { id: 'ldn-gap', label: 'London Spring Gap (01:30)', tz: 'Europe/London', year: 2026, month: 3, day: 29, hour: 1, minute: 30 },
    { id: 'ldn-fold', label: 'London Fall Fold (01:30)', tz: 'Europe/London', year: 2026, month: 10, day: 25, hour: 1, minute: 30 },
    { id: 'syd-gap', label: 'Sydney Spring Gap (02:30)', tz: 'Australia/Sydney', year: 2026, month: 10, day: 4, hour: 2, minute: 30 },
    { id: 'syd-fold', label: 'Sydney Fall Fold (02:30)', tz: 'Australia/Sydney', year: 2026, month: 4, day: 5, hour: 2, minute: 30 },
    { id: 'ist-half', label: 'Kolkata Half-Hour (+05:30)', tz: 'Asia/Kolkata', year: 2026, month: 7, day: 15, hour: 14, minute: 30 },
    { id: 'npt-qtr', label: 'Kathmandu Quarter-Hour (+05:45)', tz: 'Asia/Kathmandu', year: 2026, month: 7, day: 15, hour: 14, minute: 45 }
  ];

  function pad2(n) { return String(Math.trunc(n)).padStart(2, '0'); }

  function formatOffset(offsetMinutes) {
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(Math.round(offsetMinutes));
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `${sign}${pad2(h)}:${pad2(m)}`;
  }

  function getZonedParts(date, timeZone) {
    const dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short'
    });
    const parts = {};
    for (const p of dtf.formatToParts(date)) {
      parts[p.type] = p.value;
    }
    const hour = parts.hour === '24' ? 0 : parseInt(parts.hour, 10);
    const year = parseInt(parts.year, 10);
    const month = parseInt(parts.month, 10);
    const day = parseInt(parts.day, 10);
    const minute = parseInt(parts.minute, 10);
    const second = parseInt(parts.second, 10);
    const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
    // Discard sub-second ms from date when computing offset
    const baseUtcMs = Math.floor(date.getTime() / 1000) * 1000;
    const offsetMinutes = Math.round((asUtcMs - baseUtcMs) / 60000);

    let zoneName = '';
    try {
      const znParts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(date);
      const found = znParts.find((x) => x.type === 'timeZoneName');
      zoneName = found ? found.value : timeZone;
    } catch (_) {
      zoneName = timeZone;
    }

    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      weekday: parts.weekday || '',
      offsetMinutes,
      offsetLabel: formatOffset(offsetMinutes),
      zoneName,
      isoLocal: `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
      displayDate: `${year}-${pad2(month)}-${pad2(day)}`,
      displayTime: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`
    };
  }

  function isDstActive(date, timeZone) {
    const y = date.getUTCFullYear();
    const jan = getZonedParts(new Date(Date.UTC(y, 0, 15, 12, 0, 0)), timeZone).offsetMinutes;
    const jul = getZonedParts(new Date(Date.UTC(y, 6, 15, 12, 0, 0)), timeZone).offsetMinutes;
    const stdOffset = Math.min(jan, jul);
    const cur = getZonedParts(date, timeZone).offsetMinutes;
    return jan !== jul && cur > stdOffset;
  }

  function compareTimezones(utcInput) {
    const date = utcInput instanceof Date ? utcInput : new Date(utcInput);
    const utcDayKey = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    return TIMEZONES.map((tz) => {
      const p = getZonedParts(date, tz.id);
      const localDayKey = Date.UTC(p.year, p.month - 1, p.day);
      const dayDelta = Math.round((localDayKey - utcDayKey) / 86400000);
      return {
        ...tz,
        ...p,
        isDst: isDstActive(date, tz.id),
        dayDelta,
        dayDeltaLabel: dayDelta === 0 ? 'Same day' : dayDelta > 0 ? `+${dayDelta} day` : `${dayDelta} day`,
        fractionalHour: (Math.abs(p.offsetMinutes) % 60) !== 0
      };
    });
  }

  function wallMatches(parts, target) {
    return parts.year === target.year &&
      parts.month === target.month &&
      parts.day === target.day &&
      parts.hour === target.hour &&
      parts.minute === target.minute;
  }

  /**
   * Accurately detects valid, non-existent (DST spring-forward gap),
   * and ambiguous (DST fall-back fold) local wall-clock times in any IANA zone.
   */
  function analyzeWallTime(opts) {
    const { year, month, day, hour, minute, timeZone } = opts;
    const target = { year: Number(year), month: Number(month), day: Number(day), hour: Number(hour), minute: Number(minute) };
    const guessUtcMs = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute, 0);

    // Sample unique offsets within [-36h, +36h] around the guess at 30-min cadence
    const seenOffsets = new Set();
    const candidates = [];
    const stepMs = 30 * 60000;
    for (let delta = -36 * 3600000; delta <= 36 * 3600000; delta += stepMs) {
      const probe = new Date(guessUtcMs + delta);
      const off = getZonedParts(probe, timeZone).offsetMinutes;
      if (!seenOffsets.has(off)) {
        seenOffsets.add(off);
        candidates.push(off);
      }
    }

    const matches = [];
    const matchUtcSet = new Set();
    for (const off of candidates) {
      const candMs = guessUtcMs - off * 60000;
      if (matchUtcSet.has(candMs)) continue;
      const p = getZonedParts(new Date(candMs), timeZone);
      if (wallMatches(p, target)) {
        matchUtcSet.add(candMs);
        matches.push({
          utcIso: new Date(candMs).toISOString(),
          utcMs: candMs,
          offsetMinutes: p.offsetMinutes,
          offsetLabel: p.offsetLabel,
          zoneName: p.zoneName,
          isDst: isDstActive(new Date(candMs), timeZone),
          local: p.isoLocal
        });
      }
    }
    matches.sort((a, b) => a.utcMs - b.utcMs);

    const wallStr = `${target.year}-${pad2(target.month)}-${pad2(target.day)} ${pad2(target.hour)}:${pad2(target.minute)}`;

    if (matches.length === 1) {
      return {
        status: 'valid',
        timeZone,
        wallStr,
        matches,
        explanation: `Unambiguous local time in ${timeZone}. Maps to exactly one UTC instant (${matches[0].utcIso}).`
      };
    }

    if (matches.length >= 2) {
      return {
        status: 'ambiguous',
        timeZone,
        wallStr,
        matches,
        explanation: `Fall-back DST fold! ${wallStr} occurs ${matches.length} times in ${timeZone}: first at ${matches[0].offsetLabel} (${matches[0].zoneName}) and again after clocks turn back at ${matches[1].offsetLabel} (${matches[1].zoneName}).`
      };
    }

    // Non-existent (Spring-forward gap): locate exact transition minute around guess
    const sortedOffsets = [...candidates].sort((a, b) => a - b);
    const beforeOff = sortedOffsets[0];
    const afterOff = sortedOffsets[sortedOffsets.length - 1];
    // Approximate shifted instant using pre-transition offset
    const naivePre = new Date(guessUtcMs - beforeOff * 60000);
    const naivePreParts = getZonedParts(naivePre, timeZone);
    const naivePost = new Date(guessUtcMs - afterOff * 60000);
    const naivePostParts = getZonedParts(naivePost, timeZone);

    // Binary search exact jump minute in [guess - 26h, guess + 26h]
    let transition = null;
    for (let m = -26 * 60; m < 26 * 60; m += 15) {
      const t1 = new Date(guessUtcMs + m * 60000);
      const t2 = new Date(guessUtcMs + (m + 15) * 60000);
      const o1 = getZonedParts(t1, timeZone).offsetMinutes;
      const o2 = getZonedParts(t2, timeZone).offsetMinutes;
      if (o2 > o1) {
        let lo = t1.getTime();
        let hi = t2.getTime();
        while (hi - lo > 60000) {
          const mid = lo + Math.floor((hi - lo) / 120000) * 60000;
          if (getZonedParts(new Date(mid), timeZone).offsetMinutes === o1) lo = mid;
          else hi = mid;
        }
        const preP = getZonedParts(new Date(lo), timeZone);
        const postP = getZonedParts(new Date(hi), timeZone);
        transition = {
          utcIso: new Date(hi).toISOString(),
          fromLocal: preP.isoLocal,
          fromOffset: preP.offsetLabel,
          toLocal: postP.isoLocal,
          toOffset: postP.offsetLabel,
          gapMinutes: o2 - o1
        };
        break;
      }
    }

    return {
      status: 'nonexistent',
      timeZone,
      wallStr,
      matches: [],
      transition,
      shiftedForward: { utcIso: naivePre.toISOString(), local: naivePreParts.isoLocal, offsetLabel: naivePreParts.offsetLabel },
      shiftedBackward: { utcIso: naivePost.toISOString(), local: naivePostParts.isoLocal, offsetLabel: naivePostParts.offsetLabel },
      explanation: `Spring-forward DST gap! ${wallStr} never existed on clocks in ${timeZone}.` +
        (transition ? ` Clocks jumped ${transition.gapMinutes} min from ${transition.fromLocal} (${transition.fromOffset}) directly to ${transition.toLocal} (${transition.toOffset}).` : '')
    };
  }

  function getISOWeekInfo(dateInput) {
    const d = dateInput instanceof Date ? new Date(Date.UTC(dateInput.getUTCFullYear(), dateInput.getUTCMonth(), dateInput.getUTCDate())) : new Date(dateInput);
    const dayNum = d.getUTCDay() || 7; // Mon=1..Sun=7
    const thursday = new Date(d.getTime());
    thursday.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const isoYear = thursday.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const isoWeek = Math.ceil((((thursday - yearStart) / 86400000) + 1) / 7);
    const calYear = d.getUTCFullYear();
    const calMonth = pad2(d.getUTCMonth() + 1);
    const calDay = pad2(d.getUTCDate());
    return {
      calendarDate: `${calYear}-${calMonth}-${calDay}`,
      calendarYear: calYear,
      isoYear,
      isoWeek,
      isoDay: dayNum,
      isoWeekString: `${isoYear}-W${pad2(isoWeek)}-${dayNum}`,
      buggyYYYYFormat: `${isoYear}-${calMonth}-${calDay}`,
      correctYyyyFormat: `${calYear}-${calMonth}-${calDay}`,
      mismatch: isoYear !== calYear
    };
  }

  /* ------------------------------------------------------------------------
     2. CLDR PLURAL RULES ENGINE (Intl.PluralRules)
     ------------------------------------------------------------------------ */
  const PLURAL_LOCALES = [
    {
      code: 'en', name: 'English', sampleUnit: 'item',
      templates: {
        cardinal: { one: '{n} item', other: '{n} items' },
        ordinal: { one: '{n}st place', two: '{n}nd place', few: '{n}rd place', other: '{n}th place' }
      }
    },
    {
      code: 'fr', name: 'French', sampleUnit: 'élément',
      templates: {
        cardinal: { one: '{n} élément', many: '{n} d’éléments', other: '{n} éléments' },
        ordinal: { one: '{n}er', other: '{n}e' }
      }
    },
    {
      code: 'ru', name: 'Russian', sampleUnit: 'файл',
      templates: {
        cardinal: { one: '{n} файл', few: '{n} файла', many: '{n} файлов', other: '{n} файла' },
        ordinal: { other: '{n}-й' }
      }
    },
    {
      code: 'pl', name: 'Polish', sampleUnit: 'plik',
      templates: {
        cardinal: { one: '{n} plik', few: '{n} pliki', many: '{n} plików', other: '{n} pliku' },
        ordinal: { other: '{n}.' }
      }
    },
    {
      code: 'ar', name: 'Arabic', sampleUnit: 'عنصر',
      templates: {
        cardinal: {
          zero: 'لا توجد عناصر ({n})',
          one: 'عنصر واحد ({n})',
          two: 'عنصران ({n})',
          few: '{n} عناصر',
          many: '{n} عنصرًا',
          other: '{n} عنصر'
        },
        ordinal: { other: 'المرتبة {n}' }
      }
    },
    {
      code: 'ja', name: 'Japanese', sampleUnit: '件',
      templates: {
        cardinal: { other: '{n}件のアイテム' },
        ordinal: { other: '{n}番目' }
      }
    }
  ];

  const CLDR_ORDER = ['zero', 'one', 'two', 'few', 'many', 'other'];

  function evaluatePlural(locale, n, type) {
    const ruleType = type === 'ordinal' ? 'ordinal' : 'cardinal';
    const num = Number(n);
    const pr = new Intl.PluralRules(locale, { type: ruleType });
    const category = pr.select(num);
    const categories = pr.resolvedOptions().pluralCategories
      .slice()
      .sort((a, b) => CLDR_ORDER.indexOf(a) - CLDR_ORDER.indexOf(b));
    const meta = PLURAL_LOCALES.find((l) => l.code === locale);
    const tplMap = meta && meta.templates[ruleType] ? meta.templates[ruleType] : { other: '{n}' };
    const tpl = tplMap[category] || tplMap.other || '{n}';
    const formattedNum = new Intl.NumberFormat(locale).format(num);
    return {
      locale,
      type: ruleType,
      n: num,
      category,
      categories,
      template: tpl,
      message: tpl.replace(/\{n\}/g, formattedNum)
    };
  }

  function pluralMatrix(values, type) {
    return PLURAL_LOCALES.map((loc) => ({
      code: loc.code,
      name: loc.name,
      categories: new Intl.PluralRules(loc.code, { type: type === 'ordinal' ? 'ordinal' : 'cardinal' })
        .resolvedOptions().pluralCategories
        .slice()
        .sort((a, b) => CLDR_ORDER.indexOf(a) - CLDR_ORDER.indexOf(b)),
      cells: values.map((v) => evaluatePlural(loc.code, v, type))
    }));
  }

  /* ------------------------------------------------------------------------
     3. NUMBERS, CURRENCIES, FLOAT MONEY & ROUNDING ENGINE
     ------------------------------------------------------------------------ */
  const NUMBER_LOCALES = [
    { code: 'en-US', label: 'English (US)', currency: 'USD', note: 'Comma groups, dot decimal, 2 decimals' },
    { code: 'de-DE', label: 'German', currency: 'EUR', note: 'Dot groups, comma decimal, symbol after' },
    { code: 'en-IN', label: 'English (India)', currency: 'INR', note: 'Lakh/Crore 2-2-3 grouping: 12,34,567.89' },
    { code: 'fr-FR', label: 'French', currency: 'EUR', note: 'Narrow NBSP groups, comma decimal' },
    { code: 'ja-JP', label: 'Japanese', currency: 'JPY', note: 'Zero minor units (¥1,234,568)' },
    { code: 'ar-EG', label: 'Arabic (Egypt)', currency: 'EGP', note: 'Arabic-Indic digits & RTL markers' },
    { code: 'zh-CN', label: 'Chinese (CN)', currency: 'CNY', note: 'Dot decimal, compact 万/亿 units' }
  ];

  function formatNumberLocale(value, locale, options) {
    const num = Number(value);
    const meta = NUMBER_LOCALES.find((l) => l.code === locale) || NUMBER_LOCALES[0];
    const opts = options || {};
    const style = opts.style || 'currency';
    const nfOpts = { notation: opts.notation || 'standard' };
    if (style === 'currency') {
      nfOpts.style = 'currency';
      nfOpts.currency = opts.currency || meta.currency;
      nfOpts.currencyDisplay = opts.currencyDisplay || 'symbol';
    } else if (style === 'percent') {
      nfOpts.style = 'percent';
      nfOpts.maximumFractionDigits = 2;
    } else {
      nfOpts.style = 'decimal';
      nfOpts.maximumFractionDigits = 4;
    }
    const nf = new Intl.NumberFormat(locale, nfOpts);
    const parts = nf.formatToParts(num);
    const decimalSep = (parts.find((p) => p.type === 'decimal') || {}).value || '(none)';
    const groupSep = (parts.find((p) => p.type === 'group') || {}).value || '(none)';
    return {
      locale,
      label: meta.label,
      currency: meta.currency,
      note: meta.note,
      formatted: nf.format(num),
      decimalSep,
      groupSep,
      parts,
      resolved: nf.resolvedOptions()
    };
  }

  function simulateFloatMoneyTrap() {
    const cases = [
      { label: '0.10 + 0.20', floatVal: 0.1 + 0.2, expected: '0.30', minorA: 10, minorB: 20, op: '+' },
      { label: '19.99 × 3', floatVal: 19.99 * 3, expected: '59.97', minorResult: 1999 * 3 },
      { label: '0.07 × 100', floatVal: 0.07 * 100, expected: '7.00', minorResult: 7 * 100 },
      { label: '1.14 × 100', floatVal: 1.14 * 100, expected: '114.00', minorResult: 114 * 100 },
      { label: '10.00 - 9.90', floatVal: 10.0 - 9.9, expected: '0.10', minorResult: 1000 - 990 },
      { label: '0.14 + 0.01', floatVal: 0.14 + 0.01, expected: '0.15', minorResult: 14 + 1 }
    ];
    return cases.map((c) => {
      const minorCents = c.minorResult !== undefined ? c.minorResult : (c.minorA + c.minorB);
      const exactStr = (minorCents / 100).toFixed(2);
      const floatStr = String(c.floatVal);
      return {
        label: c.label,
        floatRaw: floatStr,
        floatEqExpected: c.floatVal === Number(c.expected),
        minorUnits: `${minorCents}¢`,
        exactDecimal: exactStr
      };
    });
  }

  /**
   * Exact decimal string rounding supporting:
   *  - 'half-even' (Banker's rounding: 2.5 -> 2, 3.5 -> 4)
   *  - 'half-up'   (round half away from zero: 2.5 -> 3, -2.5 -> -3)
   *  - 'half-ceil' (round half toward +infinity: 2.5 -> 3, -2.5 -> -2)
   *  - 'trunc'     (toward zero)
   */
  function roundDecimal(value, decimals, mode) {
    const dec = Math.max(0, Math.trunc(decimals || 0));
    const str = typeof value === 'string' ? value.trim() : String(value);
    const num = Number(str);
    if (!Number.isFinite(num)) return NaN;
    const neg = str.startsWith('-') ? -1 : 1;
    const absStr = str.replace(/^[+-]/, '');
    let intPart = '0';
    let fracPart = '';
    if (absStr.includes('e') || absStr.includes('E')) {
      const fixed = Math.abs(num).toFixed(Math.max(dec + 8, 12));
      [intPart, fracPart = ''] = fixed.split('.');
    } else {
      [intPart, fracPart = ''] = absStr.split('.');
    }
    const padded = fracPart.padEnd(dec + 1, '0');
    const keepDigits = (intPart + padded.slice(0, dec)).replace(/^0+/, '') || '0';
    const nextDigit = parseInt(padded[dec], 10);
    const restNonZero = /[1-9]/.test(padded.slice(dec + 1));

    let keep = BigInt(keepDigits);
    let roundAway = false;
    if (mode === 'trunc') {
      roundAway = false;
    } else if (nextDigit > 5) {
      roundAway = true;
    } else if (nextDigit === 5) {
      if (restNonZero) {
        roundAway = true;
      } else if (mode === 'half-even') {
        roundAway = (keep % 2n) === 1n;
      } else if (mode === 'half-up') {
        roundAway = true;
      } else if (mode === 'half-ceil') {
        roundAway = neg > 0;
      }
    }
    if (roundAway) keep += 1n;
    const scaled = keep === 0n ? 0 : Number(keep) / Math.pow(10, dec);
    return keep === 0n ? 0 : neg * scaled;
  }

  function roundingComparison(values, decimals) {
    return values.map((v) => ({
      input: String(v),
      halfEven: roundDecimal(v, decimals, 'half-even'),
      halfUp: roundDecimal(v, decimals, 'half-up'),
      halfCeil: roundDecimal(v, decimals, 'half-ceil'),
      trunc: roundDecimal(v, decimals, 'trunc')
    }));
  }

  /* ------------------------------------------------------------------------
     4. BIDI & RTL ENGINE (Simplified UAX #9 visualizer)
     ------------------------------------------------------------------------ */
  const BIDI_PRESETS = [
    { id: 'order', label: 'Arabic + Brand + Order #', baseDir: 'rtl', text: 'تم شحن طلبك من Acme Store رقم #4821 بنجاح!' },
    { id: 'path', label: 'Hebrew + API Route', baseDir: 'rtl', text: 'שגיאה בקריאה ל־/api/v2/users (404)!' },
    { id: 'price', label: 'Arabic + Price & Discount', baseDir: 'rtl', text: 'السعر الآن $49.99 بدلًا من -25%.' },
    { id: 'embed', label: 'English + Arabic User Name', baseDir: 'ltr', text: 'User "أحمد علي" posted 3 new comments.' }
  ];

  function getBidiClass(ch) {
    const cp = ch.codePointAt(0);
    // Hebrew (0590-05FF), Arabic (0600-06FF, 0750-077F, 08A0-08FF, FB50-FDFF, FE70-FEFF)
    if ((cp >= 0x0590 && cp <= 0x05FF) || (cp >= 0x0600 && cp <= 0x06FF) ||
        (cp >= 0x0750 && cp <= 0x077F) || (cp >= 0x08A0 && cp <= 0x08FF) ||
        (cp >= 0xFB50 && cp <= 0xFDFF) || (cp >= 0xFE70 && cp <= 0xFEFF)) {
      if (cp >= 0x0660 && cp <= 0x0669) return 'AN';
      return 'R';
    }
    if ((cp >= 0x0041 && cp <= 0x005A) || (cp >= 0x0061 && cp <= 0x007A) ||
        (cp >= 0x00C0 && cp <= 0x024F)) {
      return 'L';
    }
    if (cp >= 0x0030 && cp <= 0x0039) return 'EN';
    if (ch === ' ' || ch === '\t') return 'WS';
    return 'ON';
  }

  function analyzeBidiString(text, baseDir) {
    const chars = Array.from(text || '').map((ch, idx) => ({
      index: idx,
      char: ch,
      codePoint: 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'),
      cls: getBidiClass(ch)
    }));
    // Group into directional runs for pedagogical logical-vs-visual reordering
    const runs = [];
    for (const c of chars) {
      let runDir = baseDir === 'rtl' ? 'rtl' : 'ltr';
      if (c.cls === 'R') runDir = 'rtl';
      else if (c.cls === 'L' || c.cls === 'EN' || c.cls === 'AN') runDir = 'ltr';
      else if (runs.length) runDir = runs[runs.length - 1].dir;
      if (runs.length && runs[runs.length - 1].dir === runDir && runs[runs.length - 1].kind === (c.cls === 'EN' ? 'EN' : runDir)) {
        runs[runs.length - 1].chars.push(c);
      } else {
        runs.push({ dir: runDir, kind: c.cls === 'EN' ? 'EN' : runDir, chars: [c] });
      }
    }
    const visualRuns = baseDir === 'rtl' ? runs.slice().reverse() : runs.slice();
    const counts = { R: 0, L: 0, EN: 0, AN: 0, WS: 0, ON: 0 };
    for (const c of chars) counts[c.cls] = (counts[c.cls] || 0) + 1;
    return { baseDir: baseDir === 'rtl' ? 'rtl' : 'ltr', chars, runs, visualRuns, counts };
  }

  /* ------------------------------------------------------------------------
     5. ICU MESSAGEFORMAT & PSEUDO-LOCALIZATION ENGINE
     ------------------------------------------------------------------------ */
  const ICU_PRESETS = [
    {
      id: 'inbox',
      label: 'Inbox (plural + name)',
      locale: 'en',
      pattern: '{name} has {count, plural, =0 {no unread messages} one {# unread message} other {# unread messages}}.',
      vars: { name: 'Maya', count: 3, gender: 'female' }
    },
    {
      id: 'activity',
      label: 'Team Activity (select + plural)',
      locale: 'en',
      pattern: '{gender, select, female {{name} shared her} male {{name} shared his} other {{name} shared their}} {count, plural, =0 {empty folder} one {# design file} other {# design files}}.',
      vars: { name: 'Alex', count: 4, gender: 'other' }
    },
    {
      id: 'ru-plural',
      label: 'Russian Plural (one/few/many)',
      locale: 'ru',
      pattern: 'Выбрано: {count, plural, =0 {нет файлов} one {# файл} few {# файла} many {# файлов} other {# файла}}.',
      vars: { name: 'Ivan', count: 21, gender: 'male' }
    },
    {
      id: 'ar-plural',
      label: 'Arabic 6-Category Plural',
      locale: 'ar',
      pattern: '{count, plural, zero {لا توجد رسائل} one {رسالة واحدة} two {رسالتان} few {# رسائل} many {# رسالة} other {# رسالة}}',
      vars: { name: 'Sara', count: 2, gender: 'female' }
    }
  ];

  function parseIcuMessage(pattern) {
    const src = String(pattern || '');
    let pos = 0;

    function skipWs() { while (pos < src.length && /\s/.test(src[pos])) pos++; }
    function readIdent() {
      skipWs();
      const start = pos;
      while (pos < src.length && /[^\s,{}]/.test(src[pos])) pos++;
      return src.slice(start, pos);
    }

    function parseNodes(inPlural) {
      const nodes = [];
      let textBuf = '';
      function flush() { if (textBuf) { nodes.push({ type: 'text', value: textBuf }); textBuf = ''; } }

      while (pos < src.length) {
        const ch = src[pos];
        if (ch === '}') break;
        if (ch === '#' && inPlural) {
          flush();
          nodes.push({ type: 'pound' });
          pos++;
          continue;
        }
        if (ch === '{') {
          flush();
          pos++; // consume '{'
          const name = readIdent();
          skipWs();
          if (src[pos] === '}') {
            pos++;
            nodes.push({ type: 'var', name });
          } else if (src[pos] === ',') {
            pos++;
            const kind = readIdent();
            skipWs();
            if (src[pos] !== ',') throw new Error(`Expected ',' after ${kind} at index ${pos}`);
            pos++;
            const branches = {};
            while (pos < src.length) {
              skipWs();
              if (src[pos] === '}') { pos++; break; }
              const key = readIdent();
              skipWs();
              if (src[pos] !== '{') throw new Error(`Expected '{' for branch "${key}" at index ${pos}`);
              pos++;
              branches[key] = parseNodes(kind === 'plural' || kind === 'selectordinal');
              if (src[pos] !== '}') throw new Error(`Unclosed branch "${key}"`);
              pos++;
            }
            nodes.push({ type: kind, name, branches });
          } else {
            throw new Error(`Malformed placeholder "${name}" at index ${pos}`);
          }
          continue;
        }
        textBuf += ch;
        pos++;
      }
      flush();
      return nodes;
    }

    const ast = parseNodes(false);
    if (pos !== src.length) throw new Error(`Unexpected '}' at index ${pos}`);
    return ast;
  }

  function formatIcuMessage(pattern, vars, locale) {
    const loc = locale || 'en';
    const data = vars || {};
    const ast = parseIcuMessage(pattern);

    function evalNodes(nodes, pluralCount) {
      let out = '';
      for (const n of nodes) {
        if (n.type === 'text') out += n.value;
        else if (n.type === 'pound') out += new Intl.NumberFormat(loc).format(pluralCount);
        else if (n.type === 'var') out += data[n.name] !== undefined ? String(data[n.name]) : `{${n.name}}`;
        else if (n.type === 'plural' || n.type === 'selectordinal') {
          const val = Number(data[n.name] ?? 0);
          const exactKey = '=' + val;
          const pr = new Intl.PluralRules(loc, { type: n.type === 'selectordinal' ? 'ordinal' : 'cardinal' });
          const cat = pr.select(val);
          const branch = n.branches[exactKey] || n.branches[cat] || n.branches.other || [];
          out += evalNodes(branch, val);
        } else if (n.type === 'select') {
          const key = String(data[n.name] ?? 'other');
          const branch = n.branches[key] || n.branches.other || [];
          out += evalNodes(branch, pluralCount);
        } else {
          out += data[n.name] !== undefined ? String(data[n.name]) : `{${n.name}}`;
        }
      }
      return out;
    }

    return evalNodes(ast, 0);
  }

  const PSEUDO_MAP = {
    a: 'á', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ğ', h: 'ĥ', i: 'î', j: 'ĵ',
    k: 'ķ', l: 'ļ', m: 'ɱ', n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ř', s: 'š', t: 'ŧ',
    u: 'ü', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
    A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ğ', H: 'Ĥ', I: 'Î', J: 'Ĵ',
    K: 'Ķ', L: 'Ļ', M: 'Ṁ', N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ř', S: 'Š', T: 'Ŧ',
    U: 'Ü', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž'
  };

  /**
   * Pseudo-localizes prose while strictly preserving {placeholders} and <tags>.
   */
  function pseudoLocalize(text, options) {
    const opts = options || {};
    const expandPct = opts.expandPct !== undefined ? Number(opts.expandPct) : 35;
    const brackets = opts.brackets !== false;
    const src = String(text || '');

    // Tokenize into protected tokens ({...}, <...>) and translatable prose
    const tokenRe = /(\{[a-zA-Z0-9_]+\}|<[^>]+>)/g;
    const parts = src.split(tokenRe);
    let proseLen = 0;

    const accentParts = parts.map((seg) => {
      if (!seg) return '';
      if (/^\{[a-zA-Z0-9_]+\}$/.test(seg) || /^<[^>]+>$/.test(seg)) {
        return seg; // preserve placeholder / HTML tag untouched!
      }
      proseLen += seg.length;
      return Array.from(seg).map((ch) => PSEUDO_MAP[ch] || ch).join('');
    });

    let body = accentParts.join('');
    const targetExtra = Math.round(proseLen * (expandPct / 100));
    if (targetExtra > 0) {
      // Stretch prose deterministically using accented vowel repeats / filler markers
      let filler = '';
      const unit = ' ~ëñđ';
      while (filler.length < targetExtra) filler += unit;
      filler = filler.slice(0, targetExtra);
      // Insert expansion after the last prose segment (keeps trailing punctuation neat)
      body = body + filler;
    }

    const result = brackets ? `[${body}]` : body;
    return {
      original: src,
      pseudo: result,
      originalLength: src.length,
      pseudoLength: result.length,
      expansionPct: src.length ? Math.round(((result.length - src.length) / src.length) * 100) : 0
    };
  }

  /* ------------------------------------------------------------------------
     6. FLUID TYPOGRAPHY (clamp()) & SPACING SCALE ENGINE
     ------------------------------------------------------------------------ */
  const TYPE_RATIOS = [
    { value: 1.125, name: 'Minor Second' },
    { value: 1.200, name: 'Minor Third' },
    { value: 1.250, name: 'Major Third' },
    { value: 1.333, name: 'Perfect Fourth' },
    { value: 1.414, name: 'Augmented Fourth' },
    { value: 1.500, name: 'Perfect Fifth' },
    { value: 1.618, name: 'Golden Ratio' }
  ];

  function calcClamp(opts) {
    const minPx = Number(opts.minPx);
    const maxPx = Number(opts.maxPx);
    const minVw = Number(opts.minVw);
    const maxVw = Number(opts.maxVw);
    const rootPx = Number(opts.rootPx || 16);

    const slope = (maxPx - minPx) / (maxVw - minVw);
    const interceptPx = minPx - slope * minVw;
    const minRem = minPx / rootPx;
    const maxRem = maxPx / rootPx;
    const interceptRem = interceptPx / rootPx;
    const slopeVw = slope * 100;

    const r = (x, d) => Number(x.toFixed(d));
    const css = `clamp(${r(minRem, 3)}rem, ${r(interceptRem, 3)}rem + ${r(slopeVw, 3)}vw, ${r(maxRem, 3)}rem)`;

    function evaluateAt(vw) {
      const fluid = interceptPx + slope * Number(vw);
      const lo = Math.min(minPx, maxPx);
      const hi = Math.max(minPx, maxPx);
      return Number(Math.min(hi, Math.max(lo, fluid)).toFixed(3));
    }

    return {
      minPx,
      maxPx,
      minVw,
      maxVw,
      rootPx,
      slope,
      interceptPx,
      interceptRem,
      slopeVw,
      css,
      evaluateAt
    };
  }

  function buildTypeScale(basePx, ratio, minVw, maxVw, rootPx) {
    const steps = [
      { token: '--text-xs', label: 'XS / Caption', exp: -1 },
      { token: '--text-sm', label: 'SM / Meta', exp: -0.5 },
      { token: '--text-base', label: 'Base / Body', exp: 0 },
      { token: '--text-lg', label: 'LG / Lead', exp: 1 },
      { token: '--text-xl', label: 'XL / H3', exp: 2 },
      { token: '--text-2xl', label: '2XL / H2', exp: 3 },
      { token: '--text-3xl', label: '3XL / H1', exp: 4 }
    ];
    const minBase = Math.max(12, basePx * 0.875);
    return steps.map((s) => {
      const maxPx = Number((basePx * Math.pow(ratio, s.exp)).toFixed(2));
      const minRatio = 1 + (ratio - 1) * 0.6;
      const minPx = Number((Math.max(11, minBase * Math.pow(minRatio, s.exp))).toFixed(2));
      const clamp = calcClamp({ minPx, maxPx: Math.max(minPx, maxPx), minVw, maxVw, rootPx });
      return { ...s, minPx: clamp.minPx, maxPx: clamp.maxPx, css: clamp.css, evaluateAt: clamp.evaluateAt };
    });
  }

  /* ------------------------------------------------------------------------
     7. DESIGN TOKENS & WCAG 2.2 CONTRAST ENGINE
     ------------------------------------------------------------------------ */
  function parseHex(hex) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16),
        g: parseInt(clean[1] + clean[1], 16),
        b: parseInt(clean[2] + clean[2], 16)
      };
    }
    if (clean.length !== 6) return { r: 0, g: 0, b: 0 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function relativeLuminance(hex) {
    const { r, g, b } = parseHex(hex);
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function contrastRatio(fgHex, bgHex) {
    const l1 = relativeLuminance(fgHex);
    const l2 = relativeLuminance(bgHex);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
  }

  function evaluateWcag(fgHex, bgHex) {
    const ratio = contrastRatio(fgHex, bgHex);
    return {
      fg: fgHex,
      bg: bgHex,
      ratio,
      aaLarge: ratio >= 3.0,
      aaNormal: ratio >= 4.5,
      aaaNormal: ratio >= 7.0,
      grade: ratio >= 7.0 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3.0 ? 'AA Large' : 'FAIL'
    };
  }

  const TOKEN_THEMES = {
    dark: {
      name: 'Dark',
      primitive: {
        'slate-950': '#090c11',
        'slate-900': '#111827',
        'slate-100': '#f1f5f9',
        'slate-400': '#94a3b8',
        'sky-400': '#38bdf8',
        'emerald-400': '#34d399',
        'rose-400': '#fb7185'
      },
      semantic: {
        'bg-canvas': 'slate-950',
        'bg-surface': 'slate-900',
        'text-primary': 'slate-100',
        'text-muted': 'slate-400',
        'accent': 'sky-400',
        'accent-on': 'slate-950',
        'status-ok': 'emerald-400',
        'status-err': 'rose-400'
      }
    },
    light: {
      name: 'Light',
      primitive: {
        'slate-0': '#ffffff',
        'slate-50': '#f8fafc',
        'slate-900': '#0f172a',
        'slate-600': '#475569',
        'sky-700': '#0369a1',
        'emerald-700': '#047857',
        'rose-700': '#be123c'
      },
      semantic: {
        'bg-canvas': 'slate-50',
        'bg-surface': 'slate-0',
        'text-primary': 'slate-900',
        'text-muted': 'slate-600',
        'accent': 'sky-700',
        'accent-on': 'slate-0',
        'status-ok': 'emerald-700',
        'status-err': 'rose-700'
      }
    },
    highContrast: {
      name: 'High Contrast',
      primitive: {
        'hc-black': '#000000',
        'hc-surface': '#0a0a0a',
        'hc-white': '#ffffff',
        'hc-silver': '#e5e7eb',
        'hc-yellow': '#fde047',
        'hc-cyan': '#67e8f9',
        'hc-pink': '#fda4af'
      },
      semantic: {
        'bg-canvas': 'hc-black',
        'bg-surface': 'hc-surface',
        'text-primary': 'hc-white',
        'text-muted': 'hc-silver',
        'accent': 'hc-yellow',
        'accent-on': 'hc-black',
        'status-ok': 'hc-cyan',
        'status-err': 'hc-pink'
      }
    }
  };

  function resolveThemeTokens(themeObj) {
    const p = themeObj.primitive;
    const sem = {};
    for (const [k, ref] of Object.entries(themeObj.semantic)) {
      sem[k] = p[ref] || ref;
    }
    const component = {
      'card-bg': sem['bg-surface'],
      'card-fg': sem['text-primary'],
      'card-muted': sem['text-muted'],
      'btn-primary-bg': sem['accent'],
      'btn-primary-fg': sem['accent-on'],
      'badge-ok-fg': sem['status-ok'],
      'badge-err-fg': sem['status-err']
    };
    const checks = [
      { label: 'Body on Surface', ...evaluateWcag(component['card-fg'], component['card-bg']) },
      { label: 'Muted on Surface', ...evaluateWcag(component['card-muted'], component['card-bg']) },
      { label: 'Button Label on Accent', ...evaluateWcag(component['btn-primary-fg'], component['btn-primary-bg']) },
      { label: 'Success Text on Surface', ...evaluateWcag(component['badge-ok-fg'], component['card-bg']) },
      { label: 'Error Text on Surface', ...evaluateWcag(component['badge-err-fg'], component['card-bg']) }
    ];
    return { primitive: p, semantic: sem, component, checks };
  }

  function exportTokensCss(themeName, themeObj) {
    const resolved = resolveThemeTokens(themeObj);
    const lines = [`/* 3-Tier Design Tokens — ${themeName} */`, `:root[data-theme="${themeName.toLowerCase().replace(/\s+/g, '-')}"] {`];
    lines.push('  /* Tier 1: Primitives */');
    for (const [k, v] of Object.entries(resolved.primitive)) lines.push(`  --prim-${k}: ${v};`);
    lines.push('  /* Tier 2: Semantic */');
    for (const [k, ref] of Object.entries(themeObj.semantic)) lines.push(`  --sem-${k}: var(--prim-${ref});`);
    lines.push('  /* Tier 3: Component */');
    lines.push('  --card-bg: var(--sem-bg-surface);');
    lines.push('  --card-fg: var(--sem-text-primary);');
    lines.push('  --card-muted: var(--sem-text-muted);');
    lines.push('  --btn-primary-bg: var(--sem-accent);');
    lines.push('  --btn-primary-fg: var(--sem-accent-on);');
    lines.push('}');
    return lines.join('\n');
  }

  function exportTokensJson(themeObj) {
    const out = { primitive: {}, semantic: {}, component: {} };
    for (const [k, v] of Object.entries(themeObj.primitive)) out.primitive[k] = { $value: v, $type: 'color' };
    for (const [k, ref] of Object.entries(themeObj.semantic)) out.semantic[k] = { $value: `{primitive.${ref}}`, $type: 'color' };
    out.component = {
      card: { bg: { $value: '{semantic.bg-surface}' }, fg: { $value: '{semantic.text-primary}' } },
      buttonPrimary: { bg: { $value: '{semantic.accent}' }, fg: { $value: '{semantic.accent-on}' } }
    };
    return JSON.stringify(out, null, 2);
  }

  /* ------------------------------------------------------------------------
     8. LOCALE COLLATION & UI TEXT EXPANSION ENGINE
     ------------------------------------------------------------------------ */
  const COLLATION_PRESETS = [
    { id: 'swedish', label: 'Nordic ö / ä (en-US vs de-DE vs sv-SE)', items: ['zoology', 'apple', 'öresund', 'älv', 'orange', 'äpple', 'banan', 'zebra'] },
    { id: 'natural', label: 'Natural Numeric Filenames', items: ['file10.png', 'file2.png', 'file1.png', 'file20.png', 'file3.png', 'file100.png'] },
    { id: 'accents', label: 'Accents & Case (café / résumé)', items: ['resume', 'résumé', 'Resume', 'café', 'cafe', 'cote', 'côte', 'coté', 'côté'] },
    { id: 'german', label: 'German Phonebook (ä vs ae)', items: ['Apfel', 'Äpfel', 'Aepfel', 'Bär', 'Baer', 'Base', 'Öl', 'Oel', 'Opa'] }
  ];

  const EXPANSION_DATA = [
    { code: 'en', lang: 'English (baseline)', pct: 0, note: 'Reference string length' },
    { code: 'fi', lang: 'Finnish', pct: 40, note: 'Agglutinative compound words' },
    { code: 'de', lang: 'German', pct: 30, note: 'Long noun compounds (Einstellungen)' },
    { code: 'es', lang: 'Spanish', pct: 22, note: 'Longer prepositional phrasing' },
    { code: 'fr', lang: 'French', pct: 20, note: 'Articles & punctuation spaces' },
    { code: 'ru', lang: 'Russian', pct: 15, note: 'Wider Cyrillic glyphs' },
    { code: 'ar', lang: 'Arabic', pct: 10, note: 'Often taller line-height needed' },
    { code: 'ja', lang: 'Japanese', pct: -15, note: 'Dense kana/kanji, taller font' },
    { code: 'zh', lang: 'Chinese (Simplified)', pct: -20, note: 'Compact characters, wide glyph box' }
  ];

  function sortWithCollator(items, locale, options) {
    const opts = options || {};
    const collator = new Intl.Collator(locale, {
      numeric: Boolean(opts.numeric),
      sensitivity: opts.sensitivity || 'variant',
      caseFirst: opts.caseFirst || 'false',
      ignorePunctuation: Boolean(opts.ignorePunctuation)
    });
    return items.slice().sort((a, b) => collator.compare(a, b));
  }

  function sortNaiveUtf16(items) {
    return items.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }

  function estimateExpansion(englishText) {
    const len = String(englishText || '').trim().length;
    // IBM/Microsoft heuristic: short UI labels (<=10 chars) expand far more than prose
    const shortBoost = len === 0 ? 1 : len <= 5 ? 2.5 : len <= 10 ? 1.8 : len <= 20 ? 1.35 : 1.0;
    return EXPANSION_DATA.map((d) => {
      const scaledPct = d.pct > 0 ? Math.round(d.pct * shortBoost) : d.pct;
      const estChars = Math.max(1, Math.round(len * (1 + scaledPct / 100)));
      return { ...d, scaledPct, estChars };
    });
  }

  global.I18nEngines = {
    TIMEZONES,
    DST_PRESETS,
    formatOffset,
    getZonedParts,
    isDstActive,
    compareTimezones,
    analyzeWallTime,
    getISOWeekInfo,

    PLURAL_LOCALES,
    CLDR_ORDER,
    evaluatePlural,
    pluralMatrix,

    NUMBER_LOCALES,
    formatNumberLocale,
    simulateFloatMoneyTrap,
    roundDecimal,
    roundingComparison,

    BIDI_PRESETS,
    getBidiClass,
    analyzeBidiString,

    ICU_PRESETS,
    parseIcuMessage,
    formatIcuMessage,
    pseudoLocalize,

    TYPE_RATIOS,
    calcClamp,
    buildTypeScale,

    parseHex,
    relativeLuminance,
    contrastRatio,
    evaluateWcag,
    TOKEN_THEMES,
    resolveThemeTokens,
    exportTokensCss,
    exportTokensJson,

    COLLATION_PRESETS,
    EXPANSION_DATA,
    sortWithCollator,
    sortNaiveUtf16,
    estimateExpansion
  };
})(typeof window !== 'undefined' ? window : globalThis);
