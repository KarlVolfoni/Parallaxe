/* Construit le site à partir du dossier contenu/.
   Lancé par Netlify à chaque publication (voir netlify.toml). Aucune dépendance : Node suffit.
   En local : node construire.js, puis ouvrir _site/index.html. */

const fs = require("fs");
const path = require("path");

const RACINE = __dirname;
const SORTIE = path.join(RACINE, "_site");
const lire = f => JSON.parse(fs.readFileSync(f, "utf8"));
const dossierJson = d => fs.existsSync(d)
  ? fs.readdirSync(d).filter(f => f.endsWith(".json")).sort().map(f => ({ id: f.slice(0, -5), ...lire(path.join(d, f)) }))
  : [];

/* ---------- Typographie française, appliquée hors des balises ---------- */
const NBSP = String.fromCharCode(160), ESP = "[ " + NBSP + String.fromCharCode(8239) + "]";
function typo(html) {
  return html.split(/(<[^>]*>)/).map((bout, i) => {
    if (i % 2) return bout;                                     // une balise : on n'y touche pas
    return bout
      .replace(/&nbsp;/g, NBSP)
      .replace(/'/g, "’")
      .replace(new RegExp("«" + ESP + "*", "g"), "«" + NBSP)
      .replace(new RegExp(ESP + "*»", "g"), NBSP + "»")
      .replace(/(^|[\s(])"(\S)/g, "$1«" + NBSP + "$2")
      .replace(/(\S)"(?=[\s.,;:!?)]|$)/g, "$1" + NBSP + "»")
      .replace(new RegExp("([\\p{L}\\p{N}»)\\]*])(?<!&#?[a-zA-Z0-9]+)" + ESP + "*([?!;:])(?=\\s|$|[?!»)<])", "gu"), "$1" + NBSP + "$2")
      .replace(/\.\.\./g, "…")
      .replace(/ -- /g, " – ");
  }).join("");
}

/* ---------- Markdown → HTML (le nécessaire pour des textes de revue) ---------- */
const echap = s => s.replace(/&(?![a-zA-Z]+;|#\d+;)/g, "&amp;");
function enLigne(s) {
  return echap(s)
    .replace(/\\([*_\[\]()#>\\-])/g, (m, c) => "&#" + c.charCodeAt(0) + ";")
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener"' : ""}>${t}</a>`)
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, (m, a, b) => `<strong>${a || b}</strong>`)
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<i>$2</i>")
    .replace(/(^|[^_\w])_(?!\s)(.+?)_(?!\w)/g, "$1<i>$2</i>")
    .replace(/\^(\w+)\^/g, "<sup>$1</sup>")
    .replace(/  \n/g, "<br>\n");
}
function markdown(md) {
  const lignes = String(md || "").replace(/\r\n?/g, "\n").split("\n");
  const blocs = [];
  let i = 0;
  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)$/))) {
      const n = Math.min(Math.max(m[1].length, 2), 4);           // les intertitres commencent à h2
      blocs.push(`<h${n}>${enLigne(m[2].replace(/\s+#+\s*$/, ""))}</h${n}>`); i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { blocs.push("<hr>"); i++; continue; }
    if (/^>/.test(l)) {
      const q = [];
      while (i < lignes.length && /^>/.test(lignes[i])) q.push(lignes[i++].replace(/^>\s?/, ""));
      blocs.push(`<blockquote>${enLigne(q.join("\n").trim())}</blockquote>`); continue;
    }
    if (/^\s*([-*+])\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)) {
      const ordonnee = /^\s*\d/.test(l), items = [];
      while (i < lignes.length && (ordonnee ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/).test(lignes[i])) {
        let item = lignes[i++].replace(/^\s*(\d+[.)]|[-*+])\s+/, "");
        while (i < lignes.length && /^\s{2,}\S/.test(lignes[i])) item += " " + lignes[i++].trim();
        items.push(`<li>${enLigne(item)}</li>`);
      }
      blocs.push(ordonnee ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`); continue;
    }
    if (/^<(p|div|figure|iframe|table|ul|ol|blockquote|h\d|hr|section|aside)\b/i.test(l.trim())) {
      const h = [];
      while (i < lignes.length && lignes[i].trim()) h.push(lignes[i++]);
      blocs.push(h.join("\n")); continue;
    }
    const p = [];
    while (i < lignes.length && lignes[i].trim() && !/^(#{1,6}\s|>|\s*[-*+]\s+|\s*\d+[.)]\s+)/.test(lignes[i])) p.push(lignes[i++]);
    blocs.push(`<p>${enLigne(p.join("\n"))}</p>`);
  }
  return typo(blocs.join("\n"));
}
const enLigneTypo = s => typo(enLigne(String(s || "").trim()));

/* ---------- Lecture du contenu ---------- */
const reglages = fs.existsSync(path.join(RACINE, "contenu/reglages.json")) ? lire(path.join(RACINE, "contenu/reglages.json")) : {};
const bruts = dossierJson(path.join(RACINE, "contenu/textes")).filter(t => !t.brouillon);
const dossiersBruts = dossierJson(path.join(RACINE, "contenu/dossiers"));
const THEMES = ["pouvoirs", "idees", "sciences", "arts"];
const avertir = msg => console.warn("Attention : " + msg);

bruts.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || a.id.localeCompare(b.id));
const ids = new Set(bruts.map(t => t.id));
const garder = (liste, ou) => (liste || []).filter(id => ids.has(id) || (avertir(`« ${id} » cité dans ${ou} n'existe pas ou est en brouillon.`), false));

const DOSSIERS = dossiersBruts.map(d => ({
  id: d.id,
  titre: enLigneTypo(d.titre),
  etat: enLigneTypo(d.etat || "Dossier"),
  intro: enLigneTypo(d.intro),
  textes: garder(d.textes, `le dossier ${d.id}`)
}));

const TEXTES = bruts.map(t => {
  const html = markdown(t.body);
  const mots = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  if (!THEMES.includes(t.theme)) avertir(`le texte ${t.id} a un thème inconnu (${t.theme}), rangé dans Idées.`);
  const d = DOSSIERS.find(x => x.textes.includes(t.id));
  const o = {
    id: t.id,
    type: t.type === "note" ? "note" : "essai",
    territoire: THEMES.includes(t.theme) ? t.theme : "idees",
    titre: enLigneTypo(t.titre),
    chapeau: enLigneTypo(t.chapeau),
    references: (t.references || []).map(r => enLigneTypo(typeof r === "string" ? r : r.reference)).filter(Boolean),
    suites: garder(t.suites, `les suites de ${t.id}`).filter(id => id !== t.id),
    exemple: !!t.exemple,
    minutes: Math.max(1, Math.round(mots / 220)),
    html
  };
  if (o.type === "note" && t.forme) o.forme = enLigneTypo(t.forme);
  if (t.image) { o.image = t.image; o.alt = t.alt || ""; }
  if (d) o.dossier = d.id;
  return o;
});

/* « À lire ensuite » : si rien n'est choisi, deux textes du même thème puis les plus récents. */
for (const t of TEXTES) {
  if (t.suites.length) continue;
  const autres = TEXTES.filter(x => x.id !== t.id);
  t.suites = [...autres.filter(x => x.territoire === t.territoire), ...autres].map(x => x.id)
    .filter((id, i, a) => a.indexOf(id) === i).slice(0, 2);
}

const essais = TEXTES.filter(t => t.type === "essai"), notes = TEXTES.filter(t => t.type === "note");
const UNE = (ids.has(reglages.une) && reglages.une) || (essais[0] || TEXTES[0] || {}).id || "";
const DOSSIER_UNE = (DOSSIERS.some(d => d.id === reglages.dossier_une) && reglages.dossier_une) || (DOSSIERS[0] || {}).id || "";
let CARNET_UNE = garder(reglages.carnet_une, "les réglages de l'accueil").slice(0, 3);
if (!CARNET_UNE.length) CARNET_UNE = notes.slice(0, 3).map(t => t.id);

/* ---------- Écriture du site ---------- */
const LS = new RegExp("[" + String.fromCharCode(8232, 8233) + "]", "g");
const json = v => JSON.stringify(v, null, 1).replace(/<\//g, "<\\/").replace(LS, c => "\\u" + c.charCodeAt(0).toString(16));
const contenu = [
  `const DOSSIERS = ${json(DOSSIERS)};`,
  `const TEXTES = ${json(TEXTES)};`,
  `const UNE = ${json(UNE)};`,
  `const DOSSIER_UNE = ${json(DOSSIER_UNE)};`,
  `const CARNET_UNE = ${json(CARNET_UNE)};`
].join("\n");
const avis = reglages.apercu
  ? `<div class="avis"><div class="cadre"><b>Aperçu</b>${enLigneTypo(reglages.apercu_texte || "Les textes sont des exemples, en attendant les vrais.")}</div></div>`
  : "";

let page = fs.readFileSync(path.join(RACINE, "modele.html"), "utf8");
page = page.replace("<!--AVIS-->", () => avis).replace("/*CONTENU*/", () => contenu);

fs.rmSync(SORTIE, { recursive: true, force: true });
fs.mkdirSync(SORTIE, { recursive: true });
fs.writeFileSync(path.join(SORTIE, "index.html"), page);
for (const d of ["images", "admin"]) {
  if (fs.existsSync(path.join(RACINE, d))) fs.cpSync(path.join(RACINE, d), path.join(SORTIE, d), { recursive: true });
}
console.log(`Parallaxe construite : ${TEXTES.length} textes, ${DOSSIERS.length} dossier(s), ${bruts.length === 0 ? "aucun texte publié" : "à la une : " + UNE}.`);
