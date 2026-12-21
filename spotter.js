/* Finds Bible verses in ordinary talk.
   Spotter(verses) where verses = [[book, chapter, verse, text], ...] (books 1-66).
   .refs(text)   -> spoken references, such as "first corinthians thirteen verses four through seven"
   .quotes(text) -> stretches of talk that match the wording of a verse
   Works in a browser and in Node (for the tests). */
(function (root) {
'use strict';
const BOOKS = ['Genesis','Exodus','Leviticus','Numbers','Deuteronomy','Joshua','Judges','Ruth','1 Samuel','2 Samuel','1 Kings','2 Kings','1 Chronicles','2 Chronicles','Ezra','Nehemiah','Esther','Job','Psalms','Proverbs','Ecclesiastes','Song of Solomon','Isaiah','Jeremiah','Lamentations','Ezekiel','Daniel','Hosea','Joel','Amos','Obadiah','Jonah','Micah','Nahum','Habakkuk','Zephaniah','Haggai','Zechariah','Malachi','Matthew','Mark','Luke','John','Acts','Romans','1 Corinthians','2 Corinthians','Galatians','Ephesians','Philippians','Colossians','1 Thessalonians','2 Thessalonians','1 Timothy','2 Timothy','Titus','Philemon','Hebrews','James','1 Peter','2 Peter','1 John','2 John','3 John','Jude','Revelation'];

/* ways each book gets said or misheard. "strong" names are hardly ever anything but the book;
   "weak" ones are also people, everyday words or likely mishearings, so they need more proof. */
const STRONG = {1:'genesis',2:'exodus',3:'leviticus leviticas',5:'deuteronomy duteronomy',15:'ezra',16:'nehemiah nehemia nehemiahs',19:'psalm psalms psalter',20:'proverbs proverb',21:'ecclesiastes ecclesiastics',23:'isaiah isiah isaih isaiahs',24:'jeremiah jeremiahs',25:'lamentations lamentation',26:'ezekiel ezekial',28:'hosea hosia hoseah',31:'obadiah obediah',34:'nahum nahom',35:'habakkuk habakuk habacuc habbakuk habakkuks',36:'zephaniah zephania',37:'haggai haggi',38:'zechariah zachariah zacharia zecharia',39:'malachi malachai malakai malaki',45:'romans',48:'galatians galatian galations',49:'ephesians ephesian',50:'philippians philippian phillipians philipians',51:'colossians colossian',56:'titus',57:'philemon philemons',58:'hebrews',66:'revelation revelations'};
const WEAK = {4:'numbers',6:'joshua',7:'judges',8:'ruth',17:'esther ester',18:'job jobe',19:'palm palms salm salms',27:'daniel',29:'joel',30:'amos',32:'jonah',33:'micah mica',37:'haggis',28:'josea',40:'matthew mathew matthews',41:'mark marc',42:'luke luc',43:'john jon johns',44:'acts act axe ax axes',45:'roman',49:'effusions efficiens',50:'philippines philippine filipinos filipino',51:'collisions colossus',58:'hebrew',59:'james',65:'jude'};
const FAMILY = {samuel:[9,10],kings:[11,12],king:[11,12],chronicles:[13,14],chronicle:[13,14],corinthians:[46,47],corinthian:[46,47],thessalonians:[52,53],thessalonian:[52,53],timothy:[54,55],timothys:[54,55],peter:[60,61],peters:[60,61],john:[62,63,64],jon:[62,63,64]};
const PHRASES = [[['song','of','solomon'],22],[['songs','of','solomon'],22],[['song','of','songs'],22],[['song','of','song'],22],[['have','a','cook'],35,1],[['he','brews'],58,1],[['hag','eye'],37,1],[['hag','guy'],37,1],[['a','fusions'],49,1]];
const FUZZY = {genesis:1,leviticus:3,deuteronomy:5,nehemiah:16,proverbs:20,ecclesiastes:21,jeremiah:24,lamentations:25,ezekiel:26,obadiah:31,habakkuk:35,zephaniah:36,zechariah:38,galatians:48,ephesians:49,philippians:50,colossians:51,philemon:57,revelation:66,corinthians:'corinthians',thessalonians:'thessalonians',chronicles:'chronicles'};
const NAME = new Map();
for (const [b, l] of Object.entries(STRONG)) for (const w of l.split(' ')) NAME.set(w, {b:+b, weak:false});
for (const [b, l] of Object.entries(WEAK)) for (const w of l.split(' ')) if (!NAME.has(w)) NAME.set(w, {b:+b, weak:true});

const set = s => new Set(s.split(' '));
const UNIT_W = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9};
const TEEN_W = {ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
const TENS_W = {twenty:20,thirty:30,forty:40,fourty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const ORD_U = {first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,eighth:8,ninth:9};
const ORD_T = {tenth:10,eleventh:11,twelfth:12,thirteenth:13,fourteenth:14,fifteenth:15,sixteenth:16,seventeenth:17,eighteenth:18,nineteenth:19,twentieth:20,thirtieth:30,fortieth:40,fiftieth:50};
const OH = set('oh o zero');
const HOMO = {to:2,too:2,'for':4,fore:4,won:1,ate:8,tree:3,free:3};
const CHAP = set('chapter chapters chap ch');
const VERSE = set('verse verses versus vs v vv vers');
const PLURAL = set('verses vv');
const THRU = set('- through thru threw to till until');
const NOUN = set('day days time times people person men man women woman year years month months week weeks hour hours minute minutes second seconds percent dollars bucks oclock hundred thousand million of guys folks kids boys girls things thing another other others more miles feet points point reasons reason questions question sons brothers disciples or scene friends cars cups letters books groups families services');
const CUE = set('in to of from open read reading see book gospel at into through and also like with psalm turn compare');
const FILL = set('the in book gospel uh um and at on from . so now');
const TALK = set('. says say said talks talk tells is where when and has we he god jesus paul it that which about again starting verse verses then with but because i you if so as today for');

function tokenize(text) {
  const s = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, '')
    .replace(/(\d),(\d{3})\b/g, '$1$2').replace(/(\d)\s*:\s*(\d)/g, '$1 : $2').replace(/(\d)\.(\d)/g, '$1 : $2')
    .replace(/(\d)\s*[-\u2010-\u2015]\s*(\d)/g, '$1 \u0001 $2').replace(/[-\u2010-\u2015]/g, ' ').replace(/\u0001/g, '-').replace(/&/g, ' and ')
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1ord ').replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)(?!ord\b)([a-z])/g, '$1 $2')
    .replace(/\b(v|vv|ch|chap|vs)\./g, '$1 ').replace(/[.?!;]+(\s|$)/g, ' . ');
  const out = [];
  for (const m of s.matchAll(/\d+ord|\d+|[a-z]+|[:.\-]/g)) {
    const w = m[0];
    if (/^\d/.test(w)) out.push({w: w.replace('ord', ''), n: parseInt(w, 10), dig: true, ord: w.endsWith('ord')});
    else out.push({w});
  }
  return out;
}
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99;
  let p = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j-1] + 1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); p = q; }
  return p[b.length];
}

function Spotter(verses) {
  const nCh = new Array(67).fill(0), nV = {}, at = {};
  verses.forEach((v, i) => { nCh[v[0]] = Math.max(nCh[v[0]], v[1]); const k = v[0] + ':' + v[1]; nV[k] = Math.max(nV[k] || 0, v[2]); at[k + ':' + v[2]] = i; });
  const okC = (b, c) => c >= 1 && c <= nCh[b];
  const okV = (b, c, v) => v >= 1 && v <= (nV[b + ':' + c] || 0);
  const fixTeen = (b, c, v) => okV(b, c, v) ? v : (v % 10 === 0 && v >= 30 && v <= 90 && okV(b, c, v / 10 + 10) ? v / 10 + 10 : 0);   // "sixteen" heard as "sixty"

  function refs(text) {
    const T = tokenize(text), N = T.length;
    const W = i => (i >= 0 && i < N) ? T[i].w : '';

    /* one number starting at token i: {n, e (index after it), ord, dig, oh} */
    function num(i) {
      const t = T[i]; if (!t) return null;
      if (t.dig) { if (t.n && W(i+1) === 'hundred') return hundred(t.n, i + 1); return t.n || t.w === '0' ? {n: t.n, e: i + 1, ord: t.ord, dig: true, raw: t.w} : null; }
      const w = t.w;
      if (w === 'hundred' ) return hundred(1, i);
      if (w === 'a' && W(i+1) === 'hundred') return hundred(1, i + 1);
      if (UNIT_W[w]) { if (W(i+1) === 'hundred') return hundred(UNIT_W[w], i + 1); return {n: UNIT_W[w], e: i + 1}; }
      if (TEEN_W[w]) return {n: TEEN_W[w], e: i + 1};
      if (TENS_W[w]) { const u = W(i+1); if (UNIT_W[u] && !numBook(i + 1)) return {n: TENS_W[w] + UNIT_W[u], e: i + 2}; if (ORD_U[u]) return {n: TENS_W[w] + ORD_U[u], e: i + 2, ord: true}; return {n: TENS_W[w], e: i + 1}; }
      if (ORD_U[w]) return {n: ORD_U[w], e: i + 1, ord: true};
      if (ORD_T[w]) return {n: ORD_T[w], e: i + 1, ord: true};
      if (OH.has(w)) { const u = T[i+1]; const n = u && (u.dig ? (u.n < 10 ? u.n : 0) : UNIT_W[u.w]); if (n) return {n, e: i + 2, oh: true}; }
      return null;
    }
    function hundred(h, i) { let j = i + 1, a = false; if (W(j) === 'and') { j++; a = true; } const r = num(j); if (r && r.n < 100 && !r.oh && !(r.dig && a === false && r.n < 1)) return {n: h * 100 + r.n, e: r.e, ord: r.ord}; return {n: h * 100, e: i + 1}; }

    /* first/second/third + Samuel, Kings, Corinthians ... */
    function numBook(i) {
      const t = T[i]; if (!t) return null;
      const n = t.dig ? t.n : (UNIT_W[t.w] || ORD_U[t.w] || {i:1, ii:2, iii:3}[t.w]);
      if (!n || n > 3) return null;
      let j = i + 1;
      if (W(j) === 'book' && W(j+1) === 'of') j += 2;
      else if (/^(letter|epistle)$/.test(W(j)) && /^(to|of|from)$/.test(W(j+1))) { j += 2; if (W(j) === 'the') j++; }
      const f = fam(W(j)); if (!f || !f[n-1]) return null;
      return {b: f[n-1], e: j + 1, weak: false, numbered: true, plain: f[0] === 62 ? 43 : 0};
    }
    const fam = w => FAMILY[w] || (w.length >= 9 ? (x => typeof x === 'string' ? FAMILY[x] : null)(fuzzy(w)) : null);
    function fuzzy(w) { if (w.length < 7) return null; for (const k in FUZZY) if (k[0] === w[0] && lev(k, w, 2) <= (k.length > 7 ? 2 : 1)) return FUZZY[k]; return null; }

    function book(i) {
      const nb = numBook(i); if (nb) return nb;
      const w = W(i); if (!w || T[i].dig) return null;
      for (const [p, b, weak] of PHRASES) if (p.every((x, k) => W(i + k) === x)) return {b, e: i + p.length, weak: !!weak, mis: !!weak};
      const m = NAME.get(w); if (m) return {b: m.b, e: i + 1, weak: m.weak};
      const f = FAMILY[w];
      if (f) {   // Corinthians, Timothy ... said (or heard) without its number
        const p = W(i-1), two = p === 'to' || p === 'too';
        return {b: two ? f[1] : f[0], other: two ? f[0] : f[1], e: i + 1, weak: true, bare: true};
      }
      if (num(i + 1) || CHAP.has(W(i+1))) { const z = fuzzy(w); if (typeof z === 'number') return {b: z, e: i + 1, weak: true, mis: true}; if (z) return {b: FAMILY[z][0], other: FAMILY[z][1], e: i + 1, weak: true, bare: true}; }
      return null;
    }

    /* chapter and maybe verse from plain numbers at i, for book b */
    function chapterVerse(b, i, kw) {
      let a = num(i);
      if (!a && HOMO[W(i)]) {   // "acts to 38", "chapter for verse 2"
        const nx = num(i + 1);
        if (nx && !numBook(i + 1) && (kw || (/^(to|too|for)$/.test(W(i)) && nx.dig && okV(b, HOMO[W(i)], nx.n)))) a = {n: HOMO[W(i)], e: i + 1};
        else if (kw && (VERSE.has(W(i+1)) || W(i+1) === ':')) a = {n: HOMO[W(i)], e: i + 1};
      }
      if (!a || numBook(i)) return null;
      const next = j => (numBook(j) ? null : num(j));
      if (W(a.e) === ':') {
        const v = next(a.e + 1);
        if (nCh[b] === 1 && a.n !== 1) return null;
        if (!okC(b, a.n) || !v) return null;
        const vv = fixTeen(b, a.n, v.n); return vv ? {c: a.n, v: vv, e: v.e, firm: true, guess: vv !== v.n} : null;
      }
      const s = next(a.e);
      if (nCh[b] === 1) {
        if (a.n === 1 && s && !s.ord && okV(b, 1, s.n)) return {c: 1, v: s.n, e: s.e};
        if (a.n === 1) return {c: 1, v: 0, e: a.e};
        return kw ? null : okV(b, 1, a.n) ? {c: 1, v: a.n, e: a.e} : null;
      }
      let c = 0, e = a.e;
      if (b === 19 && a.n === 1 && s && !s.ord && ((s.oh) || (s.n >= 10 && s.n <= 50))) { c = 100 + s.n; e = s.e; }   // "psalm one nineteen", "one oh three"
      else if (okC(b, a.n)) c = a.n;
      else if (a.dig && a.n > 9) {   // "John 316" for John 3:16
        const r = a.raw, got = [];
        for (let k = 1; k < r.length; k++) { const cc = +r.slice(0, k), vv = +r.slice(k); if (r[k] !== '0' && okC(b, cc) && okV(b, cc, vv)) got.push({c: cc, v: vv}); }
        if (!got.length) return null;
        got.sort((x, y) => String(x.c).length - String(y.c).length);
        return {...got[0], e, firm: true, guess: got.length > 1, alts: got.slice(1)};
      }
      if (!c && !a.dig && a.n > 20 && a.n % 10 && okV(b, a.n - a.n % 10, a.n % 10)) return {c: a.n - a.n % 10, v: a.n % 10, e, guess: true};   // "second kings twenty six"
      if (!c) return null;
      const s2 = next(e);
      if (s2 && !s2.ord) {
        const s3 = next(s2.e);
        if (b === 19 && c === 119 && s2.n === 1 && s3 && (s3.oh || s3.n >= 10) && okV(b, c, 100 + s3.n)) return {c, v: 100 + s3.n, e: s3.e};
        const v = fixTeen(b, c, s2.n); if (v) return {c, v, e: s2.e, guess: v !== s2.n};
      }
      return {c, v: 0, e};
    }

    /* "... verse 4", "... starting at verse 4", "... first 4" after a chapter */
    function verseWord(b, c, i) {
      let j = i, k = 0;
      while (k < 4 && /^(and|in|starting|beginning|at|from|down|to|the|with|\.|its|looking|uh|um)$/.test(W(j))) { j++; k++; }
      if (VERSE.has(W(j)) || (k === 0 && W(j) === 'first' && num(j + 1))) {
        const plural = PLURAL.has(W(j)); let n = num(j + 1);
        if (!n && HOMO[W(j+1)] && (THRU.has(W(j+2)) || num(j + 2))) n = {n: HOMO[W(j+1)], e: j + 2};
        if (!n) return null;
        if (b === 19 && c === 119 && n.n === 1) { const m = num(n.e); if (m && (m.oh || m.n >= 10) && okV(b, c, 100 + m.n)) n = {n: 100 + m.n, e: m.e}; }
        const v = fixTeen(b, c, n.n); return v ? {v, e: n.e, plural, guess: v !== n.n} : null;
      }
      return null;
    }

    /* "through 7", "to 18", "and 17", "4 7 and 9" after a verse */
    function tail(b, c, v, i, kw, plural) {
      let last = v, e = i, more = [];
      for (let guard = 0; guard < 12; guard++) {
        let j = e, link = '';
        if (THRU.has(W(j))) { link = 'thru'; j++; if (W(j) === 'to') j++; } else if (W(j) === 'and') { link = 'and'; j++; }
        let vk = false; if (link && VERSE.has(W(j))) { j++; vk = true; }
        const n = numBook(j) ? null : num(j); if (!n || n.ord || W(n.e) === ':') break;
        let x = n.n; if (b === 19 && c === 119 && x === 1) { const m = num(n.e); if (m && (m.oh || m.n >= 10)) { x = 100 + m.n; n.e = m.e; } }
        x = fixTeen(b, c, x);
        if (!x || (NOUN.has(W(n.e)) && W(n.e) !== 'or' && !vk)) break;
        const cur = more.length ? more[more.length - 1] : null;
        const hi = cur ? cur[1] : last;
        if (link === 'thru') { if (x <= hi) break; if (cur) cur[1] = x; else last = x; }
        else if (x === hi + 1) { if (cur) cur[1] = x; else last = x; }
        else if (x > hi && (plural || (link === 'and' && (kw || vk)))) more.push([x, x]);
        else break;
        e = n.e;
      }
      return {v2: last, more, e};
    }

    const out = [];
    let ctxB = 0, ctxC = 0, lastB = 0, lastAt = 0;   // the last chapter and the last book named, and where
    let homeB = 0, homeC = 0;                          // the chapter the group turned to, as against one quoted in passing
    const TURN = set('open turn turning flip go going back left start starting begin beginning study studying reading look were lets over');
    function push(s, e, b, c, v1, v2, x) {
      out.push(Object.assign({s, e, b, c, v1, v2, kind: v1 ? 'verse' : 'chapter', sure: true, alts: []}, x || {})); ctxB = lastB = b; ctxC = c; lastAt = e;
      if (!homeB || b === homeB) { homeB = b; homeC = c; } else for (let k = 1; k <= 6; k++) if (TURN.has(W(s - k))) { homeB = b; homeC = c; break; }
    }
    /* a bare "verse 5" soon after a passing reference belongs to it; later on it belongs to the chapter being studied */
    function current(i) { const last = {b: ctxB, c: ctxC}, home = {b: homeB, c: homeC}; if (!homeB || (homeB === ctxB && homeC === ctxC)) return [last]; return i - lastAt > 20 ? [home, last] : [last, home]; }
    function books(i) { const l = lastB || ctxB; if (!homeB || homeB === l) return l ? [l] : []; return i - lastAt > 20 ? [homeB, l] : [l, homeB]; }
    function finish(s, b, c, v, e, o) {   // a verse is known: add ranges, then record it
      const t = tail(b, c, v, e, o.kw, o.plural);
      push(s, t.e, b, c, v, t.v2, {sure: !o.guess, alts: o.alts || []});
      for (const [a, z] of t.more) push(s, t.e, b, c, a, z);
      return t.e;
    }

    /* everything that can follow a book name; returns index to go on from, or 0 */
    function fromBook(s, B) {
      let i = B.e, k = 0, only = true;
      while (k < 4 && FILL.has(W(i))) { if (!/^(uh|um)$/.test(W(i))) only = false; i++; k++; }
      let kw = CHAP.has(W(i));
      if (kw) { i++; if (W(i) === 'number') i++; }
      else if (k && !only) i = B.e;
      const cueBefore = s === 0 || CUE.has(W(s-1)) || W(s-1) === '.';
      const tries = [B.b]; if (B.other) tries.push(B.other); if (B.plain) tries.push(B.plain);
      let r = null, b = 0; const good = [];
      for (const x of tries) {
        const q = chapterVerse(x, i, kw); if (!q) continue;
        if (!q.v) { const vw = verseWord(x, q.c, q.e); if (vw) Object.assign(q, {v: vw.v, e: vw.e, kw: true, plural: vw.plural, guess: q.guess || vw.guess}); }
        if (B.plain && x === B.plain && good.some(g => g.q.v || !q.v)) continue;
        good.push({x, q});
      }
      const full = good.filter(g => g.q.v), list = full.length ? full : good;
      if (list.length) { b = list[0].x; r = list[0].q; }
      if (!r) {
        // "Jude verse 3", "in Romans ... verse 28" once the chapter is known
        const cb = B.b, c = nCh[cb] === 1 ? 1 : (ctxB === cb ? ctxC : 0);
        if (c && VERSE.has(W(i))) { const vw = verseWord(cb, c, i); if (vw) return finish(s, cb, c, vw.v, vw.e, {kw: true, plural: vw.plural, guess: vw.guess}); }
        if (!B.weak && !B.mis || /^(of|to)$/.test(W(s-1)) && /^(book|gospel|turn|open|over|back|go|flip|turning|going)$/.test(W(s-2)) && !B.mis) { lastB = cb; lastAt = B.e; if (nCh[cb] === 1) { ctxB = cb; ctxC = 1; } }
        return 0;
      }
      const alts = (r.alts || []).map(a => ({b, c: a.c, v1: a.v, v2: a.v}));
      if (B.bare) for (const g of list.slice(1)) alts.push({b: g.x, c: g.q.c, v1: g.q.v, v2: g.q.v});
      const guess = !!r.guess || !!B.mis || (B.bare && alts.length > 0);
      const kwd = kw || r.kw || r.firm, nx = W(r.e);
      if (r.v && !kwd && NOUN.has(nx)) { if (B.weak) return 0; r = {c: r.c, v: 0, e: r.e}; push(s, r.e, b, r.c, 0, 0); return r.e; }
      if (B.b === 4 && !kwd && (!r.v || num(r.e) && !THRU.has(W(r.e))) && !/^(in|of|to)$/.test(W(s-1))) return 0;   // "numbers one two three"
      if (r.v) return finish(s, b, r.c, r.v, r.e, {kw: r.kw, plural: r.plural, guess, alts});
      if (/^(scene)$/.test(nx)) return 0;
      if (!kw) {
        if (NOUN.has(nx)) return 0;
        if (B.weak || B.bare) { const d = T[r.e - 1].dig; if (B.mis || B.bare || !(cueBefore && (d || TALK.has(nx) || !nx)) && !(d && (!nx || TALK.has(nx)))) return 0; }
      }
      push(s, r.e, b, r.c, 0, 0, {sure: !guess, alts});
      return r.e;
    }

    /* "... of John", "... in the gospel of John", "... of first Corinthians" */
    function ofBook(i) {
      if (!/^(of|in|from)$/.test(W(i))) return null; let j = i + 1;
      while (j < i + 7 && /^(the|book|gospel|letter|epistle|of|to|according)$/.test(W(j)) && !book(j)) j++;
      const B = book(j); return B && !B.mis ? B : null;
    }

    let i = 0;
    while (i < N) {
      const w = W(i), B = book(i);
      if (B) { const e = fromBook(i, B); if (e) { i = e; continue; } i = B.e; continue; }
      const n = num(i);
      if (n && n.ord) {
        if (/^(psalm|psalms|palm)$/.test(W(n.e)) && okC(19, n.n)) {   // "the twenty third psalm"
          const vw = verseWord(19, n.n, n.e + 1);
          if (vw) { i = finish(i, 19, n.n, vw.v, vw.e, {kw: true, plural: vw.plural}); continue; }
          push(i, n.e + 1, 19, n.n, 0, 0); i = n.e + 1; continue;
        }
        if (CHAP.has(W(n.e))) {   // "the third chapter of John"
          const O = ofBook(n.e + 1);
          if (O && okC(O.b, n.n)) { const vw = verseWord(O.b, n.n, O.e); if (vw) { i = finish(i, O.b, n.n, vw.v, vw.e, {kw: true, plural: vw.plural}); continue; } push(i, O.e, O.b, n.n, 0, 0); i = O.e; continue; }
        }
        if (VERSE.has(W(n.e)) && /^(of|in|from)$/.test(W(n.e + 1))) { const e = verseOf(i, n.n, n.n, n.e + 1); if (e) { i = e; continue; } }
      }
      if (CHAP.has(w)) {
        const m = num(i + 1);
        if (m && !numBook(i + 1)) {
          const inner = W(m.e) === ':' ? num(m.e + 1) : null;
          const O = ofBook(m.e);
          if (O && okC(O.b, m.n)) { const vw = verseWord(O.b, m.n, O.e); if (vw) { i = finish(i, O.b, m.n, vw.v, vw.e, {kw: true, plural: vw.plural}); continue; } push(i, O.e, O.b, m.n, 0, 0); i = O.e; continue; }
          const bs = books(i).filter(x => okC(x, m.n)), b = bs[0], other = bs[1];
          if (b && (O || !/^(of)$/.test(W(m.e)))) {
            const altFor = v => other && (v ? okV(other, m.n, v) : true) ? [{b: other, c: m.n, v1: v, v2: v}] : [];
            if (inner && fixTeen(b, m.n, inner.n)) { i = finish(i, b, m.n, fixTeen(b, m.n, inner.n), inner.e, {}); continue; }
            const vw = verseWord(b, m.n, m.e);
            if (vw) {
              const O2 = ofBook(vw.e);   // "chapter 3 verse 16 of John"
              if (O2 && okV(O2.b, m.n, vw.v)) { push(i, O2.e, O2.b, m.n, vw.v, vw.v); i = O2.e; continue; }
              i = finish(i, b, m.n, vw.v, vw.e, {kw: true, plural: vw.plural, alts: altFor(vw.v)}); continue;
            }
            const bv = !numBook(m.e) && num(m.e);
            if (bv && !bv.ord && okV(b, m.n, bv.n) && !NOUN.has(W(bv.e))) { i = finish(i, b, m.n, bv.n, bv.e, {alts: altFor(bv.n)}); continue; }
            push(i, m.e, b, m.n, 0, 0, {alts: altFor(0)}); i = m.e; continue;
          }
          if (!b) { const vw = verseWord(43, m.n, m.e) || (VERSE.has(W(m.e)) && num(m.e + 1) ? {v: num(m.e + 1).n, e: num(m.e + 1).e} : null); const O2 = vw && ofBook(vw.e); if (O2 && okV(O2.b, m.n, vw.v)) { push(i, O2.e, O2.b, m.n, vw.v, vw.v); i = O2.e; continue; } }
        }
      }
      if (VERSE.has(w) && w !== 'v') {
        let m = num(i + 1);
        if (!m && HOMO[W(i+1)] && (/^(-|through|thru)$/.test(W(i+2)) || (num(i + 2) && w === 'verses'))) m = {n: HOMO[W(i+1)], e: i + 2};
        if (m && !numBook(i + 1)) {
          let hi = m.n, e = m.e; if (THRU.has(W(e)) || W(e) === 'and') { const z = num(e + 1); if (z && z.n > hi) { hi = z.n; e = z.e; } }
          const e2 = verseOf(i, m.n, hi, e); if (e2) { i = e2; continue; }
          if (ctxB && ctxC) {
            const [x, y] = current(i);
            if (x.b === 19 && x.c === 119 && m.n === 1) { const z = num(m.e); if (z && (z.oh || z.n >= 10) && okV(19, 119, 100 + z.n)) m = {n: 100 + z.n, e: z.e}; }
            const vx = fixTeen(x.b, x.c, m.n), vy = y ? fixTeen(y.b, y.c, m.n) : 0, t = vx ? x : y, v = vx || vy;
            if (v) { i = finish(i, t.b, t.c, v, m.e, {kw: true, plural: w === 'verses', guess: v !== m.n, alts: vx && vy ? [{b: y.b, c: y.c, v1: vy, v2: vy}] : []}); continue; }
          }
          i = m.e; continue;
        }
      }
      if (T[i].dig && W(i+1) === ':' && ctxB) {   // "back in 8:28", "that's 2:26"
        const v = num(i + 2), p = W(i-1), near = books(i), b = near.find(x => v && okV(x, T[i].n, v.n));
        const clear = /^(in|to|and|see|then|also|compare|back|from|over|of)$/.test(p) || (/^(thats|its|is|says|say)$/.test(p) && (T[i].n === homeC || T[i].n === ctxC));
        if (b && clear && !/^(am|pm|a|p|oclock|tonight|tomorrow|today|in|sharp|not|on)$/.test(W(v.e))) { i = finish(i, b, T[i].n, v.n, v.e, {}); continue; }
      }
      i++;
    }

    /* "verse 16 of chapter 3", "verse 16 of John 3" */
    function verseOf(s, v, hi, i) {
      if (!/^(of|in|from)$/.test(W(i))) return 0;
      let j = i + 1; if (W(j) === 'the') j++;
      if (CHAP.has(W(j))) { const c = num(j + 1); if (!c) return 0; const O = ofBook(c.e), b = O ? O.b : (lastB || ctxB); if (b && okV(b, c.n, v)) { push(s, O ? O.e : c.e, b, c.n, v, okV(b, c.n, hi) ? hi : v); return O ? O.e : c.e; } return 0; }
      const O = ofBook(i); if (!O) return 0;
      const kw = CHAP.has(W(O.e)); const c = nCh[O.b] === 1 ? {c: 1, v: 0, e: O.e} : chapterVerse(O.b, O.e + (kw ? 1 : 0), kw);
      if (c && !c.v && okV(O.b, c.c, v)) { push(s, c.e, O.b, c.c, v, okV(O.b, c.c, hi) ? hi : v); return c.e; }
      return 0;
    }

    for (const f of out) f.heard = T.slice(f.s, f.e).map(t => t.w + (t.ord ? {1:'st',2:'nd',3:'rd'}[t.n % 10] || 'th' : '')).join(' ').replace(/ ([:\-]) /g, '$1').replace(/ \./g, '');
    // a chapter that is named and then narrowed to a verse is one mention, not two
    return out.filter((f, k) => f.kind !== 'chapter' || !out.slice(k + 1, k + 3).some(g => g.v1 && g.b === f.b && g.c === f.c && g.s - f.e < 15));
  }

  /* ---- matching the wording of a verse ---- */
  const STOP = set('the and of to in that a is for i it be with as not all he his him they them my me you your we our us but was are this will have has had on from by at which who there so if or an do no when then out up shall said unto into one their were what her she before were also man men o go come let may can');
  const MODERN = {hath:'has',doth:'does',thee:'you',thou:'you',thy:'your',thine:'your',ye:'you',unto:'to',saith:'says',brethren:'brothers',whosoever:'whoever',shalt:'shall',hast:'have',art:'are',yahweh:'lord',jehovah:'lord',charity:'love',cannot:'not',cant:'not',dont:'not',didnt:'not',doesnt:'not',wont:'will'};
  const words = s => (s.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) || []).map(w => MODERN[w] || w);
  const stem = w => w.length > 4 ? w.replace(/(ings?|edly|ed|eth|est|es|s)$/, '') : w;
  let Q = null, more = [];
  /* other translations, lined up verse for verse; used only to recognise wording, never shown */
  function addWordings(list) { more = list; Q = null; }
  function* builder() {
    const vocab = new Map(), rows = [], df = [], all = [];
    const read = t => Int32Array.from(words(t).map(w => { w = stem(w); let id = vocab.get(w); if (id === undefined) { id = vocab.size; vocab.set(w, id); df.push(0); } return id; }));
    for (let i = 0; i < verses.length; i++) { const r = [read(verses[i][3])]; for (const m of more) if (m[i]) r.push(read(m[i])); rows.push(r); const u = new Set(); for (const x of r) for (const id of x) u.add(id); for (const id of u) df[id]++; all.push(Uint16Array.from(u)); if (i % 700 === 699) yield; }
    const off = new Int32Array(df.length + 1); for (let k = 0; k < df.length; k++) off[k+1] = off[k] + df[k];
    const post = new Uint16Array(off[df.length]), fill = off.slice();
    for (let i = 0; i < all.length; i++) { for (const id of all[i]) post[fill[id]++] = i; if (i % 4000 === 3999) yield; }
    const idf = df.map(d => Math.log(verses.length / d)), stop = new Set([...STOP].map(stem).map(w => vocab.get(w)));
    Q = {vocab, rows, off, post, idf, stop, df, score: new Float32Array(verses.length)};
  }
  const build = () => { for (const _ of builder()); };
  /* the same in small slices, so that the page never freezes */
  async function warm() { const g = builder(); let t = Date.now(); while (!g.next().done) if (Date.now() - t > 12) { await new Promise(r => setTimeout(r, 0)); t = Date.now(); } }
  /* how well a run of spoken word ids lines up, in order, with a verse */
  function align(a, r, idf) {
    const n = a.length, m = r.length; let best = 0, bi = 0, bj = 0, si = 0;
    const S = new Float32Array((n + 1) * (m + 1)), P = new Int32Array((n + 1) * (m + 1)), H = new Int16Array((n + 1) * (m + 1));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const k = i * (m + 1) + j, d = k - m - 2, u = k - m - 1, l = k - 1; let s = 0, p = i - 1, h = 0;
      const eq = a[i-1] === r[j-1] && a[i-1] >= 0, w = eq ? 0.5 + idf[a[i-1]] : -1.6;
      const sd = S[d] + w; if (sd > 0) { s = sd; p = S[d] > 0 ? P[d] : i - 1; h = (S[d] > 0 ? H[d] : 0) + (eq ? 1 : 0); }
      if (S[u] - 1.3 > s) { s = S[u] - 1.3; p = P[u]; h = H[u]; } if (S[l] - 1.3 > s) { s = S[l] - 1.3; p = P[l]; h = H[l]; }
      S[k] = s; P[k] = p; H[k] = h; if (s > best) { best = s; bi = i; bj = j; si = p; }
    }
    return {score: best, from: si, to: bi, hits: best ? H[bi * (m + 1) + bj] : 0};
  }
  function quotes(text, opt) {
    if (!Q) build(); const {vocab, rows, off, post, idf, stop, score} = Q, o = Object.assign({min: 18, hits: 4}, opt);
    const raw = words(text), ids = raw.map(w => { const x = vocab.get(stem(w)); return x === undefined ? -1 : x; }); const found = [];
    const SIZE = 26, STEP = 12;
    for (let st = 0; st < Math.max(1, ids.length - 5); st += STEP) {
      const win = ids.slice(st, st + SIZE), key = [...new Set(win)].filter(id => id >= 0 && !stop.has(id)); if (key.length < 3) continue;
      const hit = []; for (const id of key) { if (off[id+1] - off[id] > 4000) continue; for (let p = off[id]; p < off[id+1]; p++) { const v = post[p]; if (!score[v]) hit.push(v); score[v] += idf[id]; } }
      const top = hit.sort((a, b) => score[b] - score[a]).slice(0, 12); for (const v of hit) score[v] = 0;
      const al = top.map(v => { let b = null; for (const row of rows[v]) { const a = align(win, row, idf); if (!b || a.score > b.score) b = {v, row, ...a}; } return b; }).sort((x, y) => y.score - x.score), took = [];
      for (const best of al) {   // the best verse here, then another that covers different words
        if (best.score < o.min || best.hits < o.hits || took.length > 1) break;
        if (took.some(t => best.from < t.to && t.from < best.to)) continue;
        const content = win.slice(best.from, best.to).filter(id => id >= 0 && !stop.has(id) && best.row.includes(id));
        const telling = new Set(content.filter(id => Q.df[id] < 1500)).size;
        if (new Set(content).size < 3 || telling < 2 || best.hits < 5 || (best.score < 24 && (telling < 3 || best.hits < 6))) continue;
        took.push(best); found.push({s: st + best.from, e: st + best.to, i: best.v, score: best.score});
      }
    }
    // overlapping windows: keep the best one for each stretch of talk
    found.sort((a, b) => b.score - a.score); const keep = [];
    for (const f of found) if (!keep.some(k => k.i === f.i && Math.abs(k.s - f.s) < 30 || (f.s < k.e && k.s < f.e && Math.min(f.e, k.e) - Math.max(f.s, k.s) > 0.4 * (f.e - f.s)))) keep.push(f);
    return keep.sort((a, b) => a.s - b.s).map(f => { const v = verses[f.i]; return {kind: 'quote', b: v[0], c: v[1], v1: v[2], v2: v[2], sure: f.score > 40, score: f.score, s: f.s, e: f.e, alts: [], heard: raw.slice(f.s, f.e).join(' ')}; });
  }
  function label(r) { const n = r.b === 19 ? 'Psalm' : BOOKS[r.b - 1]; if (!r.v1) return n + ' ' + r.c; return n + ' ' + r.c + ':' + r.v1 + (r.v2 > r.v1 ? '-' + r.v2 : ''); }
  function textOf(r) { const o = [], z = r.v1 ? r.v2 : nV[r.b + ':' + r.c]; for (let v = r.v1 || 1; v <= z; v++) { const i = at[r.b + ':' + r.c + ':' + v]; if (i !== undefined) o.push([v, verses[i][3]]); } return o; }
  return {refs, quotes, addWordings, warm, ready: () => !!Q, label, textOf, valid: r => r.v1 ? okV(r.b, r.c, r.v1) && okV(r.b, r.c, r.v2 || r.v1) : okC(r.b, r.c), chapters: b => nCh[b], versesIn: (b, c) => nV[b + ':' + c] || 0};
}
Spotter.BOOKS = BOOKS; Spotter.tokenize = tokenize;
if (typeof module !== 'undefined' && module.exports) module.exports = Spotter; else root.Spotter = Spotter;
})(typeof self !== 'undefined' ? self : this);
