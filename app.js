(() => {
"use strict";
const {esc, memoria, msgErrore, toast, giornoDi, oraDi, oggi, piuGiorni, dataIt, maiusc, quando, sigla, ordineSquadre, colori, isGol, diGirone, conRigori, perInizio, euro} = TL;
const $ = s => document.querySelector(s);

/* ================= Dati ================= */
const sb = TL.client("leve-app", false);
const q = async p => { const {data, error} = await p; if(error) throw error; return data; };
const api = {
  async carica(){                                    // dati leggeri: foto e stemmi arrivano a parte
    const [teams, players, matches, events, votes, info, days] = await Promise.all([
      q(sb.from("teams").select("id,name,leva,color,color2,group_name,has_logo,points_adj,points_note")).catch(() => q(sb.from("teams").select("id,name,leva,color,color2,group_name,has_logo"))),   // se il database non è ancora aggiornato
      q(sb.from("players").select("id,team_id,first_name,last_name,shirt_number,role,has_photo")),
      q(sb.from("matches").select("*")), q(sb.from("events").select("*")), q(sb.from("vote_totals").select("*")),
      q(sb.from("info").select("*").eq("id",1)), q(sb.from("tournament_days").select("*"))]);
    return {teams:teams.sort(ordineSquadre), players, matches:matches.sort(perInizio), events, votes, info:info[0] || {}, days:days.sort((a,b) => a.day.localeCompare(b.day))};
  },
  async diretta(){                                   // solo le partite di oggi e quelle in corso
    const da = TL.isoRoma(oggi(),"00:00"), a = TL.isoRoma(piuGiorni(oggi(),1),"00:00");
    const [x, y] = await Promise.all([q(sb.from("matches").select("*").eq("status","live")), q(sb.from("matches").select("*").gte("kickoff",da).lt("kickoff",a))]);
    const matches = [...new Map([...x,...y].map(m => [m.id,m])).values()], ids = matches.map(m => m.id);
    return {matches, events: ids.length ? await q(sb.from("events").select("*").in("match_id",ids)) : []};
  },
  voti: ids => q(sb.from("vote_totals").select("*").in("match_id",ids)),
  async foto(ids){ const o = []; for(let i = 0; i < ids.length; i += 40) o.push(...await q(sb.from("players").select("id,photo").in("id",ids.slice(i,i+40)))); return o; },
  stemmi: ids => q(sb.from("teams").select("id,logo").in("id",ids)),
  rpc: (f,a) => q(sb.rpc(f,a))
};

/* ================= Stato ================= */
let D = {teams:[],players:[],matches:[],events:[],votes:[],info:{},days:[]}, pronto = false, guasto = null;
const ui = {tab:"home", team:null, giorno:null, filtro:"", grad:"squadre", votoM:null, votoP:null, scheda:null,
  cap:null, codice:null, codiceTxt:"", capGioc:[], capInfo:null, capTab:"rosa", mod:null, bozza:null, togli:null, ind:{}, indMod:false, occupato:false, errLogin:"", errForm:"", errInd:""};
const NAV = [["home","Home"],["partite","Partite"],["vota","Vota"],["classifiche","Classifica"],["squadre","Squadre"]];
const TABS = [...NAV.map(n => n[0]), "capitani"];
let votante = memoria.get("leve-voter"); if(!votante) memoria.set("leve-voter", votante = TL.uuid());
const mieiVoti = memoria.get("leve-myvotes") || {};

const sq = id => D.teams.find(t => t.id === id), gioc = id => D.players.find(p => p.id === id);
const nome = p => p ? `${p.first_name} ${p.last_name}` : "";
const evDi = id => D.events.filter(e => e.match_id === id).sort((a,b) => a.minute-b.minute || (a.created_at||"").localeCompare(b.created_at||""));
const ris = m => TL.punteggio(m, D.events);
const A = () => TL.impostaApp(D.info.app), via_ = k => A().via.includes(k);           // via_("voto") = sezione nascosta dal gestionale
const unico = () => D.info.format === "unico";
const passano = () => D.info.qualified == null ? 2 : Number(D.info.qualified) || 0;
const valida = m => sq(m.home_id) && sq(m.away_id);

const foto = TL.deposito(api.foto,"photo",() => tra()), stemmi = TL.deposito(api.stemmi,"logo",() => tra());
const fotoDi = p => p.photo || (p.has_photo ? foto.get(p.id) : ""), stemmaDi = t => t.logo || (t.has_logo ? stemmi.get(t.id) : "");
const toppa = (t,l) => TL.toppa(t, l, t && stemmaDi(t)), volto = (p,l) => TL.volto(p, sq(p.team_id), l, fotoDi(p));

/* ================= Calcoli ================= */
function classifiche(){
  const G = {};
  if(unico()) G["Girone unico"] = D.teams;
  else { D.teams.filter(t => t.group_name).forEach(t => (G["Girone "+t.group_name] ||= []).push(t)); if(!Object.keys(G).length && D.teams.length) G["Classifica"] = D.teams; }
  return Object.entries(G).sort((a,b) => a[0].localeCompare(b[0])).map(([fase, ts]) => {
    const R = {}; ts.forEach(t => R[t.id] = {t,g:0,v:0,n:0,p:0,gf:0,gs:0,pt:Number(t.points_adj) || 0});
    D.matches.filter(m => diGirone(m) && m.status === "finished").forEach(m => { const H = R[m.home_id], A = R[m.away_id]; if(!H || !A) return;
      const [h,a] = ris(m); H.g++; A.g++; H.gf += h; H.gs += a; A.gf += a; A.gs += h;
      if(h > a){ H.v++; A.p++; H.pt += 3; } else if(a > h){ A.v++; H.p++; A.pt += 3; } else { H.n++; A.n++; H.pt++; A.pt++; } });
    return {fase, righe:Object.values(R).sort((x,y) => y.pt-x.pt || (y.gf-y.gs)-(x.gf-x.gs) || y.gf-x.gf || ordineSquadre(x.t,y.t))};
  });
}
function migliore(m){ if(m.mvp_id) return gioc(m.mvp_id) || null; if(!m.nominees) return null; const v = D.votes.filter(x => x.match_id === m.id && (m.nominees||[]).includes(x.player_id)).sort((a,b) => b.votes-a.votes || m.nominees.indexOf(a.player_id)-m.nominees.indexOf(b.player_id)); return v.length ? gioc(v[0].player_id) : null; }
function statistiche(){
  const s = {}, g = id => s[id] ||= {g:0,a:0,y:0,r:0,mvp:0}, ok = new Set(D.matches.filter(m => m.status !== "scheduled").map(m => m.id));
  D.events.forEach(e => { if(!ok.has(e.match_id) || !e.player_id) return;
    if(e.type === "goal"){ g(e.player_id).g++; if(e.assist_id) g(e.assist_id).a++; } else if(e.type === "yellow") g(e.player_id).y++; else if(e.type === "red") g(e.player_id).r++; });
  D.matches.forEach(m => { if(m.status === "finished" && !m.vote_open){ const w = migliore(m); if(w) g(w.id).mvp++; } });
  return s;
}
const recenti = l => l.sort((a,b) => perInizio(b,a));
const votabili = () => recenti(D.matches.filter(m => m.status === "finished" && m.vote_open && (m.nominees||[]).length && valida(m)));
const daVotare = () => votabili().filter(m => !mieiVoti[m.id]);
const premiate = () => recenti(D.matches.filter(m => m.status === "finished" && !m.vote_open && migliore(m)));

/* ================= Pezzi ================= */
const capo = (t, dx) => `<div class="capo"><h2>${t}</h2>${dx || ""}</div>`;
const sez = (...x) => `<section class="sez">${x.join("")}</section>`;
const vuoto = (t, x) => `<div class="vuoto"><b>${t}</b>${x}</div>`;
function riga(m, conGiorno){
  const H = sq(m.home_id), A = sq(m.away_id); if(!H || !A) return "";
  const [h,a] = ris(m), g = m.status !== "scheduled", fin = m.status === "finished", ps = conRigori(m) && h === a;
  const pH = fin && (h < a || ps && m.home_pens < m.away_pens), pA = fin && (a < h || ps && m.away_pens < m.home_pens);
  const q1 = m.status === "live" ? `<span class="vivo" data-clock="${m.id}">${TL.testoMinuto(m)}</span>`
    : `${conGiorno && m.kickoff ? maiusc(dataIt(giornoDi(m.kickoff),{weekday:"short",day:"numeric"})) : ""}<b>${m.kickoff ? oraDi(m.kickoff) : "da def."}</b>`;
  const w = fin && !m.vote_open ? migliore(m) : null, v = fin && m.vote_open && (m.nominees||[]).length;
  const dopo = [ps ? `Ai rigori ${m.home_pens}–${m.away_pens}` : "", w ? `Migliore in campo <b>${esc(nome(w))}</b>` : "", v ? `<span class="votazione">${mieiVoti[m.id] ? "Votazione in corso" : "Si vota il migliore in campo"}</span>` : "", diGirone(m) ? "" : esc(m.phase)].filter(Boolean).join("<br>");
  return `<button class="pt" data-match="${m.id}"><span class="q">${q1}</span>
    <span class="sq"><span class="${pH?"persa":""}">${toppa(H,28)}<i>${esc(H.name)}</i></span><span class="${pA?"persa":""}">${toppa(A,28)}<i>${esc(A.name)}</i></span></span>
    <span class="ris">${g ? `<span class="${pH?"persa":""}">${h}</span><span class="${pA?"persa":""}">${a}</span>` : ""}</span>${dopo ? `<span class="dopo">${dopo}</span>` : ""}</button>`;
}
const elenco = (l, g) => `<div class="partite">${l.map(m => riga(m,g)).join("")}</div>`;
const rigaGioc = (p, pos, val, sotto) => `<button class="gr" data-player="${p.id}">${pos !== "" ? `<span class="pos">${pos}</span>` : ""}${volto(p,44)}<span class="chi"><b>${esc(nome(p))}</b><span>${sotto || esc(sq(p.team_id)?.name)}</span></span><span class="val">${val}</span></button>`;
function maglia(t, piccola){ const s = sigla(t), l = stemmaDi(t), n = D.players.filter(p => p.team_id === t.id).length;
  const segno = l ? `<img src="${esc(l)}" alt="">` : `<span class="anno ${s.length > 2 ? "lunga" : ""}" aria-hidden="true">${esc(s)}</span>`;
  return `<button class="maglia" data-team="${t.id}" style="${colori(t)}" ${piccola ? `aria-label="${esc(t.name)}"` : ""}>${piccola ? segno : `<span class="nm">${esc(t.name)}<small>${n === 1 ? "1 giocatore" : n + " giocatori"}</small></span>${segno}`}</button>`; }

/* ================= Viste ================= */
function riquadroVoto(){
  if(via_("vota")) return "";
  const ap = votabili(); if(!ap.length) return "";
  const da = daVotare(), m = da[0] || ap[0];
  if(!da.length) return `<section class="voto"><div class="dentro"><h2>Hai già votato</h2><p class="muto">La votazione è ancora aperta.</p><button class="link" data-tab="vota">Guarda come sta andando</button></div></section>`;
  return `<section class="voto"><div class="dentro"><h2>Chi è stato il migliore in campo?</h2><p class="muto">${esc(sq(m.home_id).name)} contro ${esc(sq(m.away_id).name)}${da.length > 1 ? `, e ${da.length === 2 ? "un'altra partita" : `altre ${da.length-1} partite`}` : ""}</p>
    <div class="volti">${(m.nominees||[]).map(gioc).filter(Boolean).map(p => volto(p,62)).join("")}</div><button class="btn vespa" data-tab="vota" data-votem="${m.id}">Vota adesso</button></div></section>`;
}
/* Riquadri scritti dall'organizzazione */
const riquadri = dove => A().riquadri.filter(x => (x.dove === "giu" ? "giu" : "su") === dove && (x.titolo || x.testo)).map(x => sez(x.titolo ? capo(esc(x.titolo)) : "", x.testo ? `<p style="white-space:pre-line">${esc(x.testo)}</p>` : "",
  x.bottone && /^(https?:\/\/|mailto:|tel:)/i.test(x.link || "") ? `<p style="margin-top:12px"><a class="btn" style="text-decoration:none;color:inherit" target="_blank" rel="noopener" href="${esc(x.link)}">${esc(x.bottone)}</a></p>` : "")).join("");
function vHome(){
  const M = D.matches.filter(valida), vive = M.filter(m => m.status === "live"), pros = M.filter(m => m.status === "scheduled"), fin = recenti(M.filter(m => m.status === "finished"));
  const fuoco = vive[0] || pros.find(m => m.kickoff && giornoDi(m.kickoff) >= oggi()) || fin[0] || pros[0];
  let h = "";
  if(fuoco){
    const et = fuoco.status === "live" ? "In campo adesso" : fuoco.status === "scheduled" ? "Prossima partita" : "Ultima partita";
    h += `<button class="eroe" data-match="${fuoco.id}">${TL.campo(fuoco, sq(fuoco.home_id), sq(fuoco.away_id), ris(fuoco))}</button><div class="sotto"><span>${et}</span><span class="muto">${esc([fuoco.phase, fuoco.venue].filter(Boolean).join(", "))}</span></div>`;
  } else {
    const g = D.days[0]?.day, u = D.days[D.days.length-1]?.day, mancano = g ? Math.round((Date.parse(g)-Date.parse(oggi()))/864e5) : 0;
    h += `<section class="via"><div class="dentro"><h2>${A().apTitolo ? esc(A().apTitolo) : g && mancano >= 0 ? `Si comincia ${mancano === 0 ? "stasera" : mancano === 1 ? "domani" : esc(dataIt(g))}` : "Il torneo sta per cominciare"}</h2>
      <p>${A().apTesto ? esc(A().apTesto) : `${D.teams.length ? `${D.teams.length} leve in campo${D.days.length ? `, ${D.days.length} serate, finale ${esc(dataIt(u))}` : ""}. ` : ""}Il calendario compare qui appena è pronto.`}</p></div></section>`;
  }
  h += riquadri("su") + riquadroVoto();
  const altre = vive.slice(1); if(altre.length) h += sez(capo("In campo adesso"), elenco(altre));
  const pp = pros.filter(m => m !== fuoco).slice(0,4); if(pp.length) h += sez(capo("Prossime partite",`<button class="link" data-tab="partite">Calendario</button>`), elenco(pp,true));
  const uu = fin.filter(m => m !== fuoco).slice(0,4); if(uu.length) h += sez(capo("Ultimi risultati"), elenco(uu,true));
  const S = statistiche(), top = Object.entries(S).filter(([id,v]) => v.g && gioc(id)).sort((a,b) => b[1].g-a[1].g).slice(0,3);
  if(top.length && !via_("marcatori")) h += sez(capo("Capocannonieri",`<button class="link" data-tab="classifiche" data-grad="g">Tutti</button>`), `<div class="graduatoria">${top.map(([id,v],i) => rigaGioc(gioc(id), i+1, v.g)).join("")}</div>`);
  const w = premiate()[0]; if(w && !via_("migliore")){ const p = migliore(w); h += sez(capo("Ultimo migliore in campo"), `<div class="graduatoria">${rigaGioc(p, "", "", `${esc(sq(w.home_id).name)} contro ${esc(sq(w.away_id).name)}`)}</div>`); }
  if(D.teams.length && !via_("muro")) h += sez(capo("Le squadre"), `<div class="muro fitto">${D.teams.map(t => maglia(t,true)).join("")}</div>`);
  h += riquadri("giu");
  if(!via_("guida")) h += sez(capo("Prima volta qui?"), `<p>Un minuto di video per vedere come funziona.</p><p style="margin-top:12px"><a class="btn" style="text-decoration:none;color:inherit" href="guida.html">Come si usa l'app</a></p>`);
  if(!via_("capitani")) h += sez(capo("Sei un capitano?"), `<p>Con il codice squadra iscrivi i giocatori, controlli la quota e segni i giorni in cui non potete giocare.</p><p style="margin-top:12px"><button class="btn" data-tab="capitani">Entra nell'area capitani</button></p>`);
  return h;
}
function vPartite(){
  const M = D.matches.filter(valida);
  if(!M.length) return sez(capo("Partite"), vuoto("Calendario in preparazione","Le partite compaiono qui appena l'organizzazione le pubblica."));
  const k = m => m.kickoff ? giornoDi(m.kickoff) : "zz", giorni = [...new Set(M.map(k))].sort();
  if(ui.giorno === null) ui.giorno = giorni.find(g => g >= oggi() && g !== "zz") || "tutte";
  if(ui.giorno !== "tutte" && !giorni.includes(ui.giorno)) ui.giorno = "tutte";
  const L = M.filter(m => (!ui.filtro || m.home_id === ui.filtro || m.away_id === ui.filtro) && (ui.giorno === "tutte" || k(m) === ui.giorno));
  const fase = Object.fromEntries(D.days.map(d => [d.day,d.phase])), gr = {}; L.forEach(m => (gr[k(m)] ||= []).push(m));
  return sez(`<div class="giorni" role="group" aria-label="Giornata"><button data-giorno="tutte" aria-pressed="${ui.giorno === "tutte"}">Tutte<b>${M.length}</b></button>${giorni.map(g => g === "zz" ? `<button data-giorno="zz" aria-pressed="${ui.giorno === g}">da def.<b>?</b></button>`
      : `<button class="${g === oggi() ? "adesso" : ""}" data-giorno="${g}" aria-pressed="${ui.giorno === g}">${dataIt(g,{weekday:"short"})}<b>${Number(g.slice(8))}</b></button>`).join("")}</div>`,
    `<div class="voce"><label for="filtro">Squadra</label><select id="filtro"><option value="">Tutte le squadre</option>${D.teams.map(t => `<option value="${t.id}" ${ui.filtro === t.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select></div>`)
    + (L.length ? Object.keys(gr).sort().map(g => sez(capo(g === "zz" ? "Data da definire" : esc(maiusc(dataIt(g))), fase[g] ? `<span class="muto">${esc(fase[g])}</span>` : ""), elenco(gr[g]))).join("")
      : sez(vuoto("Nessuna partita",`${ui.filtro ? "Questa squadra non gioca in questa giornata. " : ""}<button class="link" data-giorno="tutte">Mostra tutte le giornate</button>`)));
}
function vClassifiche(){
  const V = {squadre:"Squadre",g:"Marcatori",a:"Assist",mvp:"Migliori",y:"Gialli",r:"Rossi"};
  const ling = `<div class="linguette" role="group" aria-label="Classifica">${Object.entries(V).map(([k,l]) => `<button data-grad="${k}" aria-pressed="${ui.grad === k}">${l}</button>`).join("")}</div>`;
  if(ui.grad !== "squadre"){
    const key = ui.grad, L = Object.entries(statistiche()).filter(([id,v]) => v[key] && gioc(id)).sort((a,b) => b[1][key]-a[1][key] || nome(gioc(a[0])).localeCompare(nome(gioc(b[0])))).slice(0,30);
    let pos = 0, prec = null;
    return sez(ling, L.length ? `<div class="graduatoria">${L.map(([id,v],i) => { if(v[key] !== prec){ pos = i+1; prec = v[key]; } return rigaGioc(gioc(id),pos,v[key]); }).join("")}</div>`
      : vuoto("Ancora nessun dato", key === "mvp" ? "I premi arrivano quando si chiudono le prime votazioni." : "Si riempie con le prime partite."));
  }
  if(!D.teams.length) return sez(ling, vuoto("Squadre in arrivo","La classifica compare quando le squadre sono pubblicate."));
  const gioc_ = D.matches.filter(m => m.status !== "scheduled"), gol = gioc_.reduce((n,m) => { const [h,a] = ris(m); return n+h+a; },0), n = passano();
  return sez(ling, gioc_.length ? `<div class="cifroni"><div><b>${gol}</b>gol segnati</div><div><b>${(gol/gioc_.length).toFixed(1).replace(".",",")}</b>gol a partita</div><div><b>${D.matches.filter(m => m.status === "finished").length}/${D.matches.length}</b>partite giocate</div></div>` : "")
    + classifiche().map(({fase,righe}) => sez(capo(esc(fase)), `<table class="cl"><thead><tr><th><span class="sr">Posizione</span></th><th class="s">Squadra</th><th><abbr title="Punti" style="text-decoration:none">Pt</abbr></th><th title="Giocate">G</th><th title="Vinte">V</th><th title="Pareggiate">N</th><th title="Perse">P</th><th class="xl" title="Gol fatti">GF</th><th class="xl" title="Gol subiti">GS</th><th title="Differenza reti">DR</th></tr></thead><tbody>
      ${righe.map((r,i) => `<tr class="${i < n ? "su" : ""} ${i === n-1 && i < righe.length-1 ? "taglio" : ""}"><td class="p">${i+1}</td><td class="s"><button data-team="${r.t.id}">${toppa(r.t,30)}<i>${esc(r.t.name)}</i></button></td><td class="pti">${r.pt}${r.t.points_adj ? "*" : ""}</td><td>${r.g}</td><td>${r.v}</td><td>${r.n}</td><td>${r.p}</td><td class="xl">${r.gf}</td><td class="xl">${r.gs}</td><td>${r.gf > r.gs ? "+" : ""}${r.gf-r.gs}</td></tr>`).join("")}</tbody></table>`)).join("")
    + sez(`<p class="muto piccolo">${n ? (n === 1 ? `Evidenziata la prima${unico() ? "" : " di ogni girone"}, che va alla fase finale. ` : `Evidenziate le prime ${n}${unico() ? "" : " di ogni girone"}, che vanno alla fase finale. `) : ""}La vittoria vale 3 punti, il pareggio 1. A pari punti contano la differenza reti e poi i gol fatti.${unico() ? " Ogni squadra gioca solo le partite sorteggiate." : ""}</p>${D.teams.filter(t => t.points_adj).map(t => `<p class="muto piccolo">* ${esc(t.name)}: ${t.points_adj > 0 ? "+" : "−"}${Math.abs(t.points_adj)} ${Math.abs(t.points_adj) === 1 ? "punto" : "punti"}${t.points_note ? `, ${esc(t.points_note)}` : ""}.</p>`).join("")}`);
}
function vSquadre(){
  const t = ui.team && sq(ui.team);
  if(t){
    const P = D.players.filter(p => p.team_id === t.id).sort((a,b) => a.shirt_number-b.shirt_number), M = D.matches.filter(m => valida(m) && (m.home_id === t.id || m.away_id === t.id)), s = sigla(t), l = stemmaDi(t);
    const sotto = [t.leva && t.name !== "Leva "+t.leva ? "Leva "+esc(t.leva) : "", t.group_name && !unico() ? "Girone "+esc(t.group_name) : ""].filter(Boolean).join(", ");
    return `<div class="banda" style="${colori(t)}"><div class="dentro"><div class="lato"><button class="link" data-indietro="1">Tutte le squadre</button><div><h2>${esc(t.name)}</h2>${sotto}</div></div>${l ? `<img src="${esc(l)}" alt="Stemma">` : `<span class="anno ${s.length > 2 ? "lunga" : ""}" aria-hidden="true">${esc(s)}</span>`}</div></div>`
      + (M.length ? sez(capo("Le sue partite"), elenco(M,true)) : "")
      + sez(capo("Rosa", P.length ? `<span class="muto">${P.length} giocatori</span>` : ""), P.length ? `<div class="figurine" style="${colori(t)}">${P.map(p => { const f = fotoDi(p); return `<button class="fig" data-player="${p.id}"><span class="foto">${f ? `<img src="${esc(f)}" alt="" loading="lazy">` : ""}<span class="no">${p.shirt_number}</span></span><b>${esc(nome(p))}</b><span class="ru">${esc(p.role)}</span></button>`; }).join("")}</div>`
        : vuoto("Rosa non ancora pubblicata","I giocatori compaiono qui quando l'organizzazione li conferma."));
  }
  if(!D.teams.length) return sez(capo("Squadre"), vuoto("Squadre in arrivo","Saranno pubblicate a breve."));
  const G = {}; D.teams.forEach(t => (G[t.group_name && !unico() ? "Girone "+t.group_name : "Squadre"] ||= []).push(t));
  return Object.keys(G).sort().map(g => sez(capo(esc(g), `<span class="muto">${G[g].length} squadre</span>`), `<div class="muro">${G[g].map(t => maglia(t)).join("")}</div>`)).join("");
}
function vVota(){
  const ap = votabili(), pr = premiate();
  const albo = pr.length ? sez(capo("Albo dei migliori"), `<div class="graduatoria">${pr.map(m => rigaGioc(migliore(m), "", "", `${esc(sq(m.home_id)?.name)} contro ${esc(sq(m.away_id)?.name)}`)).join("")}</div>`) : "";
  if(!ap.length) return sez(capo("Migliore in campo"), vuoto("Nessuna votazione aperta","A fine partita l'organizzazione sceglie quattro candidati: si vota qui.")) + albo;
  if(!ap.some(m => m.id === ui.votoM)) ui.votoM = (daVotare()[0] || ap[0]).id;
  const m = ap.find(x => x.id === ui.votoM), [h,a] = ris(m), C = (m.nominees||[]).map(gioc).filter(Boolean), V = D.votes.filter(v => v.match_id === m.id), tot = V.reduce((s,v) => s+v.votes,0), di = id => V.find(v => v.player_id === id)?.votes || 0, mio = mieiVoti[m.id];
  const scelta = ap.length > 1 ? `<div class="giorni" style="margin-bottom:4px" role="group" aria-label="Partita">${ap.map(x => `<button data-votem="${x.id}" aria-pressed="${x === m}">${mieiVoti[x.id] ? "Votata" : "Da votare"}<b style="font-size:18px">${esc(sigla(sq(x.home_id)))}–${esc(sigla(sq(x.away_id)))}</b></button>`).join("")}</div>` : "";
  let c;
  if(mio) c = `<h2>Voto registrato</h2><p class="muto">Hai scelto ${esc(nome(gioc(mio)))}. Il vincitore viene proclamato quando l'organizzazione chiude la votazione.</p><div style="margin-top:12px">${C.slice().sort((x,y) => di(y.id)-di(x.id)).map((p,i) => { const pc = tot ? Math.round(di(p.id)/tot*100) : 0;
      return `<div class="esito ${i ? "" : "primo"}">${volto(p,48)}<div><b>${esc(nome(p))}</b><div class="barra"><i style="width:${pc}%"></i></div></div><span class="pc">${pc}%</span></div>`; }).join("")}</div><p class="muto">${tot === 1 ? "1 voto" : tot + " voti"} finora</p>`;
  else { const p = C.find(x => x.id === ui.votoP); c = `<h2>Chi è stato il migliore?</h2><p class="muto">Scegli un candidato e conferma. Un voto per partita da ogni telefono. Il voto non è collegato al tuo nome: <a href="privacy.html" style="color:inherit">informativa privacy</a>.</p>
    <div class="candidati">${C.map(x => `<button class="cand" data-scegli="${x.id}" aria-pressed="${x === p}">${volto(x)}<span class="d"><b>${esc(nome(x))}</b><span>${esc(sq(x.team_id)?.name)}, n. ${x.shirt_number}</span></span></button>`).join("")}</div>
    <div class="conf ${p ? "si" : ""}"><button class="btn vespa largo" data-invia="1" ${!p || ui.occupato ? "disabled" : ""}>${ui.occupato ? "Invio del voto…" : p ? `Vota ${esc(nome(p))}` : "Scegli un candidato"}</button></div>`; }
  return (scelta ? sez(scelta) : "") + `<div style="${scelta ? "margin-top:12px" : ""}">${TL.campo(m, sq(m.home_id), sq(m.away_id), [h,a])}</div><section class="voto"><div class="dentro">${c}</div></section>` + albo;
}

/* ---- Capitani ---- */
function passi(p){
  if(p.status === "rejected") return `<div class="passi"><span class="no">Domanda respinta</span></div>`;
  if(p.status === "approved" && !(p.csi_ok && p.paid)) return `<div class="passi"><span class="ok">✓ Confermato dall'organizzazione</span></div>`;
  const n = p.csi_ok && p.paid ? 3 : p.csi_ok ? 2 : 1;
  return `<div class="passi">${[["Domanda inviata"],["Registrato CSI","Registrazione CSI in attesa"],["Quota pagata","Quota da pagare"]].map(([si,no],i) => `<span class="${i < n ? "ok" : i === n ? "ora" : ""}">${i < n ? "✓ "+si : no}</span>`).join("")}</div>`;
}
function vCapitani(){
  if(!ui.cap) return sez(capo("Area capitani"), `<form id="fLogin" style="display:grid;gap:14px;max-width:440px"><p>Scrivi il codice squadra che ti ha mandato l'organizzazione.</p>
    <div class="voce"><label for="codice">Codice squadra</label><input id="codice" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="LEV-XXXXXXXX" value="${esc(ui.codiceTxt)}" style="text-transform:uppercase"></div>
    ${ui.errLogin ? `<p class="errore">${esc(ui.errLogin)}</p>` : ""}${TL.demo() ? `<p class="nota">Codice di prova: ${CODICE_DEMO}</p>` : ""}<button class="btn vespa" ${ui.occupato ? "disabled" : ""}>${ui.occupato ? "Controllo il codice…" : "Entra"}</button></form>`);
  return `<div class="banda" style="${colori(ui.cap)}"><div class="dentro" style="min-height:0;align-items:center;padding-block:14px 24px"><h2>${esc(ui.cap.name)}</h2><button class="link" data-esci="1">Esci</button></div></div>`
    + sez(`<div class="linguette"><button data-captab="rosa" aria-pressed="${ui.capTab === "rosa"}">Giocatori</button><button data-captab="ind" aria-pressed="${ui.capTab === "ind"}">Quando non possiamo</button></div>`, ui.capTab === "ind" ? vInd() : vRosa());
}
function vRosa(){
  const f = ui.mod && ui.capGioc.find(p => p.id === ui.mod), b = {...(f || {}), ...(ui.bozza || {})}, ferma = !!f?.csi_ok, dis = ferma ? "disabled" : "", quota = Number(ui.capInfo?.fee || 0);
  const ps = ui.capGioc.filter(p => p.status !== "rejected"), da = ps.filter(p => !p.paid).length, dato = ps.filter(p => p.paid).reduce((s,p) => s+Number(p.paid_amount ?? quota),0);
  const c = ui.cap;
  return `<ol class="come"><li>Mandi la domanda per ogni giocatore.</li><li>L'organizzazione lo registra sul portale CSI.</li><li>Paghi la quota e il giocatore può scendere in campo.</li></ol>
  <div class="conti"><div><b>${euro(quota)}</b>quota a giocatore</div><div><b>${euro(da*quota)}</b>da versare (${da})</div><div><b>${euro(dato)}</b>già versati</div></div>
  <div style="margin-top:28px">${capo("Rosa",`<span class="muto">${ui.capGioc.length} giocatori</span>`)}
  ${ui.capGioc.length ? `<div class="rosa">${ui.capGioc.map(p => `<div class="rg">${TL.volto(p,c,54,p.photo)}<div><b>${esc(nome(p))}</b><div class="muto piccolo">N. ${p.shirt_number}, ${esc(p.role.toLowerCase())}${p.birth_date ? `, nato il ${TL.giornoGmA(p.birth_date)}` : ""}</div>${passi(p)}</div>
    ${p.admin_note ? `<div class="nota attento"><b>Dall'organizzazione:</b> ${esc(p.admin_note)}</div>` : ""}<div class="riga-btn"><button class="btn mini" data-modifica="${p.id}">Modifica</button>${!p.csi_ok && !p.paid && p.status !== "approved" ? `<button class="btn mini pericolo" data-ritira="${p.id}">${ui.togli === p.id ? "Conferma il ritiro" : "Ritira la domanda"}</button>` : ""}</div></div>`).join("")}</div>` : vuoto("Nessun giocatore","Compila il modulo qui sotto per il primo.")}</div>
  <form id="fGioc" style="margin-top:32px;display:grid;gap:16px"><h2>${f ? `Modifica ${esc(nome(f))}` : "Iscrivi un giocatore"}</h2>
    ${ferma ? `<p class="nota">È già registrato sul portale CSI: puoi cambiare numero, ruolo e foto. Per nome e data di nascita scrivi all'organizzazione.</p>` : ""}
    <div class="modulo"><div class="voce"><label for="g1">Nome</label><input id="g1" name="first_name" type="text" required maxlength="60" value="${esc(b.first_name)}" ${dis}></div>
    <div class="voce"><label for="g2">Cognome</label><input id="g2" name="last_name" type="text" required maxlength="60" value="${esc(b.last_name)}" ${dis}></div>
    <div class="voce"><label for="g3">Data di nascita</label><input id="g3" name="birth_date" type="date" required max="${oggi()}" value="${esc(b.birth_date)}" ${dis}></div>
    <div class="voce"><label for="g4">Numero di maglia</label><input id="g4" name="shirt_number" type="number" inputmode="numeric" min="0" max="99" required value="${esc(b.shirt_number)}"></div>
    <div class="voce"><label for="g5">Ruolo</label><select id="g5" name="role">${["Portiere","Difensore","Centrocampista","Attaccante","Giocatore"].map(r => `<option ${b.role === r ? "selected" : ""}>${r}</option>`).join("")}</select></div>
    <div class="voce"><label for="g6">Foto, solo se il giocatore è d'accordo</label><input id="g6" type="file" accept="image/*">${b.photo ? `<div class="riga-btn">${TL.volto(b,c,54,b.photo)}<button type="button" class="link" data-viafoto="1">Togli la foto</button></div>` : ""}</div></div>
    <p class="muto piccolo">Nome, numero, ruolo e foto diventano pubblici solo quando l'organizzazione conferma l'iscrizione. La data di nascita la vedete tu e l'organizzazione.</p>
    <label class="spunta"><input name="consent" type="checkbox" required ${b.consent ? "checked" : ""} ${dis}><span>Ho dato al giocatore, o a un genitore se è minorenne, l'<a href="privacy.html" target="_blank" rel="noopener">informativa privacy</a>. Se carico la foto, mi ha dato il consenso a pubblicarla.</span></label>
    ${ui.errForm ? `<p class="errore">${esc(ui.errForm)}</p>` : ""}<div class="riga-btn"><button class="btn vespa" ${ui.occupato ? "disabled" : ""}>${ui.occupato ? "Invio…" : f ? "Salva le modifiche" : "Invia la domanda"}</button>${f ? `<button type="button" class="btn" data-annulla="1">Annulla</button>` : ""}</div></form>`;
}
function vInd(){
  const I = ui.capInfo; if(!I) return vuoto("Caricamento…","");
  const ap = I.unavail_open, no = ap ? "" : "disabled";
  if(!I.days.length) return vuoto("Giornate non ancora pubblicate","Potrai segnare i giorni quando l'organizzazione fissa le date.");
  return `<p>${ap ? "Segna i giorni o gli orari in cui la squadra <b>non può</b> giocare: il calendario ne terrà conto." : "<b>La raccolta è chiusa.</b> Queste sono le indisponibilità che avete segnato."}</p>${I.unavail_note ? `<p class="nota" style="margin-top:12px">${esc(I.unavail_note)}</p>` : ""}
  ${I.days.map(d => { const u = ui.ind[d.day] || {modo:"ok",ore:[]}; return `<div class="gg"><div class="capo" style="margin:0"><h4>${esc(maiusc(dataIt(d.day)))}</h4><span class="muto">${esc(d.phase)}</span></div>
    <div class="scelte">${[["ok","Ci siamo"],["tutto","Non possiamo"],["ore","Solo certi orari no"]].map(([v,l]) => `<label class="${v === "tutto" ? "no" : ""}"><input type="radio" name="m-${d.day}" value="${v}" data-ing="${d.day}" ${u.modo === v ? "checked" : ""} ${no}>${l}</label>`).join("")}</div>
    ${u.modo === "ore" ? `<div class="scelte">${I.slots.map(o => `<label class="no"><input type="checkbox" data-ino="${o}" data-ing="${d.day}" ${u.ore.includes(o) ? "checked" : ""} ${no}>No alle ${o}</label>`).join("")}</div>` : ""}</div>`; }).join("")}
  ${ui.errInd ? `<p class="errore" style="margin-top:12px">${esc(ui.errInd)}</p>` : ""}${ap ? `<div class="barra-salva"><button class="btn vespa largo" data-salvaind="1" ${ui.indMod && !ui.occupato ? "" : "disabled"}>${ui.occupato ? "Salvataggio…" : ui.indMod ? "Salva le indisponibilità" : "Tutto salvato"}</button></div>` : ""}`;
}

/* ---- Schede ---- */
function schedaGioc(id){
  const p = gioc(id); if(!p) return ""; const t = sq(p.team_id), s = statistiche()[id] || {g:0,a:0,y:0,r:0,mvp:0}, f = fotoDi(p);
  return `<div class="corpo"><div class="gioc fig" style="${colori(t)}"><span class="foto">${f ? `<img src="${esc(f)}" alt="">` : ""}<span class="no">${p.shirt_number}</span></span><div><h2>${esc(nome(p))}</h2><p>${esc(p.role)}, ${esc(t?.name)}</p></div></div>
    <div class="numeri"><div><b>${s.g}</b><span>gol</span></div><div><b>${s.a}</b><span>assist</span></div><div><b>${s.mvp}</b><span>migliore</span></div><div><b>${s.y}</b><span>gialli</span></div><div><b>${s.r}</b><span>rossi</span></div></div>
    <button class="btn largo" data-chiudi="1">Chiudi</button></div>`;
}
function schedaPartita(id){
  const m = D.matches.find(x => x.id === id); if(!m || !valida(m)) return "";
  const E = m.status === "scheduled" ? [] : evDi(id), w = m.status === "finished" && !m.vote_open ? migliore(m) : null, v = m.status === "finished" && m.vote_open && (m.nominees||[]).length;
  const T = e => { const p = gioc(e.player_id), as = gioc(e.assist_id); return `${e.type === "yellow" ? `<i class="cart" role="img" aria-label="Ammonito"></i> ` : e.type === "red" ? `<i class="cart rosso" role="img" aria-label="Espulso"></i> ` : ""}<b>${isGol(e) && !p ? "Gol" : esc(nome(p) || "Giocatore")}</b>${e.type === "own_goal" ? "<small>autogol</small>" : as ? `<small>assist di ${esc(nome(as))}</small>` : ""}`; };
  return `${TL.campo(m, sq(m.home_id), sq(m.away_id), ris(m))}<div class="corpo"><p class="muto">${esc([m.phase, m.kickoff ? maiusc(dataIt(giornoDi(m.kickoff)))+" alle "+oraDi(m.kickoff) : "", m.venue].filter(Boolean).join(", "))}</p>
    ${E.length ? `<div class="cronaca">${E.map(e => `<div class="ev"><span class="l">${e.team_id === m.home_id ? T(e) : ""}</span><span class="m">${e.minute ? e.minute+"'" : ""}</span><span>${e.team_id === m.away_id ? T(e) : ""}</span></div>`).join("")}</div>` : m.status !== "scheduled" ? "<p>Ancora nessun gol.</p>" : ""}
    ${w ? `<div class="graduatoria">${rigaGioc(w,"","",m.mvp_id ? "Migliore in campo, scelto dall'organizzazione" : "Migliore in campo")}</div>` : ""}${v ? `<button class="btn vespa largo" data-tab="vota" data-votem="${m.id}">${mieiVoti[m.id] ? "Guarda la votazione" : "Vota il migliore in campo"}</button>` : ""}<button class="btn largo" data-chiudi="1">Chiudi</button></div>`;
}
function disegnaScheda(){
  const d = $("#scheda"), h = ui.scheda ? (ui.scheda.tipo === "g" ? schedaGioc : schedaPartita)(ui.scheda.id) : "";
  if(!h){ ui.scheda = null; if(d.open) d.close(); return; }
  if(d.dataset.h !== h || !d.open){ const s = d.scrollTop; d.innerHTML = h; d.dataset.h = h; if(!d.open){ d.showModal(); d.scrollTop = 0; } else d.scrollTop = s; }
}
$("#scheda").addEventListener("close", () => { ui.scheda = null; });
$("#scheda").addEventListener("click", e => { if(e.target.id === "scheda") e.target.close(); });

/* ================= Disegno ================= */
let ultimo = "", tT, disegnando = false;
function tra(){ clearTimeout(tT); tT = setTimeout(disegna,150); }
function disegna(){
  const n = daVotare().length;
  const im = A(), rad = document.documentElement.style; if(rad.getPropertyValue("--vespa") !== im.colore){ rad.setProperty("--vespa",im.colore); $('meta[name="theme-color"]').content = im.colore; }
  const h1 = $(".titolo h1"), s1 = $(".titolo span"); if(h1.textContent !== im.titolo){ h1.textContent = im.titolo; h1.classList.toggle("lungo",im.titolo.length > 18); document.title = im.titolo; } if(s1.textContent !== im.sotto) s1.textContent = im.sotto;
  if(im.via.includes(ui.tab) && ui.tab !== "capitani") ui.tab = "home"; $("#capbtn").hidden = im.via.includes("capitani");
  $("#nav").innerHTML = NAV.filter(([k]) => !im.via.includes(k)).map(([k,l]) => `<button data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ""}>${l}${k === "vota" && n ? `<span class="n" aria-label="${n} da votare">${n}</span>` : ""}</button>`).join("");
  $("#capbtn").classList.toggle("qui", ui.tab === "capitani");
  let h = D.info.announcement ? `<aside class="striscia"><p>${esc(D.info.announcement)}</p></aside>` : "";
  h += pronto ? ({home:vHome,partite:vPartite,classifiche:vClassifiche,squadre:vSquadre,vota:vVota,capitani:vCapitani})[ui.tab]()
    : sez(guasto ? vuoto("Dati non disponibili", `${esc(guasto)} <button class="link" data-riprova="1">Riprova</button>`) : vuoto("Carico il torneo…",""));
  if(h !== ultimo){
    const a = document.activeElement, id = a && a.id, sel = a && a.type === "text" ? a.selectionStart : null, gi = $(".giorni")?.scrollLeft, li = $(".linguette")?.scrollLeft;
    disegnando = true; try { $("#vista").innerHTML = ultimo = h; } finally { disegnando = false; }
    if(gi) $(".giorni") && ($(".giorni").scrollLeft = gi); else $(".giorni [aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"center"});
    if(li && $(".linguette")) $(".linguette").scrollLeft = li;
    if(id && id !== "scheda"){ const el = document.getElementById(id); if(el && el !== document.activeElement){ el.focus({preventScroll:true}); if(sel != null) try { el.setSelectionRange(sel,sel); } catch(e){} } }
  }
  disegnaScheda();
}

/* ================= Aggiornamenti (pensati per tanti telefoni insieme) =================
   Tempo reale: arriva solo la riga cambiata. Se non c'è, controllo leggero ogni ~40 s.
   I controlli sono sfalsati a caso tra i telefoni. */
let tI, pieno = 0, vivo = false, maiVivo = true, via = 0;
const sfalsa = ms => ms*(.8+Math.random()*.4);
async function ricarica(){ try { D = await api.carica(); if(bozzaApp) D.info.app = bozzaApp; pronto = true; guasto = null; pieno = Date.now(); } catch(e){ guasto = msgErrore(e); } disegna(); }
async function diretta(){ try { const {matches,events} = await api.diretta(), ids = new Set(matches.map(m => m.id));
  D.matches = D.matches.filter(m => !ids.has(m.id)).concat(matches).sort(perInizio); D.events = D.events.filter(e => !ids.has(e.match_id)).concat(events); tra(); } catch(e){} }
async function aggVoti(solo){ const ids = solo || votabili().map(m => m.id); if(!ids.length) return; try { const r = await api.voti(ids); D.votes = D.votes.filter(v => !ids.includes(v.match_id)).concat(r); tra(); } catch(e){} }
function cambio(p){
  if(!p || !p.table) return ricarica();
  const nomeT = {matches:"matches",events:"events",tournament_days:"days"}[p.table], n = p.new || {}, v = p.old || {}, canc = p.eventType === "DELETE";
  if(p.table === "info"){ if(!canc){ if(n.updated_at !== D.info.updated_at){ clearTimeout(tI); tI = setTimeout(ricarica, sfalsa(15000)); } D.info = {...D.info,...n}; } }   // squadre e rose cambiate dal gestionale
  else if(nomeT){ const k = nomeT === "days" ? "day" : "id", a = D[nomeT], i = a.findIndex(x => x[k] === (canc ? v[k] : n[k]));
    if(canc){ if(i >= 0) a.splice(i,1); } else if(i >= 0) a[i] = {...a[i],...n}; else { a.push(n); if(nomeT === "matches" && !valida(n)) setTimeout(ricarica, sfalsa(3000)); }
    if(nomeT === "matches"){ a.sort(perInizio); if(n.status === "finished" && (n.nominees||[]).length) setTimeout(() => aggVoti([n.id]), sfalsa(2500)); }
    if(nomeT === "days") a.sort((x,y) => x.day.localeCompare(y.day)); }
  tra();
}
(function giro(){ setTimeout(async () => { if(!document.hidden){ if(!pronto || Date.now()-pieno > 18e5) await ricarica(); else if(!vivo) await diretta(); } giro(); }, sfalsa(pronto && vivo ? 6e4 : pronto ? 4e4 : 8e3)); })();
(function giroVoti(){ setTimeout(async () => { if(!document.hidden) await aggVoti(); giroVoti(); }, sfalsa(2e4)); })();
setInterval(() => TL.aggiornaOrologi(D.matches), 5000);
document.addEventListener("visibilitychange", () => { if(document.hidden){ via = Date.now(); return; } const d = Date.now()-via; if(d > 18e5) ricarica(); else if(d > 15e3) diretta(); });

/* ================= Azioni ================= */
function vai(t){ if(!TABS.includes(t)) return; ui.tab = t; ui.team = null; ui.scheda = null; history.replaceState(null,"",location.pathname+location.search+"#"+t); disegna(); scrollTo(0,0); }
async function aggCap(){
  const a = {p_code:ui.codice}, [g,i] = await Promise.all([api.rpc("captain_players",a), api.rpc("captain_info",a)]); ui.capGioc = g || []; ui.capInfo = i;
  if(!ui.indMod){ ui.ind = {}; i.days.forEach(d => ui.ind[d.day] = {modo:"ok",ore:[]}); i.unavailability.forEach(u => { const x = ui.ind[u.day] ||= {modo:"ok",ore:[]}; if(u.slot === "*") x.modo = "tutto"; else if(x.modo !== "tutto"){ x.modo = "ore"; x.ore.push(u.slot); } }); }
}
async function occupa(f){ if(ui.occupato) return; ui.occupato = true; disegna(); try { return await f(); } finally { ui.occupato = false; disegna(); } }
document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if(!b) return; const d = b.dataset;
  if(d.chiudi) return $("#scheda").close();
  if(d.votem){ ui.votoM = d.votem; ui.votoP = null; } if(d.grad) ui.grad = d.grad;
  if(d.tab) return vai(d.tab);
  if(d.votem || d.grad) return disegna();
  if(d.riprova) return ricarica();
  if(d.giorno){ ui.giorno = d.giorno; return disegna(); }
  if(d.team){ ui.tab = "squadre"; ui.team = d.team; disegna(); return scrollTo(0,0); }
  if(d.indietro){ ui.team = null; disegna(); return scrollTo(0,0); }
  if(d.player){ ui.scheda = {tipo:"g",id:d.player}; return disegnaScheda(); }
  if(d.match){ ui.scheda = {tipo:"p",id:d.match}; return disegnaScheda(); }
  if(d.scegli){ ui.votoP = d.scegli; return disegna(); }
  if(d.invia && ui.votoP) return occupa(async () => { const m = ui.votoM, p = ui.votoP;
    try { const ok = await api.rpc("cast_vote",{p_match:m,p_player:p,p_voter:votante}); mieiVoti[m] = p; memoria.set("leve-myvotes",mieiVoti); ui.votoP = null; toast(ok ? "Voto registrato" : "Da questo telefono avevi già votato"); await aggVoti([m]); } catch(x){ toast(msgErrore(x),true); } });
  if(d.captab){ ui.capTab = d.captab; return disegna(); }
  if(d.esci){ Object.assign(ui,{cap:null,codice:null,capGioc:[],capInfo:null,ind:{},indMod:false,mod:null,bozza:null}); try { sessionStorage.removeItem("leve-cap"); } catch(x){} return disegna(); }
  if(d.modifica){ ui.mod = d.modifica; ui.bozza = null; ui.errForm = ""; disegna(); return $("#fGioc").scrollIntoView({block:"start"}); }
  if(d.annulla){ ui.mod = null; ui.bozza = null; ui.errForm = ""; return disegna(); }
  if(d.viafoto){ (ui.bozza ||= {}).photo = ""; return disegna(); }
  if(d.ritira){ if(ui.togli !== d.ritira){ ui.togli = d.ritira; return disegna(); }
    return occupa(async () => { try { await api.rpc("captain_delete_player",{p_code:ui.codice,p_player_id:d.ritira}); toast("Domanda ritirata"); await aggCap(); } catch(x){ toast(msgErrore(x),true); } ui.togli = null; }); }
  if(d.salvaind) return occupa(async () => { ui.errInd = ""; const it = {}; Object.entries(ui.ind).forEach(([g,u]) => it[g] = u.modo === "tutto" ? ["*"] : u.modo === "ore" ? u.ore : []);
    try { await api.rpc("captain_save_unavailability",{p_code:ui.codice,p_items:it}); ui.indMod = false; toast("Indisponibilità salvate"); await aggCap(); } catch(x){ ui.errInd = msgErrore(x); } });
});
document.addEventListener("input", e => { const el = e.target;
  if(el.id === "codice") ui.codiceTxt = el.value;
  if(el.closest("#fGioc") && el.name) (ui.bozza ||= {})[el.name] = el.type === "checkbox" ? el.checked : el.value; });
document.addEventListener("change", async e => { const el = e.target; if(disegnando) return;
  if(el.id === "filtro"){ ui.filtro = el.value; if(el.value) ui.giorno = "tutte"; return disegna(); }
  if(el.id === "g6" && el.files[0]){ try { (ui.bozza ||= {}).photo = await TL.immagine(el.files[0],256,true); ui.errForm = ""; } catch(x){ ui.errForm = x.message; } return disegna(); }
  const g = el.dataset.ing; if(!g) return; const u = ui.ind[g] ||= {modo:"ok",ore:[]};
  if(el.dataset.ino) u.ore = el.checked ? [...new Set([...u.ore,el.dataset.ino])] : u.ore.filter(x => x !== el.dataset.ino); else u.modo = el.value;
  ui.indMod = true; ui.errInd = ""; disegna(); });
document.addEventListener("submit", e => { e.preventDefault();
  if(e.target.id === "fLogin"){ const c = ui.codiceTxt.trim().toUpperCase(); if(!c) return;
    return occupa(async () => { ui.errLogin = ""; try { const t = await api.rpc("captain_login",{p_code:c}); if(!t) ui.errLogin = "Codice non riconosciuto. Controlla di averlo copiato tutto o chiedilo all'organizzazione.";
      else { ui.codice = c; await aggCap(); ui.cap = t; ui.codiceTxt = ""; try { sessionStorage.setItem("leve-cap",c); } catch(x){} } } catch(x){ ui.errLogin = msgErrore(x); } }); }
  if(e.target.id === "fGioc"){ const f = ui.mod && ui.capGioc.find(p => p.id === ui.mod), b = {role:"Portiere",...(f||{}),...(ui.bozza||{})};
    const p = {first_name:(b.first_name||"").trim(),last_name:(b.last_name||"").trim(),birth_date:b.birth_date,shirt_number:parseInt(b.shirt_number,10),role:b.role,consent:!!b.consent};
    if(f) p.id = f.id; if(ui.bozza && "photo" in ui.bozza) p.photo = ui.bozza.photo;
    return occupa(async () => { ui.errForm = ""; try { await api.rpc("captain_save_player",{p_code:ui.codice,p_player:p}); toast(f ? "Modifiche salvate" : "Domanda inviata"); ui.mod = null; ui.bozza = null; await aggCap(); } catch(x){ ui.errForm = msgErrore(x); } }); }
});

/* Anteprima dentro il gestionale: mostra le impostazioni mentre si scrivono, senza salvarle */
const anteprima = /[?&]anteprima\b/.test(location.search) && parent !== window; let bozzaApp = null;
if(anteprima){ addEventListener("message", e => { if(e.source !== parent || e.origin !== location.origin || !e.data || !e.data.leveApp) return; bozzaApp = e.data.leveApp; D.info = {...D.info, app:bozzaApp}; disegna(); }); }

/* ================= Avvio ================= */
const h0 = location.hash.slice(1); if(TABS.includes(h0)) ui.tab = h0;
disegna(); ricarica();
const ch = sb.channel("torneo"); ["matches","events","info","tournament_days"].forEach(t => ch.on("postgres_changes",{event:"*",schema:"public",table:t},cambio));
ch.subscribe(s => { const era = vivo; vivo = s === "SUBSCRIBED"; if(vivo && !era && !maiVivo && pronto) setTimeout(diretta, sfalsa(2000)); if(vivo) maiVivo = false; });
let cc = null; try { cc = sessionStorage.getItem("leve-cap"); } catch(x){}
if(cc) (async () => { try { const t = await api.rpc("captain_login",{p_code:cc}); if(t){ ui.codice = cc; await aggCap(); ui.cap = t; disegna(); } } catch(x){} })();
if(anteprima) parent.postMessage({levePronta:1}, location.origin);
if(!anteprima && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
