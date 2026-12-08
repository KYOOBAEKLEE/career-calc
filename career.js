// 경력 계산 — 확인일 2026-12-08. 날짜 규칙이라 해마다 바뀌지 않는다.
// 재직기간은 입사일·퇴사일을 모두 포함해 센다(경력증명서 관행). 년·월·일은 달력대로(민법 160조: 역에 의한 계산,
// 해당 일이 없는 달은 그달 말일). 여러 회사 합계의 "년·월·일 합산"은 일 30일=1개월, 12개월=1년으로 올리는 흔한 관행(기관마다 다름).
var DAY = 86400000;
function dn(s) { // 'YYYY-MM-DD' → UTC 기준 일 번호, 잘못된 날짜는 NaN
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return NaN;
  var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t / DAY : NaN;
}
function ds(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
// 시작일에서 k개월 뒤 같은 날(없으면 그달 말일)
function addMonths(n, k) {
  var d = new Date(n * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth() + k, day = d.getUTCDate();
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(day, last)) / DAY;
}
// 시작일 포함 k개월 기간의 마지막 날: 해당 일 전날, 해당 일이 없는 달이면 그달 말일(민법 160조②③)
function endK(n, k) {
  if (!k) return n - 1;
  var t = addMonths(n, k), same = new Date(t * DAY).getUTCDate() === new Date(n * DAY).getUTCDate();
  return same ? t - 1 : t;
}
// 양 끝 포함 기간의 년·월·일과 일수
function span(a, b) {
  var k = 0;
  while (endK(a, k + 1) <= b) k++;
  return { y: Math.floor(k / 12), m: k % 12, d: b - endK(a, k), days: b - a + 1 };
}
// 겹치거나 바로 이어지는 기간을 합친다 → 실제 경력 일수와 공백
function merge(list) {
  var s = list.slice().sort(function (p, q) { return p[0] - q[0]; }), out = [];
  s.forEach(function (p) { var l = out[out.length - 1]; if (l && p[0] <= l[1] + 1) l[1] = Math.max(l[1], p[1]); else out.push([p[0], p[1]]); });
  return out;
}
function fmt(o) { return (o.y ? o.y + '년 ' : '') + (o.m ? o.m + '개월 ' : '') + o.d + '일'; }
// rows: [{start:'2021-03-02', end:'2023-08-31'}] → 회사별 결과와 합계
function calc(rows) {
  var ok = [], each = rows.map(function (r) {
    var a = dn(r.start), b = dn(r.end);
    if (isNaN(a) || isNaN(b)) return { err: '날짜를 확인해 주세요' };
    if (b < a) return { err: '퇴사일이 입사일보다 빠릅니다' };
    ok.push([a, b]); return span(a, b);
  });
  if (!ok.length) return { each: each };
  var mg = merge(ok), days = 0, gaps = [];
  mg.forEach(function (p, i) { days += p[1] - p[0] + 1; if (i) gaps.push(p[0] - mg[i - 1][1] - 1); });
  var raw = ok.reduce(function (t, p) { return t + p[1] - p[0] + 1; }, 0);
  var sum = { y: 0, m: 0, d: 0 };
  each.forEach(function (o) { if (!o.err) { sum.y += o.y; sum.m += o.m; sum.d += o.d; } });
  sum.m += Math.floor(sum.d / 30); sum.d %= 30; sum.y += Math.floor(sum.m / 12); sum.m %= 12;
  // 겹친 기간을 뺀 합계는 합친 기간마다 달력식으로 센 뒤 같은 방식(30일=1개월)으로 더한다
  var net = { y: 0, m: 0, d: 0 };
  mg.forEach(function (p) { var o = span(p[0], p[1]); net.y += o.y; net.m += o.m; net.d += o.d; });
  net.m += Math.floor(net.d / 30); net.d %= 30; net.y += Math.floor(net.m / 12); net.m %= 12;
  return { each: each, merged: mg, days: days, overlap: raw - days, gaps: gaps, sum: sum, net: net,
    years: days / 365, nth: net.y + 1, first: ds(mg[0][0]), last: ds(mg[mg.length - 1][1]) };
}
if (typeof module !== 'undefined') module.exports = { dn: dn, ds: ds, addMonths: addMonths, span: span, merge: merge, calc: calc, fmt: fmt };

if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  function S(x, y) { return span(dn(x), dn(y)); }
  // 비즈폼 경력증명서 가이드 예시(careercert004): 913일·2년 5개월 30일, 1,139일·3년 1개월 13일, 공백 17일, 합계 2,052일
  a.deepStrictEqual(S('2021-03-02', '2023-08-31'), { y: 2, m: 5, d: 30, days: 913 });
  a.deepStrictEqual(S('2023-09-18', '2026-10-30'), { y: 3, m: 1, d: 13, days: 1139 });
  var r = calc([{ start: '2021-03-02', end: '2023-08-31' }, { start: '2023-09-18', end: '2026-10-30' }]);
  a.strictEqual(r.days, 2052); a.deepStrictEqual(r.gaps, [17]); a.strictEqual(r.overlap, 0);
  a.deepStrictEqual(r.sum, { y: 5, m: 7, d: 13 }); a.strictEqual(r.years.toFixed(1), '5.6');
  // 꽉 찬 해·달: 1/1~12/31 = 1년 0개월 0일, 3/1~3/31 = 1개월, 하루 = 0개월 1일
  a.deepStrictEqual(S('2025-01-01', '2025-12-31'), { y: 1, m: 0, d: 0, days: 365 });
  a.deepStrictEqual(S('2026-03-01', '2026-03-31'), { y: 0, m: 1, d: 0, days: 31 });
  a.deepStrictEqual(S('2026-03-05', '2026-03-05'), { y: 0, m: 0, d: 1, days: 1 });
  // 말일 시작(민법 160조③): 1/31부터 한 달은 2/28(평년)까지 → 1/31~2/27은 28일, 1/31~2/28은 딱 1개월
  a.strictEqual(addMonths(dn('2026-01-31'), 1), dn('2026-02-28'));
  a.deepStrictEqual(S('2026-01-31', '2026-02-27'), { y: 0, m: 0, d: 28, days: 28 });
  a.deepStrictEqual(S('2026-01-31', '2026-02-28'), { y: 0, m: 1, d: 0, days: 29 });
  a.deepStrictEqual(S('2026-01-31', '2026-03-30'), { y: 0, m: 2, d: 0, days: 59 });
  a.deepStrictEqual(S('2026-01-31', '2026-03-31'), { y: 0, m: 2, d: 1, days: 60 });
  a.deepStrictEqual(S('2024-02-29', '2025-02-27'), { y: 0, m: 11, d: 30, days: 365 });
  a.deepStrictEqual(S('2024-02-29', '2025-02-28'), { y: 1, m: 0, d: 0, days: 366 });
  // 겹침: 2020-01-01~2020-12-31 과 2020-07-01~2021-06-30 → 실제 2020-01-01~2021-06-30 = 547일, 겹침 184일
  r = calc([{ start: '2020-01-01', end: '2020-12-31' }, { start: '2020-07-01', end: '2021-06-30' }]);
  a.strictEqual(r.days, 547); a.strictEqual(r.overlap, 184); a.deepStrictEqual(r.net, { y: 1, m: 6, d: 0 }); a.deepStrictEqual(r.sum, { y: 2, m: 0, d: 0 });
  a.strictEqual(r.nth, 2);
  // 바로 이어진 기간(퇴사 다음 날 입사)은 공백 0이 아니라 한 덩어리
  r = calc([{ start: '2022-01-01', end: '2022-06-30' }, { start: '2022-07-01', end: '2022-12-31' }]);
  a.strictEqual(r.merged.length, 1); a.deepStrictEqual(r.net, { y: 1, m: 0, d: 0 }); a.deepStrictEqual(r.gaps, []);
  // 오류 입력
  a.ok(calc([{ start: '2023-02-30', end: '2023-03-01' }]).each[0].err);
  a.ok(calc([{ start: '2023-05-01', end: '2023-04-01' }]).each[0].err);
  // 무작위 2만 건: 일수 = 날짜 차 + 1, k개월 기간 끝 + 남은 일 = 퇴사일, 개월 수가 최대
  for (var i = 0; i < 20000; i++) {
    var x = dn('1990-01-01') + Math.floor(Math.random() * 15000), y = x + Math.floor(Math.random() * 4000);
    var o = span(x, y); a.strictEqual(o.days, y - x + 1); a.ok(o.m < 12 && o.d >= 0);
    a.strictEqual(endK(x, o.y * 12 + o.m) + o.d, y);
    a.ok(endK(x, o.y * 12 + o.m + 1) > y);
  }
  console.log('ok 경력 계산 검증 통과');
}
