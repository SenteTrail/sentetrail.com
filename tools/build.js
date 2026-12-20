// Bouwt de Sente-website.
//   node site/tools/prep.js    haalt routes en wedstrijden uit de app (src/)
//   node site/tools/build.js   schrijft alle pagina's
// Privacy-pagina's (privacy.html, privacy-en.html) worden met de hand bijgehouden:
// build.js houdt hun inhoud en vervangt alleen kop, menu en voet.
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, ".."), T = __dirname;
const BASE = "https://sentetrail.github.io/sente/site/";
const ROUTES = JSON.parse(fs.readFileSync(path.join(T, "routes.json"), "utf8"));
const RACES = JSON.parse(fs.readFileSync(path.join(T, "races.json"), "utf8"));
const EU = JSON.parse(fs.readFileSync(path.join(T, "europe.json"), "utf8"));
const SUG = fs.existsSync(path.join(T, "sug.json")) ? JSON.parse(fs.readFileSync(path.join(T, "sug.json"), "utf8")) : [];
const TODAY = new Date().toISOString().slice(0, 10);

const LV = ["Beginner", "Trail", "Expert", "Extreem"]; // zelfde als de app
const KIND = { run: "Gelopen", hike: "Gewandeld", walk: "Gewandeld" };
const FLAG = { "België": "BE", "Frankrijk": "FR", "Italië": "IT", "Slovenië": "SI", "Spanje": "ES", "Duitsland": "DE", "Luxemburg": "LU", "Portugal": "PT", "IJsland": "IS" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n, d = 1) => Number(n).toLocaleString("nl-BE", { maximumFractionDigits: d });
const hav = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const place = r => r.w.split(",")[0];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const dateNl = d => { const [y, m, dd] = d.split("-"); return `${+dd} ${MONTHS[+m - 1]} ${y}`; };

// ---------- tekenen ----------
function proj(trk, W, H, pad) {
  const la = trk.map(t => t[0]), lo = trk.map(t => t[1]), k = Math.cos(la[0] * Math.PI / 180);
  const x0 = Math.min(...lo) * k, x1 = Math.max(...lo) * k, y0 = Math.min(...la), y1 = Math.max(...la);
  const s = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return trk.map(t => [ox + (t[1] * k - x0) * s, H - (oy + (t[0] - y0) * s)]);
}
function topo(W, H, seed) {
  let o = "";
  for (let i = 0; i < 12; i++) {
    const y = H * (i + 1) / 13, a = 14 + ((seed * 7 + i * 13) % 26), b = (seed * 3 + i * 5) % 17;
    o += `<path d="M0 ${y.toFixed(0)} C${W * .22} ${(y - a).toFixed(0)} ${W * .48} ${(y + a + b).toFixed(0)} ${W * .74} ${(y - a / 2).toFixed(0)} S${W} ${(y + a / 3).toFixed(0)} ${W} ${y.toFixed(0)}" fill="none" stroke="#1c3125" stroke-width="1.3"/>`;
  }
  return o;
}
function mapSvg(r, W, H, pad, sw) {
  const p = proj(r.trk, W, H, pad), d = "M" + p.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L");
  const s = p[0], e = p[p.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kaart van ${esc(r.n)}"><rect width="${W}" height="${H}" fill="#0f1a14"/>${topo(W, H, r.d | 0)}<path d="${d}" fill="none" stroke="#E8743B" stroke-opacity=".25" stroke-width="${sw * 3.2}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#E8743B" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>${r.loop ? "" : `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="${sw * 1.5}" fill="#0f1a14" stroke="#F4EFE6" stroke-width="${sw * .7}"/>`}<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="${sw * 1.7}" fill="#F4EFE6" stroke="#E8743B" stroke-width="${sw * .8}"/></svg>`;
}
function profile(r) {
  const tk = r.trk, c = [0];
  for (let i = 1; i < tk.length; i++) c.push(c[i - 1] + hav(tk[i - 1], tk[i]));
  const el = tk.map(t => t[2]), lo = Math.min(...el), hi = Math.max(...el), W = 1000, H = 160, tot = c[c.length - 1];
  const pts = tk.map((t, i) => `${(c[i] / tot * W).toFixed(1)},${(H - 8 - (t[2] - lo) / (hi - lo || 1) * (H - 24)).toFixed(1)}`).join(" ");
  return { svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Hoogteprofiel van ${lo} tot ${hi} meter"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8743B" stop-opacity=".45"/><stop offset="1" stop-color="#E8743B" stop-opacity="0"/></linearGradient></defs><polygon points="0,${H} ${pts} ${W},${H}" fill="url(#pg)"/><polyline points="${pts}" fill="none" stroke="#E8743B" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`, lo, hi };
}
const euP = (la, lo) => [((lo - EU.L0) / (EU.L1 - EU.L0) * EU.W), ((EU.B1 - la) / (EU.B1 - EU.B0) * EU.H)];
function euMap(routes, races, root) {
  const inBox = ([x, y]) => x > 0 && x < EU.W && y > 0 && y < EU.H;
  const sg = SUG.map(r => euP(r.la, r.lo)).filter(inBox);
  const rd = routes.map(r => ({ r, p: euP(r.trk[0][0], r.trk[0][1]) })).filter(o => inBox(o.p));
  const rc = races.map(r => euP(r.la, r.lo)).filter(inBox);
  return `<svg viewBox="0 0 ${EU.W} ${EU.H}" role="img" aria-label="Kaart van Europa met ${routes.length} routes en ${races.length} wedstrijden">
<path d="${EU.d}" fill="#16261e" stroke="#26392e" stroke-width="1.2"/>
${sg.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="#7bc47f" opacity=".75"/>`).join("")}
${rc.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="none" stroke="#F4EFE6" stroke-width="2" opacity=".85"/>`).join("")}
${rd.map(o => `<a href="${root}routes/${o.r.slug}.html"><circle cx="${o.p[0].toFixed(1)}" cy="${o.p[1].toFixed(1)}" r="7" fill="#E8743B" stroke="#0b1410" stroke-width="2"><title>${esc(o.r.n)}</title></circle></a>`).join("")}
</svg>`;
}
const card = (r, root) => `<a class="rc" href="${root}routes/${r.slug}.html" data-l="${r.l}" data-c="${esc(r.c)}"><div class="mini">${mapSvg(r, 400, 250, 28, 3.5)}</div><div class="b"><span class="lv lv${r.l}">${LV[r.l]}</span><h3>${esc(r.n.replace(/ \d+ km$/, ""))}</h3><div class="where">${esc(place(r))}, ${esc(r.c)}</div><div class="st"><span><b>${nf(r.d)}</b> km</span><span><b>${nf(r.e, 0)}</b> hm</span><span>${r.loop ? "Lus" : "A naar B"}</span></div></div></a>`;

const ph = (src, alt) => `<div class="ph"><img src="img/app/${src}.jpg" alt="${esc(alt)}" width="600" height="1300" loading="lazy"></div>`;

// ---------- pagina ----------
const NAV = root => `<nav><div class="w">
 <a class="logo" href="${root}index.html" aria-label="Sente, naar de homepage"><img src="${root}icon.svg" alt="" width="34" height="34"><img src="${root}woordmerk.svg" alt="Sente" width="112" height="24" style="height:22px"></a>
 <div class="links">
  <a href="${root}routes/">Routes</a>
  <a href="${root}index.html#planner" class="opt">Planner</a>
  <a href="${root}index.html#veilig" class="opt">Veiligheid</a>
  <a href="${root}index.html#wedstrijden" class="opt">Wedstrijden</a>
  <a href="${root}../" class="btn">Open de app</a>
 </div>
</div></nav>`;
const FOOT = root => `<footer><div class="w">
 <div><img src="${root}woordmerk.svg" alt="Sente" width="140" height="30"><p style="margin-top:14px">Trailroutes en een planner voor paden die je nog niet kent.</p></div>
 <div class="fl"><a href="${root}../">App</a><a href="${root}../installeer/">Installeren</a><a href="${root}routes/">Routes</a><a href="${root}index.html#wedstrijden">Wedstrijden</a><a href="${root}contact.html">Contact</a><a href="${root}privacy.html">Privacy</a></div>
 <p style="width:100%;margin:0;font-size:13px">© 2026 Sente. Kaartdata © OpenStreetMap-bijdragers. Reliëf: AWS Terrain Tiles.</p>
</div></footer>`;
function page({ file, title, desc, body, root, jsonld, img }) {
  const url = BASE + file.replace(/index\.html$/, "");
  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sente">
<meta property="og:locale" content="nl_BE">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}${img || "og.png"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b1410">
<link rel="icon" href="${root}favicon.png">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}../apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@600;700&family=Unbounded:wght@700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>\n` : ""}</head>
<body>
${NAV(root)}
${body}
${FOOT(root)}
<script src="${root}site.js"></script>
</body>
</html>
`;
}
const write = (file, html) => { const f = path.join(SITE, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); };

// ---------- cijfers ----------
const countries = Object.entries(ROUTES.reduce((a, r) => (a[r.c] = (a[r.c] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]);
const totKm = Math.round(ROUTES.reduce((a, r) => a + r.d, 0));
const totHm = Math.round(ROUTES.reduce((a, r) => a + r.e, 0));
const TOTAL = ROUTES.length + SUG.length;
const sugKm = SUG.length ? [Math.round(Math.min(...SUG.map(r => r.d))), Math.round(Math.max(...SUG.map(r => r.d)))] : [0, 0];
const sugOff = SUG.length ? Math.round(SUG.reduce((a, r) => a + (r.off || 0), 0) / SUG.length * 100) : 0;
const upcoming = RACES.filter(r => r.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d));
const pickFirst = re => ROUTES.find(r => re.test(r.n));
const featured = [/^Bohinj – Triglav/, /^La Roche – Ourthelus 21/, /^Passo Falzarego/, /^La Bresse – Hohneck/, /^Aywaille – Ninglinspo/, /^Artenara/].map(pickFirst).filter(Boolean);
const hero = pickFirst(/^Bohinj – Triglav/);
const raceRow = r => `<a class="race" href="${esc(r.u)}" rel="noopener"><time datetime="${r.d}">${dateNl(r.d)}</time><div><b>${esc(r.n)}</b><span>${esc(r.w)} · ${esc(r.k)}</span></div>${/UTMB/.test(r.n + " " + r.k) ? "<em>UTMB World Series</em>" : "<span></span>"}</a>`;

// ---------- home ----------
write("index.html", page({
  file: "index.html", root: "", img: "og.png",
  title: "Sente: trailrunning buiten de gebaande paden",
  desc: `Sente plant trailrun-lussen over paden die je nog niet kent, toont ze in 3D en werkt offline. ${TOTAL} trailroutes in heel Europa.`,
  jsonld: { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Sente", applicationCategory: "SportsApplication", operatingSystem: "Web, iOS, Android", url: "https://sentetrail.github.io/sente/", inLanguage: "nl", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } },
  body: `<main>
<header class="hero">
 <picture><source media="(max-width:860px)" srcset="img/hero-1200.jpg"><img src="img/hero.jpg" alt="Reliëfkaart van de Julische Alpen bij Bohinj met een trailroute van ${nf(hero.d)} km in het oranje" fetchpriority="high"></picture>
 <div class="tagline">Op de kaart: <b>${esc(hero.n)}</b> · ${nf(hero.e, 0)} hm · ${esc(hero.c)}</div>
 <div class="w">
  <div>
   <h1>Trailrunning buiten de gebaande paden.</h1>
   <p class="lead">Andere apps sturen je over de paden waar iedereen loopt. Sente zoekt de smalle paden ernaast: lussen die nieuw zijn voor jou, in 3D en ook zonder bereik. Overal in Europa: van je eerste bospad tot een ultra in de bergen.</p>
   <div class="cta"><a class="btn" href="../">Open de app, gratis</a><a class="btn ghost" href="../installeer/">Zet op je beginscherm</a></div>
   <small>Werkt meteen in je browser op iPhone, Android en computer. Geen download nodig.</small>
  </div>
  <div class="phone"><img src="img/app/kaart.jpg" alt="De Sente-app: kaart met routes en de knop Plan een route" width="600" height="1300" loading="eager"></div>
 </div>
</header>

<section class="why" id="waarom"><div class="w">
 <div class="whyhead">
  <span class="kick">Waarom Sente</span>
  <h2>Dezelfde lus, dezelfde lopers? Sente neemt je mee naar het pad ernaast.</h2>
  <p class="lead">Je kent het: zondagochtend, je opent een app en krijgt weer de populaire route. Brede bosweg, drukke parking, dezelfde lopers als vorige week. De grote apps bouwen hun routes uit wat de massa al loopt. Sente kijkt naar wat daar rond ligt.</p>
 </div>
 <div class="vs">
  <figure><img src="img/waarom-a.jpg" alt="Reliëfkaart bij La Roche-en-Ardenne met één fel oplichtende populaire route" width="900" height="900" loading="lazy"><figcaption><b>Wat je overal krijgt</b>Eén populaire lijn. Iedereen loopt ze.</figcaption></figure>
  <figure class="b"><img src="img/waarom-b.jpg" alt="Hetzelfde stuk bos bij La Roche-en-Ardenne met alle paadjes en bospaden in het oranje" width="900" height="900" loading="lazy"><figcaption><b>Wat Sente ziet</b>Alle paadjes en bospaden in hetzelfde bos.</figcaption></figure>
 </div>
 <p class="note">Illustratie: hetzelfde bos, 6,6 km breed. Zo werkt het overal in Europa. Paden uit OpenStreetMap.</p>
 <div class="rows">
  <div class="row"><p class="them">Elders krijg je de populairste route, keer op keer.</p><p class="us"><b>Nieuw voor jou.</b> Elke lus toont hoeveel procent je nog nooit liep. Wat je al kent, laat Sente links liggen.</p></div>
  <div class="row"><p class="them">Elders tellen vooral kilometers en tempo, ook op asfalt.</p><p class="us"><b>Alleen trail.</b> Elke route toont hoeveel procent onverhard is, met single track, bospad en grind apart. Wegen vermijdt de planner.</p></div>
  <div class="row"><p class="them">Elders komen routes uit anonieme heatmaps.</p><p class="us"><b>Echt gelopen.</b> ${ROUTES.length} routes zijn gecheckt door Sente, ${SUG.length} suggesties zijn gemiddeld ${sugOff}% onverhard. Lopers melden de staat van het pad.</p></div>
  <div class="row"><p class="them">Elders sta je er alleen voor als het misloopt.</p><p class="us"><b>Veilig het wild in.</b> Een volg-link voor je naasten, bergweer, lawinegevaar en het noodnummer van het land waar je loopt.</p></div>
 </div>
</div></section>

<div class="nums"><div class="w">
 <div><b>${TOTAL}</b><span>trailroutes in de app</span></div>
 <div><b>${ROUTES.length}</b><span>gecheckt: echt gelopen</span></div>
 <div><b>${SUG.length}</b><span>Sente-suggesties, ${sugOff}% onverhard</span></div>
 <div><b>${upcoming.length}</b><span>trailwedstrijden in de kalender</span></div>
</div></div>

<section class="naam" id="naam"><div class="w">
 <div class="def">
  <p class="word">sente</p>
  <p class="pos">zelfstandig naamwoord · oud Frans en Waals, van het Latijnse <i>semita</i></p>
  <p class="mean">Een smal voetpad, zo'n paadje door het bos.</p>
 </div>
 <div>
  <span class="kick">De naam</span>
  <h2>Van de gebaande weg af. Het smalle pad op.</h2>
  <p>In Wallonië kom je het woord nog tegen op straatnaambordjes van smalle paadjes. Precies die paden zoekt Sente op, in heel Europa.</p>
 </div>
</div></section>

<section class="feat" id="planner"><div class="w">
 <div class="txt">
  <span class="kick">Planner</span>
  <h2>Kies een start en een afstand. Sente doet de rest.</h2>
  <p>Je krijgt meteen drie lussen, elk met hoeveel procent onverhard is en hoeveel nieuw is voor jou. Geen gesleep met punten, geen rondjes over hetzelfde populaire pad.</p>
  <ul class="ticks">
   <li><b>Van 1 tot 250 kilometer</b>Een korte ochtendloop of een ultra, met een schuif.</li>
   <li><b>Paden boven asfalt</b>Sente kiest single tracks en boswegen, en mijdt drukke wegen.</li>
   <li><b>Liever zelf tekenen?</b>Tik punten op de kaart, Sente volgt de paden ertussen.</li>
  </ul>
 </div>
 <div class="duo">${ph("planner", "Planner in Sente: drie lussen van ongeveer 15 km bij La Roche, met percentage onverhard en nieuw voor jou")}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">Voor je vertrekt</span>
  <h2>Weet waar je aan begint.</h2>
  <p>Elke route toont het weer aan de start, zonsopgang en -ondergang, een hoogteprofiel waar je overheen schuift en elke klim apart. Lopers melden hoe het pad erbij ligt.</p>
  <ul class="ticks">
   <li><b>Weer per uur aan de start</b>Met een waarschuwing als het glad wordt op rotsen en wortels.</li>
   <li><b>Elke klim in cijfers</b>Lengte, hoogtemeters en gemiddelde helling.</li>
  </ul>
 </div>
 <div class="duo">${ph("route", "Routepagina in Sente: La Roche – Cielle 12 km met kaart, afstand, hoogtemeters en de knop Start navigatie")}${ph("route-profiel", "Routepagina in Sente met hoogteprofiel, klimmen en de ondergrond: 70% onverhard")}</div>
</div></section>

<section class="feat"><div class="w">
 <div class="txt">
  <span class="kick">Onderweg</span>
  <h2>Navigatie die weet dat je klimt.</h2>
  <p>Sente zegt hoeveel meter je nog moet klimmen, hoe ver het nog is en wanneer je afslaat. Je run wordt meteen opgenomen, met tempo, afstand en hoogtemeters.</p>
  <ul class="ticks">
   <li><b>Klimmen: nog 51 m</b>Je ziet de rest van de klim, niet alleen de pijl.</li>
   <li><b>Opname met één tik</b>Na afloop deel je je run, of stuur je hem naar Strava.</li>
  </ul>
 </div>
 <div class="duo">${ph("navigatie", "Navigatie in Sente: melding Klimmen nog 51 m, met afstand, tijd en hoogtemeters tot het einde")}${ph("opname", "Opname van een run in Sente met tijd, afstand, tempo en hoogtemeters")}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">3D en offline</span>
  <h2>Bergen in 3D. Kaarten zonder bereik.</h2>
  <p>Kantel de kaart en zie de klim die je te wachten staat. Bewaar een route of een heel gebied, en navigeer verder waar je gsm geen bereik meer heeft.</p>
  <ul class="ticks">
   <li><b>3D-reliëf</b>Draai en kantel in 3D, de gewone kaart blijft rustig noord-boven.</li>
   <li><b>Offline per route of gebied</b>Kaart, paden en navigatie werken zonder bereik.</li>
  </ul>
 </div>
 <div class="duo">${ph("3d", "3D-kaart in Sente van de Dolomieten bij Val Gardena")}${ph("offline", "Bewaard in Sente: opgeslagen routes en routes die offline beschikbaar zijn")}</div>
</div></section>

<section class="safe" id="veilig"><div class="w">
 <div class="safetop"><div>
 <span class="kick">Veiligheid</span>
 <h2>Ruig mag. Onveilig niet.</h2>
 <p>Sente is gemaakt voor extreme trails, maar ook voor wie net begint. Elke route krijgt een niveau, en de app helpt je om heelhuids terug te komen.</p>
 <div class="levels">${LV.map((l, i) => `<div>${l}<small>${["kort en vlak", "de echte trail", "lang of steil", "ultra en bergen"][i]}</small></div>`).join("")}</div>
 </div>${ph("veilig", "Veilig onderweg in Sente: verwacht terug om, en de knop Deel met noodcontacten")}</div>
 <div class="grid4">
  <div><svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linejoin="round"><path d="M21 4l14 5v10c0 9-6 15-14 19C13 34 7 28 7 19V9z"/><path d="M15 21l4 4 8-8" stroke-linecap="round"/></svg><h3>Volg-link voor thuis</h3><p>Start een run en stuur je noodcontact een link via WhatsApp of sms. Zij zien waar je bent tot je veilig terug bent.</p></div>
  <div><svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><path d="M21 5l17 30H4z" stroke-linejoin="round"/><path d="M21 17v8M21 30v.5"/></svg><h3>Jachtdagen en afsluitingen</h3><p>In de herfst gaan bossen dicht voor de jacht. Sente waarschuwt en wijst naar de officiële kaart.</p></div>
  <div><svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><circle cx="21" cy="21" r="15"/><path d="M21 12v10l6 4"/></svg><h3>Padstatus van lopers</h3><p>Omgevallen bomen, modder, een afgesloten brug: lopers melden het, jij ziet het op de route.</p></div>
  <div><svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><path d="M8 28a9 9 0 0 1 2-17 11 11 0 0 1 21 3 7 7 0 0 1 1 14z" stroke-linejoin="round"/></svg><h3>Bergweer en lawinegevaar</h3><p>Onweer, windstoten, mist of vriesgrens op het hoogste punt van je route, lawinegevaar uit de officiële bulletins en het noodnummer van het land.</p></div>
 </div>
</div></section>

<section class="eu"><div class="w">
 <div class="eumap">${euMap(ROUTES, upcoming, "")}<div class="mapkey"><span><i></i>Gecheckt</span>${SUG.length ? `<span><i class="s"></i>Sente-suggestie</span>` : ""}<span><i class="r"></i>Wedstrijd</span></div></div>
 <div>
  <span class="kick">Routes</span>
  <h2>${TOTAL} trailroutes, en elke release meer.</h2>
  <p>${ROUTES.length} routes zijn echt gelopen en gecheckt, van Spanje tot de Dolomieten. Daarbovenop berekent Sente zelf offroad-lussen langs bospaden en single tracks: de Sente-suggesties.</p>
  <div class="split" role="img" aria-label="${ROUTES.length} gecheckte routes en ${SUG.length} Sente-suggesties">
   <div class="sb"><i style="flex:${ROUTES.length}"></i><i class="s" style="flex:${SUG.length || 0}"></i></div>
   <div class="sl"><div><b>${ROUTES.length}</b>Gecheckt door Sente<span>Echt gelopen of gewandeld, met gps, in ${countries.length} landen</span></div>${SUG.length ? `<div><b class="g">${SUG.length}</b>Sente-suggesties<span>Lussen van ${sugKm[0]} tot ${sugKm[1]} km, gemiddeld ${sugOff}% onverhard</span></div>` : ""}</div>
  </div>
 </div>
</div></section>

<section style="padding-top:0"><div class="w">
 <h2>Zes routes om van te dromen</h2>
 <div class="grid">${featured.map(r => card(r, "")).join("")}</div>
 <p style="margin-top:30px"><a class="btn ghost" href="routes/">Alle ${ROUTES.length} routes</a></p>
</div></section>

<section class="watch" id="wedstrijden"><div class="w">
 <span class="kick">Wedstrijden</span>
 <h2>Trailwedstrijden in heel Europa</h2>
 <p>Van kleine lokale trails tot de grote namen in de Alpen, in heel Europa. Op de kaart in de app, en hier de eerstvolgende.</p>
 <div class="racewrap"><div><div class="races">${upcoming.slice(0, 7).map(raceRow).join("")}</div>
 <p class="note" style="margin-top:14px">Data volgens de organisatoren. Check hun site voor inschrijving.</p></div>${ph("wedstrijden", "Wedstrijden op de kaart in Sente: trailwedstrijden in Frankrijk en de Alpen met datum en UTMB-vlag")}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">Horloge en Strava</span>
  <h2>Je route op je pols. Je run op Strava.</h2>
  <p>Stuur een route met één tik naar je horloge. Je eigen runs neemt Sente op, en als je wil, gaan ze daarna naar Strava.</p>
  <div class="chips"><span class="chip">Garmin (FIT)</span><span class="chip">Coros</span><span class="chip">Suunto</span><span class="chip">GPX</span><span class="chip">Upload naar Strava</span></div>
 </div>
 <div class="duo">${ph("horloge", "Naar je horloge in Sente: kies Garmin, Coros, Suunto of een ander toestel")}</div>
</div></section>

<section class="go" id="start"><div class="w">
 <div>
  <h2>Begin vandaag.</h2>
  <p>Sente werkt nu al in je browser, gratis. Zet het op je beginscherm en het opent als een gewone app.</p>
  <ol class="steps">
   <li>Open <a href="../">sentetrail.github.io/sente</a> op je gsm.</li>
   <li>Tik op Delen (iPhone) of het menu (Android), en kies Zet op beginscherm.</li>
   <li>Tik op Plan een route, of kies een route in je buurt.</li>
  </ol>
  <p><a class="btn" href="../">Open de app</a> <a class="btn ghost" href="../installeer/">Hoe installeren?</a></p>
 </div>
 <form id="waitForm" novalidate>
  <h3>Hoor het als Sente in de App Store en Google Play staat</h3>
  <label>E-mailadres<input id="w-mail" type="email" autocomplete="email" required placeholder="naam@voorbeeld.be"></label>
  <label>Welke telefoon heb je?<select id="w-os"><option>iPhone</option><option>Android</option></select></label>
  <label>Hoe ver loop je meestal?<select id="w-lvl"><option>Tot 15 km</option><option>15 tot 30 km</option><option>Meer dan 30 km</option></select></label>
  <label class="chk"><input id="w-ok" type="checkbox"> Ik wil e-mails over de lancering van Sente ontvangen. Lees het <a href="privacy.html">privacybeleid</a>.</label>
  <button type="submit">Zet me op de lijst</button>
  <p class="ok" id="waitMsg" role="status" hidden></p>
 </form>
</div></section>

<section class="faq"><div class="w" style="max-width:860px">
 <h2>Vragen</h2>
 <details><summary>Is Sente gratis?</summary><p>Ja. Je kunt Sente nu gratis gebruiken in je browser, met alle routes, de planner en offline kaarten.</p></details>
 <details><summary>Werkt het zonder bereik?</summary><p>Ja, als je de route of het gebied vooraf bewaart. Kaart, route en navigatie werken dan offline.</p></details>
 <details><summary>Ik loop nog maar net trail. Is dit iets voor mij?</summary><p>Zeker. Filter op Beginner, kies een korte lus in de buurt en zet de volg-link aan voor iemand thuis.</p></details>
 <details><summary>Welke horloges werken?</summary><p>Garmin via een FIT-bestand, Coros en Suunto via GPX. Je stuurt de route vanuit de app met de deelknop van je gsm.</p></details>
 <details><summary>Wat gebeurt er met mijn gegevens?</summary><p>Je runs zijn standaard alleen zichtbaar voor je volgers, en een zone van 500 meter rond thuis blijft verborgen. Meer in het <a href="privacy.html">privacybeleid</a>.</p></details>
 <details><summary>Kan ik zelf routes toevoegen?</summary><p>Ja. Neem een run op in Sente of laad een GPX op, en deel hem als publieke trailroute. Sente checkt of hij grotendeels onverhard is.</p></details>
</div></section>
</main>`
}));

// ---------- routes-overzicht ----------
write("routes/index.html", page({
  file: "routes/index.html", root: "../",
  title: `${ROUTES.length} trailroutes in Europa | Sente`,
  desc: `${ROUTES.length} echt gelopen trailroutes in ${countries.length} landen in heel Europa: van de Canarische Eilanden tot de Julische Alpen en de Dolomieten. Met kaart, hoogteprofiel en niveau.`,
  jsonld: { "@context": "https://schema.org", "@type": "ItemList", itemListElement: ROUTES.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: `${BASE}routes/${r.slug}.html`, name: r.n })) },
  body: `<main><section class="rhead" style="padding-bottom:100px"><div class="w">
  <h1>Trailroutes</h1>
  <p>${ROUTES.length} gecheckte routes in ${countries.length} landen, allemaal echt afgelegd. Kies een land of niveau.${SUG.length ? ` In de app vind je daarnaast ${SUG.length} Sente-suggesties: berekende offroad-lussen.` : ""}</p>
  <div class="filt" id="fc" role="group" aria-label="Land"><button type="button" class="on" data-v="">Alle landen</button>${countries.map(([c, n]) => `<button type="button" data-v="${esc(c)}" data-k="${FLAG[c] || ""}">${esc(c)} ${n}</button>`).join("")}</div>
  <div class="filt" id="fl" role="group" aria-label="Niveau"><button type="button" class="on" data-v="">Elk niveau</button>${LV.map((l, i) => `<button type="button" data-v="${i}">${l}</button>`).join("")}</div>
  <p class="cnt" id="cnt" role="status">${ROUTES.length} routes</p>
  <div class="grid" id="allRoutes" style="margin-top:14px">${ROUTES.map(r => card(r, "../")).join("")}</div>
 </div></section></main>`
}));

// ---------- routepagina's ----------
for (const r of ROUTES) {
  const p = profile(r), others = ROUTES.filter(x => x !== r).map(x => [x, hav(x.trk[0], r.trk[0])]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
  const desc = `${r.loop ? "Lus" : "Route van A naar B"} van ${nf(r.d)} km met ${nf(r.e, 0)} hoogtemeters bij ${place(r)}, ${r.c}. Niveau: ${LV[r.l].toLowerCase()}. ${KIND[r.kind] || "Gelopen"} en vastgelegd met gps.`;
  write(`routes/${r.slug}.html`, page({
    file: `routes/${r.slug}.html`, root: "../",
    title: `${r.n}: trailroute in ${r.c} | Sente`, desc,
    jsonld: { "@context": "https://schema.org", "@type": "TouristTrip", name: r.n, description: desc, touristType: "Trailrunners", itinerary: { "@type": "Place", name: place(r), address: { "@type": "PostalAddress", addressLocality: place(r), addressCountry: FLAG[r.c] }, geo: { "@type": "GeoCoordinates", latitude: r.trk[0][0], longitude: r.trk[0][1] } } },
    body: `<main><section class="rhead" style="padding-bottom:0"><div class="w">
  <div class="crumb"><a href="./">Routes</a> / <a href="./#${FLAG[r.c] || ""}">${esc(r.c)}</a> / ${esc(place(r))}</div>
  <span class="lv lv${r.l}">${LV[r.l]}</span>
  <h1 style="font-size:clamp(30px,5vw,60px)">${esc(r.n)}</h1>
  <div class="rmap">${mapSvg(r, 1200, 675, 70, 5)}</div>
  <div class="stats">
   <div><b>${nf(r.d)} km</b><span>Afstand</span></div>
   <div><b>${nf(r.e, 0)} m</b><span>Hoogtemeters</span></div>
   <div><b>${nf(p.hi, 0)} m</b><span>Hoogste punt</span></div>
   <div><b>${r.loop ? "Lus" : "A naar B"}</b><span>${KIND[r.kind] || "Gelopen"}</span></div>
  </div>
  <div class="prof"><b>Hoogteprofiel</b>${p.svg}<div class="ax"><span>0 km</span><span>${nf(p.lo, 0)} tot ${nf(p.hi, 0)} m</span><span>${nf(r.d)} km</span></div></div>
  <div class="two">
   <div>
    <h2 style="font-size:clamp(24px,3vw,34px)">Loop deze route met Sente</h2>
    <p>${desc}</p>
    <p>Open de route in de app voor navigatie met richtingspijlen, een offline kaart, export naar je horloge en de volg-link voor thuis.</p>
    <p><a class="btn" href="../../#route-${esc(r.id)}">Open in de app</a></p>
   </div>
   <div>
    <h2 style="font-size:clamp(24px,3vw,34px)">In de app bij deze route</h2>
    <ul class="ck">
     <li><b>Parking en start</b><span>Parkings en bushaltes in de buurt van de start.</span></li>
     <li><b>Ondergrond</b><span>Hoeveel pad, bosweg, grind en asfalt, uit OpenStreetMap.</span></li>
     <li><b>Padstatus en drukte</b><span>Meldingen van andere lopers en hoe druk het er wellicht is.</span></li>
     ${r.c === "België" ? `<li><b>Seizoen en jacht</b><span>Seizoenstips en, in Wallonië, een waarschuwing voor jachtdagen.</span></li>` : `<li><b>Seizoen en weer</b><span>Seizoenstips en het weer op de route.</span></li>`}
    </ul>
   </div>
  </div>
 </div></section>
 <section><div class="w"><h2 style="font-size:clamp(24px,3vw,34px)">In de buurt</h2><div class="grid">${others.map(x => card(x, "../")).join("")}</div></div></section></main>`
  }));
}
// oude routepagina's (v1) wissen als ze niet meer bestaan
const keep = new Set(ROUTES.map(r => r.slug + ".html").concat("index.html"));
for (const f of fs.readdirSync(path.join(SITE, "routes"))) if (!keep.has(f)) fs.unlinkSync(path.join(SITE, "routes", f));

// ---------- contact ----------
write("contact.html", page({
  file: "contact.html", root: "", title: "Contact | Sente",
  desc: "Een fout in een route, een route voorstellen of samenwerken met Sente? Stuur een bericht.",
  body: `<main><section><div class="w" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:50px">
  <div>
   <h1 style="font-size:clamp(34px,5vw,60px)">Contact</h1>
   <p>Een fout in een route, een pad dat afgesloten is, of zin om samen te werken? Laat het weten. Elke opmerking wordt dezelfde dag bekeken.</p>
   <p>Trailwinkels, organisatoren van trailwedstrijden en lopers met mooie routes: we zoeken partners die er zelf ook beter van worden.</p>
  </div>
  <div class="chat" id="supChat">
   <h2>Vraag het meteen</h2>
   <p class="note">Je praat met de AI-assistent van Sente. Ze antwoordt meteen, dag en nacht, en stuurt je vraag door als ze je niet zelf kan helpen. Gesprekken worden 180 dagen bewaard.</p>
   <div class="chat-log" id="supLog" aria-live="polite"></div>
   <div class="chat-q" id="supQ"><button type="button">Hoe werkt Sente?</button><button type="button">Hoe installeer ik de app?</button><button type="button">Ik wil samenwerken</button></div>
   <div class="chat-in"><textarea id="supT" rows="1" maxlength="1500" placeholder="Stel je vraag…" aria-label="Je vraag"></textarea><button type="button" id="supS" aria-label="Verstuur">➤</button></div>
  </div>
 </div></section>
 <section><div class="w" style="max-width:640px">
  <h2>Liever een bericht achterlaten?</h2>
  <form id="contactForm" novalidate>
   <label>Naam<input id="c-name" autocomplete="name"></label>
   <label>E-mailadres<input id="c-mail" type="email" autocomplete="email" required></label>
   <label>Onderwerp<select id="c-sub"><option>Opmerking over een route</option><option>Route voorstellen</option><option>Samenwerking</option><option>Iets anders</option></select></label>
   <label>Bericht<textarea id="c-msg" required></textarea></label>
   <button type="submit">Verstuur</button>
   <p class="ok" id="contactMsg" role="status" hidden></p>
  </form>
 </div></section></main>`
}));

// ---------- privacy: inhoud behouden, kader vernieuwen ----------
for (const f of ["privacy.html", "privacy-en.html"]) {
  const fp = path.join(SITE, f); if (!fs.existsSync(fp)) continue;
  const old = fs.readFileSync(fp, "utf8");
  const main = old.slice(old.indexOf("<main"), old.indexOf("</main>") + 7);
  const title = (old.match(/<title>([^<]*)<\/title>/) || [])[1] || "Privacy | Sente";
  const desc = (old.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  const un = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  let html = page({ file: f, root: "", title: un(title), desc: un(desc), body: main });
  if (f.endsWith("-en.html")) html = html.replace('<html lang="nl">', '<html lang="en">');
  write(f, html);
}

// ---------- sitemap ----------
const urls = ["", "routes/", ...ROUTES.map(r => `routes/${r.slug}.html`), "contact.html", "privacy.html", "privacy-en.html"];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${BASE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log("Gebouwd:", urls.length, "pagina's,", ROUTES.length, "routes,", upcoming.length, "komende wedstrijden");
