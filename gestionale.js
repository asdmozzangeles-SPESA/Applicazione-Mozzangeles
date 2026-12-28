(() => {
"use strict";
const {esc, memoria, msgErrore, toast, giornoDi, oraDi, oggi, isoRoma, piuGiorni, dataIt, maiusc, GIORNI, numGiorno, giornoBreve, giornoGmA, quando, anniLeva, ordineSquadre, colori, diGirone, conRigori, perInizio, euro, minuto, corre} = TL;
const $ = s => document.querySelector(s), radice = $("#radice"), fin = $("#fin");
const sb = TL.client("leve-gestionale", true);
const F1 = "Prima fase", F2 = "Fase finale", UNICO = "Girone unico", FASCE = ["19:30","20:30","21:30","22:30"], METODI = ["Contanti","Bonifico","POS o carta","Satispay","Altro"], RUOLI = ["Portiere","Difensore","Centrocampista","Attaccante","Giocatore"], MAX_ORE = 3;
const PALETTE = [["#8ec3dd","#15130e"],["#ffb81c","#15130e"],["#c0392b","#ffffff"],["#1d7a4c","#ffffff"],["#5b3fa8","#ffb81c"],["#0b5cad","#ffffff"],["#15130e","#ffffff"],["#e2571c","#15130e"],["#12907a","#ffffff"],["#d83a86","#15130e"],["#f4e04d","#0b3d6e"],["#22344a","#ff6b5e"],["#ffffff","#0b5cad"],["#6b4430","#ffb81c"]];

/* ================= Dati ================= */
let D = null, email = "";
const q = async p => { const {data,error} = await p; if(error) throw error; return data; };
const T = id => D.teams.find(t => t.id === id), P = id => D.players.find(p => p.id === id), M = id => D.matches.find(m => m.id === id);
async function carica(){
  const t = (n,c) => q(sb.from(n).select(c || "*"));
  const [teams,codes,players,priv,matches,events,votes,days,unav,info] = await Promise.all([t("teams","id,name,leva,color,color2,group_name,has_logo"),t("team_codes"),t("players","id,team_id,first_name,last_name,shirt_number,role,status,has_photo,created_at"),t("player_private"),t("matches"),t("events"),t("vote_totals"),t("tournament_days"),t("unavailability"),t("info")]);
  D = {teams:teams.sort(ordineSquadre), codes:Object.fromEntries(codes.map(c => [c.team_id,c.code])), players:players.sort((a,b) => a.shirt_number-b.shirt_number), priv:Object.fromEntries(priv.map(p => [p.player_id,p])), matches:matches.sort(perInizio), events, votes, days:days.sort((a,b) => a.day.localeCompare(b.day)), unav, no:new Set(unav.map(u => CAL.ch(u.team_id,u.day,u.slot))), info:info[0] || {}};
  D.info.slots = D.info.slots?.length ? D.info.slots : FASCE; D.unico = D.info.format === "unico"; D.quota = Number(D.info.fee_amount) || 0;
}
let occupato = false;
/* esegue una o più operazioni, avvisa, ricarica i dati e ridisegna. Torna true se è andata bene. */
async function fai(op, ok){
  if(occupato) return false; occupato = true; document.body.style.cursor = "progress"; let bene = false;
  try { await op(); bene = true; if(ok) toast(ok); } catch(e){ toast(msgErrore(e),true); }
  try { await carica(); } catch(e){ toast(msgErrore(e),true); }
  occupato = false; document.body.style.cursor = ""; disegna(); return bene;
}
const agg = (n,v,id,k) => q(sb.from(n).update(v).eq(k || "id",id)), info = v => agg("info",v,1), partita = (id,v) => agg("matches",v,id);
const foto = TL.deposito(ids => q(sb.from("players").select("id,photo").in("id",ids)),"photo",() => disegna()), stemmi = TL.deposito(ids => q(sb.from("teams").select("id,logo").in("id",ids)),"logo",() => disegna());
const toppa = (t,l) => TL.toppa(t,l || 36,t?.has_logo ? stemmi.get(t.id) : ""), volto = (p,l) => TL.volto(p,T(p.team_id),l || 52,p.has_photo ? foto.get(p.id) : "");
const nome = p => p ? `${p.first_name} ${p.last_name}` : "Senza nome", nn = p => p ? `${p.shirt_number} ${nome(p)}` : "senza nome";
const pv = p => D.priv[p.id] || {}, passo = p => p.status === "rejected" ? 0 : pv(p).csi_ok && pv(p).paid ? 3 : pv(p).csi_ok ? 2 : 1;
const PASSO = ["Respinto","Da verificare","Da pagare","Tesserato"], STATO = {scheduled:"In programma",live:"In corso",finished:"Finita"};
const ris = m => TL.punteggio(m,D.events), sfida = m => `${T(m.home_id)?.name || "?"} contro ${T(m.away_id)?.name || "?"}`;
const senzaCand = () => D.matches.filter(m => m.status === "finished" && !(m.nominees||[]).length), aperte = () => D.matches.filter(m => m.status === "finished" && m.vote_open);
const giorniF1 = () => D.days.filter(d => d.phase === F1).map(d => d.day);
const nuovoCodice = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return "LEV-"+[...crypto.getRandomValues(new Uint8Array(8))].map(x => a[x%32]).join(""); };
const linkApp = () => new URL("./",location.href.split(/[?#]/)[0]).href;
const msgCap = t => `Ciao! Sei il capitano di ${t.name} al Torneo delle Leve 2027.\n\nApri l'app: ${linkApp()}#capitani\nInserisci il codice: ${D.codes[t.id]}\n\nDa lì puoi:\n- iscrivere i giocatori (con la foto, se vuoi)\n- vedere a che punto sono i tesseramenti e la quota da pagare\n- segnare i giorni o gli orari in cui non potete giocare\n\nIl codice è personale: non condividerlo.`;
function conflitti(h,a,g,f,salta){
  const o = []; [h,a].forEach(s => { if(D.no.has(CAL.ch(s,g,"*"))) o.push(`${T(s).name} non può giocare ${giornoBreve(g)}`); else if(D.no.has(CAL.ch(s,g,f))) o.push(`${T(s).name} non può giocare alle ${f} di ${giornoBreve(g)}`); });
  D.matches.forEach(m => { if(m.id === salta || !m.kickoff || giornoDi(m.kickoff) !== g) return; [h,a].forEach(s => { if(s === m.home_id || s === m.away_id) o.push(`${T(s).name} gioca già quel giorno: ${sfida(m)}`); }); if(oraDi(m.kickoff) === f) o.push(`Alle ${f} c'è già ${sfida(m)}`); });
  return [...new Set(o)];
}

/* ================= Schermo: stato, campi, finestre =================
   Ogni campo ha un id: quello che scrivi resta in S[id] anche se la pagina si ridisegna. */
let S = {}, pag = "home", F = null;                  // F = contenuto della finestra aperta (funzione)
const val = (k,def) => k in S ? S[k] : def ?? "";
const pulisci = pre => Object.keys(S).forEach(k => k.startsWith(pre) && delete S[k]);
const inp = (k,l,o = {}) => { const v = val(k,o.v), a = `id="${k}" data-s="${k}" ${o.ridis ? 'data-r="1"' : ""} ${o.extra || ""}`;
  const c = o.opz ? `<select ${a}>${o.opz.map(x => { const [i,t] = Array.isArray(x) ? x : [x,x]; return `<option value="${esc(i)}" ${String(i) === String(v) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select>`
    : o.t === "area" ? `<textarea ${a} rows="${o.righe || 4}">${esc(v)}</textarea>` : `<input ${a} type="${o.t || "text"}" value="${esc(v)}">`;
  return `<div class="voce ${o.cl || ""}"><label for="${k}">${l}</label>${c}${o.aiuto ? `<small>${o.aiuto}</small>` : ""}</div>`; };
const spunta = (k,l,def) => `<label class="spunta"><input type="checkbox" id="${k}" data-s="${k}" data-r="1" ${val(k,def) ? "checked" : ""}><span>${l}</span></label>`;
const btn = (a,l,cl,dati = "",off) => `<button type="button" class="btn ${cl || ""}" data-a="${a}" ${dati} ${off ? "disabled" : ""}>${l}</button>`;
const d_ = o => Object.entries(o).map(([k,v]) => `data-${k}="${esc(v)}"`).join(" ");
const blocco = (t,...x) => `<section class="blocco">${t ? `<h2>${t}</h2>` : ""}${x.join("")}</section>`;
const linguette = (k,voci,def) => `<div class="linguette" role="group">${voci.map(([i,l]) => `<button data-a="set" data-k="${k}" data-v="${i}" aria-pressed="${val(k,def) === i}">${l}</button>`).join("")}</div>`;
const vuoto = (t,x = "") => `<div class="vuoto"><b>${t}</b>${x}</div>`;
const vaiA = (p,l) => btn("vai",l,"mini",`data-p="${p}"`);
const apri = f => { F = f; fin.className = ""; disegnaFin(); }, chiudi = () => { F = null; if(fin.open) fin.close(); };
function disegnaFin(){ if(!F){ if(fin.open) fin.close(); return; } const h = F(); if(!h) return chiudi(); const s = fin.scrollTop; tieni(() => fin.innerHTML = `<div class="corpo">${h}</div>`); if(!fin.open){ fin.showModal(); fin.scrollTop = 0; } else fin.scrollTop = s; }
fin.addEventListener("close",() => { F = null; if(risposta){ const r = risposta; risposta = null; r(false); } });
fin.addEventListener("click",e => { if(e.target === fin) fin.close(); });
let risposta = null;
function conferma(titolo, testo, ok, male, parola){  // -> Promise<boolean>
  const prima = F; delete S.parola;
  return new Promise(r => { risposta = r; F = () => `<h2>${titolo}</h2><p>${testo}</p>${parola ? inp("parola",`Per confermare scrivi <b>${esc(parola)}</b>`,{ridis:1,extra:'autocomplete="off" data-live="1"'}) : ""}<div class="riga-btn">${btn("si",ok,male ? "pericolo pieno" : "vespa","",parola && val("parola").trim().toLowerCase() !== parola.toLowerCase())}${btn("chiudi","Annulla")}</div>`; disegnaFin(); })
    .then(x => { if(prima && !F){ F = prima; disegnaFin(); } return x; });
}
let disegnando = false;
function tieni(f){ const a = document.activeElement, id = a?.id, s = a && /^(text|search|textarea)$/.test(a.type) ? [a.selectionStart,a.selectionEnd] : null; disegnando = true; try { f(); } finally { disegnando = false; } if(id && id !== "fin"){ const e = document.getElementById(id); if(e && e !== document.activeElement){ e.focus({preventScroll:true}); if(s) try { e.setSelectionRange(...s); } catch(x){} } } }

/* ================= Pagine ================= */
const MENU = [["Giorno di gara",[["home","Riepilogo"],["live","Partita live"],["voti","Migliore in campo"]]],["Iscrizioni",[["tess","Tesseramenti"],["squadre","Squadre e codici"]]],["Organizzazione",[["gironi","Formula e gironi"],["giornate","Giornate e orari"],["indisp","Indisponibilità"],["cal","Calendario"]]],["Sito",[["avviso","Avviso nell'app"],["imp","Impostazioni"]]]];
const NOMI = Object.fromEntries(MENU.flatMap(x => x[1]));
const PAG = {};

PAG.home = () => {
  const n = D.players.map(passo), c = i => n.filter(x => x === i).length, vive = D.matches.filter(m => m.status === "live"), fin_ = D.matches.filter(m => m.status === "finished"), sc = senzaCand(), va = aperte(), L = [];
  const fare = (t,x,p,b = "Vai") => L.push(`<div class="rr senza"><div><b>${t}</b><p>${x}</p></div><div class="fine">${vaiA(p,b)}</div></div>`);
  if(typeof PRIVACY === "undefined" || !PRIVACY.SEDE || !PRIVACY.EMAIL || !PRIVACY.REGIONE_DATI) L.push(`<div class="rr senza"><div><b>Completa l'informativa privacy</b><p>Scrivi i dati mancanti nel file config.js, su GitHub, prima di diffondere l'app.</p></div><div class="fine"><a class="btn mini" style="text-decoration:none;color:inherit" href="privacy.html" target="_blank" rel="noopener">Guarda</a></div></div>`);
  if(!D.teams.length) fare("Crea le squadre","Ogni squadra riceve il suo codice capitano.","squadre");
  if(!D.days.length) fare("Imposta le giornate","Le date e gli orari del torneo sono già proposti.","giornate");
  if(D.teams.length && !D.unico && !D.teams.some(t => t.group_name)) fare("Componi i gironi","A mano o con il sorteggio.","gironi");
  if(D.info.unavail_open && D.days.length && !D.matches.length) fare("Raccolta indisponibilità aperta","Chiudila prima di creare il calendario.","indisp");
  if(D.teams.length && D.days.length && !D.matches.length) fare("Crea il calendario",D.unico ? "Carica il file delle partite." : "Si genera da solo con gironi e indisponibilità.","cal");
  if(c(1)) fare(c(1) === 1 ? "1 domanda da verificare" : `${c(1)} domande da verificare`,"Da inserire sul portale CSI.","tess");
  if(c(2)) fare(c(2) === 1 ? "1 quota da incassare" : `${c(2)} quote da incassare`,`In tutto ${euro(c(2)*D.quota)}.`,"tess");
  const pros = D.matches.filter(m => m.status === "scheduled").slice(0,4);
  return `${vive.length ? blocco("In campo adesso",...vive.map(m => `<button style="display:block;width:100%" data-a="live" data-id="${m.id}" aria-label="Apri ${esc(sfida(m))}">${TL.campo(m,T(m.home_id),T(m.away_id),ris(m))}</button>`)) : ""}
  ${sc.length || va.length ? `<div class="vespa-avviso blocco"><div><b>Migliore in campo</b><br>${[sc.length ? `${sc.length === 1 ? "1 partita aspetta" : sc.length+" partite aspettano"} i 4 candidati` : "", va.length ? `${va.length === 1 ? "1 votazione aperta" : va.length+" votazioni aperte"}` : ""].filter(Boolean).join(", ")}</div>${btn("vai","Gestisci il voto","vespa",'data-p="voti"')}</div>` : ""}
  ${blocco("Da fare",L.length ? `<div class="righe">${L.join("")}</div>` : `<p class="nota bene">Tutto in ordine: niente in sospeso.</p>`)}
  ${pros.length ? blocco("Prossime partite",`<div class="righe">${pros.map(m => `<div class="rr corta"><span class="duo">${toppa(T(m.home_id))}${toppa(T(m.away_id))}</span><div><b>${esc(sfida(m))}</b><p>${quando(m.kickoff)}, ${esc(m.phase)}</p></div><div class="fine">${btn("live","Apri","mini",`data-id="${m.id}"`)}</div></div>`).join("")}</div>`) : ""}
  ${blocco("In numeri",`<div class="numeroni"><div><b>${D.teams.length}</b><span>squadre</span></div><div><b>${c(3)}</b><span>tesserati</span></div><div><b>${fin_.length}/${D.matches.length}</b><span>partite giocate</span></div><div><b>${euro(D.players.reduce((s,p) => s+(pv(p).paid ? Number(pv(p).paid_amount)||0 : 0),0))}</b><span>incassati</span></div></div>`)}`;
};

PAG.live = () => {
  const V = D.matches.filter(m => T(m.home_id) && T(m.away_id)); if(!V.length) return vuoto("Nessuna partita","Prima crea il calendario.")+vaiA("cal","Vai al calendario");
  const ord = {live:0,scheduled:1,finished:2}, L = [...V].sort((a,b) => ord[a.status]-ord[b.status] || (a.status === "finished" ? perInizio(b,a) : perInizio(a,b)));
  if(!V.some(m => m.id === S.mid)) S.mid = L[0].id; const m = M(S.mid), H = T(m.home_id), A = T(m.away_id), [h,a] = ris(m), E = D.events.filter(e => e.match_id === m.id).sort((x,y) => y.minute-x.minute || (y.created_at||"").localeCompare(x.created_at||""));
  const lato = (t,lib) => `<div class="lato-sq" style="${colori(t)}"><b>${esc(t.name)}</b>${lib ? `${btn("ev","Gol","gol",d_({tipo:"goal",t:t.id}))}<div class="due">${btn("ev",'<i class="cart"></i> Giallo',"",d_({tipo:"yellow",t:t.id}))}${btn("ev",'<i class="cart rosso"></i> Rosso',"",d_({tipo:"red",t:t.id}))}</div>${btn("ev","Autogol a favore","mini",d_({tipo:"own_goal",t:t.id}))}` : ""}</div>`;
  let c = "";
  if(m.status === "scheduled") c = `<p>${maiusc(quando(m.kickoff))}${m.venue ? `, ${esc(m.venue)}` : ""}. Quando avvii, il tempo parte da 0' e scorre da solo anche nell'app.</p>${btn("avvia","Avvia la partita","vespa largo")}`;
  if(m.status === "live") c = `<div class="riga-btn">${corre(m) ? btn("ferma","Intervallo: ferma il tempo","pieno") : btn("riparti","Fai ripartire il tempo","vespa")}${btn("corrmin","Correggi il minuto")}</div>${corre(m) ? "" : `<p class="nota attento">Il tempo è fermo al ${minuto(m)}'.</p>`}<div class="coppia">${lato(H,1)}${lato(A,1)}</div>`;
  if(m.status === "finished") c = !(m.nominees||[]).length ? `<h2>Scegli i 4 candidati al migliore in campo</h2>${candidati(m)}` : `<p class="nota">${m.vote_open ? "La votazione è aperta nell'app." : "Votazione chiusa."} ${vaiA("voti","Vai al voto")}</p>`;
  const ev = {goal:"Gol",own_goal:"Autogol",yellow:'<i class="cart"></i> Giallo',red:'<i class="cart rosso"></i> Rosso'};
  return `<div class="blocco">${inp("mid","Partita",{ridis:1,opz:L.map(x => [x.id,`${STATO[x.status]}: ${sfida(x)}, ${quando(x.kickoff)}`])})}${TL.campo(m,H,A,[h,a])}${c}</div>
  ${m.status !== "scheduled" ? blocco("Cronaca",E.length ? `<div class="righe">${E.map(e => `<div class="rr corta"><b class="cifre" style="min-width:36px">${e.minute}'</b><div><b>${ev[e.type]}, ${esc(T(e.team_id)?.name)}</b><p>${esc(e.player_id ? nn(P(e.player_id)) : "Giocatore non indicato")}${e.assist_id ? `, assist ${esc(nn(P(e.assist_id)))}` : ""}</p></div><div class="fine">${btn("evmod","Correggi","mini",`data-id="${e.id}"`)}</div></div>`).join("")}</div>` : `<p class="muto">Ancora nessun evento.</p>`) : ""}
  ${m.status === "live" ? blocco("",`${btn("fischio","Fischio finale","pieno largo")}`) : m.status === "finished" ? blocco("",btn("riapri","Riapri la partita per correggere")) : ""}`;
};
function finEvento(){
  const e = S.ev, m = M(e.m), t = T(e.t), autore = e.tipo === "own_goal" ? T(e.t === m.home_id ? m.away_id : m.home_id) : t, R = D.players.filter(p => p.team_id === autore.id && p.status === "approved");
  const tit = {goal:"Gol",own_goal:"Autogol a favore",yellow:"Giallo",red:"Rosso"}[e.tipo], griglia = (k,no) => `<div class="numgrid">${R.map(p => `<button type="button" data-a="evset" data-k="${k}" data-v="${p.id}" aria-pressed="${e[k] === p.id}" ${p.id === no ? "disabled" : ""}><b>${p.shirt_number}</b>${esc(p.last_name)}</button>`).join("")}</div>`;
  return `<h2>${tit}, ${esc(t.name)}</h2>${R.length ? `<h4>${e.tipo === "own_goal" ? `Chi l'ha fatto (${esc(autore.name)})` : e.tipo === "goal" ? "Chi ha segnato" : "Chi"}</h4>${griglia("chi")}` : `<p class="nota attento">${esc(autore.name)} non ha ancora giocatori tesserati: puoi registrare senza nome.</p>`}
    ${e.tipo === "goal" && e.chi ? `<h4>Assist, se c'è</h4>${griglia("assist",e.chi)}` : ""}${inp("evmin","Minuto",{t:"number",extra:'min="0" max="150" inputmode="numeric" style="max-width:120px"'})}
    <div class="riga-btn">${btn("evok",e.id ? "Salva" : e.chi ? "Registra" : "Registra senza nome","vespa")}${btn("chiudi","Annulla")}${e.id ? btn("evdel","Elimina","pericolo") : ""}</div>`;
}
function candidati(m){
  const k = "cand-"+m.id, s = S[k] ||= (m.nominees||[]).filter(i => P(i));
  return `${[m.home_id,m.away_id].map(id => { const R = D.players.filter(p => p.team_id === id && p.status === "approved"); return `<div><b>${esc(T(id).name)}</b>${R.length ? `<div class="numgrid" style="margin-top:7px">${R.map(p => `<button type="button" data-a="cand" data-m="${m.id}" data-v="${p.id}" aria-pressed="${s.includes(p.id)}" ${s.length >= 4 && !s.includes(p.id) ? "disabled" : ""}><b>${p.shirt_number}</b>${esc(p.last_name)}</button>`).join("")}</div>` : `<p class="muto">Nessun tesserato.</p>`}</div>`; }).join("")}
    <div>${btn("candok",s.length === 4 ? "Apri la votazione nell'app" : `Scelti ${s.length} su 4`,"vespa",`data-m="${m.id}"`,s.length !== 4)}</div>`;
}
PAG.voti = () => {
  const L = D.matches.filter(m => m.status === "finished"); if(!L.length) return vuoto("Nessuna partita finita","Dopo il fischio finale scegli qui i 4 candidati.");
  const f = m => !(m.nominees||[]).length ? 0 : m.vote_open ? 1 : 2;
  const una = m => { const V = D.votes.filter(v => v.match_id === m.id), tot = V.reduce((s,v) => s+v.votes,0), di = i => V.find(v => v.player_id === i)?.votes || 0, C = (m.nominees||[]).slice().sort((a,b) => di(b)-di(a)), [h,a] = ris(m);
    return `<div style="padding:14px 0;border-bottom:1px solid var(--riga);display:grid;gap:12px"><div class="rr" style="padding:0;border:0"><span class="duo">${toppa(T(m.home_id))}${toppa(T(m.away_id))}</span><div><b>${esc(sfida(m))}, ${h}–${a}</b><p>${quando(m.kickoff)}${f(m) ? `, ${tot === 1 ? "1 voto" : tot+" voti"}` : ""}</p></div><div class="fine">${f(m) === 1 ? btn("votochiudi","Chiudi e proclama","vespa mini",`data-id="${m.id}"`) : f(m) === 2 ? btn("votoapri","Riapri","mini",`data-id="${m.id}"`) : ""}</div></div>
    ${f(m) === 0 ? candidati(m) : C.map((i,n) => `<div class="${n ? "" : "primo"}">${n === 0 && f(m) === 2 && di(i) ? "<b>Vincitore: " : ""}${esc(nome(P(i)))}${n === 0 && f(m) === 2 && di(i) ? "</b>" : ""}, ${esc(T(P(i)?.team_id)?.name)}: ${di(i)}<div class="barra-v"><i style="width:${tot ? di(i)/tot*100 : 0}%"></i></div></div>`).join("")}
    ${f(m) === 1 ? `<details ${S["det-"+m.id] ? "open" : ""} data-det="det-${m.id}"><summary>Cambia i candidati</summary>${candidati(m)}</details>` : ""}</div>`; };
  return [["Da scegliere",0],["Votazioni aperte",1],["Concluse",2]].map(([t,i]) => { const x = L.filter(m => f(m) === i).sort((a,b) => perInizio(b,a)); return x.length ? blocco(`${t} (${x.length})`,`<div>${x.map(una).join("")}</div>`) : ""; }).join("");
};

/* ---- Tesseramenti ---- */
const fuoriLeva = p => { const n = pv(p).birth_date, a = anniLeva(T(p.team_id)?.leva); return n && a.length && !a.includes(Number(n.slice(0,4))) ? `Nato nel ${n.slice(0,4)}, ma la leva è ${T(p.team_id).leva}` : ""; };
PAG.tess = () => {
  const G = [0,1,2,3].map(i => D.players.filter(p => passo(p) === i)), inc = D.players.reduce((s,p) => s+(pv(p).paid ? Number(pv(p).paid_amount)||0 : 0),0), tab = val("tt","1");
  let c = "";
  if(tab === "1") c = G[1].length ? `<p class="muto" style="margin-bottom:12px">Controlla i dati, inseriscili sul portale CSI, poi conferma qui.</p><div class="righe">${G[1].map(p => { const x = pv(p), w = fuoriLeva(p); return `<div class="rr">${volto(p)}<div><b>${esc(nome(p))}</b><p>${esc(T(p.team_id)?.name)}, n. ${p.shirt_number}, ${esc(p.role.toLowerCase())}<br>${x.birth_date ? `Nato il ${giornoGmA(x.birth_date)}` : "Data di nascita mancante"}. ${x.consent ? "Consenso privacy dato." : '<b class="errore">Manca il consenso privacy.</b>'}</p>${w ? `<span class="errore">${esc(w)}</span>` : ""}${x.admin_note ? `<p>Nota inviata: ${esc(x.admin_note)}</p>` : ""}</div>
      <div class="fine"><input type="text" id="csi-${p.id}" data-s="csi-${p.id}" value="${esc(val("csi-"+p.id))}" placeholder="N. tessera" aria-label="Numero tessera CSI, facoltativo" style="width:128px;min-height:38px">${btn("csiok","Inserito su CSI","vespa mini",`data-id="${p.id}"`)}${btn("gioc","Altro","mini",`data-id="${p.id}"`)}</div></div>`; }).join("")}</div>` : `<p class="nota bene">Nessuna domanda da verificare.</p>`;
  if(tab === "2"){ const per = D.teams.map(t => [t,G[2].filter(p => p.team_id === t.id)]).filter(x => x[1].length);
    c = per.length ? `<div class="modulo">${inp("pm","Metodo",{opz:METODI,v:METODI[0]})}${inp("pd","Data del pagamento",{t:"date",v:oggi()})}${inp("pi","Importo a giocatore (€)",{t:"number",v:D.quota,extra:'min="0" step="0.5"',ridis:1})}</div>${per.map(([t,L]) => { const s = S["pag-"+t.id] ||= [], tutti = s.length === L.length;
      return `<div style="padding:16px 0;border-bottom:1px solid var(--riga);display:grid;gap:10px"><div class="riga-btn" style="justify-content:space-between"><b class="riga-btn">${toppa(t,32)}${esc(t.name)}</b><button class="link" data-a="pagtutti" data-t="${t.id}">${tutti ? "Togli tutti" : "Scegli tutti"}</button></div><div class="numgrid">${L.map(p => `<button data-a="pagsel" data-t="${t.id}" data-v="${p.id}" aria-pressed="${s.includes(p.id)}"><b>${p.shirt_number}</b>${esc(p.last_name)}</button>`).join("")}</div><div>${btn("pagok",s.length ? `Segna ${s.length === 1 ? "1 pagato" : s.length+" pagati"}, ${euro(s.length*Number(val("pi",D.quota)))}` : "Scegli chi ha pagato","vespa mini",`data-t="${t.id}"`,!s.length)}</div></div>`; }).join("")}` : `<p class="nota bene">Nessuna quota in sospeso.</p>`; }
  if(tab === "3") c = `<div class="tab-scorri"><table><thead><tr><th>Squadra</th><th>Domande</th><th>Da verificare</th><th>Da pagare</th><th>Tesserati</th><th>Incassato</th><th>Da incassare</th></tr></thead><tbody>${D.teams.map(t => { const L = D.players.filter(p => p.team_id === t.id && passo(p)), n = i => L.filter(p => passo(p) === i).length, pag_ = L.filter(p => pv(p).paid); return `<tr><td>${toppa(t,30)}<b>${esc(t.name)}</b></td><td>${L.length}</td><td>${n(1)}</td><td>${n(2)}</td><td>${n(3)}</td><td>${euro(pag_.reduce((s,p) => s+(Number(pv(p).paid_amount)||0),0))}</td><td>${euro((L.length-pag_.length)*D.quota)}</td></tr>`; }).join("")}</tbody></table></div>`;
  if(tab === "4"){ const L = filtrati(); c = `<div class="modulo">${inp("fc","Cerca",{t:"search",extra:'data-live="1" placeholder="Nome o cognome"'})}${inp("ft","Squadra",{ridis:1,opz:[["","Tutte"],...D.teams.map(t => [t.id,t.name])]})}${inp("fp","Stato",{ridis:1,opz:[["","Tutti"],...[1,2,3,0].map(i => [i,PASSO[i]])]})}</div><div class="riga-btn" style="margin:14px 0">${btn("tx","Scarica Excel","mini","",!L.length)}${btn("tc","Scarica CSV","mini","",!L.length)}<span class="muto">${L.length} giocatori. Toccane uno per correggerlo.</span></div>
    ${L.length ? `<div class="tab-scorri"><table><thead><tr><th>Giocatore</th><th>Squadra</th><th>N.</th><th>Nascita</th><th>Tessera CSI</th><th>Quota</th><th>Stato</th></tr></thead><tbody>${L.map(p => `<tr data-a="gioc" data-id="${p.id}"><td><button class="link" style="color:inherit" data-a="gioc" data-id="${p.id}">${esc(p.last_name)} ${esc(p.first_name)}</button></td><td>${esc(T(p.team_id)?.name)}</td><td>${p.shirt_number}</td><td>${pv(p).birth_date ? giornoGmA(pv(p).birth_date) : ""}</td><td>${esc(pv(p).csi_number || (pv(p).csi_ok ? "inserito" : ""))}</td><td>${pv(p).paid ? euro(pv(p).paid_amount) : ""}</td><td>${PASSO[passo(p)]}</td></tr>`).join("")}</tbody></table></div>` : vuoto("Nessun giocatore con questi filtri")}`; }
  return `<div class="blocco"><div class="numeroni"><div><b>${G[1].length}</b><span>da verificare</span></div><div><b>${G[2].length}</b><span>da pagare</span></div><div><b>${G[3].length}</b><span>tesserati</span></div><div><b>${euro(inc)}</b><span>incassati</span></div><div><b>${euro(D.quota)}</b><span>quota, <button class="link" data-a="quota">cambia</button></span></div></div></div>
  <div class="blocco">${linguette("tt",[["1",`Da verificare (${G[1].length})`],["2",`Da pagare (${G[2].length})`],["3","Per squadra"],["4",`Tutti (${D.players.length})`]],"1")}${c}</div>`;
};
const filtrati = () => { const c = val("fc").trim().toLowerCase(), t = val("ft"), s = val("fp"); return D.players.filter(p => (!c || nome(p).toLowerCase().includes(c) || `${p.last_name} ${p.first_name}`.toLowerCase().includes(c)) && (!t || p.team_id === t) && (s === "" || passo(p) === Number(s))).sort((a,b) => ordineSquadre(T(a.team_id),T(b.team_id)) || a.shirt_number-b.shirt_number); };
const righeTess = () => filtrati().map(p => { const x = pv(p); return {"Squadra":T(p.team_id)?.name,"N.":p.shirt_number,"Cognome":p.last_name,"Nome":p.first_name,"Ruolo":p.role,"Nascita":x.birth_date ? giornoGmA(x.birth_date) : "","Inserito CSI":!!x.csi_ok,"Tessera CSI":x.csi_number||"","Pagato":!!x.paid,"Importo":Number(x.paid_amount)||0,"Metodo":x.paid_method||"","Data pagamento":x.paid_at ? giornoGmA(x.paid_at) : "","Stato":PASSO[passo(p)]}; });
const finGioc = id => () => { const p = P(id); if(!p) return ""; const x = pv(p), n = passo(p), d = `data-id="${id}"`; return `<div class="riga-btn">${volto(p,64)}<div><h2>${esc(nome(p))}</h2><p>${esc(T(p.team_id)?.name)}, ${PASSO[n].toLowerCase()}</p></div></div>
  <div class="modulo">${inp("g-first_name","Nome",{v:p.first_name})}${inp("g-last_name","Cognome",{v:p.last_name})}${inp("g-birth_date","Data di nascita",{t:"date",v:x.birth_date})}${inp("g-shirt_number","Numero di maglia",{t:"number",v:p.shirt_number,extra:'min="0" max="99"'})}${inp("g-role","Ruolo",{opz:RUOLI,v:p.role})}${inp("g-csi_number","Tessera CSI",{v:x.csi_number})}</div>${inp("g-admin_note","Nota per il capitano",{t:"area",righe:2,v:x.admin_note,aiuto:"La legge nell'area capitani."})}
  <div class="riga-btn">${btn("gsalva","Salva","vespa",d)}${btn("chiudi","Chiudi")}</div><div class="riga-btn">${n === 1 ? btn("respingi","Respingi la domanda","pericolo mini",d) : ""}${n === 0 ? btn("rimetti","Rimetti in verifica","mini",d) : ""}${x.paid ? btn("nopag","Annulla il pagamento","mini",d) : ""}${x.csi_ok ? btn("nocsi","Annulla l'inserimento CSI","mini",d) : ""}${btn("gdel","Elimina il giocatore","pericolo mini",d)}</div>`; };

/* ---- Squadre ---- */
PAG.squadre = () => `<div class="blocco"><div class="riga-btn">${btn("sqnuova","Nuova squadra","vespa")}<label class="btn" for="fleve">Crea dal file delle leve</label><input class="sr" type="file" id="fleve" accept=".csv,.txt,.xlsx"></div></div>
  ${blocco(`Squadre (${D.teams.length})`,D.teams.length ? `<div class="righe">${D.teams.map(t => { const n = D.players.filter(p => p.team_id === t.id).length, d = `data-id="${t.id}"`; return `<div class="rr">${toppa(t,52)}<div><b>${esc(t.name)}</b><p>${[t.leva && t.name !== "Leva "+t.leva ? "leva "+esc(t.leva) : "", t.group_name && !D.unico ? "girone "+esc(t.group_name) : "", n === 1 ? "1 giocatore" : n+" giocatori"].filter(Boolean).join(", ")}</p>${D.codes[t.id] ? `<span class="codice">${esc(D.codes[t.id])}</span>` : `<span class="errore">Senza codice</span>`}</div><div class="fine">${D.codes[t.id] ? btn("sqmsg","Manda il codice","mini pieno",d) : btn("codnuovo","Genera il codice","mini vespa",d)}${btn("sqmod","Modifica","mini",d)}</div></div>`; }).join("")}</div>` : vuoto("Ancora nessuna squadra","Creane una, oppure carica il file con una leva per riga."))}`;
const finMsg = id => () => { const t = T(id); return t && `<h2>Codice per ${esc(t.name)}</h2><pre class="msg">${esc(msgCap(t))}</pre><div class="riga-btn"><a class="btn vespa" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msgCap(t))}">Apri in WhatsApp</a>${btn("copia","Copia il messaggio","",`data-id="${id}"`)}${btn("chiudi","Chiudi")}</div>`; };
const finSq = id => () => { const t = id ? T(id) : {}; if(!t) return ""; const c = {name:val("s-name",t.name),leva:val("s-leva",t.leva),color:val("s-color",t.color || "#8ec3dd"),color2:val("s-color2",t.color2 || t.color || "#15130e")}, logo = "s-logo" in S ? S["s-logo"] : t.has_logo ? stemmi.get(t.id) : "";
  return `<div class="riga-btn">${TL.toppa(c,84,logo)}<h2>${id ? "Modifica "+esc(t.name) : "Nuova squadra"}</h2></div><div class="modulo">${inp("s-name","Nome",{v:t.name,extra:'maxlength="60" placeholder="Leva 1998" data-live="1"'})}${inp("s-leva","Anno o anni di nascita",{v:t.leva,extra:'placeholder="1998 oppure 1996-97" data-live="1"'})}${inp("s-color","Primo colore",{t:"color",v:c.color,ridis:1})}${inp("s-color2","Secondo colore",{t:"color",v:c.color2,ridis:1})}<div class="voce tutta"><label for="flogo">Stemma, se c'è</label><input type="file" id="flogo" accept="image/*">${logo ? `<div><button class="link" data-a="nologo">Togli lo stemma</button></div>` : ""}</div></div>
  <div class="riga-btn">${btn("sqsalva",id ? "Salva" : "Crea la squadra","vespa",`data-id="${id || ""}"`,!c.name.trim())}${btn("chiudi","Annulla")}</div>${id ? `<div class="riga-btn">${btn("codnuovo","Genera un nuovo codice","mini",`data-id="${id}"`)}${btn("sqdel","Elimina la squadra","pericolo mini",`data-id="${id}"`)}</div>` : ""}`; };

/* ---- Formula e gironi ---- */
PAG.gironi = () => {
  if(D.teams.length < 2) return vuoto("Servono almeno due squadre")+vaiA("squadre","Crea le squadre");
  const f = val("ff",D.info.format || "gironi"), qn = val("fq",D.info.qualified ?? 2), camb = f !== (D.info.format || "gironi") || Number(qn) !== Number(D.info.qualified ?? 2);
  const form = blocco("Formula della prima fase",`<div class="segni">${[["gironi","Gironi"],["unico","Girone unico"]].map(([k,l]) => `<button data-a="set" data-k="ff" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join("")}</div>`,`<p>${f === "gironi" ? "Ogni girone ha la sua classifica e il calendario, tutti contro tutti, si genera da solo." : "Una sola classifica stile Champions: ogni squadra gioca solo le partite che estraete voi."}</p>`,`<div style="max-width:340px">${inp("fq",`Quante passano alla fase finale${f === "gironi" ? ", per girone" : ""}`,{t:"number",v:D.info.qualified ?? 2,ridis:1,extra:'min="0" max="64"',aiuto:"Nell'app sono evidenziate in giallo. Con 0 non si evidenzia nessuna."})}</div>`,btn("fsalva","Salva la formula","vespa","",!camb));
  if(D.unico) return form+blocco("",`<p class="nota">Girone unico attivo con ${D.teams.length} squadre.</p>${btn("vai","Carica le partite","",'data-p="cal"')}`);
  const usati = [...new Set(D.teams.map(t => t.group_name).filter(Boolean))].sort(), n = Number(val("gn",Math.max(2,usati.length ? usati[usati.length-1].charCodeAt(0)-64 : 2))), lett = Array.from({length:n},(_,i) => String.fromCharCode(65+i)), G = S.gir ||= Object.fromEntries(D.teams.map(t => [t.id,t.group_name || ""])), mod = D.teams.some(t => (G[t.id]||"") !== (t.group_name||""));
  return form+blocco("Gironi",`<div class="riga-btn"><span>Quanti gironi</span><div class="segni">${[1,2,3,4,5,6,7,8].map(i => `<button data-a="set" data-k="gn" data-v="${i}" aria-pressed="${n === i}">${i}</button>`).join("")}</div>${btn("sorteggia","Sorteggia","mini")}</div>`,
    `<div class="righe">${D.teams.map(t => `<div class="rr ${n < 5 ? "corta" : ""}">${toppa(t)}<b>${esc(t.name)}</b><div class="fine"><div class="segni" role="group" aria-label="Girone di ${esc(t.name)}">${lett.map(l => `<button data-a="gset" data-t="${t.id}" data-v="${l}" aria-pressed="${G[t.id] === l}">${l}</button>`).join("")}</div></div></div>`).join("")}</div>`,
    `<div class="riga-btn">${btn("gsave","Salva i gironi","vespa","",!mod)}${mod ? btn("gannulla","Annulla le modifiche") : ""}</div>`,
    `<div class="lista-g">${lett.map(l => { const x = D.teams.filter(t => G[t.id] === l); return `<div><h3>Girone ${l}</h3><ul>${x.map(t => `<li>${toppa(t,28)}${esc(t.name)}</li>`).join("") || '<li class="muto">Vuoto</li>'}</ul></div>`; }).join("")}</div>`);
};

/* ---- Giornate ---- */
const standard = () => { const s = val("ji","2027-05-24"), w = Number(val("js",3)), gg = S.jg ||= [0,2,4], n = Number(val("jp",7)), lun = piuGiorni(s,-numGiorno(s)), o = []; for(let i = 0; i < w; i++) [...gg].sort().forEach(g => { const d = piuGiorni(lun,7*i+g); if(d >= s) o.push(d); }); return o.map((day,i) => ({day,phase:i < n ? F1 : F2})); };
PAG.giornate = () => {
  const O = S.ore ||= [...D.info.slots], G = S.gio ||= D.days.map(d => ({...d})), modO = O.join() !== D.info.slots.join(), modG = JSON.stringify(G.map(g => [g.day,g.phase])) !== JSON.stringify(D.days.map(g => [g.day,g.phase])), st = standard(), n1 = D.days.filter(d => d.phase === F1).length;
  return blocco("Orari delle partite",`<p class="muto">Gli stessi per ogni giornata.</p>`,`<div class="riga-btn">${O.map((o,i) => `<span class="riga-btn" style="gap:4px"><input type="time" id="ora-${i}" data-ora="${i}" value="${o}" aria-label="Orario ${i+1}" style="width:118px"><button class="link" data-a="oradel" data-i="${i}" aria-label="Togli le ${o}">Togli</button></span>`).join("")}${O.length < 8 ? btn("oraadd","Aggiungi un orario","mini") : ""}</div>`,btn("orasalva","Salva gli orari","vespa","",!modO))
  +blocco("Giornate",G.length ? `<div class="righe">${G.map((g,i) => `<div class="rr senza"><b>${esc(maiusc(dataIt(g.day,{weekday:"long",day:"numeric",month:"long",year:"numeric"})))}</b><div class="fine"><div class="segni">${[F1,F2].map(f => `<button data-a="gfase" data-i="${i}" data-v="${f}" aria-pressed="${g.phase === f}">${f}</button>`).join("")}</div><button class="link" data-a="gdelg" data-i="${i}">Togli</button></div></div>`).join("")}</div>` : `<p class="muto">Nessuna giornata: usa la struttura qui sotto.</p>`,
    `<div class="riga-btn" style="align-items:end"><div style="width:190px">${inp("gnew","Aggiungi un giorno",{t:"date",ridis:1})}</div>${btn("gadd","Aggiungi")}</div>`,`<div class="riga-btn">${btn("giosalva","Salva le giornate","vespa","",!modG)}${modG ? btn("gioannulla","Annulla le modifiche") : ""}</div>`,D.days.length ? `<p class="nota">${F1}: ${n1} giornate per ${D.info.slots.length} orari, cioè posto per <b>${n1*D.info.slots.length} partite</b>. ${F2}: ${D.days.length-n1} giornate.</p>` : "")
  +blocco("Crea la struttura in un colpo",`<div class="modulo">${inp("ji","Primo giorno",{t:"date",v:"2027-05-24",ridis:1})}${inp("js","Settimane",{t:"number",v:3,ridis:1,extra:'min="1" max="10"'})}${inp("jp","Giornate di prima fase",{t:"number",v:7,ridis:1,extra:'min="0" max="60"'})}<div class="voce tutta"><span class="et">Giorni di gioco</span><div class="segni" style="justify-self:start">${GIORNI.map((g,i) => `<button data-a="jgiorno" data-v="${i}" aria-pressed="${S.jg.includes(i)}">${maiusc(g.slice(0,3))}</button>`).join("")}</div></div></div>`,`<p>${st.length ? st.map(g => `${giornoBreve(g.day)}${g.phase === F2 ? " (finale)" : ""}`).join(", ") : "Scegli almeno un giorno."}</p>`,btn("jusa",`Usa queste ${st.length} giornate`,"","",!st.length));
};

/* ---- Indisponibilità ---- */
const statoG = (t,g) => D.no.has(CAL.ch(t,g,"*")) ? "*" : D.info.slots.filter(f => D.no.has(CAL.ch(t,g,f)));
const elencoInd = () => D.teams.flatMap(t => { const b = {"Leva":t.leva||"","Squadra":t.name}, r = D.days.flatMap(({day:g}) => { const s = statoG(t.id,g), G = `${GIORNI[numGiorno(g)]} ${giornoGmA(g)}`; return s === "*" ? [{...b,"Giornata":G,"Orario":"Tutto il giorno"}] : s.map(f => ({...b,"Giornata":G,"Orario":f})); }); return r.length ? r : [{...b,"Giornata":"—","Orario":"Nessuna indisponibilità"}]; });
PAG.indisp = () => {
  const ap = D.info.unavail_open, n = new Set(D.unav.map(u => u.team_id)).size, F_ = S.imp;
  const top = blocco("Raccolta dai capitani",`<p class="nota ${ap ? "bene" : ""}">${ap ? "<b>Aperta.</b> I capitani possono segnare i giorni in cui non possono giocare." : "<b>Chiusa.</b> I capitani vedono quello che hanno segnato ma non possono cambiarlo."}</p>`,inp("inota","Messaggio per i capitani",{v:D.info.unavail_note,extra:'placeholder="Inserite le indisponibilità entro domenica 16 maggio"'}),`<div class="riga-btn">${btn("inotas","Salva il messaggio")}${btn("iapri",ap ? "Chiudi la raccolta" : "Riapri la raccolta",ap ? "pieno" : "")}</div>`);
  if(!D.days.length || !D.teams.length) return top+blocco("",vuoto(D.days.length ? "Nessuna squadra" : "Prima imposta le giornate"),vaiA(D.days.length ? "squadre" : "giornate","Vai"));
  return top+blocco("Chi non può, e quando",`<p class="muto">${n} squadre su ${D.teams.length} hanno almeno un vincolo. Tocca una casella per cambiarla.</p>`,`<div class="tab-scorri" style="border:0"><table class="grig"><thead><tr><th>Squadra</th>${D.days.map(d => `<th>${GIORNI[numGiorno(d.day)].slice(0,3)}<br>${d.day.slice(8)}/${d.day.slice(5,7)}</th>`).join("")}</tr></thead><tbody>${D.teams.map(t => `<tr><th scope="row">${esc(t.name)}</th>${D.days.map(({day:g}) => { const s = statoG(t.id,g), x = s === "*"; return `<td class="${x ? "tutto" : s.length ? "ore" : ""}"><button data-a="icella" data-t="${t.id}" data-g="${g}" aria-label="${esc(t.name)}, ${giornoBreve(g)}: ${x ? "non può" : s.length ? "non può alle "+s.join(", ") : "disponibile"}">${x ? "No" : s.join("<br>")}</button></td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`)
  +blocco("Scarica e carica",`<div class="riga-btn">${btn("ix","Scarica Excel")}${btn("ic","Scarica CSV")}<label class="btn" for="find">Carica un file</label><input class="sr" type="file" id="find" accept=".csv,.txt,.xlsx"></div>`,`<p class="muto">Puoi modificare in Excel il file scaricato e ricaricarlo, oppure usare una riga per leva: <code>1998,24/05/2027;26/05/2027 20:30</code></p>`,
    F_ ? `${F_.ign.length ? `<p class="nota attento">Leve senza squadra: ${esc(F_.ign.join(", "))}</p>` : ""}${F_.err.length ? `<div class="nota male"><b>Correggi queste righe e ricarica il file:</b><br>${F_.err.map(esc).join("<br>")}</div>` : ""}${Object.keys(F_.ok).length ? `<div class="righe">${Object.entries(F_.ok).map(([id,v]) => `<div class="rr">${toppa(T(id),30)}<div><b>${esc(T(id)?.name)}</b><p>${v.map(([g,f]) => giornoBreve(g)+(f === "*" ? " tutto il giorno" : " alle "+f)).join(", ") || "nessun vincolo"}</p></div></div>`).join("")}</div><div class="riga-btn">${btn("iapplica","Applica i vincoli del file","vespa","",F_.err.length)}${btn("iscarta","Lascia perdere")}</div>` : F_.err.length ? "" : `<p class="nota attento">Nel file non ho trovato vincoli per le squadre del torneo.</p>`}` : "");
};
const finCella = (t,g) => () => { const s = S.cel; return `<h2>${esc(T(t).name)}</h2><p>${maiusc(dataIt(g))}</p><div class="segni" style="justify-self:start">${[["ok","Può giocare"],["*","Non può"],["ore","Solo certi orari no"]].map(([k,l]) => `<button data-a="celm" data-v="${k}" aria-pressed="${s.m === k}">${l}</button>`).join("")}</div>${s.m === "ore" ? `<div class="numgrid">${D.info.slots.map(f => `<button data-a="celo" data-v="${f}" aria-pressed="${s.o.includes(f)}">non alle<b>${f}</b></button>`).join("")}</div>` : ""}<div class="riga-btn">${btn("celok","Salva","vespa",d_({t,g}))}${btn("chiudi","Annulla")}</div>`; };

/* ---- Calendario ---- */
PAG.cal = () => {
  if(D.teams.length < 2) return calFile();           // il file può creare anche le squadre
  const tab = val("ct",D.matches.length ? "l" : "f"); let c = "";
  if(tab === "l"){ const G = {}; D.matches.forEach(m => (G[m.kickoff ? giornoDi(m.kickoff) : "zz"] ||= []).push(m)); const fase = Object.fromEntries(D.days.map(d => [d.day,d.phase]));
    c = Object.keys(G).sort().map(g => blocco(g === "zz" ? "Data da definire" : `${maiusc(dataIt(g))}${fase[g] === F2 ? ", fase finale" : ""}`,`<div class="righe" style="border:0">${G[g].map(m => { const w = m.status === "scheduled" && m.kickoff ? conflitti(m.home_id,m.away_id,giornoDi(m.kickoff),oraDi(m.kickoff),m.id) : [], [h,a] = ris(m); return `<button class="rr corta" data-a="pmod" data-id="${m.id}"><span class="duo">${toppa(T(m.home_id))}${toppa(T(m.away_id))}</span><div><b>${oraDi(m.kickoff)} ${esc(sfida(m))}${m.status !== "scheduled" ? `, ${h}–${a}` : ""}</b><p>${esc(m.phase)}${m.venue ? ", "+esc(m.venue) : ""}</p>${w.map(x => `<span class="errore piccolo">${esc(x)}</span>`).join("<br>")}</div><span class="muto piccolo">${STATO[m.status]}</span></button>`; }).join("")}</div>`)).join("") || vuoto("Nessuna partita","Caricale da un file o falle generare."); }
  if(tab === "l" && D.matches.some(m => diGirone(m) && m.kickoff)) c = `<div class="riga-btn" style="margin-bottom:22px">${btn("calcsv","Scarica le partite in CSV","mini")}<span class="muto">Lo correggi e lo ricarichi da «Carica da file».</span></div>`+c;
  if(tab === "f") c = calFile();
  if(tab === "g") c = D.unico ? `<p class="nota">Con il girone unico le partite le decidete voi: caricale da file. Per generarle in automatico scegli prima la formula a gironi. ${vaiA("gironi","Formula e gironi")}</p>` : calGironi();
  if(tab === "a") c = formPartita(null);
  return linguette("ct",[["l",`Partite (${D.matches.length})`],["f","Carica da file"],["g","Genera da solo"],["a","Aggiungi una partita"]],tab)+c;
};
const manca = (t,p) => `<p class="nota attento">${t} ${vaiA(p,"Vai")}</p>`, avvisoAperta = () => D.info.unavail_open ? `<p class="nota attento">La raccolta delle indisponibilità è ancora aperta: conviene chiuderla prima. ${vaiA("indisp","Vai")}</p>` : "";
const tabPiano = L => `<div class="tab-scorri"><table><thead><tr><th>Giorno</th><th>Ora</th><th>Partita</th><th>Fase</th></tr></thead><tbody>${L.map(p => `<tr><td>${giornoBreve(p.giorno)}</td><td>${p.fascia}</td><td>${esc(nomeSq(p.h))} contro ${esc(nomeSq(p.a))}</td><td>${p.g && p.g !== "U" ? "Girone "+esc(p.g) : p.fissa ? (p.turno ? "Giornata "+p.turno : "data scelta da voi") : "data automatica"}</td></tr>`).join("")}</tbody></table></div>`;
function calGironi(){
  const G = {}; D.teams.forEach(t => t.group_name && (G[t.group_name] ||= []).push(t.id)); const gg = giorniF1(), k = Object.keys(G).sort(), ar = !!val("cr",false), n = k.reduce((s,g) => s+G[g].length*(G[g].length-1)/2*(ar ? 2 : 1),0), posti = gg.length*D.info.slots.length, x = S.prop;
  const no = (k.length ? "" : manca("Prima componi i gironi.","gironi"))+(gg.length ? "" : manca("Prima imposta le giornate della prima fase.","giornate")); if(no) return no;
  return `<div class="blocco" style="display:grid;gap:14px"><p>${k.map(g => `Girone ${g}: ${G[g].length} squadre`).join(", ")}. In tutto <b>${n} partite</b> per <b>${posti} posti</b> (${gg.length} giornate, ${D.info.slots.length} orari). ${D.unav.length ? `Indisponibilità da rispettare: ${D.unav.length}.` : ""}</p>
    ${n > posti ? `<p class="nota male"><b>Non ci stanno tutte:</b> mancano ${n-posti} posti. Fai più gironi, aggiungi giornate o orari, oppure passa al girone unico con le partite estratte.</p>` : ""}${avvisoAperta()}${spunta("cr","Andata e ritorno")}<div style="max-width:340px">${inp("cc","Campo",{extra:'placeholder="Campo comunale"'})}</div>${spunta("cs","Sostituisci le partite di girone non ancora giocate",true)}<div>${btn("calcola","Calcola il calendario","vespa")}</div></div>
    ${x ? blocco("Proposta",x.fuori.length ? `<div class="nota male"><b>${x.fuori.length} partite non trovano posto:</b><br>${x.fuori.map(m => `${esc(T(m.h).name)} contro ${esc(T(m.a).name)}`).join("<br>")}</div>` : `<p class="nota bene">Tutte le ${x.piano.length} partite hanno un posto, nel rispetto delle indisponibilità. Nessuna squadra gioca due volte lo stesso giorno.</p>`,tabPiano(x.piano),btn("crea",`Crea queste ${x.piano.length} partite`,"vespa","",!x.piano.length)) : ""}`;
}
const NUOVA = "nuova:", nomeSq = id => T(id)?.name || "Leva "+id.slice(NUOVA.length);
function calFile(){
  const x = S.propU, el = L => L.join(", ");
  return `<div class="blocco" style="display:grid;gap:14px"><p>Carica il file con le partite della prima fase. Le colonne sono queste:</p><pre class="msg">Giornata;Data;Ora;Partita;Squadra A;Squadra B\n1;24/05/2027;19:30;1;1985;2007\n1;24/05/2027;20:30;2;1998;2006</pre><p class="muto">Se squadre, giornate o orari non ci sono ancora, li crea il gestionale. Prima di salvare vedi l'anteprima.</p>
    <div class="riga-btn"><label class="btn vespa" for="fest">Scegli il file CSV o Excel</label><input class="sr" type="file" id="fest" accept=".csv,.txt,.xlsx"></div>
    <details ${S["det-testo"] || S.etxt ? "open" : ""} data-det="det-testo"><summary>Oppure incolla o correggi il testo</summary>${inp("etxt","Partite",{t:"area",righe:10,extra:'data-live="1" spellcheck="false"',aiuto:"Va bene anche una partita per riga, come «1998 - 2000»: senza data trova posto da sola."})}<div>${btn("estcalc","Controlla le partite","","",!val("etxt").trim())}</div></details>
    <div style="max-width:340px">${inp("cc","Campo",{extra:'placeholder="Campo comunale"'})}</div>${spunta("cs","Sostituisci le partite di prima fase non ancora giocate",true)}</div>
    <div id="proposta" style="scroll-margin-top:70px">${!x ? "" : x.err.length ? `<div class="nota male blocco"><b>Correggi queste righe e riprova:</b><br>${x.err.map(esc).join("<br>")}</div>` : blocco("Anteprima",
      `<p class="nota ${x.fuori.length ? "attento" : "bene"}"><b>${x.piano.length} partite</b> in ${new Set(x.piano.map(p => p.giorno)).size} giornate. ${esc(x.conta)}</p>`,
      x.sq.length || x.gg.length || x.ore.length || !D.unico ? `<div class="nota"><b>Insieme alle partite:</b><ul style="margin:6px 0 0;padding-left:20px">${x.sq.length ? `<li>crea ${x.sq.length === 1 ? "la squadra" : `${x.sq.length} squadre`}: ${esc(el(x.sq.map(l => "Leva "+l)))}</li>` : ""}${x.gg.length ? `<li>aggiunge alla prima fase: ${el(x.gg.map(giornoBreve))}</li>` : ""}${x.ore.length ? `<li>aggiunge gli orari: ${el(x.ore)}</li>` : ""}${D.unico ? "" : "<li>imposta la formula <b>girone unico</b>, con una sola classifica</li>"}</ul></div>` : "",
      x.avvisi.map(a => `<p class="nota attento">${esc(a)}</p>`).join(""), x.fuori.length ? `<div class="nota male"><b>${x.fuori.length} partite non trovano posto:</b><br>${x.fuori.map(m => `${esc(nomeSq(m.h))} contro ${esc(nomeSq(m.a))}`).join("<br>")}</div>` : "",
      tabPiano(x.piano), btn("creaU",x.piano.length === 1 ? "Salva questa partita" : `Salva queste ${x.piano.length} partite`,"vespa","",!x.piano.length))}</div>`;
}
function formPartita(m){
  const pre = m ? "e-" : "n-", g0 = m?.kickoff ? giornoDi(m.kickoff) : D.days.find(d => d.phase === F2)?.day || D.days[0]?.day || oggi(), o0 = m?.kickoff ? oraDi(m.kickoff) : D.info.slots[0], gg = [...new Set([...D.days.map(d => d.day),g0])].sort(), oo = [...new Set([...D.info.slots,o0])].sort(), fg = D.unico ? [UNICO] : [...new Set(D.teams.map(t => t.group_name).filter(Boolean))].sort().map(x => "Girone "+x);
  const sq = D.teams.map(t => [t.id,t.name]), h = m?.home_id || val(pre+"h",D.teams[0].id), a = m?.away_id || val(pre+"a",D.teams[1].id), g = val(pre+"g",g0), o = val(pre+"o",o0), w = h === a ? ["Scegli due squadre diverse"] : conflitti(h,a,g,o,m?.id);
  return `${m ? "" : `<p class="muto" style="margin-bottom:14px">Per la fase finale e i recuperi. Contano in classifica solo le fasi che iniziano con «Girone».</p>`}<div class="modulo">${m ? "" : inp("n-h","Squadra di casa",{opz:sq,v:h,ridis:1})+inp("n-a","Squadra ospite",{opz:sq,v:a,ridis:1})}<div class="voce"><label for="${pre}f">Fase</label><input type="text" id="${pre}f" data-s="${pre}f" list="fasi" value="${esc(val(pre+"f",m?.phase || "Semifinale"))}"><datalist id="fasi">${["Quarti di finale","Semifinale","Finale 3° e 4° posto","Finale",...fg].map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>${inp(pre+"g","Giornata",{opz:gg.map(x => [x,`${giornoBreve(x)}${D.days.find(d => d.day === x)?.phase === F2 ? ", fase finale" : ""}`]),v:g0,ridis:1})}${inp(pre+"o","Orario",{opz:oo,v:o0,ridis:1})}${inp(pre+"r","Turno",{t:"number",v:m?.round || 1,extra:'min="1" max="50"'})}${inp(pre+"v","Campo",{v:m?.venue,extra:'placeholder="Campo comunale"'})}</div>
  ${w.length ? `<div class="nota attento" style="margin-top:14px">${w.map(esc).join("<br>")}</div>` : ""}<div class="riga-btn" style="margin-top:14px">${btn(m ? "psalva" : "padd",m ? "Salva" : "Aggiungi la partita","vespa",m ? `data-id="${m.id}"` : "",h === a)}${m ? btn("chiudi","Chiudi")+btn("pdel","Elimina la partita","pericolo",`data-id="${m.id}"`) : ""}</div>`;
}
const finPart = id => () => { const m = M(id); return m && `<h2>${esc(sfida(m))}</h2>${formPartita(m)}`; };

/* ---- Avviso, impostazioni ---- */
PAG.avviso = () => { const a = D.info.announcement, t = val("av",a); return `<div class="blocco" style="display:grid;gap:14px;max-width:640px"><p class="nota">${a ? `<b>Adesso nell'app:</b> ${esc(a)}` : "Al momento non c'è nessun avviso."}</p>${inp("av","Testo",{t:"area",v:a,righe:3,extra:'maxlength="300" data-live="1"',aiuto:`${t.length} caratteri su 300`})}<div><span class="muto">Esempi: </span>${["Stasera si inizia 30 minuti più tardi.","Cambio campo: si gioca al campo comunale.","Premiazione dopo la finale: vi aspettiamo tutti."].map(x => `<button class="link" data-a="set" data-k="av" data-v="${esc(x)}" style="margin-right:14px">${x}</button>`).join("")}</div><div class="riga-btn">${btn("avpub","Pubblica l'avviso","vespa","",!t.trim() || t === a)}${btn("avdel","Togli l'avviso","","",!a)}</div></div>`; };
const AZZ = {risultati:["Solo i risultati","Le partite tornano in programma. Spariscono gol, cartellini, minuti e voti."],partite:["Partite e risultati","Si cancella il calendario. Restano squadre, giocatori, tesseramenti, giornate e indisponibilità."],tutto:["Tutto il torneo","Si cancellano squadre, codici, giocatori, tesseramenti, pagamenti, partite, giornate e indisponibilità. Restano quota, orari e accessi."]};
PAG.imp = () => { const z = val("az","risultati"); return blocco("Link dell'app",`<p><code>${esc(linkApp())}</code></p>`,`<div class="riga-btn">${btn("copialink","Copia il link","mini")}<a class="btn mini" style="text-decoration:none;color:inherit" href="./${TL.demo() ? "?demo" : ""}" target="_blank" rel="noopener">Apri l'app</a></div>`)
  +blocco("La tua password",`<p class="muto">Sei entrato come ${esc(email)}.</p>`,`<form id="fpw" class="modulo" style="max-width:720px"><input type="email" class="sr" autocomplete="username" value="${esc(email)}" tabindex="-1" aria-hidden="true" readonly>${[["pw0","Password attuale","current-password"],["pw1","Nuova password","new-password"],["pw2","Ripeti la nuova","new-password"]].map(([k,l,a]) => `<div class="voce"><label for="${k}">${l}</label><input type="password" id="${k}" autocomplete="${a}" required ${k === "pw0" ? "" : 'minlength="8"'}></div>`).join("")}<div class="tutta"><button class="btn vespa">Cambia la password</button></div></form>`)
  +blocco("Altri organizzatori",`<p>Ognuno entra con la sua email. Per aggiungerne uno: in Supabase apri <b>Authentication, Users, Add user</b> e crea l'utente, poi nel <b>SQL Editor</b> esegui:</p>`,`<p><code>select nomina_organizzatore('email@esempio.it');</code></p>`)
  +`<section class="blocco zona-rossa"><h2 style="border:0;padding:0">Azzera il torneo</h2><p>Non si può annullare. Scarica prima la copia di sicurezza.</p>${btn("backup","Scarica la copia di sicurezza")}<div style="display:grid;gap:11px">${Object.entries(AZZ).map(([k,[t,x]]) => `<label class="spunta"><input type="radio" name="az" data-s="az" data-r="1" value="${k}" ${z === k ? "checked" : ""}><span><b>${t}.</b> ${x}</span></label>`).join("")}</div>${btn("azzera",`Azzera: ${AZZ[z][0].toLowerCase()}`,"pericolo")}</section>`; };

const INTRO = {live:"Tempo, gol, cartellini e fischio finale. L'app si aggiorna in pochi secondi.",voti:"Scegli 4 candidati per ogni partita finita. Il pubblico vota nell'app, tu chiudi e proclami.",tess:"Domanda del capitano, inserimento sul portale CSI, pagamento della quota. Poi il giocatore compare nell'app.",squadre:"Crea le squadre e manda a ogni capitano il suo codice.",gironi:"Come si gioca la prima fase e chi sta con chi.",giornate:"Quando si gioca.",indisp:"I giorni in cui le squadre non possono giocare. Il calendario ne tiene conto.",cal:"Genera la prima fase, aggiungi la fase finale, sposta le partite.",avviso:"Un messaggio breve in cima all'app, per tutti.",imp:"Accessi, link e azzeramento."};

/* ================= Disegno ================= */
let ultimo = "", menuSu = false;
function disegna(){
  if(!D) return; if(F) disegnaFin();
  const n = {live:D.matches.filter(m => m.status === "live").length,voti:senzaCand().length+aperte().length,tess:D.players.filter(p => [1,2].includes(passo(p))).length};
  const intro = pag === "home" ? `${maiusc(dataIt(oggi()))}.` : INTRO[pag];
  const h = `<div class="app ${menuSu ? "menu-su" : ""}"><div class="barra-m"><img src="logo-sm.png" width="26" height="36" alt=""><b>${NOMI[pag]}</b>${btn("menu","Menu","mini")}</div>
    <aside class="lato"><div class="marca"><img src="logo-sm.png" width="34" height="46" alt=""><span>Gestionale<small>Torneo delle Leve</small></span><button class="btn mini chiudi-m" style="border-color:#15130e" data-a="menu">Chiudi</button></div>
    <nav>${MENU.map(([g,v]) => `<h2>${g}</h2>${v.map(([k,l]) => `<button data-a="vai" data-p="${k}" ${pag === k ? 'aria-current="page"' : ""}>${l}${n[k] ? `<span class="conta">${n[k]}</span>` : ""}</button>`).join("")}`).join("")}</nav>
    <div class="piede"><button class="link" data-a="ricarica">Aggiorna i dati</button><button class="link" data-a="esci">Esci</button></div></aside>
    <main class="pag"><h1>${NOMI[pag]}</h1><p class="intro">${intro}</p>${PAG[pag]()}</main></div>`;
  if(h === ultimo) return; const tb = [...document.querySelectorAll(".tab-scorri,.linguette")].map(x => x.scrollLeft), ls = $(".lato")?.scrollTop;
  tieni(() => radice.innerHTML = ultimo = h); document.querySelectorAll(".tab-scorri,.linguette").forEach((x,i) => x.scrollLeft = tb[i] || 0); if(ls) $(".lato").scrollTop = ls;
}
function vai(p){ pag = p; menuSu = false; ["gir","gio","ore","imp","prop","propU","ff","fq","gn","av"].forEach(k => delete S[k]); history.replaceState(null,"",location.pathname+location.search+"#"+p); disegna(); scrollTo(0,0); }

/* ================= Azioni ================= */
const copia = async (t,m) => { try { await navigator.clipboard.writeText(t); toast(m); } catch(e){ toast("Il browser non permette di copiare: seleziona il testo a mano.",true); } };
const adesso = () => new Date().toISOString(), privati = (ids,v) => q(sb.from("player_private").update(v).in("player_id",ids));
async function creaPartite(righe, via){ const nuove = await q(sb.from("matches").insert(righe).select()); if(via.length) await q(sb.from("matches").delete().in("id",via)); return nuove; }  // prima le nuove, poi via le vecchie: se manca la rete non si resta senza calendario
const X = {
  chiudi, si(){ const r = risposta; risposta = null; F = null; fin.close(); r && r(true); },
  menu(){ menuSu = !menuSu; disegna(); }, vai:d => vai(d.p), set(d){ S[d.k] = d.v; if(d.k === "tt") pulisci("pag-"); disegna(); },
  ricarica:() => fai(() => {},"Dati aggiornati"), async esci(){ await sb.auth.signOut(); accesso(); },
  live(d){ vai("live"); S.mid = d.id; disegna(); },
  // --- partita
  avvia:() => fai(() => partita(S.mid,{status:"live",minute:0,clock_start:adesso()}),"Partita avviata"),
  ferma(){ const m = M(S.mid); return fai(() => partita(m.id,{minute:minuto(m),clock_start:null}),"Tempo fermo"); },
  riparti:() => fai(() => partita(S.mid,{clock_start:adesso()}),"Il tempo riparte"),
  corrmin(){ S.cm = minuto(M(S.mid)); apri(() => `<h2>Correggi il minuto</h2>${inp("cm","Minuto giusto adesso",{t:"number",extra:'min="0" max="150" inputmode="numeric"'})}<div class="riga-btn">${btn("cmok","Imposta","vespa")}${btn("chiudi","Annulla")}</div>`); },
  async cmok(){ const m = M(S.mid), v = Math.max(0,Math.min(150,parseInt(S.cm,10) || 0)); chiudi(); await fai(() => partita(m.id,{minute:v,clock_start:corre(m) ? adesso() : null}),`Minuto impostato a ${v}'`); },
  ev(d){ S.ev = {m:S.mid,tipo:d.tipo,t:d.t,chi:null,assist:null}; S.evmin = minuto(M(S.mid)); apri(finEvento); },
  evmod(d){ const e = D.events.find(x => x.id === d.id); S.ev = {id:e.id,m:e.match_id,tipo:e.type,t:e.team_id,chi:e.player_id,assist:e.assist_id}; S.evmin = e.minute; apri(finEvento); },
  evset(d){ const e = S.ev; e[d.k] = e[d.k] === d.v ? null : d.v; if(e.assist === e.chi) e.assist = null; if(!e.chi) e.assist = null; disegnaFin(); },
  async evok(){ const e = S.ev, v = {match_id:e.m,team_id:e.t,player_id:e.chi,assist_id:e.tipo === "goal" ? e.assist : null,type:e.tipo,minute:Math.max(0,Math.min(150,parseInt(S.evmin,10) || 0))}; if(await fai(() => e.id ? agg("events",v,e.id) : q(sb.from("events").insert(v)),e.id ? "Correzione salvata" : "Registrato")) chiudi(); },
  async evdel(){ const id = S.ev.id; if(await conferma("Eliminare questo evento?","Sparisce anche dall'app.","Elimina",true) && await fai(() => q(sb.from("events").delete().eq("id",id)),"Evento eliminato")) chiudi(); },
  fischio(){ const m = M(S.mid), [h,a] = ris(m), rig = !diGirone(m) && h === a; S.r1 = m.home_pens ?? ""; S.r2 = m.away_pens ?? "";
    apri(() => `<h2>Fischio finale</h2><p>${esc(T(m.home_id).name)} ${h} – ${a} ${esc(T(m.away_id).name)}</p>${rig ? `<p>È una partita a eliminazione in parità: inserisci i rigori.</p><div class="modulo">${inp("r1","Rigori "+esc(T(m.home_id).name),{t:"number",ridis:1,extra:'min="0" max="30" inputmode="numeric" data-live="1"'})}${inp("r2","Rigori "+esc(T(m.away_id).name),{t:"number",ridis:1,extra:'min="0" max="30" inputmode="numeric" data-live="1"'})}</div>` : ""}<div class="riga-btn">${btn("fischiook","Termina la partita","vespa","",rig && (S.r1 === "" || S.r2 === "" || Number(S.r1) === Number(S.r2)))}${btn("chiudi","Annulla")}</div>`); },
  async fischiook(){ const m = M(S.mid), [h,a] = ris(m), v = {status:"finished",vote_open:false,minute:minuto(m),clock_start:null,home_pens:null,away_pens:null}; if(!diGirone(m) && h === a){ v.home_pens = Number(S.r1); v.away_pens = Number(S.r2); } if(await fai(() => partita(m.id,v),"Partita terminata")){ chiudi(); scrollTo(0,0); } },
  async riapri(){ if(await conferma("Riaprire la partita?","Torna in corso con il tempo fermo ed esce dalla classifica finché non la chiudi di nuovo.","Riapri")) fai(() => partita(S.mid,{status:"live",clock_start:null}),"Partita riaperta"); },
  // --- voto
  cand(d){ const s = S["cand-"+d.m], i = s.indexOf(d.v); i >= 0 ? s.splice(i,1) : s.length < 4 && s.push(d.v); disegna(); },
  async candok(d){ const k = "cand-"+d.m, n = [...S[k]]; if(await fai(() => partita(d.m,{nominees:n,vote_open:true}),"Votazione aperta nell'app")){ delete S[k]; delete S["det-"+d.m]; disegna(); } },
  async votochiudi(d){ if(await conferma("Chiudere la votazione?","Il vincitore viene proclamato subito nell'app.","Chiudi e proclama")) fai(() => partita(d.id,{vote_open:false}),"Vincitore proclamato"); }, votoapri:d => fai(() => partita(d.id,{vote_open:true}),"Votazione riaperta"),
  // --- tesseramenti
  csiok:d => fai(() => privati([d.id],{csi_ok:true,csi_number:val("csi-"+d.id).trim() || null,csi_at:oggi(),admin_note:null}),`${nome(P(d.id))} inserito su CSI`),
  gioc(d){ pulisci("g-"); apri(finGioc(d.id)); },
  async gsalva(d){ const p = P(d.id), x = pv(p), g = (k,v) => String(val("g-"+k,v) ?? "").trim(), n = parseInt(g("shirt_number",p.shirt_number),10); if(!g("first_name",p.first_name) || !g("last_name",p.last_name) || !(n >= 0 && n <= 99)) return toast("Servono nome, cognome e un numero da 0 a 99.",true);
    if(await fai(async () => { await agg("players",{first_name:g("first_name",p.first_name),last_name:g("last_name",p.last_name),shirt_number:n,role:val("g-role",p.role)},p.id); await privati([p.id],{birth_date:g("birth_date",x.birth_date) || null,csi_number:g("csi_number",x.csi_number) || null,admin_note:g("admin_note",x.admin_note) || null}); },"Dati salvati")) chiudi(); },
  async respingi(d){ const nota = val("g-admin_note",pv(P(d.id)).admin_note || "").trim(); if(await conferma("Respingere la domanda?",nota ? `Il capitano leggerà: «${esc(nota)}»` : "Se vuoi spiegare il motivo, annulla e scrivi prima una nota.","Respingi",true) && await fai(async () => { await privati([d.id],{admin_note:nota || null}); await agg("players",{status:"rejected"},d.id); },"Domanda respinta")) chiudi(); },
  rimetti:d => fai(() => agg("players",{status:"pending"},d.id),"Di nuovo in verifica"), nopag:d => fai(() => privati([d.id],{paid:false,paid_amount:null,paid_at:null,paid_method:null}),"Pagamento annullato"), nocsi:d => fai(() => privati([d.id],{csi_ok:false,csi_number:null,csi_at:null}),"Inserimento annullato"),
  async gdel(d){ if(await conferma(`Eliminare ${esc(nome(P(d.id)))}?`,"Si cancellano anche i suoi dati. Non si può annullare.","Elimina",true) && await fai(() => q(sb.from("players").delete().eq("id",d.id)),"Giocatore eliminato")) chiudi(); },
  pagsel(d){ const s = S["pag-"+d.t], i = s.indexOf(d.v); i >= 0 ? s.splice(i,1) : s.push(d.v); disegna(); }, pagtutti(d){ const L = D.players.filter(p => p.team_id === d.t && passo(p) === 2).map(p => p.id); S["pag-"+d.t] = S["pag-"+d.t].length === L.length ? [] : L; disegna(); },
  async pagok(d){ const ids = S["pag-"+d.t], i = Number(val("pi",D.quota)); if(!(i >= 0)) return toast("Controlla l'importo.",true); if(await fai(() => privati(ids,{paid:true,paid_amount:i,paid_at:val("pd",oggi()) || oggi(),paid_method:val("pm",METODI[0])}),ids.length === 1 ? "Quota registrata" : `${ids.length} quote registrate`)){ S["pag-"+d.t] = []; disegna(); } },
  quota(){ S.qt = D.quota; apri(() => `<h2>Quota di iscrizione</h2>${inp("qt","Euro a giocatore",{t:"number",extra:'min="0" step="0.5" inputmode="decimal"'})}<p class="muto">I pagamenti già registrati non cambiano.</p><div class="riga-btn">${btn("quotaok","Salva","vespa")}${btn("chiudi","Annulla")}</div>`); },
  async quotaok(){ const v = Number(S.qt); if(!(v >= 0)) return toast("Scrivi un importo valido.",true); if(await fai(() => info({fee_amount:v}),"Quota salvata")){ delete S.pi; chiudi(); disegna(); } },
  tx:() => scarica(() => FILE.xlsx(`tesseramenti ${oggi()}.xlsx`,{Tesseramenti:righeTess()})), tc:() => scarica(() => FILE.csv(`tesseramenti ${oggi()}.csv`,righeTess())),
  // --- squadre
  sqnuova(){ pulisci("s-"); const [a,b] = PALETTE[D.teams.length%PALETTE.length]; S["s-color"] = a; S["s-color2"] = b; apri(finSq("")); fin.querySelector("input").focus(); }, sqmod(d){ pulisci("s-"); apri(finSq(d.id)); }, sqmsg:d => apri(finMsg(d.id)), nologo(){ S["s-logo"] = ""; disegnaFin(); },
  async sqsalva(d){ const t = d.id ? T(d.id) : {}, v = {name:val("s-name",t.name).trim(),leva:String(val("s-leva",t.leva)).trim() || null,color:val("s-color",t.color),color2:val("s-color2",t.color2 || t.color)}; if("s-logo" in S) v.logo = S["s-logo"] || null; if(d.id) stemmi.scorda(d.id); let id;
    if(await fai(async () => { if(d.id) return agg("teams",v,d.id); const [n] = await q(sb.from("teams").insert(v).select()); id = n.id; await q(sb.from("team_codes").insert({team_id:id,code:nuovoCodice()})); },d.id ? "Squadra salvata" : "Squadra creata")){ chiudi(); if(id) apri(finMsg(id)); } },
  async codnuovo(d){ if(!D.codes[d.id] || await conferma("Generare un nuovo codice?","Quello vecchio smette subito di funzionare: dovrai mandare il nuovo al capitano.","Genera")){ if(await fai(() => q(sb.from("team_codes").upsert({team_id:d.id,code:nuovoCodice()})),"Nuovo codice creato")) apri(finMsg(d.id)); } },
  async sqdel(d){ const t = T(d.id); if(await conferma(`Eliminare ${esc(t.name)}?`,"Si cancellano anche i giocatori, le partite e le statistiche. Non si può annullare.","Elimina la squadra",true,t.name)){ if(await fai(() => q(sb.from("teams").delete().eq("id",d.id)),"Squadra eliminata")) chiudi(); } },
  copia:d => copia(msgCap(T(d.id)),"Messaggio copiato"), copialink:() => copia(linkApp(),"Link copiato"),
  async leveok(){ const L = S.leve; let i = D.teams.length; if(await fai(async () => { const n = await q(sb.from("teams").insert(L.map(l => { const [a,b] = PALETTE[i++%PALETTE.length]; return {name:"Leva "+l,leva:l,color:a,color2:b}; })).select()); await q(sb.from("team_codes").insert(n.map(t => ({team_id:t.id,code:nuovoCodice()})))); },`${L.length} squadre create`)) chiudi(); },
  // --- gironi
  async fsalva(){ if(await fai(() => info({format:val("ff",D.info.format),qualified:Math.max(0,parseInt(val("fq",D.info.qualified ?? 2),10) || 0)}),"Formula salvata")){ delete S.ff; delete S.fq; disegna(); } },
  gset(d){ S.gir[d.t] = S.gir[d.t] === d.v ? "" : d.v; disegna(); }, gannulla(){ delete S.gir; disegna(); },
  sorteggia(){ const n = document.querySelectorAll('[data-k="gn"]'), k = [...n].findIndex(b => b.getAttribute("aria-pressed") === "true")+1; const r = () => crypto.getRandomValues(new Uint32Array(1))[0]/4294967296; CAL.mescola(D.teams.map(t => t.id),r).forEach((id,i) => S.gir[id] = String.fromCharCode(65+i%k)); S.gn = k; disegna(); toast("Sorteggio fatto: controlla e salva"); },
  async gsave(){ const G = S.gir, per = {}; D.teams.forEach(t => { if((G[t.id]||"") !== (t.group_name||"")) (per[G[t.id]||""] ||= []).push(t.id); }); if(await fai(() => Promise.all(Object.entries(per).map(([g,ids]) => q(sb.from("teams").update({group_name:g || null}).in("id",ids)))),"Gironi salvati")){ delete S.gir; disegna(); } },
  // --- giornate
  oradel(d){ S.ore.splice(d.i,1); disegna(); }, oraadd(){ const u = S.ore[S.ore.length-1] || "18:30", h = (Number(u.slice(0,2))+1)%24; S.ore.push(String(h).padStart(2,"0")+u.slice(2)); disegna(); },
  async orasalva(){ const o = [...S.ore].sort(); if(!o.length || o.some(x => !x) || new Set(o).size !== o.length) return toast("Serve almeno un orario, e devono essere tutti diversi.",true); if(await fai(() => info({slots:o}),"Orari salvati")){ delete S.ore; disegna(); } },
  gfase(d){ S.gio[d.i].phase = d.v; disegna(); }, gdelg(d){ S.gio.splice(d.i,1); disegna(); }, gioannulla(){ delete S.gio; disegna(); },
  gadd(){ const g = S.gnew; if(!g || g < "2020") return toast("Scegli prima una data.",true); if(S.gio.some(x => x.day === g)) return toast("Quel giorno c'è già.",true); S.gio.push({day:g,phase:F1}); S.gio.sort((a,b) => a.day.localeCompare(b.day)); delete S.gnew; disegna(); },
  jgiorno(d){ const v = Number(d.v), i = S.jg.indexOf(v); i >= 0 ? S.jg.splice(i,1) : S.jg.push(v); disegna(); }, jusa(){ S.gio = standard(); disegna(); scrollTo(0,0); toast("Controlla le giornate e salva"); },
  async giosalva(){ const n = S.gio.map(({day,phase}) => ({day,phase})), via = D.days.map(d => d.day).filter(d => !n.some(x => x.day === d)), persi = D.unav.filter(u => via.includes(u.day)).length; if(persi && !await conferma("Togliere queste giornate?",`Si perdono ${persi} indisponibilità segnate nei giorni che togli.`,"Salva lo stesso",true)) return;
    if(await fai(async () => { if(n.length) await q(sb.from("tournament_days").upsert(n)); if(via.length) await q(sb.from("tournament_days").delete().in("day",via)); },"Giornate salvate")){ delete S.gio; disegna(); } },
  // --- indisponibilità
  async inotas(){ if(await fai(() => info({unavail_note:val("inota",D.info.unavail_note).trim() || null}),"Messaggio salvato")) delete S.inota; }, async iapri(){ const a = D.info.unavail_open; if(await fai(() => info({unavail_open:!a,unavail_note:val("inota",D.info.unavail_note).trim() || null}),a ? "Raccolta chiusa" : "Raccolta riaperta")) delete S.inota; },
  icella(d){ const s = statoG(d.t,d.g); S.cel = {m:s === "*" ? "*" : s.length ? "ore" : "ok",o:s === "*" ? [] : s}; apri(finCella(d.t,d.g)); }, celm(d){ S.cel.m = d.v; disegnaFin(); }, celo(d){ const o = S.cel.o, i = o.indexOf(d.v); i >= 0 ? o.splice(i,1) : o.push(d.v); disegnaFin(); },
  async celok(d){ const c = S.cel, L = D.unav.filter(u => u.team_id === d.t && u.day !== d.g).map(u => [u.day,u.slot]); if(c.m === "*") L.push([d.g,"*"]); if(c.m === "ore") c.o.forEach(f => L.push([d.g,f])); if(await fai(() => q(sb.rpc("admin_save_unavailability",{p_items:{[d.t]:L}})),"Salvato")) chiudi(); },
  ix(){ scarica(() => FILE.xlsx(`indisponibilita ${oggi()}.xlsx`,{Tabella:D.teams.map(t => ({"Leva":t.leva||"","Squadra":t.name,...Object.fromEntries(D.days.map(({day:g}) => { const s = statoG(t.id,g); return [giornoBreve(g),s === "*" ? "Tutto il giorno" : s.join(", ")]; }))})),Elenco:elencoInd()},true)); }, ic:() => scarica(() => FILE.csv(`indisponibilita ${oggi()}.csv`,elencoInd())),
  async iapplica(){ const o = S.imp.ok; if(await conferma("Applicare i vincoli del file?",`Per ${Object.keys(o).length} squadre le indisponibilità attuali vengono sostituite.`,"Applica") && await fai(() => q(sb.rpc("admin_save_unavailability",{p_items:o})),"Vincoli caricati")){ delete S.imp; disegna(); } }, iscarta(){ delete S.imp; disegna(); },
  // --- calendario
  async calcola(){ toast("Cerco la combinazione migliore…"); await new Promise(r => setTimeout(r,50)); const G = {}; D.teams.forEach(t => t.group_name && (G[t.group_name] ||= []).push(t.id)); S.prop = CAL.pianificaGironi(G,!!val("cr",false),giorniF1(),D.info.slots,D.no); S.prop.via = val("cs",true) ? D.matches.filter(m => diGirone(m) && m.status === "scheduled").map(m => m.id) : []; disegna(); $("#toast").hidden = true; },
  async crea(){ const p = S.prop, v = val("cc").trim() || null; if(await conferma(`Creare ${p.piano.length} partite?`,p.via.length ? `Sostituiscono le ${p.via.length} partite di girone non ancora giocate.` : "Compaiono subito nell'app.","Crea il calendario") && await fai(() => creaPartite(p.piano.map(x => ({phase:"Girone "+x.g,round:x.r,home_id:x.h,away_id:x.a,kickoff:isoRoma(x.giorno,x.fascia),venue:v})),p.via),"Calendario creato")){ delete S.prop; S.ct = "l"; disegna(); scrollTo(0,0); } },
  estcalc(){
    const gg0 = giorniF1(), anno = (gg0[0] || D.days[0]?.day || "2027").slice(0,4), tab = CAL.leggiTabella(S.etxt || "",anno); let {ok,err} = tab || CAL.leggiEstratte(S.etxt || "",D.teams,gg0,D.info.slots,anno);
    if(!err.length && !ok.length) err = ["Nel file non ci sono partite."]; if(err.length){ S.propU = {err}; return disegna(); }
    const sq = [], avvisi = []; if(tab) ok = ok.map(m => { const id = l => { const t = CAL.squadraPerLeva(l,D.teams); if(t) return t; const k = l.replace(/^leva\s+/i,""); if(!sq.includes(k)) sq.push(k); return NUOVA+k; }; return {...m,h:id(m.casa),a:id(m.osp)}; });
    const doppi = ok.filter(m => m.h === m.a); if(doppi.length){ S.propU = {err:doppi.map(m => `Riga ${m.riga}: ${m.casa} e ${m.osp} sono la stessa squadra`)}; return disegna(); }
    const via = val("cs",true) ? D.matches.filter(m => diGirone(m) && m.status === "scheduled").map(m => m.id) : [], restano = D.matches.filter(m => !via.includes(m.id)), gia = {};
    ok = ok.filter(m => { const c = restano.find(x => diGirone(x) && [x.home_id,x.away_id].includes(m.h) && [x.home_id,x.away_id].includes(m.a)); if(c) avvisi.push(`Riga ${m.riga}: ${sfida(c)} è già in calendario (${STATO[c.status].toLowerCase()}), la lascio com'è`), [m.h,m.a].forEach(t => gia[t] = (gia[t] || 0)+1); return !c; });
    const gg = [...new Set(ok.map(m => m.giorno).filter(g => g && !D.days.some(d => d.day === g)))].sort(), ore = [...new Set(ok.map(m => m.fascia).filter(f => f && !D.info.slots.includes(f)))].sort(), fin2 = [...new Set(ok.map(m => m.giorno).filter(g => D.days.some(d => d.day === g && d.phase === F2)))];
    if(fin2.length) avvisi.push(`Queste date sono segnate come fase finale: ${fin2.map(giornoBreve).join(", ")}`);
    const occ = restano.filter(m => m.kickoff).map(m => ({h:m.home_id,a:m.away_id,giorno:giornoDi(m.kickoff),fascia:oraDi(m.kickoff)})), r = CAL.colloca(ok,[...gg0,...gg].sort(),[...D.info.slots,...ore].sort(),D.no,occ,nomeSq);
    const n = {...gia}; r.piano.forEach(m => [m.h,m.a].forEach(t => n[t] = (n[t] || 0)+1)); const q = Object.values(n), min = Math.min(...q), max = Math.max(...q), senza = D.teams.filter(t => !n[t.id]);
    if(senza.length && q.length) avvisi.push(`Senza partite nel file: ${senza.map(t => t.name).join(", ")}`);
    S.propU = {err:[],via,sq,gg,ore,piano:r.piano,fuori:r.fuori,avvisi:[...avvisi,...r.avvisi],conta:!q.length ? "" : min === max ? `${q.length} squadre, ${min === 1 ? "una partita" : min+" partite"} ciascuna.` : `${q.length} squadre, da ${min} a ${max} partite ciascuna: ${Object.entries(n).filter(x => x[1] !== max).map(([t,k]) => `${nomeSq(t)} ne ha ${k}`).join(", ")}.`}; disegna(); },
  async creaU(){ const p = S.propU, v = val("cc").trim() || null, f1 = [...giorniF1(),...p.gg].sort();
    if(!await conferma(p.piano.length === 1 ? "Salvare la partita?" : `Salvare ${p.piano.length} partite?`,p.via.length ? `Sostituiscono le ${p.via.length} di prima fase non ancora giocate. Compaiono subito nell'app.` : "Compaiono subito nell'app.","Salva le partite")) return;
    const ok = await fai(async () => { const id = {};
      if(p.sq.length){ const usati = D.teams.map(t => t.color), pal = [...PALETTE.filter(c => !usati.includes(c[0])),...PALETTE]; const n = await q(sb.from("teams").insert(p.sq.map((l,i) => ({name:"Leva "+l,leva:l,color:pal[i%pal.length][0],color2:pal[i%pal.length][1]}))).select()); n.forEach(t => id[NUOVA+t.leva] = t.id); await q(sb.from("team_codes").insert(n.map(t => ({team_id:t.id,code:nuovoCodice()})))); }
      if(p.gg.length) await q(sb.from("tournament_days").upsert(p.gg.map(day => ({day,phase:F1})))); const inf = {}; if(p.ore.length) inf.slots = [...D.info.slots,...p.ore].sort(); if(!D.unico) inf.format = "unico"; if(Object.keys(inf).length) await info(inf);
      await creaPartite(p.piano.map(x => ({phase:UNICO,round:x.turno || Math.max(1,f1.indexOf(x.giorno)+1),home_id:id[x.h] || x.h,away_id:id[x.a] || x.a,kickoff:isoRoma(x.giorno,x.fascia),venue:v})),p.via); },p.piano.length === 1 ? "Partita salvata" : `${p.piano.length} partite salvate`);
    if(ok){ delete S.propU; delete S.etxt; delete S["det-testo"]; S.ct = "l"; disegna(); scrollTo(0,0); } else X.estcalc(); },
  calcsv(){ const k = {}; scarica(() => FILE.csv("partite.csv",D.matches.filter(m => diGirone(m) && m.kickoff).map(m => { const g = giornoDi(m.kickoff); k[g] = (k[g] || 0)+1; const l = t => t.leva || t.name; return {"Giornata":m.round,"Data":giornoGmA(g),"Ora":oraDi(m.kickoff),"Partita":k[g],"Squadra A":l(T(m.home_id)),"Squadra B":l(T(m.away_id))}; }))); },
  pmod(d){ pulisci("e-"); apri(finPart(d.id)); },
  async psalva(d){ const m = M(d.id), g0 = m.kickoff ? giornoDi(m.kickoff) : $("#e-g").value, o0 = m.kickoff ? oraDi(m.kickoff) : $("#e-o").value; if(await fai(() => partita(m.id,{kickoff:isoRoma(val("e-g",g0),val("e-o",o0)),phase:val("e-f",m.phase).trim() || m.phase,round:parseInt(val("e-r",m.round),10) || 1,venue:val("e-v",m.venue).trim() || null}),"Partita salvata")) chiudi(); },
  async pdel(d){ if(await conferma("Eliminare la partita?","Spariscono anche gol, cartellini e voti.","Elimina",true) && await fai(() => q(sb.from("matches").delete().eq("id",d.id)),"Partita eliminata")) chiudi(); },
  async padd(){ const g = k => $("#n-"+k).value; if(await fai(() => q(sb.from("matches").insert({home_id:g("h"),away_id:g("a"),phase:g("f").trim() || "Semifinale",round:parseInt(g("r"),10) || 1,kickoff:isoRoma(g("g"),g("o")),venue:g("v").trim() || null})),"Partita aggiunta")){ ["n-h","n-a","n-o"].forEach(k => delete S[k]); disegna(); } },
  // --- sito
  async avpub(){ if(await fai(() => info({announcement:S.av.trim(),updated_at:adesso()}),"Avviso pubblicato")){ delete S.av; disegna(); } }, async avdel(){ if(await fai(() => info({announcement:null,updated_at:adesso()}),"Avviso tolto")){ delete S.av; disegna(); } },
  backup:() => scarica(async () => { const n = {Squadre:"teams","Codici capitano":"team_codes",Giocatori:"players",Tesseramenti:"player_private",Partite:"matches",Eventi:"events",Voti:"vote_totals",Giornate:"tournament_days","Indisponibilità":"unavailability"}, o = {}; for(const [k,t] of Object.entries(n)) o[k] = (await q(sb.from(t).select("*"))).map(({logo,photo,...r}) => r); await FILE.xlsx(`torneo copia ${oggi()}.xlsx`,o); }),
  async azzera(){ const k = val("az","risultati"); if(await conferma(`Azzerare: ${AZZ[k][0].toLowerCase()}?`,AZZ[k][1]+" Non si può annullare.","Azzera adesso",true,"AZZERA") && await fai(() => q(sb.rpc("admin_reset",{p_kind:k})),"Azzerato")){ S = {}; disegna(); } }
};
async function scarica(f){ toast("Preparo il file…"); try { await f(); toast("File scaricato"); } catch(e){ toast(msgErrore(e),true); } }
document.addEventListener("click",e => { attivo(); const b = e.target.closest("[data-a]"); if(!b || b.disabled) return; const f = X[b.dataset.a]; if(f) f(b.dataset); });
let tR; const ridis = () => { clearTimeout(tR); F ? disegnaFin() : disegna(); };
document.addEventListener("input",e => { const el = e.target, k = el.dataset.s; if(el.dataset.ora !== undefined){ S.ore[el.dataset.ora] = el.value; return; } if(!k) return; S[k] = el.type === "checkbox" ? el.checked : el.value; if(el.dataset.live){ clearTimeout(tR); tR = setTimeout(ridis,120); } });
document.addEventListener("change",async e => { const el = e.target; if(disegnando) return;      // campo tolto dalla pagina mentre si ridisegna
  if(el.dataset.r || el.dataset.ora !== undefined){ if(/date|time/.test(el.type)){ clearTimeout(tR); tR = setTimeout(ridis,800); } else ridis(); }  // le date si finiscono di scrivere prima di ridisegnare
  if(el.type !== "file" || !el.files[0]) return; const f = el.files[0];
  try {
    if(el.id === "flogo"){ S["s-logo"] = await TL.immagine(f,160,false,"image/webp"); return disegnaFin(); }
    const r = await FILE.leggi(f); el.value = "";
    if(el.id === "fest"){ S.etxt = (r.righe || r.tabella.map(x => x.join(";"))).join("\n").trim(); X.estcalc(); setTimeout(() => $("#proposta")?.scrollIntoView({block:"start"}),60); return; }
    const L = r.tabella ? CAL.daElenco(r.tabella) : CAL.leggiLeve(r.righe);
    if(el.id === "fleve"){ const leve = L.length || !r.tabella ? L : r.tabella.map(x => [String(x[0]).trim()]).filter(x => x[0] && !/^leva$/i.test(x[0])); S.leve = [...new Set(leve.map(x => x[0]))].filter(l => !CAL.squadraPerLeva(l,D.teams)); const gia = leve.length-S.leve.length;
      return apri(() => `<h2>${S.leve.length ? `Creare ${S.leve.length} squadre?` : "Niente da creare"}</h2><p>${S.leve.length ? esc(S.leve.map(l => "Leva "+l).join(", "))+"." : "Le leve del file hanno già una squadra, oppure il file è vuoto."}${gia ? ` Già presenti: ${gia}.` : ""}</p><div class="riga-btn">${S.leve.length ? btn("leveok","Crea le squadre","vespa") : ""}${btn("chiudi","Chiudi")}</div>`); }
    if(el.id === "find"){ const o = {ok:{},err:[],ign:[]}, gg = D.days.map(d => d.day); L.forEach(([l,v]) => { const id = CAL.squadraPerLeva(l,D.teams); if(!id) return o.ign.push(l); const s = new Map(); v.forEach(x => { const y = CAL.leggiVincolo(x,gg[0].slice(0,4),gg,D.info.slots); y.err ? o.err.push(`${l}: ${y.err}`) : s.set(y.g+y.f,[y.g,y.f]); }); const w = [...s.values()]; o.ok[id] = w.filter(([g,f]) => f === "*" || !s.has(g+"*")).sort((a,b) => (a[0]+a[1]).localeCompare(b[0]+b[1])); }); S.imp = o; disegna(); }
  } catch(x){ toast(msgErrore(x),true); } });
document.addEventListener("toggle",e => { const k = e.target.dataset?.det; if(k) S[k] = e.target.open; },true);
document.addEventListener("submit",async e => { e.preventDefault();
  if(e.target.id === "facc") return entra();
  if(e.target.id === "fpw"){ const [a,b,c] = ["pw0","pw1","pw2"].map(k => $("#"+k).value); if(b !== c) return toast("Le due password nuove non coincidono.",true); if(b.length < 8) return toast("La password deve avere almeno 8 caratteri.",true);
    const r = await sb.auth.signInWithPassword({email,password:a}); if(r.error) return toast("La password attuale non è corretta.",true); const u = await sb.auth.updateUser({password:b}); if(u.error) return toast(msgErrore(u.error),true); ultimo = ""; disegna(); toast("Password cambiata"); } });

/* ================= Accesso ================= */
function accesso(err){
  D = null; ultimo = ""; S = {}; chiudi();
  radice.innerHTML = `<div class="accesso"><div class="sx"><img src="logo.png" alt="Stemma ASD Mozzangeles"><h1>Gestionale del Torneo delle Leve</h1></div><div class="dx"><form id="facc"><h2>Entra</h2><div class="voce"><label for="em">Email</label><input type="email" id="em" autocomplete="username" required value="${esc(email)}"></div><div class="voce"><label for="pw">Password</label><input type="password" id="pw" autocomplete="current-password" required></div>${err ? `<div class="nota male" role="alert">${err}</div>` : ""}<button class="btn vespa largo" id="entra">Entra</button><p class="muto piccolo">Riservato agli organizzatori. I capitani entrano dall'<a href="./#capitani">app</a>.</p></form></div></div>`;
}
async function entra(){
  const b = $("#entra"); email = $("#em").value.trim(); const pw = $("#pw").value; b.disabled = true; b.textContent = "Controllo…";
  const {error} = await sb.auth.signInWithPassword({email,password:pw}); if(error) return accesso(esc(msgErrore(error))); attivo(true); avvia();
}
async function avvia(){
  try {
    const {data,error} = await sb.rpc("is_organizer");
    if(error){ if(/could not find the function|schema cache/i.test(error.message)) return accesso("Il database va aggiornato: apri Supabase, SQL Editor, incolla il file <b>schema.sql</b> e premi Run."); throw error; }
    if(!data){ await sb.auth.signOut(); return accesso(`L'accesso è giusto, ma ${esc(email)} non è ancora un organizzatore. In Supabase, SQL Editor, esegui:<br><code>select nomina_organizzatore('${esc(email)}');</code>`); }
    await carica(); const h = location.hash.slice(1); if(PAG[h]) pag = h; ultimo = ""; disegna(); ascolta();
  } catch(e){ accesso(esc(msgErrore(e))); }
}
let tA; function attivo(forza){ if(!forza && tA && Date.now()-tA < 3e4) return; tA = Date.now(); memoria.set("leve-g-att",tA); }
const scaduta = () => Date.now()-(memoria.get("leve-g-att") || 0) > MAX_ORE*36e5;
let ascoltando = false, tC;
function ascolta(){ if(ascoltando) return; ascoltando = true; const c = sb.channel("gestionale"), giu = () => { clearTimeout(tC); tC = setTimeout(aggiorna,600); };
  ["matches","events","info"].forEach(t => c.on("postgres_changes",{event:"*",schema:"public",table:t},giu)); c.subscribe(); setInterval(aggiorna,6e4); setInterval(() => D && TL.aggiornaOrologi(D.matches),5000); }
async function aggiorna(){ if(!D || occupato || document.hidden) return; if(!TL.demo() && scaduta()){ await sb.auth.signOut(); return accesso("Sei uscito dopo 3 ore senza attività."); } try { await carica(); disegna(); } catch(e){} }
document.addEventListener("visibilitychange",aggiorna);
(async () => { const {data} = await sb.auth.getSession(); email = data?.session?.user?.email || ""; if(!data?.session) return accesso(); if(!TL.demo() && scaduta()){ await sb.auth.signOut(); return accesso(); } avvia(); })();
})();
