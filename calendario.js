/* Generatore del calendario: funzioni pure, senza schermo né database.
   Le indisponibilità sono un Set di chiavi "squadra|giorno|orario" ("*" = tutto il giorno). */
const CAL = (() => {
"use strict";
const ch = (sq,g,f) => `${sq}|${g}|${f}`;
function caso(seme){ let a = seme >>> 0; return () => { a = a+0x6D2B79F5 | 0; let t = Math.imul(a^a>>>15, 1|a); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const mescola = (a,r) => { for(let i = a.length-1; i > 0; i--){ const j = Math.floor(r()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };

function tuttiControTutti(ids, ritorno){
  let e = ids.length%2 ? [...ids,null] : [...ids]; const n = e.length, turni = [];
  for(let g = 0; g < n-1; g++){ const c = []; for(let i = 0; i < n/2; i++){ const x = e[i], y = e[n-1-i]; if(x && y) c.push(g%2 ? [y,x] : [x,y]); } turni.push(c); e = [e[0], e[n-1], ...e.slice(1,n-1)]; }
  return ritorno ? [...turni, ...turni.map(t => t.map(([a,b]) => [b,a]))] : turni;
}
/* un orario diverso a ogni partita del giorno, rispettando le indisponibilità (null = impossibile) */
function orari(scelte, giorno, fasce, no){
  const ok = (s,f) => !no.has(ch(s,giorno,"*")) && !no.has(ch(s,giorno,f));
  const opz = scelte.map(m => fasce.filter(f => ok(m.h,f) && ok(m.a,f))), ord = scelte.map((_,i) => i).sort((a,b) => opz[a].length-opz[b].length), es = {}, usati = new Set();
  const prova = k => { if(k === ord.length) return true; const i = ord[k]; for(const f of opz[i]) if(!usati.has(f)){ usati.add(f); es[i] = f; if(prova(k+1)) return true; usati.delete(f); delete es[i]; } return false; };
  return prova(0) ? es : null;
}
function pianifica(tutte, giorni, fasce, no, tentativi = 400){
  if(!tutte.length || !giorni.length || !fasce.length) return {piano:[], fuori:tutte};
  const turni = Math.max(...tutte.map(m => m.r)), alGiorno = Math.min(fasce.length, Math.ceil(tutte.length/giorni.length));
  let best = null, pt = [Infinity,Infinity];
  for(let t = 0; t < tentativi; t++){
    const r = caso(t+1); let resto = mescola([...tutte],r).map(m => [m, m.r+(t ? r()*.9 : 0)]).sort((a,b) => a[1]-b[1]).map(x => x[0]); const piano = [];
    giorni.forEach((giorno,gi) => { const scelte = [], usate = new Set();
      for(const m of resto){ if(scelte.length >= alGiorno) break; if(usate.has(m.h) || usate.has(m.a) || no.has(ch(m.h,giorno,"*")) || no.has(ch(m.a,giorno,"*"))) continue;
        if(!orari([...scelte,m],giorno,fasce,no)) continue; scelte.push(m); usate.add(m.h).add(m.a); }
      const o = orari(scelte,giorno,fasce,no) || {}; resto = resto.filter(m => !scelte.includes(m)); scelte.forEach((m,i) => piano.push({...m,giorno,fascia:o[i],gi})); });
    const scarto = piano.reduce((s,p) => s+Math.abs(p.gi-(p.r-1)*giorni.length/Math.max(turni,1)),0);
    if(resto.length < pt[0] || resto.length === pt[0] && scarto < pt[1]){ best = {piano,fuori:resto}; pt = [resto.length,scarto]; if(!resto.length && !scarto) break; }
  }
  if(best.fuori.length) best = migliora(best,giorni,fasce,no);
  best.piano.sort((a,b) => a.giorno.localeCompare(b.giorno) || a.fascia.localeCompare(b.fascia));
  return best;
}
/* prova a far entrare le partite escluse spostando quelle che le bloccano */
function migliora({piano,fuori}, giorni, fasce, no, giri = 20000){
  const r = caso(42), pick = a => a[Math.floor(r()*a.length)], per = Object.fromEntries(giorni.map(g => [g, piano.filter(p => p.giorno === g).map(({giorno,fascia,gi,...m}) => m)]));
  fuori = [...fuori]; const copia = () => ({per:Object.fromEntries(Object.entries(per).map(([g,v]) => [g,[...v]])), fuori:[...fuori]}); let best = copia();
  for(let k = 0; k < giri && fuori.length; k++){
    const m = pick(fuori), poss = giorni.filter(g => !no.has(ch(m.h,g,"*")) && !no.has(ch(m.a,g,"*"))); if(!poss.length) continue;
    const g = pick(poss), tolti = per[g].filter(x => [x.h,x.a].some(s => s === m.h || s === m.a)); let nuovo = [...per[g].filter(x => !tolti.includes(x)), m];
    while(nuovo.length > fasce.length || !orari(nuovo,g,fasce,no)){ const altri = nuovo.filter(x => x !== m); if(!altri.length){ nuovo = null; break; } const x = pick(altri); nuovo = nuovo.filter(y => y !== x); tolti.push(x); }
    if(!nuovo || tolti.length > 1 && r() > .05) continue;
    per[g] = nuovo; fuori = fuori.filter(x => x !== m).concat(tolti); if(fuori.length < best.fuori.length) best = copia();
  }
  const out = []; giorni.forEach((g,gi) => { const o = orari(best.per[g],g,fasce,no) || {}; best.per[g].forEach((m,i) => out.push({...m,giorno:g,fascia:o[i],gi})); });
  return {piano:out, fuori:best.fuori};
}
function pianificaGironi(gironi, ritorno, giorni, fasce, no){
  const tutte = []; Object.entries(gironi).forEach(([g,ids]) => tuttiControTutti(ids,ritorno).forEach((c,i) => c.forEach(([h,a]) => tutte.push({g,r:i+1,h,a}))));
  return pianifica(tutte,giorni,fasce,no);
}
/* partite sorteggiate: quelle con data e ora restano dove sono, le altre trovano posto */
function colloca(estratte, giorni, fasce, indisp, occupate, nome = () => "una delle due squadre"){
  const avvisi = [], piano = [], fuori = [], bl = new Set(indisp), squadre = new Set([...estratte,...occupate].flatMap(m => [m.h,m.a])), gm = g => g.slice(8)+"/"+g.slice(5,7);
  const occupa = (h,a,g,f) => { bl.add(ch(h,g,"*")).add(ch(a,g,"*")); squadre.forEach(s => bl.add(ch(s,g,f))); };
  occupate.forEach(o => occupa(o.h,o.a,o.giorno,o.fascia));
  estratte.filter(m => m.giorno && m.fascia).forEach(m => { const {giorno:g,fascia:f} = m;
    [m.h,m.a].forEach(s => { if(indisp.has(ch(s,g,"*")) || indisp.has(ch(s,g,f))) avvisi.push(`Riga ${m.riga}: ${nome(s)} ha segnato indisponibilità il ${gm(g)}`); else if(bl.has(ch(s,g,"*"))) avvisi.push(`Riga ${m.riga}: ${nome(s)} gioca già il ${gm(g)}`); });
    if([...piano,...occupate].some(p => p.giorno === g && p.fascia === f)) avvisi.push(`Riga ${m.riga}: alle ${f} del ${gm(g)} c'è già un'altra partita`);
    piano.push({...m,fissa:true}); occupa(m.h,m.a,g,f); });
  estratte.filter(m => m.giorno && !m.fascia).forEach(m => { const f = fasce.find(f => [m.h,m.a].every(s => !bl.has(ch(s,m.giorno,"*")) && !bl.has(ch(s,m.giorno,f)))); if(f){ piano.push({...m,fascia:f,fissa:true}); occupa(m.h,m.a,m.giorno,f); } else fuori.push(m); });
  const libere = estratte.filter(m => !m.giorno);
  if(libere.length){ const x = pianifica(libere.map(m => ({g:"U",r:1,h:m.h,a:m.a,riga:m.riga})),giorni,fasce,bl); piano.push(...x.piano.map(p => ({...p,fissa:false}))); fuori.push(...x.fuori); }
  piano.sort((a,b) => a.giorno.localeCompare(b.giorno) || a.fascia.localeCompare(b.fascia));
  return {piano, fuori, avvisi:[...new Set(avvisi)]};
}

/* ---- Lettura di file e testi incollati ---- */
function squadraPerLeva(testo, T){
  const l = String(testo).trim(), b = l.toLowerCase();
  const t = T.find(t => (t.leva||"").trim() === l || t.name.trim().toLowerCase() === b || t.name.trim().toLowerCase() === "leva "+b) || (/^\d+$/.test(l) && T.find(t => TL.anniLeva(t.leva).includes(Number(l))));
  return t ? t.id : null;
}
const RE = /^(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?)(?:\s+(?:ore\s+)?(\d{1,2})[:.](\d{2}))?$/i;
function leggiVincolo(testo, anno, giorni, fasce){   // "24/05/2027 20:30" -> {g,f} oppure {err}
  const m = RE.exec(testo.trim().replace(/^\D+/,"")); if(!m) return {err:`«${testo}» non è una data (scrivi gg/mm/aaaa oppure gg/mm/aaaa hh:mm)`};
  const p = n => String(n).padStart(2,"0"), a = m[1] || (m[6] ? (m[6].length === 2 ? "20"+m[6] : m[6]) : anno), g = `${a}-${p(m[1] ? m[2] : m[5])}-${p(m[1] ? m[3] : m[4])}`;
  if(!giorni.includes(g)) return {err:`«${testo}» non è una giornata del torneo`};
  if(!m[7]) return {g,f:"*"}; const f = `${p(m[7])}:${m[8]}`; return fasce.includes(f) ? {g,f} : {err:`«${testo}»: alle ${f} non c'è nessuna partita (orari: ${fasce.join(", ")})`};
}
function leggiLeve(righe){                           // -> [[leva,[vincoli]]]; accetta formato compatto ed elenco scaricato
  righe = righe.filter(r => r.replace(/[;,\s]/g,"")); if(!righe.length) return [];
  const pul = c => c.trim().replace(/^"|"$/g,"").trim();
  if(/giornata/i.test(righe[0]) && righe[0].includes(";")) return daElenco(righe.map(r => r.split(";").map(pul)));
  return righe.map(r => { let [l,...x] = r.split(","); let resto = x.join(","); if(l.includes(";") && !resto.trim()){ [l,...x] = r.split(";"); resto = x.join(";"); } return [pul(l), resto.split(/[;,]/).map(pul).filter(Boolean)]; }).filter(([l]) => l && !/^(leva|squadra)$/i.test(l));
}
function daElenco(tab){
  const int = tab[0].map(c => String(c).trim().toLowerCase()), col = n => int.findIndex(c => c.startsWith(n)), [iL,iS,iG,iO] = ["leva","squadra","giornata","orario"].map(col), o = {};
  if(iG < 0) return [];
  tab.slice(1).forEach(r => { const v = i => i < 0 ? "" : String(r[i] ?? "").trim(), l = v(iL) || v(iS); if(!l) return; const a = o[" "+l] ||= [], g = v(iG), h = v(iO); if(!g || /^[—-]/.test(g) || /nessuna/i.test(h)) return; a.push(/^\d/.test(h) ? `${g} ${h.slice(0,5)}` : g); });
  return Object.entries(o).map(([k,v]) => [k.slice(1),v]);
}
const SEP = /\s+(?:-|–|—|vs\.?|contro)\s+/i;
function leggiEstratte(testo, T, giorni, fasce, anno){
  const ok = [], err = [];
  testo.split(/\r?\n/).forEach((riga,i) => { const n = i+1, l = riga.trim().replace(/^[;,]+|[;,]+$/g,""); if(!l || l[0] === "#") return;
    let p = (/[;\t]/.test(l) ? l.split(/[;\t]/) : SEP.test(l) ? [l] : l.split(",")).map(x => x.trim().replace(/^"|"$/g,"")).filter(Boolean); if(!p.length) return;
    let c, o; if(SEP.test(p[0])){ [c,o] = p[0].split(SEP); p = p.slice(1); } else if(p.length > 1){ [c,o,...p] = p; } else return err.push(`Riga ${n}: «${l}». Scrivi le due squadre separate da « - » oppure da «;»`);
    if(/^(casa|squadra di casa|squadra 1)$/i.test(c)) return;
    const h = squadraPerLeva(c,T), a = squadraPerLeva(o,T); if(!h || !a) return err.push(`Riga ${n}: squadra non trovata: ${[!h && c, !a && o].filter(Boolean).join(", ")}`); if(h === a) return err.push(`Riga ${n}: una squadra non può giocare contro se stessa`);
    const m = {h,a,giorno:null,fascia:null,riga:n}, q = p.join(" ").trim(); if(q){ const v = leggiVincolo(q,anno,giorni,fasce); if(v.err) return err.push(`Riga ${n}: ${v.err}`); m.giorno = v.g; m.fascia = v.f === "*" ? null : v.f; } ok.push(m); });
  return {ok,err};
}
/* Tabella con intestazione: Giornata;Data;Ora;Partita;Squadra A;Squadra B (colonne in qualsiasi ordine).
   Squadre, giorni e orari possono anche non esistere ancora nel gestionale. -> null se non è una tabella così */
function leggiTabella(testo, anno){
  const righe = testo.replace(/^\ufeff/,"").split(/\r?\n/), i0 = righe.findIndex(r => r.replace(/[;,\t\s]/g,"")); if(i0 < 0) return null;
  const sep = [";","\t",","].find(s => righe[i0].includes(s)); if(!sep) return null;
  const celle = r => r.split(sep).map(x => x.trim().replace(/^"|"$/g,"").trim()), int = celle(righe[i0]).map(x => x.toLowerCase()), col = re => int.findIndex(x => re.test(x));
  const C = {r:col(/^(giornata|turno)$/), g:col(/^(data|giorno)$/), f:col(/^(ora|orario|ore)$/), h:col(/^(squadra (a|1|di casa)|casa)$/), a:col(/^(squadra (b|2|ospite)|ospite|ospiti|trasferta)$/)};
  if(C.h < 0 || C.a < 0) return null;
  const ok = [], err = [], occ = {}, gioca = {}, coppie = {}, p2 = n => String(n).padStart(2,"0");
  righe.slice(i0+1).forEach((x,i) => { const n = i0+i+2; if(!x.replace(/[;,\t\s]/g,"")) return; const v = celle(x), d = k => C[k] < 0 ? "" : v[C[k]] || "", no = t => err.push(`Riga ${n}: ${t}`);
    const h = d("h"), a = d("a"); if(!h || !a) return no("manca una delle due squadre"); if(h.toLowerCase() === a.toLowerCase()) return no(`${h} non può giocare contro se stessa`);
    let giorno = null, fascia = null; if(d("g")){ const m = /^(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2}|\d{4}))?)$/.exec(d("g").replace(/^[a-zàèéìòù]+\s+/i,"")); if(!m) return no(`«${d("g")}» non è una data (scrivi gg/mm/aaaa)`);
      giorno = `${m[1] || (m[6] ? (m[6].length === 2 ? "20"+m[6] : m[6]) : anno)}-${p2(m[1] ? m[2] : m[5])}-${p2(m[1] ? m[3] : m[4])}`; const t = new Date(giorno+"T12:00:00Z"); if(isNaN(t) || t.toISOString().slice(0,10) !== giorno) return no(`la data «${d("g")}» non esiste`); }
    if(d("f")){ const m = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?$/.exec(d("f")); if(!m || m[1] > 23 || m[2] > 59) return no(`«${d("f")}» non è un orario (scrivi hh:mm)`); fascia = `${p2(m[1])}:${m[2]}`; }
    if(fascia && !giorno) return no("c'è l'ora ma manca la data");
    const gm = giorno && `${giorno.slice(8)}/${giorno.slice(5,7)}`, k = [h,a].map(s => s.toLowerCase()).sort().join("|"); if(coppie[k]) return no(`${h} contro ${a} c'è già alla riga ${coppie[k]}`);
    if(giorno && fascia){ if(occ[giorno+fascia]) return no(`alle ${fascia} del ${gm} c'è già la partita della riga ${occ[giorno+fascia]}`); }
    if(giorno) for(const s of [h,a]){ const q = giorno+s.toLowerCase(); if(gioca[q]) return no(`${s} gioca già il ${gm} (riga ${gioca[q]})`); }
    coppie[k] = n; if(giorno && fascia) occ[giorno+fascia] = n; if(giorno) [h,a].forEach(s => gioca[giorno+s.toLowerCase()] = n);
    ok.push({casa:h,osp:a,giorno,fascia,riga:n,turno:parseInt(d("r"),10) || null}); });
  return {ok,err};
}
/* Elenco giocatori. Con intestazione (Squadra;N.;Cognome;Nome;Ruolo;Nascita, in qualsiasi ordine) oppure
   una riga per giocatore: "10 Rossi Mario" o "10;Rossi;Mario;Attaccante;12/05/1998", tutti nella squadra scelta. */
const RUOLI = {p:"Portiere",d:"Difensore",c:"Centrocampista",a:"Attaccante"};
function leggiGiocatori(testo, T, squadra, gia){       // gia = giocatori già presenti
  const righe = testo.replace(/^\ufeff/,"").split(/\r?\n/), i0 = righe.findIndex(r => r.replace(/[;,\t\s]/g,"")), ok = [], err = [], doppi = []; if(i0 < 0) return {ok,err,doppi};
  const sep = [";","\t",","].find(s => righe[i0].includes(s)), celle = r => (sep ? r.split(sep) : [r]).map(x => x.trim().replace(/^"|"$/g,"").trim()), int = celle(righe[i0]).map(x => x.toLowerCase()), col = re => int.findIndex(x => re.test(x));
  const C = {s:col(/^(squadra|leva)$/),n:col(/^(n\.?|n°|numero|maglia|numero di maglia)$/),c:col(/^cognome$/),m:col(/^nome$/),r:col(/^ruolo$/),d:col(/^(nascita|data di nascita|nato il)$/)}, conInt = C.c >= 0 && C.m >= 0;
  if(!conInt) Object.assign(C,{s:-1,n:0,c:1,m:2,r:3,d:4});
  const usati = {}, nomi = new Set(gia.map(p => p.team_id+"|"+(p.last_name+" "+p.first_name).toLowerCase())); gia.forEach(p => (usati[p.team_id] ||= new Set()).add(p.shirt_number));
  righe.slice(conInt ? i0+1 : i0).forEach((x,i) => { const riga = i+(conInt ? i0+2 : i0+1); if(!x.replace(/[;,\t\s]/g,"")) return; const no = t => err.push(`Riga ${riga}: ${t}`), sr = [";","\t",","].find(s => x.includes(s)); let v = conInt ? celle(x) : (sr ? x.split(sr) : [x]).map(y => y.trim().replace(/^"|"$/g,"").trim());
    if(!conInt && v.length < 3){ const m = /^(\d{1,2})?[\s.)-]*(.+?)\s+(\S+)$/.exec(v.join(" ")); if(!m) return no(`«${x.trim()}» non si capisce: scrivi numero, cognome e nome`); v = [m[1] || "",m[2],m[3]]; }
    const d = k => C[k] < 0 ? "" : v[C[k]] || "", cognome = d("c"), nome = d("m"), sq = d("s") ? squadraPerLeva(d("s"),T) : squadra;
    if(!cognome || !nome) return no("mancano nome o cognome"); if(d("s") && !sq) return no(`la squadra «${d("s")}» non esiste`); if(!sq) return no("manca la squadra: sceglila sopra oppure aggiungi la colonna Squadra");
    let numero = null; if(d("n")){ numero = Number(d("n")); if(!/^\d{1,2}$/.test(d("n"))) return no(`«${d("n")}» non è un numero di maglia da 0 a 99`); }
    let nascita = null; if(d("d")){ const m = /^(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}))$/.exec(d("d")); if(m) nascita = [m[1] || m[6],m[1] ? m[2] : m[5],m[1] ? m[3] : m[4]].map((y,j) => y.padStart(j ? 2 : 4,"0")).join("-"); const t = new Date(nascita+"T12:00:00Z"); if(!m || isNaN(t) || t.toISOString().slice(0,10) !== nascita) return no(`«${d("d")}» non è una data di nascita (scrivi gg/mm/aaaa)`); }
    const k = sq+"|"+(cognome+" "+nome).toLowerCase(); if(nomi.has(k)) return doppi.push(`${cognome} ${nome}`); const u = usati[sq] ||= new Set(); if(numero != null && u.has(numero)) return no(`il numero ${numero} è già usato in quella squadra`);
    nomi.add(k); if(numero != null) u.add(numero); ok.push({team_id:sq,shirt_number:numero,last_name:cognome,first_name:nome,role:RUOLI[d("r").toLowerCase()[0]] || "Giocatore",nascita}); });
  ok.forEach(p => { if(p.shirt_number == null){ const u = usati[p.team_id]; let n = 1; while(u.has(n) && n < 99) n++; u.add(n); p.shirt_number = n; p.auto = true; } });
  return {ok,err,doppi};
}
return {leggiGiocatori, leggiTabella, ch, tuttiControTutti, pianifica, pianificaGironi, colloca, squadraPerLeva, leggiVincolo, leggiLeve, daElenco, leggiEstratte, mescola};
})();
if(typeof module !== "undefined") module.exports = CAL;
