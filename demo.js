/* Database finto per la modalità di prova (?demo): stesso linguaggio di Supabase,
   ma i dati restano in questo browser. App e gestionale di prova condividono gli
   stessi dati: segni un gol nel gestionale e lo vedi nell'app. */
const CODICE_DEMO = "LEV-DEMO2027";
const clientDemo = (() => {
"use strict";
const CHIAVE = "leve-demo-4";
let DB = null; const ascolto = [];
const canale = "BroadcastChannel" in window ? new BroadcastChannel(CHIAVE) : null;
const pigro = () => new Promise(r => setTimeout(r, 25));

function crea(){
  let seme = 11; const r = () => (seme = seme*16807 % 2147483647)/2147483647, pick = a => a[Math.floor(r()*a.length)];
  const u = () => TL.uuid();
  const COL = {1975:["#8ec3dd","#15130e"],1985:["#ffb81c","#15130e"],1996:["#c0392b","#ffffff"],1997:["#1d7a4c","#ffffff"],1998:["#5b3fa8","#ffb81c"],1999:["#0b5cad","#ffffff"],2000:["#15130e","#ffffff"],
    2002:["#e2571c","#15130e"],2003:["#12907a","#ffffff"],2004:["#d83a86","#15130e"],2005:["#f4e04d","#0b3d6e"],2006:["#22344a","#ff6b5e"],2007:["#ffffff","#0b5cad"],2008:["#6b4430","#ffb81c"]};
  const N = "Luca Marco Andrea Davide Matteo Simone Federico Alessandro Giorgio Paolo Nicolò Tommaso Riccardo Filippo Stefano Lorenzo Gabriele Pietro".split(" ");
  const C = "Rossi Bianchi Ferri Galli Conti Marini Greco Lombardi Moretti Barbieri Fontana Santoro Mariani Rinaldi Caruso Gatti Leone Villa Colombo Testa Serra Pellegrini".split(" ");
  const R = ["Portiere","Difensore","Difensore","Centrocampista","Centrocampista","Attaccante","Attaccante","Centrocampista"];
  const db = {teams:[],team_codes:[],players:[],player_private:[],matches:[],events:[],votes:[],tournament_days:[],unavailability:[],
    info:[{id:1,announcement:"Anteprima con dati di esempio.",fee_amount:20,unavail_open:true,unavail_note:"Inserite le indisponibilità entro domenica 16 maggio.",slots:["19:30","20:30","21:30","22:30"],format:"gironi",qualified:4,app:{}}]};
  Object.entries(COL).forEach(([leva,[color,color2]], i) => {
    const t = {id:u(),name:"Leva "+leva,leva,color,color2,logo:null,group_name:i%2?"B":"A"}; db.teams.push(t);
    db.team_codes.push({team_id:t.id, code:i ? "LEV-ESEMPIO"+(10+i) : CODICE_DEMO});
    [1,3,5,6,8,9,10,11].forEach((n,k) => { const passo = i === 0 ? [3,3,3,3,3,2,2,1][k] : i === 3 && k > 5 ? 1 : 3, p = {id:u(),team_id:t.id,first_name:pick(N),last_name:pick(C),shirt_number:n,role:R[k],photo:null,status:passo===3?"approved":"pending"};
      db.players.push(p); db.player_private.push({player_id:p.id,birth_date:`${leva}-0${1+Math.floor(r()*8)}-1${Math.floor(r()*9)}`,consent:true,csi_ok:passo>1,csi_number:passo>1?"CSI-"+Math.floor(1e5+r()*9e5):null,paid:passo===3,paid_amount:passo===3?20:null,paid_method:passo===3?"Contanti":null,admin_note:null}); });
  });
  // giornate attorno a oggi, così la demo sembra una serata del torneo
  const inizio = TL.piuGiorni(TL.oggi(), -4);
  [0,2,4,7,9,11,14,16,18].forEach((d,i) => db.tournament_days.push({day:TL.piuGiorni(inizio,d), phase:i<7?"Prima fase":"Fase finale"}));
  const G = {A:db.teams.filter(t=>t.group_name==="A"), B:db.teams.filter(t=>t.group_name==="B")};
  for(let g=0; g<7; g++) for(let s=0; s<4; s++){ const k = s%2 ? "B" : "A", q = G[k], j = Math.floor(s/2);
    const a = q[(g+j+1)%7], b = q[(g+6-j)%7];
    db.matches.push({id:u(),phase:"Girone "+k,round:g+1,home_id:a.id,away_id:b.id,kickoff:TL.isoRoma(db.tournament_days[g].day, db.info[0].slots[s]),venue:"Campo comunale",status:"scheduled",minute:0,clock_start:null,home_pens:null,away_pens:null,vote_open:false,nominees:null}); }
  const rosa = id => db.players.filter(p => p.team_id===id && p.status==="approved"), ora = new Date().toISOString();
  const riempi = (m,k,max) => { for(let i=0;i<k;i++){ const tid = r()<.5?m.home_id:m.away_id, l = rosa(tid).slice(1), s = pick(l), as = pick(l);
      db.events.push({id:u(),match_id:m.id,team_id:tid,player_id:s.id,assist_id:as!==s&&r()<.7?as.id:null,type:"goal",minute:2+Math.floor(r()*(max-2)),created_at:ora}); }
    if(r()<.7){ const tid = r()<.5?m.home_id:m.away_id; db.events.push({id:u(),match_id:m.id,team_id:tid,player_id:pick(rosa(tid)).id,assist_id:null,type:"yellow",minute:5+Math.floor(r()*(max-5)),created_at:ora}); } };
  db.matches.slice(0,9).forEach((m,i) => { m.status = "finished"; m.minute = 60; riempi(m, 2+Math.floor(r()*5), 60);
    if(i === 8) return;
    const c = [...rosa(m.home_id).slice(3,5), ...rosa(m.away_id).slice(4,6)]; m.nominees = c.map(p=>p.id); m.vote_open = i>=6;
    m.nominees.forEach((pid,k) => { for(let v=0; v<[14,9,6,3][(k+i)%4]; v++) db.votes.push({match_id:m.id,voter:u(),player_id:pid}); }); });
  const vivo = db.matches[9]; vivo.status = "live"; vivo.clock_start = new Date(Date.now()-36*6e4).toISOString(); vivo.kickoff = vivo.clock_start; riempi(vivo,3,35);
  db.unavailability.push({team_id:db.teams[0].id,day:db.tournament_days[4].day,slot:"*"},{team_id:db.teams[0].id,day:db.tournament_days[5].day,slot:"22:30"},{team_id:db.teams[5].id,day:db.tournament_days[4].day,slot:"19:30"});
  if(/[?&]unico\b/.test(location.search)){ db.info[0].format = "unico"; db.matches.forEach(m => m.phase = "Girone unico"); }
  if(/[?&]vuoto\b/.test(location.search)){ db.matches = []; db.events = []; db.votes = []; db.info[0].announcement = null; db.teams.forEach(t=>t.group_name=null);
    [0,2,4,7,9,11,14,16,18].forEach((d,i) => db.tournament_days[i].day = TL.piuGiorni("2027-05-24",d)); db.unavailability = []; }
  return db;
}
const temporanea = /[?&](unico|vuoto)\b/.test(location.search);
function apri(){ if(DB && temporanea) return DB; const s = temporanea ? null : TL.memoria.get(CHIAVE); DB = s && s.giorno === TL.oggi() ? s.db : crea(); if(!s || s.db !== DB) chiudi(); return DB; }
function chiudi(){ if(!temporanea) TL.memoria.set(CHIAVE, {giorno:TL.oggi(), db:DB}); }
function avvisa(){ chiudi(); canale && canale.postMessage(1); ascolto.forEach(f => f(null)); }
if(canale) canale.onmessage = () => { if(!temporanea) DB = null; ascolto.forEach(f => f(null)); };

function sincronizza(id){ const pr = DB.player_private.find(x=>x.player_id===id), p = DB.players.find(x=>x.id===id); if(pr && p) p.status = pr.forced || pr.csi_ok && pr.paid ? "approved" : p.status==="rejected" ? "rejected" : "pending"; }
function cascata(){ const T = new Set(DB.teams.map(t=>t.id)); ["team_codes","players","unavailability"].forEach(k => DB[k] = DB[k].filter(x=>T.has(x.team_id)));
  DB.matches = DB.matches.filter(m=>T.has(m.home_id)&&T.has(m.away_id)); const P = new Set(DB.players.map(p=>p.id)), M = new Set(DB.matches.map(m=>m.id)), G = new Set(DB.tournament_days.map(d=>d.day));
  DB.player_private = DB.player_private.filter(x=>P.has(x.player_id)); DB.events = DB.events.filter(e=>M.has(e.match_id)); DB.votes = DB.votes.filter(v=>M.has(v.match_id)&&P.has(v.player_id));
  DB.events.forEach(e => { if(!P.has(e.player_id)) e.player_id = null; if(!P.has(e.assist_id)) e.assist_id = null; }); DB.unavailability = DB.unavailability.filter(x=>G.has(x.day)); DB.matches.forEach(m => { if(m.mvp_id && !P.has(m.mvp_id)) m.mvp_id = null; }); }
const PK = {tournament_days:["day"],team_codes:["team_id"],player_private:["player_id"],unavailability:["team_id","day","slot"],votes:["match_id","voter"]};
function tabella(nome, app){
  if(nome === "vote_totals"){ const o = {}; DB.votes.forEach(v => { const k = v.match_id+v.player_id; (o[k] ||= {match_id:v.match_id,player_id:v.player_id,votes:0}).votes++; }); return Object.values(o); }
  let r = DB[nome]; if(nome === "players"){ if(app) r = r.filter(p=>p.status==="approved"); r.forEach(p=>p.has_photo=!!p.photo); } if(nome === "teams") r.forEach(t=>t.has_logo=!!t.logo);
  return r;
}
class Query {
  constructor(n, app){ this.n=n; this.app=app; this.f=[]; this.op="select"; }
  select(){ return this; } order(){ return this; }
  insert(v){ this.op="insert"; this.v=v; return this; } upsert(v){ this.op="upsert"; this.v=v; return this; }
  update(v){ this.op="update"; this.v=v; return this; } delete(){ this.op="delete"; return this; }
  eq(k,v){ this.f.push(x=>x[k]===v); return this; } neq(k,v){ this.f.push(x=>x[k]!==v); return this; }
  in(k,l){ this.f.push(x=>l.includes(x[k])); return this; } gte(k,v){ this.f.push(x=>x[k]>=v); return this; } lt(k,v){ this.f.push(x=>x[k]<v); return this; }
  async fai(){ await pigro(); apri(); const ok = x => this.f.every(f=>f(x));
    if(this.op === "select") return tabella(this.n, this.app).filter(ok);
    if(this.app) throw new Error("permission denied");
    let esito; const T = DB[this.n], pk = PK[this.n] || ["id"];
    if(this.op === "insert" || this.op === "upsert"){ esito = [].concat(this.v).map(v => {
        const c = pk[0] !== "id" && T.find(x=>pk.every(k=>x[k]===v[k])); if(c){ if(this.op==="insert") throw new Error("duplicate key"); return Object.assign(c,v); }
        if(this.n === "teams" && T.some(t=>t.name===v.name)) throw new Error("teams_name_key");
        const base = this.n==="matches" ? {status:"scheduled",minute:0,round:1,vote_open:false,nominees:null,home_pens:null,away_pens:null,clock_start:null,mvp_id:null} : this.n==="players" ? {status:"pending",photo:null,role:"Giocatore"} : {};
        if(this.n === "players" && T.some(p=>p.team_id===v.team_id&&p.shirt_number===v.shirt_number)) throw new Error("players_team_id_shirt_number_key");
        const x = {...(pk[0]==="id"?{id:TL.uuid()}:{}), ...base, ...v, created_at:new Date().toISOString()}; T.push(x); return x; }); if(this.n==="player_private") esito.forEach(x=>sincronizza(x.player_id)); }
    if(this.op === "update"){ esito = T.filter(ok); if(this.n==="players" && ("shirt_number" in this.v || "team_id" in this.v) && esito.some(e => T.some(p=>p!==e&&p.team_id===(this.v.team_id??e.team_id)&&p.shirt_number===(this.v.shirt_number??e.shirt_number)))) throw new Error("players_team_id_shirt_number_key"); esito.forEach(x => { Object.assign(x,this.v); if(this.n==="player_private") sincronizza(x.player_id); }); }
    if(this.op === "delete"){ esito = T.filter(ok); DB[this.n] = T.filter(x=>!ok(x)); cascata(); }
    esito = structuredClone(esito); avvisa(); return esito; }
  then(ok,no){ return this.fai().then(d=>({data:structuredClone(d),error:null}), e=>({data:null,error:e})).then(ok,no); }
}
const FN = {
  squadra(c){ const x = DB.team_codes.find(t=>t.code===String(c||"").trim().toUpperCase()); return x && DB.teams.find(t=>t.id===x.team_id); },
  esige(c){ const t = FN.squadra(c); if(!t) throw new Error("Codice squadra non valido"); return t; },
  captain_login:a => FN.squadra(a.p_code) || null,
  captain_players(a){ const t = FN.esige(a.p_code); return DB.players.filter(p=>p.team_id===t.id).sort((x,y)=>x.shirt_number-y.shirt_number).map(p=>({...DB.player_private.find(x=>x.player_id===p.id),...p})); },
  captain_info(a){ const t = FN.esige(a.p_code), i = DB.info[0]; return {fee:i.fee_amount,unavail_open:i.unavail_open,unavail_note:i.unavail_note,slots:i.slots,days:DB.tournament_days,unavailability:DB.unavailability.filter(x=>x.team_id===t.id)}; },
  captain_save_player(a){ const t = FN.esige(a.p_code), d = a.p_player; if(DB.players.some(p=>p.team_id===t.id&&p.shirt_number===d.shirt_number&&p.id!==d.id)) throw new Error(`Il numero ${d.shirt_number} è già usato da un altro giocatore della squadra`);
    let p = DB.players.find(x=>x.id===d.id), pr = p && DB.player_private.find(x=>x.player_id===p.id);
    if(!p){ p = {id:TL.uuid(),team_id:t.id,status:"pending",photo:null}; pr = {player_id:p.id,csi_ok:false,paid:false}; DB.players.push(p); DB.player_private.push(pr); }
    Object.assign(p,{shirt_number:d.shirt_number,role:d.role}); if("photo" in d) p.photo = d.photo||null;
    if(!pr.csi_ok){ Object.assign(p,{first_name:d.first_name,last_name:d.last_name}); Object.assign(pr,{birth_date:d.birth_date,consent:true}); if(p.status==="rejected") p.status="pending"; } avvisa(); return p.id; },
  captain_delete_player(a){ const t = FN.esige(a.p_code); DB.players = DB.players.filter(p=>!(p.id===a.p_player_id&&p.team_id===t.id)); cascata(); avvisa(); return true; },
  captain_save_unavailability(a){ const t = FN.esige(a.p_code); if(!DB.info[0].unavail_open) throw new Error("La raccolta delle indisponibilità è stata chiusa dall'organizzazione");
    Object.entries(a.p_items).forEach(([day,l]) => { DB.unavailability = DB.unavailability.filter(x=>!(x.team_id===t.id&&x.day===day)); (l.includes("*")?["*"]:l).forEach(slot=>DB.unavailability.push({team_id:t.id,day,slot})); }); avvisa(); return true; },
  cast_vote(a){ const m = DB.matches.find(x=>x.id===a.p_match); if(!m||!m.vote_open) throw new Error("La votazione per questa partita è chiusa"); if(DB.votes.some(v=>v.match_id===m.id&&v.voter===a.p_voter)) return false; DB.votes.push({match_id:m.id,voter:a.p_voter,player_id:a.p_player}); avvisa(); return true; },
  is_organizer:() => true,
  admin_save_unavailability(a){ Object.entries(a.p_items).forEach(([id,l]) => { DB.unavailability = DB.unavailability.filter(x=>x.team_id!==id).concat(l.map(([day,slot])=>({team_id:id,day,slot}))); }); avvisa(); return true; },
  admin_reset(a){ DB.votes=[]; DB.events=[]; if(a.p_kind==="risultati") DB.matches.forEach(m=>Object.assign(m,{status:"scheduled",minute:0,clock_start:null,home_pens:null,away_pens:null,nominees:null,vote_open:false,mvp_id:null})), DB.teams.forEach(t=>{ t.points_adj=0; t.points_note=null; }); else DB.matches=[];
    if(a.p_kind==="tutto"){ DB.teams=[]; DB.tournament_days=[]; Object.assign(DB.info[0],{announcement:null,unavail_open:true,unavail_note:null,format:"gironi",qualified:2}); cascata(); } avvisa(); return true; }
};
return chiave => { const app = chiave === "leve-app"; return {
  from:n => new Query(n, app),
  rpc:async (n,a) => { await pigro(); apri(); try { return {data:structuredClone(FN[n](a||{}) ?? null), error:null}; } catch(e){ return {data:null,error:e}; } },
  channel(){ const c = {on(_,__,f){ if(!c.f) ascolto.push(c.f=f); return c; }, subscribe(f){ f && f("SUBSCRIBED"); return c; }}; return c; }, removeChannel(){},
  auth:{ async getSession(){ return {data:{session:{user:{email:"prova@esempio.it"}}}}; }, async signInWithPassword(){ return {error:null}; }, async signOut(){ return {}; }, async updateUser(){ return {error:new Error("Nella prova la password non si cambia")}; } }
}; };
})();
