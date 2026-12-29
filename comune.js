/* Funzioni usate sia dall'app sia dal gestionale. */
const TL = (() => {
"use strict";
const TZ = "Europe/Rome";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const memoria = {
  get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} },
  del(k){ try { localStorage.removeItem(k); } catch(e){} }
};
const msgErrore = e => {
  const m = (e && (e.message || e.error_description)) || "";
  if(!m || /failed to fetch|networkerror|load failed/i.test(m)) return "Connessione assente. Controlla la rete e riprova.";
  if(/invalid login credentials/i.test(m)) return "Email o password non corretti.";
  if(/teams_name_key/.test(m)) return "Esiste già una squadra con questo nome.";
  if(/shirt_number_key/.test(m)) return "Questo numero di maglia è già usato nella squadra.";
  if(/row-level security|permission denied/i.test(m)) return "Accesso non autorizzato: esci e rientra nel gestionale.";
  return m;
};
let toastT;
function toast(msg, male){
  let t = document.getElementById("toast");
  if(!t){ t = document.createElement("div"); t.id = "toast"; t.setAttribute("role","status"); if(t.showPopover) t.popover = "manual"; document.body.append(t); }
  t.className = "toast" + (male ? " male" : ""); t.textContent = msg; t.hidden = false;
  if(t.showPopover){ try { t.hidePopover(); } catch(e){} t.showPopover(); }     // sopra anche alle finestre aperte
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, male ? 6000 : 2800);
}

/* ---- Date: sempre ora italiana, qualunque sia il fuso del telefono ---- */
const fmtParti = new Intl.DateTimeFormat("en-CA", {timeZone:TZ, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
function parti(quando){ const o = {}; fmtParti.formatToParts(new Date(quando)).forEach(p => o[p.type] = p.value);
  return {giorno:`${o.year}-${o.month}-${o.day}`, ora:`${o.hour}:${o.minute}`}; }
const giornoDi = iso => parti(iso).giorno, oraDi = iso => iso ? parti(iso).ora : "";
const oggi = () => parti(Date.now()).giorno;
function isoRoma(giorno, ora){                       // "2027-05-24","20:30" -> istante UTC
  const base = Date.parse(`${giorno}T${ora}:00Z`), p = parti(base);
  return new Date(base - (Date.parse(`${p.giorno}T${p.ora}:00Z`) - base)).toISOString();
}
const piuGiorni = (g, n) => new Date(Date.parse(g + "T12:00:00Z") + n*864e5).toISOString().slice(0,10);
const dataIt = (g, opz) => new Date(g + "T12:00:00Z").toLocaleDateString("it-IT", {timeZone:"UTC", ...(opz || {weekday:"long", day:"numeric", month:"long"})});
const maiusc = s => s.charAt(0).toUpperCase() + s.slice(1);
const GIORNI = ["lunedì","martedì","mercoledì","giovedì","venerdì","sabato","domenica"];
const numGiorno = g => (new Date(g + "T12:00:00Z").getUTCDay() + 6) % 7;     // 0 = lunedì
const giornoBreve = g => `${GIORNI[numGiorno(g)].slice(0,3)} ${g.slice(8,10)}/${g.slice(5,7)}`;
const giornoGmA = g => `${g.slice(8,10)}/${g.slice(5,7)}/${g.slice(0,4)}`;
function quando(iso){
  if(!iso) return "Data da definire";
  const {giorno, ora} = parti(iso), o = oggi();
  const d = giorno === o ? "Oggi" : giorno === piuGiorni(o,1) ? "Domani" : maiusc(dataIt(giorno, {weekday:"short", day:"numeric", month:"short"}));
  return `${d}, ore ${ora}`;
}

/* ---- Squadre: l'anno come identità ---- */
function anniLeva(leva){                             // "1998"->[1998]; "1996-97"->[1996,1997]
  const anni = [];
  (String(leva || "").match(/\d+/g) || []).map(Number).forEach(n => anni.push(n < 100 && anni.length ? Math.floor(anni[anni.length-1]/100)*100 + n : n));
  if(anni.length === 2 && anni[1] > anni[0] && anni[1] - anni[0] < 30) return Array.from({length:anni[1]-anni[0]+1}, (_,i) => anni[0]+i);
  return anni;
}
function sigla(t){
  if(!t) return "?";
  const a = anniLeva(t.leva), due = n => String(n).slice(-2).padStart(2,"0");
  if(a.length === 1) return due(a[0]);
  if(a.length > 1) return `${due(a[0])}/${due(a[a.length-1])}`;
  return (t.name || "?").split(/\s+/).map(x => x[0]).join("").slice(0,2).toUpperCase();
}
const ordineSquadre = (a,b) => (anniLeva(a.leva)[0] || 9999) - (anniLeva(b.leva)[0] || 9999) || a.name.localeCompare(b.name);
const hex = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : "#8ec3dd";
const lum = c => { const v = [1,3,5].map(i => parseInt(hex(c).slice(i,i+2),16)/255).map(x => x <= .03928 ? x/12.92 : ((x+.055)/1.055)**2.4); return .2126*v[0]+.7152*v[1]+.0722*v[2]; };
const contrasto = (a,b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
function colori(t){                                  // variabili CSS: sfondo, secondo colore, colore del numero (sempre leggibile)
  const c1 = hex(t && t.color), c2 = hex((t && t.color2) || c1);
  const ci = contrasto(c1,c2) >= 4 ? c2 : contrasto(c1,"#ffffff") >= contrasto(c1,"#15130e") ? "#ffffff" : "#15130e";
  return `--c1:${c1};--c2:${c2};--ci:${ci}`;
}
function toppa(t, lato, logo){
  const s = sigla(t), l = lato ? `;--l:${lato}px` : "";
  if(logo) return `<span class="toppa stemma" style="${l.slice(1)}"><img src="${esc(logo)}" alt=""></span>`;
  return `<span class="toppa ${s.length > 2 ? "lunga" : ""}" style="${colori(t)}${l}" aria-hidden="true">${esc(s)}</span>`;
}
function volto(p, t, lato, foto){
  const l = lato ? `;--l:${lato}px` : "";
  if(foto) return `<img class="volto" style="${l.slice(1)}" src="${esc(foto)}" alt="" loading="lazy">`;
  return `<span class="volto" style="${colori(t)}${l}" aria-hidden="true">${esc((p.first_name || "?")[0] + (p.last_name || "?")[0])}</span>`;
}

/* ---- Partite ---- */
const isGol = e => e.type === "goal" || e.type === "own_goal";
function punteggio(m, eventi){ let h = 0, a = 0; eventi.forEach(e => { if(e.match_id === m.id && isGol(e)) e.team_id === m.home_id ? h++ : a++; }); return [h,a]; }
const corre = m => m.status === "live" && !!m.clock_start;
const minuto = m => Math.min(150, (Number(m.minute) || 0) + (corre(m) ? Math.max(0, Math.floor((Date.now() - Date.parse(m.clock_start))/60000)) : 0));
const testoMinuto = m => corre(m) ? minuto(m) + "'" : Number(m.minute) > 0 ? "Intervallo" : "In corso";
const diGirone = m => /^girone/i.test(m.phase || "");
const conRigori = m => m.home_pens != null && m.away_pens != null;
const perInizio = (a,b) => (a.kickoff || "9999").localeCompare(b.kickoff || "9999") || (a.round || 0) - (b.round || 0);
function campo(m, H, A, [h,a], extra){                // il tabellone
  const s = [sigla(H), sigla(A)], giocata = m.status !== "scheduled";
  const mezzo = giocata ? `${m.status === "live" ? `<span class="vivo" data-clock="${m.id}">${testoMinuto(m)}</span>` : ""}<b>${h}–${a}</b>${m.status === "finished" ? "<span>Finita</span>" : ""}${conRigori(m) ? `<span>rig. ${m.home_pens}–${m.away_pens}</span>` : ""}`
    : m.kickoff ? `<span>${esc(quando(m.kickoff).split(",")[0])}</span><b class="ora">${oraDi(m.kickoff)}</b>` : "<span>Data da definire</span>";
  return `<div class="campo ${extra || ""}">
    <div class="meta" style="${colori(H)}"><span class="nome">${esc(H?.name || "?")}</span><span class="anno ${s[0].length > 2 ? "lunga" : ""}" aria-hidden="true">${esc(s[0])}</span><i class="fascia"></i></div>
    <div class="meta" style="${colori(A)}"><span class="nome">${esc(A?.name || "?")}</span><span class="anno ${s[1].length > 2 ? "lunga" : ""}" aria-hidden="true">${esc(s[1])}</span><i class="fascia dx"></i></div>
    <div class="cerchio">${mezzo}</div></div>`;
}
const euro = n => Number(n || 0).toLocaleString("it-IT", {style:"currency", currency:"EUR", useGrouping:"always"});
function aggiornaOrologi(partite){ document.querySelectorAll("[data-clock]").forEach(el => {
  const m = partite.find(x => x.id === el.dataset.clock); if(m && m.status === "live"){ const t = testoMinuto(m); if(el.textContent !== t) el.textContent = t; } }); }
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c/4).toString(16));

function immagine(file, lato, ritaglia, tipo){       // riduce foto e stemmi prima di salvarli
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error("L'immagine non si apre. Usa un file JPG o PNG.")); };
    img.onload = () => {
      const c = document.createElement("canvas"), x = c.getContext("2d"), w = img.naturalWidth, h = img.naturalHeight;
      if(ritaglia){ const m = Math.min(w,h); c.width = c.height = lato; x.drawImage(img, (w-m)/2, (h-m)/2, m, m, 0, 0, lato, lato); }
      else { const s = Math.min(1, lato/Math.max(w,h)); c.width = Math.max(1,Math.round(w*s)); c.height = Math.max(1,Math.round(h*s)); x.drawImage(img, 0, 0, c.width, c.height); }
      URL.revokeObjectURL(url);
      ok(c.toDataURL(tipo || "image/jpeg", .8)); };
    img.src = url;
  });
}
/* Foto e stemmi: scaricati una volta sola e solo per ciò che è sullo schermo */
function deposito(prendi, campo, pronto){
  const c = new Map(), voglio = new Set(); let t;
  const va = async () => { const ids = [...voglio].filter(i => !c.has(i)); voglio.clear(); if(!ids.length) return; ids.forEach(i => c.set(i,""));
    try { (await prendi(ids)).forEach(r => c.set(r.id, r[campo] || "")); pronto(); } catch(e){ ids.forEach(i => c.delete(i)); } };
  return {get(id){ if(c.has(id)) return c.get(id); voglio.add(id); clearTimeout(t); t = setTimeout(va,60); return ""; }, scorda(id){ c.delete(id); }};
}
/* Testi, colore e sezioni dell'app: quello che manca resta com'è di serie */
const APP = {titolo:"Torneo delle Leve", sotto:"Mozzangeles, 2027", colore:"#ffb81c", apTitolo:"", apTesto:"", riquadri:[], via:[]};
const impostaApp = x => { const o = {...APP, ...Object.fromEntries(Object.entries(x || {}).filter(([k,v]) => k in APP && v != null && (v !== "" || k.startsWith("ap") || k === "sotto")))}; if(!/^#[0-9a-f]{6}$/i.test(o.colore)) o.colore = APP.colore; return o; };
const demo = () => /[?&]demo\b/.test(location.search) || typeof CONFIG === "undefined" || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;
function client(chiave, conSessione){
  if(demo()) return clientDemo(chiave);
  return window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY,
    {auth:{persistSession:conSessione, autoRefreshToken:conSessione, detectSessionInUrl:false, storageKey:chiave}});
}
return {TZ, esc, memoria, msgErrore, toast, parti, giornoDi, oraDi, oggi, isoRoma, piuGiorni, dataIt, maiusc, GIORNI, numGiorno, giornoBreve, giornoGmA, quando,
  anniLeva, sigla, ordineSquadre, colori, toppa, volto, isGol, punteggio, corre, minuto, testoMinuto, diGirone, conRigori, perInizio, campo, euro, aggiornaOrologi, uuid, immagine, deposito, APP, impostaApp, contrasto, demo, client};
})();
