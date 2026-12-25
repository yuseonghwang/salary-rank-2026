(function () {
  'use strict';

  var TAX = window.TAX2026;
  var NTS = window.NTS_BINS;
  var AGE = window.AGE_DIST;
  var SITE_URL = 'https://yuseonghwang.github.io/salary-rank-2026/';

  var RATES = {
    2026: {
      pension: 0.0475, pensionPpm: 47500, pensionMin: 410000, pensionMax: 6590000,
      health: 0.03595, healthPpm: 35950, ltc: 0.1314, ltcPpm: 131400, emp: 0.009, empInc: 0.010,
      note: '2026년 확정 요율: 국민연금 4.75%(총 9.5%) · 건강보험 3.595%(총 7.19%) · 장기요양 건보료의 13.14% · 고용보험 0.9% · 간이세액표 2026.2.27 개정표'
    },
    2027: {
      pension: 0.05, pensionPpm: 50000, pensionMin: 410000, pensionMax: 6590000,
      health: 0.03595, healthPpm: 35950, ltc: 0.139, ltcPpm: 139000, emp: 0.009, empInc: 0.010,
      note: '2027년: 국민연금 5%(총 10%)·건강보험 3.595%는 확정, 장기요양 건보료의 13.90%는 국무회의 의결 후 공포 전, 고용보험 0.9%는 현행(1.0% 인상안 공포 전). 2027년 간이세액표는 공표 전이라 2026년 2월 표로 계산합니다.'
    }
  };

  var state = {
    year: 2027,
    mode: 'annual',   // 'annual' | 'monthly'
    incomeMan: 4800,  // 입력 단위: 만원 (연봉 모드면 연봉, 월급 모드면 월급)
    nontax: 200000,   // 월 비과세 식대(원)
    family: 1,
    kids: 0,
    empIncrease: false
  };

  function $(id) { return document.getElementById(id); }
  function floor10(n) { return Math.floor((Math.round(n * 1e6) / 1e6) / 10) * 10; }
  // 정수 분수 계산: num/den 을 버림한 뒤 10원 미만 절사 (부동소수점 오차 방지)
  function rate10(num, den) { return Math.floor(Math.floor(num / den) / 10) * 10; }
  function num(v) { return Number(v) || 0; }
  function comma(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function won(n) { return comma(n) + '원'; }
  function man(n) { return comma(Math.round(n)) + '만원'; }

  // ---------- 세금 계산 ----------
  function incomeTaxMonthly(taxableMonthlyWon, family, kids) {
    var W = Math.floor(taxableMonthlyWon);
    if (W < 770000) return 0;
    var col = Math.min(Math.max(family, 1), 11) - 1;
    var tax;
    if (W > 10000000) {
      var base = TAX.base[col];
      var extra = 0;
      if (W <= 14000000) extra = Math.floor((W - 10000000) * 3430 / 10000) + 25000;
      else if (W <= 28000000) extra = 1397000 + Math.floor((W - 14000000) * 3724 / 10000);
      else if (W <= 30000000) extra = 6610600 + Math.floor((W - 28000000) * 3920 / 10000);
      else if (W <= 45000000) extra = 7394600 + Math.floor((W - 30000000) * 40 / 100);
      else if (W <= 87000000) extra = 13394600 + Math.floor((W - 45000000) * 42 / 100);
      else extra = 31034600 + Math.floor((W - 87000000) * 45 / 100);
      tax = base + extra;
    } else {
      var lo = 0, hi = TAX.rows.length - 1, idx = 0;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (TAX.rows[mid][0] * 1000 <= W) { idx = mid; lo = mid + 1; } else hi = mid - 1;
      }
      tax = TAX.rows[idx][1 + col];
    }
    if (family > 11) {
      var v11 = taxValueAt(W, 11);
      var v10 = taxValueAt(W, 10);
      tax = Math.max(0, tax - (v10 - v11) * (family - 11));
    }
    if (kids === 1) tax -= 20830;
    else if (kids === 2) tax -= 45830;
    else if (kids >= 3) tax -= 45830 + 33330 * (kids - 2);
    tax = Math.max(0, tax);
    return floor10(tax);
  }

  // 11명 초과 가족 수 계산을 위한 참고값(열 10·11)
  function taxValueAt(W, n) {
    var r = RATES[state.year];
    var col = n - 1;
    if (W > 10000000) {
      var base = TAX.base[col];
      var extra = 0;
      if (W <= 14000000) extra = Math.floor((W - 10000000) * 3430 / 10000) + 25000;
      else if (W <= 28000000) extra = 1397000 + Math.floor((W - 14000000) * 3724 / 10000);
      else if (W <= 30000000) extra = 6610600 + Math.floor((W - 28000000) * 3920 / 10000);
      else if (W <= 45000000) extra = 7394600 + Math.floor((W - 30000000) * 40 / 100);
      else if (W <= 87000000) extra = 13394600 + Math.floor((W - 45000000) * 42 / 100);
      else extra = 31034600 + Math.floor((W - 87000000) * 45 / 100);
      return floor10(base + extra);
    }
    var lo = 0, hi = TAX.rows.length - 1, idx = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (TAX.rows[mid][0] * 1000 <= W) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return TAX.rows[idx][1 + col];
  }

  function calc(opts) {
    var year = opts.year;
    var r = RATES[year];
    var grossMonthly = opts.grossMonthly;           // 세전 월급(원, 비과세 포함)
    var nontax = Math.min(Math.max(opts.nontax, 0), 200000, grossMonthly);
    var taxableMonthly = Math.max(0, grossMonthly - nontax);

    var pensionBase = Math.min(r.pensionMax, Math.max(r.pensionMin, Math.floor(taxableMonthly / 1000) * 1000));
    var pension = rate10(pensionBase * r.pensionPpm, 1000000);
    var health = rate10(taxableMonthly * r.healthPpm, 1000000);
    var ltc = rate10(health * r.ltcPpm, 1000000);
    var empRate = (year === 2027 && opts.empIncrease) ? r.empInc : r.emp;
    var emp = rate10(taxableMonthly * Math.round(empRate * 1000000), 1000000);
    var incomeTax = incomeTaxMonthly(taxableMonthly, opts.family, opts.kids);
    var localTax = floor10(incomeTax / 10);

    var insTotal = pension + health + ltc + emp;
    var taxTotal = incomeTax + localTax;
    var total = insTotal + taxTotal;
    var net = grossMonthly - total;

    return {
      grossMonthly: grossMonthly, nontax: nontax, taxableMonthly: taxableMonthly,
      taxableAnnual: taxableMonthly * 12,
      pension: pension, pensionBase: pensionBase, health: health, ltc: ltc, emp: emp, empRate: empRate,
      incomeTax: incomeTax, localTax: localTax,
      insTotal: insTotal, taxTotal: taxTotal, total: total, net: net,
      netAnnual: net * 12, deductRate: grossMonthly > 0 ? total / grossMonthly : 0
    };
  }

  // ---------- 상위 % 계산 ----------
  var ntsPoints = (function () {
    var pts = [], prev = 0;
    for (var i = 0; i < NTS.bins.length; i++) {
      var b = NTS.bins[i], w = b[0] - prev;
      pts.push([b[0] - w / 2, b[1]]);
      prev = b[0];
    }
    return pts;
  })();

  function overallPercentile(annualGross) {
    var g = Math.max(1, annualGross);
    if (g >= ntsPoints[0][1]) return 0.05;
    if (g <= ntsPoints[ntsPoints.length - 1][1]) return 99.9;
    for (var i = 0; i < ntsPoints.length - 1; i++) {
      var p1 = ntsPoints[i][0], a1 = ntsPoints[i][1];
      var p2 = ntsPoints[i + 1][0], a2 = ntsPoints[i + 1][1];
      if (g <= a1 && g >= a2) {
        var t = (Math.log(g) - Math.log(a1)) / (Math.log(a2) - Math.log(a1));
        return p1 + (p2 - p1) * t;
      }
    }
    return 99.9;
  }

  function overallInverse(target) {
    var lo = 1, hi = 1e10;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (overallPercentile(mid) > target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // 연령대(1~12) 월 보수(만원) -> 상위 %
  function agePercentile(group, mMan) {
    var share = AGE.share.map(function (row) { return row[group] / 100; });
    var avg = AGE.avg[group], med = AGE.med[group];
    var br = AGE.brackets;
    var m = Math.max(0, mMan);
    var sumFrom = function (i) { var s = 0; for (var j = i; j < share.length; j++) s += share[j]; return s; };
    var topIdx = br.length - 1;
    if (m >= 1000) {
      var lowerMean = 0;
      for (var i = 0; i < topIdx; i++) lowerMean += share[i] * (br[i][0] + br[i][1]) / 2;
      var sTop = share[topIdx];
      var meanTop = (avg - lowerMean) / sTop;
      var alpha = meanTop > 1000 ? meanTop / (meanTop - 1000) : 2;
      alpha = Math.min(Math.max(alpha, 1.05), 6);
      return Math.min(100, sTop * 100 * Math.pow(1000 / m, alpha));
    }
    var bi = 0;
    for (var k = 0; k < br.length; k++) { if (m >= br[k][0] && m < br[k][1]) { bi = k; break; } }
    var lo = br[bi][0], hi = br[bi][1];
    var aLo = sumFrom(bi) * 100, aHi = sumFrom(bi + 1) * 100;
    if (med >= lo && med < hi && med > lo && hi > lo) {
      if (m <= med) return aLo + (50 - aLo) * (m - lo) / (med - lo);
      return 50 + (aHi - 50) * (m - med) / (hi - med);
    }
    return aLo + (aHi - aLo) * (m - lo) / (hi - lo);
  }

  function ageInverse(group, target) {
    var lo = 0, hi = 100000;
    for (var i = 0; i < 70; i++) {
      var mid = (lo + hi) / 2;
      if (agePercentile(group, mid) > target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // ---------- 표시 도우미 ----------
  function fmtPct(p) {
    if (p < 0.1) return '상위 0.1% 이내';
    if (p < 1) return '상위 ' + p.toFixed(1) + '%';
    if (p < 10) return '상위 ' + p.toFixed(1) + '%';
    return '상위 ' + Math.round(p) + '%';
  }
  function fmtPctShort(p) {
    if (p < 0.1) return '0.1% 이내';
    if (p < 10) return p.toFixed(1) + '%';
    return Math.round(p) + '%';
  }
  function fmtEok(n) { // 원 -> "1억 2,340만원"
    var manVal = Math.round(n / 10000);
    if (manVal >= 10000) {
      var eok = Math.floor(manVal / 10000), rest = manVal % 10000;
      return comma(eok) + '억' + (rest ? ' ' + comma(rest) + '만원' : '원');
    }
    return comma(manVal) + '만원';
  }
  function fmtBigPeople(n) {
    if (n >= 10000) return comma(Math.round(n / 10000)) + '만 명';
    return comma(Math.round(n)) + '명';
  }

  // ---------- 이벤트 / 렌더 ----------
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  function getGrossMonthly() {
    return state.mode === 'annual' ? state.incomeMan * 10000 / 12 : state.incomeMan * 10000;
  }

  function render() {
    var year = state.year;
    var grossMonthly = Math.round(getGrossMonthly());
    var res = calc({
      year: year, grossMonthly: grossMonthly, nontax: state.nontax,
      family: state.family, kids: state.kids, empIncrease: state.empIncrease
    });
    var r = RATES[year];

    // 연도·모드 버튼
    $('year2026').setAttribute('aria-pressed', String(year === 2026));
    $('year2027').setAttribute('aria-pressed', String(year === 2027));
    $('modeAnnual').setAttribute('aria-pressed', String(state.mode === 'annual'));
    $('modeMonthly').setAttribute('aria-pressed', String(state.mode === 'monthly'));
    $('yearNote').textContent = r.note;
    $('empIncreaseRow').hidden = year !== 2027;
    $('empIncrease').checked = state.empIncrease;

    // 입력 라벨/힌트
    $('incomeLabel').textContent = state.mode === 'annual' ? '연봉 (세전)' : '월급 (세전)';
    if (state.mode === 'annual') {
      $('incomeHint').textContent = '연봉 ' + man(state.incomeMan) + ' → 월 ' + man(Math.round(state.incomeMan / 12 * 10) / 10);
    } else {
      $('incomeHint').textContent = '월급 ' + man(state.incomeMan) + ' → 연 ' + man(state.incomeMan * 12);
    }
    $('familyVal').textContent = state.family + (state.family >= 15 ? '+' : '');
    $('kidsVal').textContent = state.kids;
    $('familyMinus').disabled = state.family <= 1;
    $('familyPlus').disabled = state.family >= 15;
    $('kidsMinus').disabled = state.kids <= 0;
    $('kidsPlus').disabled = state.kids >= Math.min(8, Math.max(0, state.family - 1));

    // 실수령액
    $('netMonthly').textContent = won(res.net);
    $('netAnnual').textContent = '연 ' + won(res.netAnnual) + ' · 세전 월 ' + won(grossMonthly);
    $('chipIns').textContent = won(res.insTotal);
    $('chipTax').textContent = won(res.taxTotal);
    $('chipRate').textContent = (res.deductRate * 100).toFixed(1) + '%';
    $('rateNote').textContent = r.note;

    // 공제 표
    $('basis-pension').textContent = (r.pension * 100).toFixed(2) + '% · 기준 ' + won(res.pensionBase);
    $('basis-health').textContent = (r.health * 100).toFixed(3) + '% (총 7.19%의 절반)';
    $('basis-ltc').textContent = '건보료의 ' + (r.ltc * 100).toFixed(2) + '%';
    $('basis-emp').textContent = (res.empRate * 100).toFixed(1) + '%' + (year === 2027 && state.empIncrease ? ' (인상안)' : '');
    $('basis-incometax').textContent = '간이세액표 · 가족 ' + state.family + '명' + (state.kids ? ' · 자녀 ' + state.kids + '명' : '');
    $('basis-total').textContent = '4대보험 ' + won(res.insTotal) + ' + 세금 ' + won(res.taxTotal);

    var keys = [['pension', 'pension'], ['health', 'health'], ['ltc', 'ltc'], ['emp', 'emp'], ['incometax', 'incomeTax'], ['localtax', 'localTax']];
    keys.forEach(function (pair) {
      var k = pair[0], ek = pair[1];
      $('val-' + k).textContent = won(res[ek]);
      $('val-' + k + '-y').textContent = won(res[ek] * 12);
    });
    $('val-total').textContent = won(res.total);
    $('val-total-y').textContent = won(res.total * 12);
    $('val-net').textContent = won(res.net);
    $('val-net-y').textContent = won(res.netAnnual);
    $('taxableNote').textContent = '과세대상 월급여(비과세 제외) ' + won(res.taxableMonthly) + ' · 연 총급여(비과세 제외) ' + won(res.taxableAnnual) + ' — 상위 % 비교에 쓰는 금액입니다.';

    // 전체 상위 %
    var ov = overallPercentile(res.taxableAnnual);
    $('overallPct').textContent = fmtPct(ov);
    $('overallMarker').style.left = Math.min(99.2, Math.max(0.8, ov)) + '%';
    $('overallGauge').setAttribute('aria-label', '전체 직장인 기준 ' + fmtPct(ov) + ' 위치');
    var above = NTS.total * Math.min(ov, 100) / 100;
    $('overallSub').textContent = '연 총급여 ' + fmtEok(res.taxableAnnual) + ' → ' + fmtPct(ov) + ' · 나보다 많이 버는 직장인 약 ' + fmtBigPeople(above) + ' (2024년 귀속, 2,107만 8,535명 중)';
    [50, 30, 10, 5, 1].forEach(function (p) {
      var v = overallInverse(p);
      var rounded = Math.round(v / 100000) * 100000;
      $('ov-' + p).textContent = fmtEok(rounded);
      $('ov-' + p + 'm').textContent = man(Math.round(rounded / 12 / 10000));
    });

    // 연령대 상위 %
    var group = parseInt($('ageSelect').value, 10);
    var monthlyMan = res.taxableMonthly / 10000;
    var ap = agePercentile(group, monthlyMan);
    $('agePct').textContent = fmtPct(ap);
    $('ageMarker').style.left = Math.min(99.2, Math.max(0.8, ap)) + '%';
    $('ageGauge').setAttribute('aria-label', AGE.labels[group] + ' 기준 ' + fmtPct(ap) + ' 위치');
    $('ageSub').textContent = AGE.labels[group] + ' 월 보수 중위 ' + man(AGE.med[group]) + '(연 ' + man(AGE.med[group] * 12) + ') · 평균 ' + man(AGE.avg[group]) + ' · 내 과세 월급여 ' + man(Math.round(monthlyMan * 10) / 10);
    [50, 25, 10].forEach(function (p) {
      var v = ageInverse(group, p);
      var rounded = Math.round(v);
      $('ag-' + p).textContent = man(rounded);
      $('ag-' + p + 'y').textContent = man(rounded * 12);
    });

    state._res = res;
    state._ov = ov;
    state._agePct = ap;
    state._group = group;
  }

  function parseInput(el) {
    var digits = el.value.replace(/[^\d]/g, '').slice(0, 9);
    return digits ? parseInt(digits, 10) : 0;
  }
  function formatIncomeInput() {
    var el = $('incomeInput');
    var v = parseInput(el);
    el.value = v ? comma(v) : '';
  }
  function formatNontaxInput() {
    var el = $('nontaxInput');
    var v = parseInput(el);
    el.value = comma(v);
  }

  function setYear(y) {
    state.year = y;
    render();
  }
  function setMode(m) {
    if (state.mode === m) return;
    if (m === 'monthly') {
      state.incomeMan = Math.round(state.incomeMan / 12);
    } else {
      state.incomeMan = state.incomeMan * 12;
    }
    state.mode = m;
    $('incomeInput').value = state.incomeMan ? comma(state.incomeMan) : '';
    render();
  }

  function buildShareText() {
    var res = state._res, r = RATES[state.year];
    var lines = [];
    lines.push('[' + state.year + '년 기준] ' + (state.mode === 'annual' ? '연봉 ' : '월급 ') + man(state.incomeMan) +
      (res.nontax ? ' (월 비과세 식대 ' + won(res.nontax) + ')' : '') + ' → 월 실수령액 ' + won(res.net));
    lines.push('· 4대보험 ' + won(res.insTotal) + ' · 소득세+지방소득세 ' + won(res.taxTotal));
    lines.push('· 전체 직장인 ' + fmtPct(state._ov) + ' · ' + AGE.labels[state._group] + ' ' + fmtPct(state._agePct));
    lines.push('연봉 실수령액·상위% 계산기: ' + SITE_URL);
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  function onShare() {
    var text = buildShareText();
    if (navigator.share) {
      navigator.share({ title: '연봉 실수령액·상위% 계산 결과', text: text }).then(function () {
        toast('공유 창을 열었어요');
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(text).then(function () { toast('결과를 복사했어요'); }).catch(function () { toast('복사하지 못했어요'); });
      });
      return;
    }
    copyText(text).then(function () {
      toast('결과를 복사했어요');
      $('shareBtn').dataset.copied = text;
    }).catch(function () { toast('복사하지 못했어요'); });
  }

  function bind() {
    $('year2026').addEventListener('click', function () { setYear(2026); });
    $('year2027').addEventListener('click', function () { setYear(2027); });
    $('modeAnnual').addEventListener('click', function () { setMode('annual'); });
    $('modeMonthly').addEventListener('click', function () { setMode('monthly'); });

    $('incomeInput').addEventListener('input', function () {
      var v = parseInput(this);
      this.value = v ? comma(v) : '';
      state.incomeMan = v;
      render();
    });
    $('incomeInput').addEventListener('blur', function () {
      if (!state.incomeMan) { state.incomeMan = state.mode === 'annual' ? 4800 : 400; }
      formatIncomeInput();
      render();
    });

    Array.prototype.forEach.call(document.querySelectorAll('.preset'), function (btn) {
      btn.addEventListener('click', function () {
        var v = parseInt(btn.dataset.v, 10); // 만원 단위(연봉 기준 값)
        state.incomeMan = state.mode === 'annual' ? v : Math.round(v / 12);
        $('incomeInput').value = comma(state.incomeMan);
        render();
      });
    });

    $('nontaxInput').addEventListener('input', function () {
      var v = parseInput(this);
      this.value = comma(v);
      if (v > 200000) {
        $('nontaxHint').textContent = '비과세 식대는 월 200,000원까지만 인정되어 200,000원으로 계산합니다.';
        this.value = '200,000';
        state.nontax = 200000;
      } else {
        $('nontaxHint').textContent = '월 20만원까지 비과세(소득세법 제12조). 0~200,000원 사이로 조절하세요.';
        state.nontax = v;
      }
      render();
    });

    $('familyMinus').addEventListener('click', function () {
      state.family = Math.max(1, state.family - 1);
      if (state.kids > Math.min(8, state.family - 1)) state.kids = Math.min(8, state.family - 1);
      render();
    });
    $('familyPlus').addEventListener('click', function () {
      state.family = Math.min(15, state.family + 1);
      render();
    });
    $('kidsMinus').addEventListener('click', function () {
      state.kids = Math.max(0, state.kids - 1); render();
    });
    $('kidsPlus').addEventListener('click', function () {
      state.kids = Math.min(Math.min(8, state.family - 1), state.kids + 1); render();
    });

    $('empIncrease').addEventListener('change', function () {
      state.empIncrease = this.checked; render();
    });
    $('ageSelect').addEventListener('change', render);
    $('shareBtn').addEventListener('click', onShare);
  }

  window.SalaryCalc = {
    calc: calc, overallPercentile: overallPercentile, overallInverse: overallInverse,
    agePercentile: agePercentile, ageInverse: ageInverse,
    incomeTaxMonthly: incomeTaxMonthly, state: state, render: render, RATES: RATES
  };

  bind();
  render();
})();
