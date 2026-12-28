/* Excel e CSV: la libreria per Excel si carica solo quando serve. */
const FILE = (() => {
"use strict";
let caricata;
const excel = () => caricata ||= new Promise((ok,no) => { const s = document.createElement("script"); s.src = "exceljs.min.js"; s.onload = () => ok(window.ExcelJS); s.onerror = () => { caricata = null; no(new Error("Non riesco a caricare la parte per Excel. Controlla la connessione.")); }; document.head.append(s); });
function scarica(nome, pezzi, tipo){ const a = document.createElement("a"), u = URL.createObjectURL(new Blob(pezzi,{type:tipo})); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u),6e4); }
const testo = v => v == null ? "" : Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "sì" : "no") : v;
/* fogli = {Nome: [ {colonna: valore}, … ]} */
async function xlsx(nome, fogli, evidenzia){
  const X = await excel(), wb = new X.Workbook();
  Object.entries(fogli).forEach(([titolo,righe]) => { const ws = wb.addWorksheet(titolo.slice(0,31)), col = righe.length ? Object.keys(righe[0]) : ["Nessun dato"];
    ws.addRow(col); righe.forEach(r => ws.addRow(col.map(c => testo(r[c]))));
    ws.getRow(1).eachCell(c => { c.font = {bold:true,color:{argb:"FF15130E"}}; c.fill = {type:"pattern",pattern:"solid",fgColor:{argb:"FFFFB81C"}}; c.alignment = {vertical:"middle",wrapText:true}; });
    ws.views = [{state:"frozen",ySplit:1,xSplit:titolo === "Tabella" ? 2 : 0}];
    col.forEach((c,i) => ws.getColumn(i+1).width = Math.min(60,Math.max(10,...[c,...righe.map(r => testo(r[c]))].map(x => String(x).length+3))));
    if(evidenzia) ws.eachRow((r,n) => n > 1 && r.eachCell(c => { const v = String(c.value ?? ""), k = v === "Tutto il giorno" ? "FFFBDCD9" : /^\d\d:\d\d/.test(v) ? "FFFFF0D2" : null; if(k) c.fill = {type:"pattern",pattern:"solid",fgColor:{argb:k}}; })); });
  scarica(nome,[await wb.xlsx.writeBuffer()],"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
function csv(nome, righe){                           // ";" e BOM: Excel in italiano lo apre già diviso in colonne
  const col = Object.keys(righe[0] || {}), c = v => { v = testo(v); if(typeof v === "number") return String(v).replace(".",","); if(/^[=+\-@]/.test(v)) v = "'"+v; return /[;"\n]/.test(v) ? `"${v.replace(/"/g,'""')}"` : v; };
  scarica(nome,["\ufeff"+[col,...righe.map(r => col.map(k => r[k]))].map(r => r.map(c).join(";")).join("\r\n")],"text/csv;charset=utf-8");
}
async function leggi(file){                          // -> {righe:[testo]} oppure {tabella:[[celle]]}
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf);
  if(b[0] === 0x50 && b[1] === 0x4b){ const X = await excel(), wb = new X.Workbook(); await wb.xlsx.load(buf); const ws = wb.getWorksheet("Elenco") || wb.worksheets[0], t = [];
    ws.eachRow(r => { const v = []; for(let i = 1; i <= ws.columnCount; i++){ const x = r.getCell(i).value; v.push(x instanceof Date ? (x.getUTCFullYear() < 1901 ? x.toISOString().slice(11,16) : x.toISOString().slice(0,10)) : x && typeof x === "object" ? r.getCell(i).text : x ?? ""); } t.push(v); }); return {tabella:t}; }
  let s; try { s = new TextDecoder("utf-8",{fatal:true}).decode(buf); } catch(e){ s = new TextDecoder("windows-1252").decode(buf); }
  return {righe:s.replace(/^\ufeff/,"").split(/\r?\n/)};
}
return {xlsx, csv, leggi};
})();
