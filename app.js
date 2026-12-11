/* Mots arabes — répertoire personnel de vocabulaire arabe.
   Données locales (localStorage), définitions des Wiktionnaires français
   (section « Arabe ») et arabe, classement par mot ou par racine,
   prononciation par la voix du téléphone. */

'use strict';

/* Numéro de version : c'est moi qui l'incrémente à chaque correction, il est
   affiché dans le menu « ⋯ » pour savoir d'un coup d'œil ce qui tourne. */
const APP_VERSION = '3.8';

/* ---------------------------------------------------------------- stockage */
const KEY = 'arabicwords.v1';
let memoryFallback = null;

function readAll() {
  if (memoryFallback) return memoryFallback;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    memoryFallback = memoryFallback || [];
    return memoryFallback;
  }
}

function writeAll(list) {
  if (memoryFallback) { memoryFallback = list; return; }
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch (e) {
    memoryFallback = list;
    toast("Sauvegarde impossible ici : les mots ne tiendront que le temps de la session.");
  }
}

/* --------------------------------------------------- niveaux et échéances */
/* Un mot ne redescend jamais. Trouvé, il monte d'un cran et s'éloigne ;
   pas trouvé, il revient demain, à son niveau, sans rien perdre. */
const LEVELS = ['nouveau', 'reconnu', 'acquis'];
const DELAY = [2, 7, 30];      // jours avant de revoir un mot de chaque niveau
const DAY = 86400000;

function levelOf(e) { return Math.min(2, Math.max(0, e.level || 0)); }
function dueOf(e) { return new Date(e.due || e.added || 0).getTime(); }

/* ------------------------------------------------------------- utilitaires */
const $ = (sel) => document.querySelector(sel);

/* ------------------------------------------------- l'arabe, concrètement */
/* Les voyelles brèves sont conservées dans le mot tel que vous l'écrivez.
   Elles sont retirées seulement pour chercher, comparer et classer : کِتاب
   et كتاب se rangent au même endroit, et la recherche trouve l'un par l'autre. */
const TASHKIL = /[\u064B-\u0652\u0670\u0640]/g;   // fatha, damma, soukoun, tatwil…

function bare(s) {
  return (s || '').normalize('NFC').replace(TASHKIL, '').trim();
}

/* Pour le classement par lettre, les variantes d'une même lettre se
   rejoignent : أ إ آ ٱ se rangent à ا, ة à ه, ى à ي. */
function fold(s) {
  return bare(s)
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')  // أ إ آ ٱ → ا
    .replace(/\u0649/g, '\u064A')                        // ى → ي
    .replace(/\u0629/g, '\u0647')                        // ة → ه
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')     // au cas où : latin accentué
    .toLowerCase();
}

const ALPHABET = 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' ');

function initial(word) {
  const c = fold(word).charAt(0);
  if (ALPHABET.includes(c)) return c;
  if (/[a-z]/i.test(c)) return c.toUpperCase();
  return '#';
}

/* Ordre de l'alphabet arabe, ا ب ت ث… Les voyelles brèves ne départagent pas
   deux mots : elles ornent, elles ne classent pas. */
const collator = (() => {
  try { return new Intl.Collator('ar', { sensitivity: 'variant', ignorePunctuation: true }); }
  catch (e) { return { compare: (a, b) => (a < b ? -1 : a > b ? 1 : 0) }; }
})();

/* ------------------------------------------------------------- la racine */
/* Proposition, jamais une affirmation : l'appli retire les affixes les plus
   courants et vous corrigez. Deviner une racine arabe pour de bon demande un
   dictionnaire morphologique ; ici c'est votre œil qui tranche. */
const WEAK = '\u0627\u0648\u064A';            // ا و ي
const PREFIXES = ['\u0627\u0633\u062A', '\u0645\u062A', '\u0627\u0644', '\u0645', '\u062A', '\u064A', '\u0646', '\u0623'];
const SUFFIXES = ['\u0627\u062A', '\u0648\u0646', '\u064A\u0646', '\u0627\u0646', '\u0629', '\u0647\u0627', '\u064A\u0629', '\u0647'];

function guessRoot(word) {
  let w = fold(word).replace(/[^\u0621-\u064A]/g, '');
  if (w.length < 3) return '';
  for (const p of PREFIXES) {
    if (w.length - p.length >= 3 && w.startsWith(p)) { w = w.slice(p.length); break; }
  }
  for (const x of SUFFIXES) {
    if (w.length - x.length >= 3 && w.endsWith(x)) { w = w.slice(0, -x.length); break; }
  }
  // Les lettres faibles au milieu ou à la fin cèdent la place aux consonnes.
  while (w.length > 3) {
    let cut = -1;
    for (let i = w.length - 1; i >= 1; i--) { if (WEAK.includes(w[i])) { cut = i; break; } }
    if (cut === -1) break;
    w = w.slice(0, cut) + w.slice(cut + 1);
  }
  return w.length >= 3 && w.length <= 4 ? w : '';
}

function byWord(a, b) {
  return collator.compare(bare(a.word), bare(b.word));
}
function byRoot(a, b) {
  const ra = (a.root || '').trim(), rb = (b.root || '').trim();
  if (!ra !== !rb) return ra ? -1 : 1;        // les mots sans racine, tout à la fin
  const r = collator.compare(ra, rb);
  return r !== 0 ? r : byWord(a, b);
}
function sameWord(a, b) {
  return bare(a) === bare(b) && bare(a) !== '';
}
function escapeHtml(s) {
  return (s || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
function open(id) { $('#' + id).hidden = false; }
function close(id) { $('#' + id).hidden = true; }

/* ------------------------------------------------------------ liste de mots */
let filter = '';
let view = 'word';            // 'word' = ordre alphabétique, 'root' = par racine

function loadView() {
  try { view = localStorage.getItem(KEY + '.view') || 'word'; } catch (e) {}
}
function saveView() {
  try { localStorage.setItem(KEY + '.view', view); } catch (e) {}
}

function render() {
  const byRootView = view === 'root';
  const all = readAll().sort(byRootView ? byRoot : byWord);
  const q = fold(filter.trim());
  const shown = q
    ? all.filter((e) => fold(e.word).includes(q) || fold(e.root).includes(q)
        || (e.definition || '').toLowerCase().includes(filter.trim().toLowerCase()))
    : all;

  $('#count').textContent = all.length ? all.length + (all.length > 1 ? ' mots' : ' mot') : '';

  $('#btn-view').textContent = byRootView ? 'Par racine' : 'Par ordre';

  const list = $('#list');
  if (!shown.length) {
    list.innerHTML = all.length
      ? `<p class="empty"><b>Rien ne correspond</b>Essayez sans les voyelles, ou saisissez ce mot pour l'ajouter.</p>`
      : `<p class="empty"><b>Le répertoire est vide</b>Saisissez un mot, ou appuyez longuement dans le champ pour le scanner avec l'appareil photo de l'iPhone.</p>`;
    $('#alphabet').innerHTML = '';
    return;
  }

  const letters = [];
  let html = '';
  let current = null;
  for (const e of shown) {
    const L = byRootView ? (e.root || 'Sans racine') : initial(e.word);
    if (L !== current) {
      current = L;
      letters.push(L);
      const n = letters.length - 1;
      const rtl = /[\u0621-\u064A]/.test(L);
      html += `<div class="letter" id="groupe-${n}"><b dir="${rtl ? 'rtl' : 'ltr'}"${rtl ? ' lang="ar"' : ' class="plain"'}>${escapeHtml(L)}</b><i></i></div>`;
    }
    html += `<article class="entry" data-id="${e.id}">
        <div class="entry-row">
          <div class="entry-head">
            <h2 dir="rtl" lang="ar">${escapeHtml(e.word)}</h2>
          </div>
          <span class="dots" role="img" aria-label="${LEVELS[levelOf(e)]}" title="${LEVELS[levelOf(e)]}">
            <span class="${levelOf(e) >= 0 ? 'on' : ''}"></span><span class="${levelOf(e) >= 1 ? 'on' : ''}"></span><span class="${levelOf(e) >= 2 ? 'on' : ''}"></span>
          </span>
          <span class="entry-tools">
            <button class="icon-btn" data-say="${escapeHtml(e.word)}" aria-label="Écouter">🔊</button>
            <button class="icon-btn" data-del="${e.id}" aria-label="Supprimer">✕</button>
          </span>
        </div>
        <p dir="auto">${escapeHtml(e.definition) || '<span style="opacity:.5">Sans définition</span>'}</p>
        ${e.note ? `<p class="note" dir="auto">${escapeHtml(e.note)}</p>` : ''}
        ${!byRootView && e.root ? `<span class="root" dir="rtl" lang="ar">${escapeHtml(e.root)}</span>` : ''}
      </article>`;
  }
  list.innerHTML = html;

  $('#alphabet').innerHTML = letters
    .map((L, n) => `<button data-jump="${n}" dir="${/[\u0621-\u064A]/.test(L) ? 'rtl' : 'ltr'}">${escapeHtml(L === 'Sans racine' ? '—' : L)}</button>`).join('');
}

function renderAll() { render(); renderCard(); }

/* --------------------------------------------------------------- éditeur */
let editingId = null;

function openEditor(entry) {
  editingId = entry && entry.id ? entry.id : null;
  $('#editor-title').textContent = editingId ? 'Modifier' : 'Nouveau mot';
  $('#f-word').value = entry && entry.word ? entry.word : '';
  $('#f-root').value = entry && entry.root ? entry.root : '';
  $('#f-def').value = entry && entry.definition ? entry.definition : '';
  $('#f-note').value = entry && entry.note ? entry.note : '';
  $('#btn-delete').hidden = !editingId;
  const st = $('#f-status');
  if (editingId && entry) {
    const revu = entry.seen ? ', revu ' + entry.seen + (entry.seen > 1 ? ' fois' : ' fois') : '';
    st.textContent = 'Statut : ' + LEVELS[levelOf(entry)] + revu + '.';
    st.hidden = false;
  } else { st.hidden = true; }
  $('#suggestions').innerHTML = '';
  $('#conj').hidden = true;
  $('#conj').innerHTML = '';
  $('#lookup-status').hidden = true;
  open('editor');
  if (!editingId && !$('#f-word').value) setTimeout(() => $('#f-word').focus(), 120);
}

function save() {
  const word = $('#f-word').value.trim();
  if (!word) { toast('Il manque le mot.'); $('#f-word').focus(); return; }
  const root = bare($('#f-root').value);
  const list = readAll();
  const twin = list.find((x) => x.id !== editingId && sameWord(x.word, word));
  if (twin && !confirm('« ' + twin.word + " » est déjà dans le répertoire. L'ajouter une seconde fois ?")) return;
  if (editingId) {
    const e = list.find((x) => x.id === editingId);
    if (e) {
      e.word = word;
      e.root = root;
      e.definition = $('#f-def').value.trim();
      e.note = $('#f-note').value.trim();
    }
  } else {
    list.push({
      id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
      word,
      root,
      definition: $('#f-def').value.trim(),
      note: $('#f-note').value.trim(),
      added: new Date().toISOString(),
      level: 0,
      due: new Date(Date.now() + DELAY[0] * DAY).toISOString()
    });
  }
  writeAll(list);
  close('editor');
  render();
  toast(editingId ? 'Modifié.' : 'Ajouté au répertoire.');
  editingId = null;
}

function remove(id) {
  const list = readAll();
  const e = list.find((x) => x.id === id);
  if (!e) return;
  if (!confirm('Supprimer « ' + e.word +' » ?')) return;
  writeAll(list.filter((x) => x.id !== id));
  if (id === cardId) { $('#card').hidden = true; cardId = null; }
  renderAll();
  toast('Supprimé.');
}

/* ---------------------------------------------------- définitions en ligne */
/* Deux sources interrogées en même temps : la section « Arabe » du
   Wiktionnaire français, qui donne le sens en français, et le Wiktionnaire
   arabe, qui le donne en arabe. On garde les deux. */
const SOURCES = [
  { api: 'https://fr.wiktionary.org/w/api.php', page: 'https://fr.wiktionary.org/wiki/',
    section: ['arabe'], label: 'en français',
    cats: /(nom|verbe|adjectif|adverbe|pronom|preposition|conjonction|interjection|article|locution|particule|lettre)/ },
  { api: 'https://ar.wiktionary.org/w/api.php', page: 'https://ar.wiktionary.org/wiki/',
    section: ['\u0627\u0644\u0639\u0631\u0628\u064A\u0647', '\u0639\u0631\u0628\u064A\u0647'], label: 'en arabe',
    cats: /(\u0627\u0633\u0645|\u0641\u0639\u0644|\u0635\u0641\u0647|\u062D\u0631\u0641|\u0638\u0631\u0641|\u0636\u0645\u064A\u0631|\u062A\u0639\u0631\u064A\u0641|nom|verbe)/ }
];

function txt(node) {
  return (node.textContent || '').replace(/\s+/g, ' ').trim();
}

function extractDefs(html, src) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  root.querySelectorAll('.mw-editsection, sup.reference, table, style, script').forEach((n) => n.remove());

  let lang = '', pos = '';
  const out = [];
  for (const node of root.querySelectorAll('h2, h3, h4, ol')) {
    const tag = node.tagName;
    if (tag === 'H2') { lang = fold(txt(node)); pos = ''; continue; }
    if (tag === 'H3' || tag === 'H4') { pos = txt(node); continue; }
    if (!src.section.includes(lang)) continue;   // ignorer les autres langues
    if (node.closest('li')) continue;            // sous-liste déjà traitée
    if (!src.cats.test(fold(pos))) continue;     // ni étymologie, ni traductions
    for (const li of node.children) {
      if (li.tagName !== 'LI') continue;
      const copy = li.cloneNode(true);
      copy.querySelectorAll('ul, ol, dl').forEach((n) => n.remove());   // les exemples
      const text = txt(copy);
      if (text.length > 1) out.push({ pos: pos.replace(/\s*\d+$/, ''), text });
      if (out.length >= 6) break;
    }
    if (out.length >= 6) break;
  }
  return out;
}

/* ------------------------------------------- du français vers l'arabe */
/* Le Wiktionnaire français range les traductions dans l'article du mot
   français. Dans son wikitexte, elles s'écrivent
   « * {{T|ar}} : {{trad+|ar|نور|tr=nūr}} », regroupées par sens sous un
   {{trad-début|le sens|1}}. C'est ce format, documenté et stable, qu'on lit
   ici, avec un repli sur les liens et le texte nu quand le modèle manque. */
const ARABIC = /[ء-ي]/;

function arabicBitsFrom(line) {
  const out = [];
  let m;
  // {{trad|ar|…}}, {{trad+|ar|…}}, {{trad-|ar|…}}, {{trad--|ar|…}}
  const tmpl = /\{\{\s*trad[+\-–]*\s*\|\s*ar\s*\|\s*([^|}]+)/gi;
  while ((m = tmpl.exec(line))) out.push(m[1]);
  if (!out.length) {
    const link = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
    while ((m = link.exec(line))) out.push(m[1]);
  }
  if (!out.length) {
    const nu = /[\u0621-\u064A\u064B-\u0652\u0640\s]{2,}/g;
    while ((m = nu.exec(line))) out.push(m[0]);
  }
  return out
    .map((t) => t.replace(/<[^>]*>/g, '').trim())
    .filter((t) => ARABIC.test(t) && t.length <= 40);
}

/* La ligne d'une langue s'écrit « * {{T|ar}} : … », mais aussi
   « {{T|ar|trier}} » dans la section des traductions à trier, ou avec
   d'autres paramètres. D'où le [|}] : ne pas exiger la fermeture. */
const T_AR = /\{\{\s*T\s*\|\s*ar\s*[|}]/i;
const T_AR_WHOLE = /\{\{\s*T\s*\|\s*ar\s*(\|[^}]*)?\}\}/i;

function scanLines(wt) {
  const found = [];
  const seen = new Set();
  let sense = '';
  for (const raw of wt.split('\n')) {
    const line = raw.trim();
    const deb = line.match(/\{\{\s*trad-d[ée]but\s*\|?\s*([^|}]*)/i);
    if (deb) { sense = (deb[1] || '').trim(); continue; }
    if (/\{\{\s*trad-fin\s*\}\}/i.test(line)) { sense = ''; continue; }
    if (!T_AR.test(line)) continue;
    for (const w of arabicBitsFrom(line.replace(T_AR_WHOLE, ''))) {
      const key = w.normalize('NFC');
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ word: w, sense });
    }
  }
  return found;
}

function parseTranslations(wikitext) {
  // d'abord la seule section française
  const langs = [...wikitext.matchAll(/==\s*\{\{\s*langue\s*\|\s*([a-z-]+)\s*\}\}\s*==/gi)];
  const fr = langs.find((l) => l[1].toLowerCase() === 'fr');
  if (fr) {
    const next = langs.find((l) => l.index > fr.index);
    const hits = scanLines(wikitext.slice(fr.index, next ? next.index : undefined));
    if (hits.length) return hits;
  }
  // rien trouvé : relire la page entière plutôt que de rendre les mains vides
  return scanLines(wikitext);
}

/* Second lecteur, sur la page telle qu'elle s'affiche. Il ne dépend plus
   des modèles du wikitexte, seulement du mot « Arabe » écrit devant la
   traduction, ce qui rattrape les mises en forme que le premier ignore.
   « Arabe égyptien », « Arabe marocain » et les autres dialectes sont
   écartés : seul l'arabe standard est gardé. */
function parseTranslationsHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  root.querySelectorAll('.mw-editsection, sup.reference, style, script').forEach((n) => n.remove());

  const found = [];
  const seen = new Set();
  for (const li of root.querySelectorAll('li')) {
    const text = (li.textContent || '').replace(/\s+/g, ' ').trim();
    if (!/^arabe\s*:/i.test(text)) continue;
    const after = text.replace(/^arabe\s*:/i, '');
    const bits = after.match(/[\u0621-\u064A\u064B-\u0652\u0640]+(?:[ \u0640]?[\u0621-\u064A\u064B-\u0652]+)*/g) || [];
    for (const b of bits) {
      const w = b.trim();
      if (!w || w.length > 40) continue;
      const key = w.normalize('NFC');
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ word: w, sense: '' });
    }
  }
  return found;
}

async function parsePage(api, title) {
  const url = api + '?action=parse&prop=text&formatversion=2&redirects=1&format=json&origin=*&page=' + encodeURIComponent(title);
  const res = await fetch(url);
  if (!res.ok) return null;                      // 404 : pas d'article
  const data = await res.json();
  if (!data || !data.parse || !data.parse.text) return null;
  return { title: data.parse.title || title, text: data.parse.text };
}

/* Mot français saisi : on lit la section « Traductions » de son article
   français, et on rapporte aussi sa définition française pour le contexte. */
async function lookupFrench(word) {
  const api = SOURCES[0].api;
  const title = word.trim();
  const base = api + '?formatversion=2&format=json&redirects=1&origin=*&action=parse&page=' + encodeURIComponent(title);

  let res;
  try { res = await fetch(base + '&prop=wikitext'); } catch (e) { throw new Error('réseau'); }
  if (!res.ok) return null;                      // pas d'article à ce mot
  const data = await res.json();
  const parse = data && data.parse;
  if (!parse) return null;
  const name = parse.title || title;
  const out = {
    title: name,
    url: SOURCES[0].page + encodeURIComponent(name),
    hits: parse.wikitext ? parseTranslations(parse.wikitext) : []
  };

  // Le wikitexte n'a rien donné : relire la page telle qu'elle s'affiche.
  if (!out.hits.length) {
    try {
      const r2 = await fetch(base + '&prop=text');
      if (r2.ok) {
        const d2 = await r2.json();
        if (d2 && d2.parse && d2.parse.text) out.hits = parseTranslationsHTML(d2.parse.text);
      }
    } catch (e) { /* on garde la liste vide */ }
  }
  return out;
}

/* Le Wiktionnaire français ne traduit presque jamais vers l'arabe : ses
   contributeurs couvrent surtout les langues européennes. On passe alors par
   l'anglais, qui sert de pivot entre deux dictionnaires solides :
   « marcher » → le Wiktionnaire anglais dit « to walk » → la page « walk »
   donne « Arabic: مَشَى ». Deux sauts, mais chacun dans un vrai dictionnaire,
   et le chemin est montré pour que vous puissiez juger. */

/* Nature du mot et sens anglais, lus dans la section française
   d'en.wiktionary. La nature sert à ne pas confondre « marcher » le verbe
   avec « une marche » le nom : sans elle, la page « walk » rend surtout des
   noms (une promenade, une démarche) et jamais le verbe cherché. */
const POS = [
  { en: 'Verb',      re: /^=+\s*Verb\s*=+$/im },
  { en: 'Noun',      re: /^=+\s*Noun\s*=+$/im },
  { en: 'Adjective', re: /^=+\s*Adjective\s*=+$/im },
  { en: 'Adverb',    re: /^=+\s*Adverb\s*=+$/im }
];

function sectionOf(wt, title) {
  const secs = [...wt.matchAll(/^==\s*([^=]+?)\s*==\s*$/gm)];
  const here = secs.find((m) => new RegExp('^' + title + '$', 'i').test(m[1]));
  if (!here) return '';
  const next = secs.find((m) => m.index > here.index);
  return wt.slice(here.index, next ? next.index : undefined);
}

async function enWikitext(page) {
  const url = EN_API + '?action=parse&prop=wikitext&formatversion=2&format=json&redirects=1&origin=*&page='
    + encodeURIComponent(page);
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return (data && data.parse && data.parse.wikitext) || null;
}

async function frenchToEnglish(word) {
  let wt;
  try { wt = await enWikitext(word.trim().toLowerCase()); }
  catch (e) { throw new Error('réseau'); }
  if (!wt) return { pos: '', senses: [] };
  const body = sectionOf(wt, 'French');
  if (!body) return { pos: '', senses: [] };

  const pos = (POS.find((p) => p.re.test(body)) || {}).en || '';
  const out = [];
  const seen = new Set();
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!/^#[^:*]/.test(line)) continue;
    const t = line.slice(1)
      .replace(/\{\{[^}]*\}\}/g, ' ')
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/''+/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    for (let cand of t.split(/[,;]/)) {
      cand = cand.replace(/^to\s+/i, '').trim();
      if (!cand || !/^[a-z][a-z' -]{1,24}$/i.test(cand)) continue;
      if (cand.split(' ').length > 2) continue;
      const k = cand.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(cand);
      if (out.length >= 1) return { pos, senses: out };   // un seul pivot
    }
  }
  return { pos, senses: out };
}

/* Traductions arabes d'un mot anglais. Le format des pages varie plus que
   prevu, alors on essaie du plus precis au plus large et on s'arrete des
   qu'on trouve : section de la bonne nature puis ses boites de sens, la
   section entiere, les boites de toute la page anglaise, puis tout. */
function harvest(body) {
  const out = [];
  const seen = new Set();
  const re = /\{\{\s*t[+\-]*\s*\|\s*ar\s*\|\s*([^|}]+)([^}]*)\}\}/gi;
  let m;
  while ((m = re.exec(body))) {
    const w = m[1].trim();
    if (!ARABIC.test(w) || w.length > 28) continue;
    const key = bare(w);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const tr = (m[2] || '').match(/tr\s*=\s*([^|}]+)/);
    out.push({ word: w, latin: tr ? tr[1].trim() : '' });
    if (out.length >= 4) break;
  }
  if (!out.length) {
    // certaines pages ecrivent « * Arabic: [[مشى]] » sans modele
    for (const line of body.split('\n')) {
      if (!/^\*+\s*Arabic\s*:/i.test(line.trim())) continue;
      for (const w of (line.match(/[\u0621-\u064A\u064B-\u0652\u0640]+/g) || [])) {
        const key = bare(w);
        if (!key || seen.has(key) || w.length > 28) continue;
        seen.add(key);
        out.push({ word: w, latin: '' });
        if (out.length >= 4) break;
      }
      if (out.length >= 4) break;
    }
  }
  return out;
}

/* Le bloc d'un titre donne, jusqu'au titre suivant de meme niveau ou plus
   haut. Un simple decoupage ne marche pas : « =====Translations===== » est
   un titre lui aussi, et il avalait les traductions qu'on cherchait. */
function posSection(body, pos) {
  const re = new RegExp('^(=+)\\s*' + pos + '\\s*\\1\\s*$', 'im');
  const m = body.match(re);
  if (!m) return '';
  const level = m[1].length;
  const rest = body.slice(m.index + m[0].length);
  const next = rest.match(new RegExp('^={1,' + level + '}[^=]', 'm'));
  return next ? rest.slice(0, next.index) : rest;
}

function boxesOf(body) {
  const b = [...body.matchAll(/\{\{\s*trans-top[^}]*\}\}([\s\S]*?)\{\{\s*trans-bottom/gi)];
  return b.length ? b.map((x) => x[1]).join('\n') : '';
}

async function englishToArabic(en, pos, diag) {
  let wt;
  try { wt = await enWikitext(en); } catch (e) { return []; }
  if (!wt) { if (diag) diag.push('page ' + en + ' absente'); return []; }
  const english = sectionOf(wt, 'English') || wt;

  const tries = [];
  if (pos) {
    const sec = posSection(english, pos);
    if (sec.trim()) {
      const bx = boxesOf(sec);
      if (bx) tries.push([pos + '+boites', bx]);
      tries.push([pos + ' entier', sec]);
    } else if (diag) diag.push('pas de section ' + pos);
  }
  const bxAll = boxesOf(english);
  if (bxAll) tries.push(['toutes boites', bxAll]);
  tries.push(['page entiere', english]);

  for (const [label, body] of tries) {
    const out = harvest(body);
    if (out.length) { if (diag) diag.push(label + ' \u2192 ' + out.length); return out; }
  }
  if (diag) diag.push('aucun arabe dans ' + en);
  return [];
}

/* Ce que veut dire chaque mot arabe proposé, en français : on le redemande à
   la section « Arabe » du Wiktionnaire français. C'est cette phrase qui vous
   permet de choisir, pas le mot anglais par lequel on est passé. */
async function frenchSenseOf(arabic) {
  try {
    const page = await parsePage(SOURCES[0].api, bare(arabic));
    if (!page) return '';
    const defs = extractDefs(page.text, SOURCES[0]);
    if (!defs.length) return '';
    const t = defs[0].text.replace(/\s+/g, ' ').trim();
    return t.length > 90 ? t.slice(0, 88) + '…' : t;
  } catch (e) { return ''; }
}

async function lookupViaEnglish(word, diag) {
  const { pos, senses } = await frenchToEnglish(word);
  if (diag) diag.push('pivot ' + (senses[0] || 'aucun') + (pos ? ' (' + pos + ')' : ''));
  if (!senses.length) return [];
  const found = [];
  const seen = new Set();
  for (const a of await englishToArabic(senses[0], pos, diag)) {
    const k = bare(a.word);
    if (seen.has(k)) continue;
    seen.add(k);
    found.push({ word: a.word, latin: a.latin });
    if (found.length >= 4) break;
  }
  const senseList = await Promise.all(found.map((f) => frenchSenseOf(f.word)));
  found.forEach((f, i) => { f.sense = senseList[i] || ''; });
  return found;
}

async function lookup(word) {
  // Les articles sont presque toujours indexés sans voyelles brèves.
  const names = [...new Set([bare(word), word.trim()])].filter(Boolean);
  const jobs = SOURCES.map(async (src) => {
    for (const w of names) {
      const page = await parsePage(src.api, w);
      if (!page) continue;
      const defs = extractDefs(page.text, src);
      if (defs.length) return { src, title: page.title, defs };
    }
    return null;
  });

  const settled = await Promise.allSettled(jobs);
  const ok = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!ok.length) throw new Error('réseau');     // les deux sources injoignables
  const found = ok.filter(Boolean);
  if (!found.length) return null;

  const defs = [];
  for (const r of found) for (const d of r.defs) defs.push({ pos: d.pos, from: r.src.label, text: d.text });
  return {
    title: found[0].title,
    url: found[0].src.page + encodeURIComponent(found[0].title),
    defs: defs.slice(0, 10)
  };
}

// Orthographes voisines, quand le mot saisi n'a pas d'article.
async function similar(word) {
  try {
    const url = SOURCES[0].api + '?action=opensearch&limit=6&namespace=0&format=json&origin=*&search=' + encodeURIComponent(bare(word));
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data[1] || []).filter((t) => fold(t) !== fold(word)).slice(0, 5);
  } catch (e) { return []; }
}

// Prononciation par la voix du téléphone.
/* ------------------------------------------------------- la prononciation */
/* Un téléphone peut rester muet sans rien dire : la voix de la langue n'est
   pas installée, le petit interrupteur latéral est sur Silence, ou l'énoncé
   a été avalé par un cancel() envoyé trop près. On choisit donc la voix
   explicitement, et dans tous les cas on explique le silence. */
const VOICE_LANG = 'ar';

let voices = [];
function loadVoices() {
  try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
}
if ('speechSynthesis' in window) {
  loadVoices();
  try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {}
}

function pickVoice(lang) {
  if (!voices.length) loadVoices();
  const want = (lang || VOICE_LANG).toLowerCase();
  return voices.find((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(want)) || null;
}

function say(text, lang) {
  if (!text) return;
  if (!('speechSynthesis' in window)) {
    toast('Ce navigateur ne sait pas lire à voix haute.');
    return;
  }

  const voice = pickVoice(lang);
  // Des voix sont bien là, mais aucune dans cette langue : il faut l'ajouter.
  if (!voice && voices.length) {
    const nom = (lang || VOICE_LANG).startsWith('fr') ? 'française' : 'arabe';
    toast('Aucune voix ' + nom + ' sur cet appareil. Réglages → Accessibilité → Contenu énoncé → Voix.');
    return;
  }

  /* Le waqf : à la fin d'un énoncé, l'arabe laisse tomber la voyelle
     finale, et les voix lisent حَرُكَ comme « ḥaruk ». Une virgule place le
     mot en milieu de phrase, ce qui fait ressortir la désinence. */
  let spoken = text;
  if (/[\u064B-\u0650]$/.test(text.trim())) spoken = text.trim() + '\u060C';

  try {
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spoken);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = lang || VOICE_LANG; }
    u.rate = 0.85;

    let started = false;
    u.onstart = () => { started = true; };
    u.onerror = (ev) => {
      if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return;
      toast('La lecture n’a pas pu démarrer.');
    };
    speechSynthesis.speak(u);

    // Ni démarrage ni erreur : presque toujours le bouton Silence du téléphone.
    setTimeout(() => {
      if (!started && !speechSynthesis.speaking && !speechSynthesis.pending) {
        toast('Pas de son ? Montez le volume et vérifiez le bouton Silence sur la tranche.');
      }
    }, 800);
  } catch (e) {
    toast('La lecture a échoué.');
  }
}


/* ----------------------------------------------------- la conjugaison */
/* Les formes viennent du Wiktionnaire anglais, qui tient les meilleurs
   tableaux de verbes arabes. Rien n'est fabriqué ici : les verbes faibles
   comme مشى ou قال sont trop irréguliers pour qu'on devine leurs formes
   sans se tromper. Ce qui n'est pas trouvé n'est pas affiché. */
const EN_API = 'https://en.wiktionary.org/w/api.php';
const EN_PAGE = 'https://en.wiktionary.org/wiki/';

/* L'ordre compte : « non-past indicative » contient « past indicative »,
   donc le présent doit être reconnu en premier. */
const ROWS = [
  { key: 'non-past indicative', label: 'Inaccompli (présent)' },
  { key: 'past indicative',     label: 'Accompli (passé)' },
  { key: 'imperative',          label: 'Impératif' }
];
const SINGLES = [
  { key: 'verbal noun',        label: 'Nom verbal' },
  { key: 'active participle',  label: 'Participe actif' },
  { key: 'passive participle', label: 'Participe passif' }
];
/* Les tableaux du Wiktionnaire tiennent chaque temps sur DEUX lignes : une
   pour le masculin, une pour le féminin. Les colonnes vont singulier, duel,
   pluriel. On écarte le duel, rare à l'oral, et on recompose les dix
   personnes dans l'ordre où on les apprend. L'arabe distingue le genre à la
   deuxième et à la troisième personne : les confondre ferait dire « il » à
   une femme. */
const PERSONS = ['je', 'tu (m.)', 'tu (f.)', 'il', 'elle',
                 'nous', 'vous (m.)', 'vous (f.)', 'ils', 'elles'];
const PERSONS_M = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];

/* L'impératif ne s'adresse qu'à la deuxième personne : sa ligne est plus
   courte que celle des autres temps, d'où un traitement à part. */
const IMPER = ['toi (m.)', 'toi (f.)', 'vous (m.)', 'vous (f.)'];
const IMPER_M = ['toi', 'vous'];

/* Le Wiktionnaire note la hamza ʔ, le signe de l'alphabet phonétique.
   Pour un lecteur français, l'apostrophe est plus lisible : ʼakala. */
function cellText(n) {
  return (n.textContent || '').replace(/ʔ/g, 'ʼ').replace(/\s+/g, ' ').trim();
}

/* Enlève la ponctuation restée seule quand on a ôté l'arabe : sans cela
   la fiche affichait « Nom verbal , ʼakl ». */
function latin(s) {
  return (s || '')
    .replace(/^[\s,;:·•\-–—]+|[\s,;:·•\-–—]+$/g, '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseConjugation(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  root.querySelectorAll('.mw-editsection, style, script').forEach((n) => n.remove());

  const out = { headword: '', nonPast: '', singles: [], rows: [] };

  // La ligne de forme : « مَشَى • (mašā) I (non-past يَمْشِي…, verbal noun …) »
  for (const p of root.querySelectorAll('p, .headword-line')) {
    const t = cellText(p);
    if (/non-past/i.test(t) && ARABIC.test(t) && t.length < 240) { out.headword = t; break; }
  }
  const np = out.headword.match(/non-past\s+([\u0621-\u0652\u0640]+)/i);
  if (np) out.nonPast = np[1];

  // Nom verbal et participes : le libellé est dans la première cellule,
  // la forme dans la suivante. Pas de deux-points sur lequel s'appuyer.
  for (const tr of root.querySelectorAll('tr')) {
    const cells = [...tr.children];
    if (cells.length < 2) continue;
    const head = cellText(cells[0]);
    const sg = SINGLES.find((x) => new RegExp(x.key, 'i').test(head));
    if (!sg || out.singles.some((x) => x.label === sg.label)) continue;
    const raw = cells.slice(1).map(cellText).find((v) => ARABIC.test(v));
    if (!raw) continue;
    const ar = (raw.match(/[\u0621-\u0652\u0640]+/g) || []).join(' ');
    const lat = latin(raw.replace(/[\u0621-\u0652\u0640]+/g, ' '));
    if (ar) out.singles.push({ label: sg.label, value: ar, latin: lat.slice(0, 24) });
  }

  // Les lignes du tableau, repérées par leur libellé anglais.
  for (const tr of root.querySelectorAll('tr')) {
    const cells = [...tr.children];
    if (cells.length < 4) continue;
    const head = cellText(cells[0]) + ' ' + cellText(cells[1] || document.createElement('td'));
    const hit = ROWS.find((r) => new RegExp(r.key, 'i').test(head));
    if (!hit) continue;
    if (/passive|مجزوم|منصوب|jussive|subjunctive/i.test(head)) continue;   // garder l'indicatif actif
    if (out.rows.some((r) => r.label === hit.label)) continue;

    const vals = cells.slice(1).map(cellText).filter((v) => ARABIC.test(v));

    /* La ligne suivante porte le féminin, s'il y en a une. */
    const fRow = () => {
      const nxt = tr.nextElementSibling;
      if (!nxt) return null;
      const nc = [...nxt.children];
      const tag = cellText(nc[0] || document.createElement('td'));
      if (!/^f\b/i.test(tag)) return null;
      return nc.map(cellText).filter((v) => ARABIC.test(v));
    };

    if (/impératif/i.test(hit.label)) {
      /* Singulier, duel écarté, pluriel : on prend le premier et le dernier. */
      if (vals.length < 2) continue;
      const m = [vals[0], vals[vals.length - 1]];
      const fv = fRow();
      const f = fv && fv.length >= 2 ? [fv[0], fv[fv.length - 1]] : null;
      out.rows.push({
        label: hit.label, imper: true, mixed: !!f,
        forms: f ? [m[0], f[0], m[1], f[1]] : m
      });
      continue;
    }

    if (vals.length < 6) continue;
    /* Le tableau commence par le singulier et finit par le pluriel ; entre
       les deux, le nombre de colonnes de duel varie d'une page à l'autre.
       Compter depuis la gauche décalait donc les personnes du pluriel :
       on prend les trois premières et les trois dernières.
       Ligne masculine : je, tu, il | nous, vous, ils. */
    const m = [vals[0], vals[1], vals[2],
               vals[vals.length - 3], vals[vals.length - 2], vals[vals.length - 1]];

    /* La ligne suivante porte le féminin. Elle n'a pas de première personne,
       le « je » et le « nous » étant communs aux deux genres :
       tu (f.), elle | vous (f.), elles. */
    const fv = fRow();
    const f = fv && fv.length >= 4
      ? [fv[0], fv[1], fv[fv.length - 2], fv[fv.length - 1]]
      : null;

    const forms = f
      ? [m[0], m[1], f[0], m[2], f[1], m[3], m[4], f[2], m[5], f[3]]
      : m;
    out.rows.push({ label: hit.label, forms, mixed: !!f });
  }
  return out;
}

async function runConjugation() {
  const word = bare($('#f-word').value);
  const box = $('#conj');
  if (!word) { toast('Écrivez d’abord le mot.'); return; }
  if (!ARABIC.test(word)) { toast('La conjugaison part du verbe arabe, pas du français.'); return; }

  box.hidden = false;
  box.innerHTML = '<p class="status">Recherche du tableau…</p>';
  let data;
  try {
    const url = EN_API + '?action=parse&prop=text&formatversion=2&format=json&redirects=1&origin=*&page='
      + encodeURIComponent(word);
    const res = await fetch(url);
    if (!res.ok) {
      box.innerHTML = '<p class="status">Aucune page pour ce verbe. Essayez la forme de citation, '
        + 'c’est-à-dire l’accompli à la troisième personne : مَشَى, pas يمشي.</p>';
      return;
    }
    const j = await res.json();
    if (!j || !j.parse || !j.parse.text) { box.innerHTML = '<p class="status">Rien trouvé.</p>'; return; }
    data = parseConjugation(j.parse.text);
    data.title = j.parse.title || word;
  } catch (e) {
    box.innerHTML = '<p class="status">Pas de connexion au Wiktionnaire.</p>';
    return;
  }

  const link = `<a href="${EN_PAGE + encodeURIComponent(data.title)}" target="_blank" rel="noopener">tableau complet</a>`;
  if (!data.headword && !data.rows.length && !data.singles.length) {
    box.innerHTML = '<p class="status">Ce verbe n’a pas de tableau ici. Voir le ' + link + '.</p>';
    return;
  }

  let html = '<div class="conj-box">';
  // La forme de citation du présent, utile seulement si le tableau manque.
  const hasPresent = data.rows.some((r) => /présent/i.test(r.label));
  if (data.nonPast && !hasPresent) {
    html += `<p class="conj-key"><span>Présent, il</span><b dir="rtl" lang="ar">${escapeHtml(data.nonPast)}</b></p>`;
  }
  for (const sg of data.singles) {
    html += `<p class="conj-key"><span>${escapeHtml(sg.label)}`
      + (sg.latin ? ` <i>${escapeHtml(sg.latin)}</i>` : '')
      + `</span><b dir="rtl" lang="ar">${escapeHtml(sg.value)}</b></p>`;
  }
  for (const r of data.rows) {
    html += `<p class="conj-title">${escapeHtml(r.label)}</p><table class="conj-tbl"><tbody>`;
    const noms = r.imper ? (r.mixed ? IMPER : IMPER_M)
                         : (r.mixed ? PERSONS : PERSONS_M);
    r.forms.forEach((f, i) => {
      const nom = noms[i] || '';
      const fem = / \(f\.\)$|^elles?$/.test(nom) ? ' class="fem"' : '';
      html += `<tr${fem}><th>${escapeHtml(nom)}</th>`
        + `<td dir="rtl" lang="ar">${escapeHtml(f)}</td></tr>`;
    });
    html += '</tbody></table>';
  }
  html += `<p class="status">Masculin et féminin, le duel écarté. Voir le ${link}.</p>`;
  html += '<button id="btn-conj-keep" class="btn btn-ghost wide">Garder ces formes dans la définition</button>';
  html += '</div>';
  box.innerHTML = html;

  const keep = $('#btn-conj-keep');
  if (keep) keep.addEventListener('click', () => {
    const lines = [];
    if (data.nonPast) lines.push('Présent : ' + data.nonPast);
    for (const sg of data.singles) lines.push(sg.label + ' : ' + sg.value);
    const def = $('#f-def');
    def.value = (def.value.trim() ? def.value.trim() + '\n' : '') + lines.join('\n');
    toast('Ajouté à la définition.');
  });
}

async function runLookup() {
  const word = $('#f-word').value.trim();
  if (!word) { toast('Écrivez d’abord le mot.'); return; }
  const status = $('#lookup-status');
  const box = $('#suggestions');
  box.innerHTML = '';
  box.dataset.payload = '[]';
  status.hidden = false;

  // L'écriture saisie décide du sens de la recherche.
  if (!ARABIC.test(word)) {
    status.textContent = 'Recherche de « ' + word + ' » en arabe…';
    let fr = null;
    try { fr = await lookupFrench(word); } catch (e) { fr = undefined; }

    if (fr && fr.hits.length) {
      status.innerHTML = 'Touchez le mot arabe que vous voulez garder. '
        + `<a href="${fr.url}" target="_blank" rel="noopener">Voir la page</a>`;
      box.innerHTML = fr.hits.map((h) =>
        `<button class="sugg" data-pick="${escapeHtml(h.word)}" data-fr="${escapeHtml(word)}" data-sense="${escapeHtml(h.sense)}" dir="rtl" lang="ar">`
        + (h.sense ? `<em dir="ltr">${escapeHtml(h.sense)}</em>` : '')
        + escapeHtml(h.word) + '</button>'
      ).join('');
      return;
    }

    // Pas d'arabe dans l'article français : passer par l'anglais.
    status.textContent = 'Rien en arabe côté français. Essai par l’anglais…';
    const diag = [];
    let via = [];
    try { via = await lookupViaEnglish(word, diag); } catch (e) { diag.push('erreur reseau'); }
    if (via.length) {
      status.textContent = 'Touchez le mot qui correspond. La ligne sous chaque mot dit ce qu\u2019il veut dire.';
      box.innerHTML = via.map((h) => {
        /* Quand le sens manque au Wiktionnaire francais, on dit en francais
           d'ou vient la proposition. Jamais d'anglais a l'ecran : on cherche
           une traduction, pas un detour par une troisieme langue. */
        const label = h.sense
          ? escapeHtml(h.sense)
          : 'propose pour traduire \u00ab\u00a0' + escapeHtml(word) + '\u00a0\u00bb \u2014 sens \u00e0 v\u00e9rifier';
        return `<button class="sugg pick" data-pick="${escapeHtml(h.word)}" data-fr="${escapeHtml(word)}" data-sense="${escapeHtml(h.sense)}" dir="rtl" lang="ar">`
          + `<b dir="rtl" lang="ar">${escapeHtml(h.word)}</b>`
          + `<em dir="ltr">${label}${h.latin ? ' \u00b7 ' + escapeHtml(h.latin) : ''}</em>`
          + '</button>';
      }).join('');
      return;
    }

    if (fr === undefined) {
      status.textContent = 'Pas de connexion. Vous pouvez tout écrire à la main.';
    } else if (fr) {
      status.innerHTML = 'Rien trouvé en arabe pour ce mot. '
        + `<a href="${fr.url}" target="_blank" rel="noopener">Voir la page</a>`
        + ' — ou écrivez le mot arabe vous-même dans le champ ci-dessus.';
    } else {
      status.textContent = 'Aucun article français à ce mot. Vérifiez l’orthographe, ou essayez le singulier ou l’infinitif.';
    }
    /* Trace courte de ce que la recherche a tenté. Elle n'est là que pour
       que vous puissiez me la montrer quand rien ne sort. */
    if (diag.length) {
      status.innerHTML += '<span class="diag">' + escapeHtml(diag.join(' · ')) + '</span>';
    }
    return;
  }

  status.textContent = 'Recherche dans les Wiktionnaires…';
  try {
    const found = await lookup(word);
    if (found) {
      status.innerHTML = 'Touchez une définition pour la garder. '
        + `<a href="${found.url}" target="_blank" rel="noopener">Voir la page</a>`;
      box.dataset.payload = JSON.stringify(found.defs);
      box.innerHTML = found.defs.map((d, i) =>
        `<button class="sugg" data-sugg="${i}" dir="auto"><em>${escapeHtml([d.pos, d.from].filter(Boolean).join(' · '))}</em>${escapeHtml(d.text)}</button>`
      ).join('');
      return;
    }
    const near = await similar(word);
    if (near.length) {
      status.textContent = 'Ce mot n’a pas d’article. Peut-être :';
      box.innerHTML = near.map((t) =>
        `<button class="sugg" data-word="${escapeHtml(t)}" dir="rtl">${escapeHtml(t)}</button>`
      ).join('');
    } else {
      status.textContent = 'Aucun article à ce mot. Écrivez la définition vous-même.';
    }
  } catch (e) {
    status.textContent = 'Pas de connexion aux Wiktionnaires. Vous pouvez écrire la définition à la main.';
  }
}

/* ------------------------------------------- sauvegarde et restauration */
function exportJson() {
  const blob = new Blob([JSON.stringify(readAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mots-trouves-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const incoming = JSON.parse(r.result);
      if (!Array.isArray(incoming)) throw new Error('format');
      const list = readAll();
      const known = new Set(list.map((e) => String(e.word).trim()));
      let n = 0;
      for (const e of incoming) {
        if (!e || !e.word || known.has(String(e.word).trim())) continue;
        list.push({
          id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
          word: String(e.word),
          root: bare(String(e.root || '')),
          definition: String(e.definition || ''),
          note: String(e.note || ''),
          added: e.added || new Date().toISOString(),
          level: Math.min(2, Math.max(0, e.level || 0)),
          due: e.due || new Date().toISOString(),
          seen: e.seen || 0
        });
        known.add(String(e.word).trim());
        n++;
      }
      writeAll(list);
      renderAll();
      close('menu');
      toast(n ? n + (n > 1 ? ' mots ajoutés.' : ' mot ajouté.') : 'Rien de nouveau dans ce fichier.');
    } catch (e) {
      toast("Ce fichier n'est pas un export de l'application.");
    }
  };
  r.readAsText(file);
}

/* ------------------------------------------------------- la carte du jour */
const KEY_CARD = KEY + '.card';
let memCard = null;
let cardId = null;
let cardDismissed = false;

function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function cardDone() {
  try { return localStorage.getItem(KEY_CARD) === todayKey(); }
  catch (e) { return memCard === todayKey(); }
}
function markCardDone() {
  try { localStorage.setItem(KEY_CARD, todayKey()); }
  catch (e) { memCard = todayKey(); }
}

/* Le mot dont l'échéance est la plus ancienne, parmi ceux qui ont une
   définition à révéler. */
function pickCard() {
  const now = Date.now();
  const due = readAll().filter((e) => (e.definition || '').trim() && dueOf(e) <= now);
  if (!due.length) return null;
  due.sort((a, b) => dueOf(a) - dueOf(b));
  return due[0];
}

function renderCard() {
  const el = $('#card');
  if (cardDone() || cardDismissed || filter.trim()) { el.hidden = true; return; }
  const e = pickCard();
  if (!e) { el.hidden = true; return; }
  cardId = e.id;
  $('#card-word').textContent = e.word;
  $('#card-note').textContent = e.note || '';
  $('#card-note').hidden = !e.note;
  $('#card-def').textContent = e.definition;
  $('#card-back').hidden = true;
  $('#card-front').hidden = false;
  el.hidden = false;
}

function answerCard(known) {
  const list = readAll();
  const e = list.find((x) => x.id === cardId);
  let level = 0;
  if (e) {
    level = known ? Math.min(2, levelOf(e) + 1) : levelOf(e);
    e.level = level;
    e.seen = (e.seen || 0) + 1;
    e.lastSeen = new Date().toISOString();
    e.due = new Date(Date.now() + (known ? DELAY[level] : 1) * DAY).toISOString();
    writeAll(list);
  }
  markCardDone();
  $('#card').hidden = true;
  render();
  if (!known) toast('Il revient demain, au même niveau.');
  else if (level === 2) toast('Acquis. On se revoit dans un mois.');
  else toast('Bien. À revoir dans ' + DELAY[level] + ' jours.');
}


/* ------------------------------------------- lire et traduire un texte */
/* Deux services publics, sans compte : Google Traduction d'abord, puis
   MyMemory si le premier ne répond pas. Pour des phrases, une mémoire de
   traduction fait bien son travail — c'est sur les mots isolés qu'elle
   rendait n'importe quoi. */
let sensArFr = true;      // true : arabe vers français
let tPhrases = [];        // le texte découpé
let tTrads = [];          // leurs traductions, dans le même ordre
let tBloc = '';           // la traduction d'un seul tenant
let tVue = 'pairs';
let tIdx = 0;             // phrase en cours de lecture
let tEtat = 'stop';       // stop | play | pause

function langs() {
  return sensArFr ? { de: 'ar', vers: 'fr' } : { de: 'fr', vers: 'ar' };
}

function majSens() {
  $('#sens-de').textContent = sensArFr ? 'Arabe' : 'Français';
  $('#sens-vers').textContent = sensArFr ? 'Français' : 'Arabe';
  const src = $('#t-src');
  src.setAttribute('lang', sensArFr ? 'ar' : 'fr');
  src.setAttribute('dir', sensArFr ? 'rtl' : 'ltr');
}

/* Découpage en phrases, ponctuation arabe comprise : ؟ ، ۔ autant que . ! ? */
function phrases(texte) {
  return texte
    .replace(/([.!?\u061F\u06D4])\s+/g, '$1\n')
    .split('\n')
    .map((x) => x.trim())
    .filter((x) => x.length);
}

/* ------------------------------------------- un mot touché pendant la lecture
   Lire une page et buter sur un mot, c'est le moment même où l'on veut le
   garder. Chaque mot arabe du texte devient donc touchable : l'appli ouvre
   une bulle avec son sens et un bouton qui crée la fiche, sans quitter la
   lecture. Le français, lui, reste du texte ordinaire : on peut le
   sélectionner et le copier comme avant. */

function mots(texte, lang) {
  if (lang !== 'ar') return escapeHtml(texte);
  return texte.split(/(\s+)/).map((t) => {
    if (!ARABIC.test(t)) return escapeHtml(t);
    /* La ponctuation collée au mot ne doit pas entrer dans la recherche,
       mais doit rester visible : on la laisse hors du bouton. */
    const m = t.match(/^([^ء-ي]*)(.*?)([^ء-يً-ْ]*)$/);
    const [, av, cœur, ap] = m || [null, '', t, ''];
    if (!cœur) return escapeHtml(t);
    return escapeHtml(av)
      + `<span class="mot" data-mot="${escapeHtml(cœur)}">${escapeHtml(cœur)}</span>`
      + escapeHtml(ap);
  }).join('');
}

/* L'arabe soude au mot ses petits outils : l'article الـ, la conjonction وـ,
   les prépositions بـ لـ كـ, et les pronoms compléments ـه ـها ـكم. Aucun
   dictionnaire ne range معكم ni بالكتاب : il faut d'abord les détacher.
   On essaie le mot tel quel, puis sans préfixe, puis sans suffixe, puis sans
   les deux — quatre tentatives au plus, pour ne pas faire attendre. */
const PRE = ['وبال', 'فبال', 'وال', 'فال', 'بال', 'كال', 'لل', 'ال',
             'و', 'ف', 'ب', 'ك', 'ل', 'س'];
const SUF = ['هما', 'كما', 'هنّ', 'كنّ', 'هم', 'هن', 'كم', 'كن',
             'نا', 'ني', 'ها', 'ه', 'ك', 'ي'];

function sansPre(w) {
  for (const p of PRE) if (w.startsWith(p) && w.length - p.length >= 2) return w.slice(p.length);
  return '';
}
function sansSuf(w) {
  for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 2) return w.slice(0, -s.length);
  return '';
}

/* L'ordre compte. On enlève le suffixe avant le préfixe : un mot peut
   commencer par ك ou ب sans que ce soit une particule — كتابها n'est pas
   « ك + تابها ». En cherchant d'abord كتاب, on tombe juste avant d'avoir
   l'occasion de se tromper. */
function variantes(mot) {
  const n = bare(mot);
  const b = sansSuf(n);
  const liste = [n];
  for (const v of [b, sansPre(n), b ? sansPre(b) : '']) {
    if (v && !liste.includes(v)) liste.push(v);
  }
  return liste;
}

let bulleMot = '';
let bulleSens = '';

async function ouvreBulle(mot) {
  bulleMot = mot;
  bulleSens = '';
  $('#bulle-mot').textContent = mot;
  const r = guessRoot(mot);
  $('#bulle-racine').textContent = r ? 'Racine probable : ' + r : '';
  $('#bulle-sens').textContent = 'Recherche du sens…';
  $('#bulle-add').disabled = false;
  open('bulle');

  const deja = readAll().find((x) => sameWord(x.word, mot));
  if (deja) {
    $('#bulle-sens').textContent = deja.definition || 'Déjà dans votre répertoire.';
    $('#bulle-add').disabled = true;
    $('#bulle-add').textContent = 'Déjà dans le répertoire';
    return;
  }
  $('#bulle-add').textContent = 'Ajouter au répertoire';

  const essais = variantes(mot);
  try {
    for (let i = 0; i < essais.length; i++) {
      const v = essais[i];
      if (i) $('#bulle-sens').textContent = 'Essai sans les particules : ' + v + '…';
      const res = await lookup(v);
      if (bulleMot !== mot) return;           // un autre mot a été touché entre-temps
      if (res && res.defs.length) {
        bulleSens = res.defs[0].text.replace(/\s+/g, ' ').trim();
        $('#bulle-sens').textContent = bulleSens;
        if (i) {
          $('#bulle-racine').textContent =
            'Trouvé sous ' + v + (guessRoot(v) ? ' · racine ' + guessRoot(v) : '');
        }
        return;
      }
    }
    /* Roue de secours. Les Wiktionnaires ignorent beaucoup de formes
       dérivées — les noms verbaux des formes II à X surtout. Plutôt qu'une
       impasse, on demande au traducteur ce que vaut le mot seul. Ce n'est
       pas une définition et l'appli le dit : une traduction hors contexte
       se trompe, et mieux vaut un sens annoncé comme approximatif qu'un
       écran vide. */
    $('#bulle-sens').textContent = 'Pas d’article. Traduction du mot…';
    let t = await viaGoogle(mot, 'ar', 'fr').catch(() => '');
    if ((!t || ARABIC.test(t)) && essais.length > 1) {
      t = await viaGoogle(essais[essais.length - 1], 'ar', 'fr').catch(() => '');
    }
    if (bulleMot !== mot) return;
    if (t && !ARABIC.test(t)) {
      bulleSens = 'Traduction automatique : ' + t;
      $('#bulle-sens').innerHTML = '<b class="auto">traduction automatique</b>'
        + escapeHtml(t) + '<span class="fine">Pas de définition au dictionnaire.'
        + ' À vérifier : un mot traduit hors de sa phrase se trompe souvent.</span>';
    } else {
      $('#bulle-sens').textContent = "Ni article ni traduction. Vous pouvez"
        + ' ajouter le mot et écrire la définition vous-même.';
    }
  } catch (e) {
    if (bulleMot === mot) $('#bulle-sens').textContent = 'Réseau indisponible.';
  }
}

/* ---------------- affichage ---------------- */
function tRender() {
  const out = $('#t-out');
  const { de, vers } = langs();
  const rtl = (l) => (l === 'ar' ? 'rtl' : 'ltr');

  if (!tPhrases.length) { out.innerHTML = ''; $('#t-tabs').hidden = true; return; }
  $('#t-tabs').hidden = !tBloc;      // les onglets n'ont de sens qu'une fois traduit

  if (tVue === 'full' && tBloc) {
    out.innerHTML = `<div class="t-all">
        <p dir="${rtl(vers)}" lang="${vers}">${escapeHtml(tBloc)}</p>
        <div class="tools">
          <button class="btn btn-ghost" id="t-dire-bloc">🔊 Écouter</button>
          <button class="btn btn-ghost" id="t-copier">Copier</button>
        </div>
      </div>`;
    return;
  }

  out.innerHTML = tPhrases.map((ph, i) => {
    const tr = tTrads[i];
    return `<div class="tpair${i === tIdx && tEtat !== 'stop' ? ' is-reading' : ''}" data-i="${i}">
        <p class="src" dir="${rtl(de)}" lang="${de}">${mots(ph, de)}</p>
        ${tr ? `<p class="dst" dir="${rtl(vers)}" lang="${vers}">${mots(tr, vers)}</p>` : ''}
        <div class="tools">
          <button class="mini" data-dire-src="${i}">🔊 ${de === 'ar' ? 'arabe' : 'français'}</button>
          ${tr ? `<button class="mini" data-dire-dst="${i}">🔊 ${vers === 'ar' ? 'arabe' : 'français'}</button>` : ''}
        </div>
      </div>`;
  }).join('');
}

function tSurligne() {
  document.querySelectorAll('.tpair').forEach((el, i) => {
    el.classList.toggle('is-reading', i === tIdx && tEtat === 'play');
  });
  const el = document.querySelector('.tpair.is-reading');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function tBoutons() {
  $('#t-play').textContent = tEtat === 'pause' ? '▶ Reprendre' : '▶ Écouter';
  $('#t-pause').disabled = tEtat !== 'play';
  $('#t-stop').disabled = tEtat === 'stop';
}

/* ---------------- lecture continue ---------------- */
/* speechSynthesis.pause() est capricieux sur iPhone : on arrête pour de bon
   et on retient la phrase, ce qui revient au même pour qui écoute. */
function tLireSuivante() {
  if (tEtat !== 'play') return;
  if (tIdx >= tPhrases.length) { tStop(); return; }
  tSurligne();
  const { de } = langs();
  const v = pickVoice(de);
  const u = new SpeechSynthesisUtterance(tPhrases[tIdx]);
  if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = de; }
  u.rate = 0.85;
  u.onend = () => { if (tEtat === 'play') { tIdx += 1; tLireSuivante(); } };
  u.onerror = () => { if (tEtat === 'play') { tIdx += 1; tLireSuivante(); } };
  try { speechSynthesis.speak(u); } catch (e) { tStop(); }
}

function tPlay() {
  const texte = $('#t-src').value.trim();
  if (!texte) { toast('Collez d’abord un texte.'); return; }
  if (tPhrases.join('\n') !== phrases(texte).join('\n')) {
    tPhrases = phrases(texte);
    tTrads = [];
    tBloc = '';
    tIdx = 0;
    tVue = 'pairs';
  }
  if (!('speechSynthesis' in window)) { toast('Ce navigateur ne sait pas lire à voix haute.'); return; }
  if (tEtat !== 'pause') tIdx = Math.min(tIdx, tPhrases.length - 1);
  tEtat = 'play';
  tRender();
  tBoutons();
  try { speechSynthesis.cancel(); } catch (e) {}
  setTimeout(tLireSuivante, 60);     // laisser l'annulation se terminer
}

function tPause() {
  if (tEtat !== 'play') return;
  tEtat = 'pause';
  try { speechSynthesis.cancel(); } catch (e) {}
  tSurligne();
  tBoutons();
}

function tStop() {
  tEtat = 'stop';
  tIdx = 0;
  try { speechSynthesis.cancel(); } catch (e) {}
  tSurligne();
  tBoutons();
}

/* ---------------- traduction ---------------- */
async function viaGoogle(texte, de, vers) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + de
    + '&tl=' + vers + '&dt=t&q=' + encodeURIComponent(texte);
  const res = await fetch(url);
  if (!res.ok) throw new Error('google');
  const data = await res.json();
  if (!data || !data[0]) throw new Error('google');
  return data[0].map((p) => (p && p[0]) || '').join('').trim();
}

async function viaMemory(texte, de, vers) {
  const url = 'https://api.mymemory.translated.net/get?langpair=' + de + '|' + vers
    + '&q=' + encodeURIComponent(texte);
  const res = await fetch(url);
  if (!res.ok) throw new Error('memory');
  const data = await res.json();
  const t = data && data.responseData && data.responseData.translatedText;
  if (!t) throw new Error('memory');
  return String(t).trim();
}

async function traduire(texte, de, vers) {
  try { return await viaGoogle(texte, de, vers); }
  catch (e) { return await viaMemory(texte, de, vers); }
}

async function runTraduction() {
  const texte = $('#t-src').value.trim();
  const st = $('#t-status');
  if (!texte) { toast('Collez d’abord un texte.'); return; }

  const { de, vers } = langs();
  tPhrases = phrases(texte);
  tTrads = [];
  tBloc = '';
  st.hidden = false;
  st.textContent = 'Traduction…';
  tRender();

  try { tBloc = await traduire(texte, de, vers); }
  catch (e) {
    st.textContent = 'Pas de connexion aux services de traduction. Réessayez plus tard.';
    return;
  }

  // phrase par phrase, pour pouvoir les écouter une par une
  const lot = tPhrases.slice(0, 25);
  for (let i = 0; i < lot.length; i++) {
    st.textContent = 'Phrase ' + (i + 1) + ' sur ' + lot.length + '…';
    try { tTrads[i] = await traduire(lot[i], de, vers); }
    catch (e) { tTrads[i] = ''; }
    tRender();
  }
  st.textContent = lot.length + (lot.length > 1 ? ' phrases traduites.' : ' phrase traduite.');
  tRender();
}

/* -------------------------------------------------------------- écouteurs */
$('#search').addEventListener('input', (e) => { filter = e.target.value; renderAll(); });

$('#list').addEventListener('click', (e) => {
  const speak = e.target.closest('[data-say]');
  if (speak) { say(speak.dataset.say); return; }
  const del = e.target.closest('[data-del]');
  if (del) { remove(del.dataset.del); return; }
  const card = e.target.closest('.entry');
  if (card) {
    const entry = readAll().find((x) => x.id === card.dataset.id);
    if (entry) openEditor(entry);
  }
});

$('#alphabet').addEventListener('click', (e) => {
  const b = e.target.closest('[data-jump]');
  if (!b) return;
  const target = document.getElementById('groupe-' + b.dataset.jump);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.close === 'trad' && typeof tStop === 'function') tStop();
    close(b.dataset.close);
  }));

$('#btn-type').addEventListener('click', () => openEditor(null));
$('#btn-save').addEventListener('click', save);
$('#btn-delete').addEventListener('click', () => {
  if (editingId) { const id = editingId; close('editor'); remove(id); editingId = null; }
});
$('#btn-lookup').addEventListener('click', runLookup);
$('#btn-say').addEventListener('click', () => say($('#f-word').value.trim()));
$('#btn-conj').addEventListener('click', runConjugation);
$('#btn-guess').addEventListener('click', () => {
  const g = guessRoot($('#f-word').value);
  if (!g) { toast('Racine introuvable : écrivez-la vous-même.'); $('#f-root').focus(); return; }
  $('#f-root').value = g;
  toast('Racine proposée. Corrigez-la si besoin.');
});

$('#btn-view').addEventListener('click', () => {
  view = view === 'word' ? 'root' : 'word';
  saveView();
  renderAll();
  window.scrollTo({ top: 0 });
});

$('#suggestions').addEventListener('click', (e) => {
  // un mot arabe choisi depuis une recherche partie du français
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    const ar = pick.dataset.pick;
    $('#f-word').value = ar;
    const fr = pick.dataset.fr || '';
    const sense = pick.dataset.sense || '';
    const def = $('#f-def');
    /* « marcher (Marcher.) » n'apprend rien : on n'ajoute le sens que
       s'il dit autre chose que le mot cherché. */
    const plain = (t) => t.toLowerCase().replace(/[.\s]+$/, '').trim();
    const extra = sense && plain(sense) !== plain(fr) ? ' (' + sense + ')' : '';
    const line = fr + extra;
    if (line && !def.value.includes(line)) {
      def.value = def.value.trim() ? def.value.trim() + '\n' + line : line;
    }

    if (!$('#f-root').value) {
      const g = guessRoot(ar);
      if (g) $('#f-root').value = g;
    }
    runLookup();            // enchaîne sur la définition arabe du mot choisi
    return;
  }
  const alt = e.target.closest('[data-word]');
  if (alt) {                       // orthographe voisine : on relance la recherche
    $('#f-word').value = alt.dataset.word;
    runLookup();
    return;
  }
  const b = e.target.closest('[data-sugg]');
  if (!b) return;
  const defs = JSON.parse($('#suggestions').dataset.payload || '[]');
  const d = defs[Number(b.dataset.sugg)];
  if (!d) return;
  const box = $('#f-def');
  const line = (d.pos ? d.pos + '. ' : '') + d.text;
  /* Un second appui sur la même définition la retire : sans cela, toucher
     deux fois la recopiait deux fois. */
  const lines = box.value.split('\n').map((x) => x.trim()).filter(Boolean);
  const at = lines.indexOf(line);
  if (at >= 0) { lines.splice(at, 1); toast('Retirée de la fiche.'); }
  else { lines.push(line); toast('Ajoutée à la fiche.'); }
  box.value = lines.join('\n');
});



$('#card-show').addEventListener('click', () => {
  $('#card-front').hidden = true;
  $('#card-back').hidden = false;
});
$('#card-later').addEventListener('click', () => {
  cardDismissed = true;            // pas aujourd'hui, mais pas non plus « vu »
  $('#card').hidden = true;
});
$('#card-yes').addEventListener('click', () => answerCard(true));
$('#card-no').addEventListener('click', () => answerCard(false));

$('#btn-trad').addEventListener('click', () => { majSens(); open('trad'); });
$('#btn-sens').addEventListener('click', () => {
  sensArFr = !sensArFr;
  majSens();
  tStop();
  tPhrases = []; tTrads = []; tBloc = '';
  $('#t-out').innerHTML = '';
  $('#t-tabs').hidden = true;
  $('#t-status').hidden = true;
});
$('#btn-traduire').addEventListener('click', runTraduction);
$('#btn-vider').addEventListener('click', () => {
  tStop();
  $('#t-src').value = '';
  tPhrases = []; tTrads = []; tBloc = '';
  $('#t-out').innerHTML = '';
  $('#t-tabs').hidden = true;
  $('#t-status').hidden = true;
});
$('#btn-coller').addEventListener('click', async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { $('#t-src').value = t; toast('Texte collé.'); }
    else toast('Le presse-papiers est vide.');
  } catch (e) {
    toast('Appuyez longuement dans le cadre, puis « Coller ».');
  }
});

/* ---------- Scanner une page (reconnaissance d'Apple) ----------
   Une page web ne peut pas appeler « Scanner le texte » : c'est une
   fonction native. On accompagne donc la personne pas à pas, et on
   récupère ce qu'elle a copié d'un seul geste au retour. */

let cibleScan = 'trad';

function colleMot(t) {
  /* Un mot copié depuis une page garde souvent un retour à la ligne ou
     la ponctuation qui le suivait : on nettoie avant de le poser. */
  const mot = t.split(/\s+/)[0].replace(/^[«»"'(\[]+|[.,;:!?«»"')\]،؟]+$/g, '');
  $('#f-word').value = mot || t;
  toast(t.split(/\s+/).length > 1 ? 'Collé : ' + (mot || t) : 'Mot collé.');
  $('#f-word').focus();
}

async function presse() {
  try {
    const t = (await navigator.clipboard.readText() || '').trim();
    if (!t) { toast('Le presse-papiers est vide.'); return null; }
    return t;
  } catch (e) {
    toast('Appuyez longuement dans le champ, puis « Coller ».');
    return null;
  }
}

function ouvreAide(cible) {
  cibleScan = cible;
  const mot = cible === 'mot';
  $('#aide-titre').textContent = mot ? 'Scanner un mot' : 'Scanner une page';
  $('#aide-3').innerHTML = mot
    ? 'Resserrez la sélection sur <strong>le seul mot</strong> qui vous intéresse, puis <strong>Copier</strong>.'
    : 'Faites glisser pour choisir le passage, puis <strong>Copier</strong>.';
  open('aide');
}

$('#btn-scan-trad').addEventListener('click', () => ouvreAide('trad'));
$('#btn-scan-mot').addEventListener('click', () => ouvreAide('mot'));

$('#aide-coller').addEventListener('click', async () => {
  const t = await presse();
  if (!t) return;
  close('aide');
  if (cibleScan === 'mot') colleMot(t);
  else {
    $('#t-src').value = t;
    toast('Texte collé.');
    runTraduction();
  }
});

$('#btn-coller-mot').addEventListener('click', async () => {
  const t = await presse();
  if (t) colleMot(t);
});

$('#t-play').addEventListener('click', tPlay);
$('#t-pause').addEventListener('click', tPause);
$('#t-stop').addEventListener('click', tStop);

$('#t-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-vue]');
  if (!b) return;
  tVue = b.dataset.vue;
  document.querySelectorAll('#t-tabs .tab').forEach((t) => t.classList.toggle('is-on', t === b));
  tRender();
});

$('#t-out').addEventListener('click', (e) => {
  const { de, vers } = langs();
  if (e.target.closest('#t-dire-bloc')) { say(tBloc, vers); return; }
  if (e.target.closest('#t-copier')) {
    navigator.clipboard.writeText(tBloc)
      .then(() => toast('Traduction copiée.'))
      .catch(() => toast('Copie impossible : sélectionnez le texte à la main.'));
    return;
  }
  const a = e.target.closest('[data-dire-src]');
  if (a) { tStop(); say(tPhrases[+a.dataset.direSrc], de); return; }
  const b = e.target.closest('[data-dire-dst]');
  if (b) { tStop(); say(tTrads[+b.dataset.direDst], vers); return; }
  const m = e.target.closest('.mot');
  if (m) { tStop(); ouvreBulle(m.dataset.mot); }
});

$('#bulle-dire').addEventListener('click', () => say(bulleMot, 'ar'));

$('#bulle-add').addEventListener('click', () => {
  if (!bulleMot) return;
  const list = readAll();
  list.push({
    id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
    word: bulleMot,
    root: guessRoot(bulleMot),
    definition: bulleSens,
    note: 'Relevé en lisant.',
    added: new Date().toISOString(),
    level: 0,
    due: new Date(Date.now() + DELAY[0] * DAY).toISOString()
  });
  writeAll(list);
  render();
  close('bulle');
  toast('« ' + bulleMot + ' » ajouté au répertoire.');
});

$('#btn-menu').addEventListener('click', () => open('menu'));
$('#btn-export').addEventListener('click', exportJson);
$('#file-import').addEventListener('change', (e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; });


loadView();
renderAll();

/* -------------------------------------------- version et mise à jour auto */
(function showVersion() {
  const p = document.createElement('p');
  p.className = 'fineprint';
  p.style.textAlign = 'center';
  p.textContent = 'Mots arabes — version ' + APP_VERSION;
  const body = document.querySelector('#menu .sheet-body');
  if (body) body.appendChild(p);
})();

if ('serviceWorker' in navigator) {
  // Y avait-il déjà une version installée ? Sinon, pas de rechargement inutile.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();   // une nouvelle version vient de prendre la main
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      reg.update();
      setInterval(() => reg.update(), 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) reg.update();
      });
    } catch (e) { /* l'appli marche très bien sans */ }
  });
}
