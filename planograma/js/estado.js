/* Planograma Mobile — ESTADO DOS DADOS + memória do aparelho (IndexedDB e concluídos no localStorage).
   Ordem de carregamento (index.html): leitura → estado → base → telas → encarte → oferta → pedido → arquivos → nuvem.
   Todos são scripts comuns que compartilham o mesmo escopo global, então a ORDEM importa. */

/* ⏱ v89 — CRONÔMETRO DA ABERTURA: só MEDE (não muda nada do app). O relatório fica em Dados › Aplicativo (js/diag.js).
   Os tempos contam desde que o Chrome começou a abrir a página (performance.now). Fica aqui no começo para pegar a abertura do banco. */
const DG={et:[],idb:{},lt:[],ev:[]};
function dgM(n){try{DG.et.push([n,performance.now()])}catch{}}
try{const dgObs=(tipo,fn,ex)=>{try{new PerformanceObserver(l=>l.getEntries().forEach(fn)).observe({type:tipo,buffered:true,...(ex||{})});return true}catch{return false}};
  const dgAlvo=e=>{try{const t=e.target,b=t&&t.closest&&t.closest('button,a,label,[data-s],.item-content');return b?(b.getAttribute('aria-label')||b.textContent||'').replace(/\s+/g,' ').trim().slice(0,28):''}catch{return ''}};
  /* travamentos: long-animation-frame (Chrome 123+) diz QUAL script travou; nos mais antigos fica o longtask, só com a duração */
  if(!dgObs('long-animation-frame',e=>{if(e.duration>=80&&DG.lt.length<80)DG.lt.push({s:e.startTime,d:e.duration,sc:(e.scripts||[]).slice().sort((a,b)=>b.duration-a.duration).slice(0,2).map(x=>({f:x.sourceFunctionName||'',u:String(x.sourceURL||'').split('/').pop().split('?')[0],i:String(x.invoker||'').slice(0,40),d:x.duration,fd:x.forcedStyleAndLayoutDuration||0}))})}))
    dgObs('longtask',e=>{if(DG.lt.length<80)DG.lt.push({s:e.startTime,d:e.duration,sc:[]})});
  /* toques que demoraram a responder (o botão afunda mas a tela não troca) */
  const dgToq={};   // 1 linha por toque (o mesmo toque gera pointerdown, pointerup e click): fica o mais demorado
  dgObs('event',e=>{if(e.duration<150||!/^(pointerdown|pointerup|click|keydown)$/.test(e.name))return;const k=e.interactionId||e.startTime,v={n:e.name,s:e.startTime,esp:e.processingStart-e.startTime,d:e.duration,a:dgAlvo(e)};
    const i=dgToq[k];if(i==null){if(DG.ev.length<30){dgToq[k]=DG.ev.length;DG.ev.push(v)}}else if(v.d>DG.ev[i].d){v.a=v.a||DG.ev[i].a;DG.ev[i]=v}},{durationThreshold:104});
}catch{}
dgM('estado.js começou (Framework7 e leitura.js já rodaram)');
addEventListener('DOMContentLoaded',()=>dgM('todos os scripts rodaram (DOMContentLoaded)'));

let transitMap = {};   // { produto_code → { qt_transito } }
let transitLoaded = false;
/* Análise de Estoque (relatório com MDV e cobertura reais) */
let estoqueMap={},estoqueLoaded=false;

const IDB_NAME    = 'PlanogramaDB';
const IDB_VERSION = 1;
const IDB_STORE   = 'files';

let idb = null; // will hold the opened IDBDatabase

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = e => {
      e.target.result.createObjectStore(IDB_STORE, { keyPath:'id' });
    };
    req.onsuccess = e => { idb = e.target.result; resolve(idb); };
    req.onerror   = e => reject(e.target.error);
  });
}

function idbSave(record) {
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(record);
    tx.oncomplete = resolve;
    tx.onerror    = e => reject(e.target.error);
  });
}

function idbGet(id) {
  return new Promise((resolve, reject) => {
    const tx  = idb.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(id);
    req.onsuccess = e => resolve(e.target.result || null);
    req.onerror   = e => reject(e.target.error);
  });
}

let lsKey  = 'planograma_done_default';
let doneSet = new Set();

/* v83: "dia novo" de verdade = já havia um planograma de OUTRO dia neste aparelho e o novo é de data MAIOR.
   Aparelho novo (chave padrão), dados limpos ou arquivo mais antigo NÃO limpam os concluídos (antes apagava os do Pedido de todos). */
const dataNum=s=>{const m=/(\d\d)\/(\d\d)\/(\d{4})/.exec(String(s||''));return m?+(m[3]+m[2]+m[1]):0};
/* v1.1: "dia novo" = mais novo que o MAIOR dia que já passou por este aparelho (antes comparava só com o anterior: carregar o planograma
   de ontem por engano e depois o de hoje apagava os feitos e concluídos de HOJE) */
const LSMAXD='planograma_maxdia',maxDia=()=>{try{return +localStorage.getItem(LSMAXD)||0}catch{return 0}};
const diaNovo=(kA,mA,mN)=>{const n=dataNum(mN&&mN.date),a=dataNum(mA&&mA.date),mx=Math.max(maxDia(),a);
  const novo=!!kA&&kA!=='planograma_done_default'&&kA!==lsKey&&n>mx&&a>0;
  if(n>maxDia())try{localStorage.setItem(LSMAXD,String(n))}catch{}
  return novo};
function lsKeyFor(filial, date) {
  const slug = (filial + '_' + date).replace(/[^a-zA-Z0-9]/g,'_').toLowerCase();
  return 'planograma_done_' + (slug || 'default');
}

function lsLoad()  {
  try { doneSet = new Set(JSON.parse(localStorage.getItem(lsKey) || '[]')); }
  catch { doneSet = new Set(); }
}
function lsSave()  {
  try { localStorage.setItem(lsKey, JSON.stringify([...doneSet])); } catch {}
  // Write to Firebase live/done (fire-and-forget — UI already updated locally)
  cloudWriteDone();
}
function lsClear() {
  doneSet.clear();
  try { localStorage.removeItem(lsKey); } catch {}
  cloudWriteDone();
}

let allRecords=[],planoRecs=[];   // planoRecs = só o que veio do planograma · allRecords = planograma + itens só da Cobertura
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* v72 — ABERTURA: abre o banco e já pede ao aparelho os registros da abertura enquanto o Framework7 ainda está iniciando.
   O boot() (nuvem.js) usa estas mesmas promessas. */
const BOOT_IDS=['carimbo','estoque','transitmeta','encarte','current',...[0,1,2,3,4,5,6].flatMap(w=>['oferta-d'+w,'panfleto-d'+w])];
const bootPre=(async()=>{try{await idbOpen()}catch{}dgM('banco do aparelho aberto');const m=new Map();
  if(idb)for(const id of BOOT_IDS){const a=performance.now();   // ⏱ v89: anota quando cada registro chegou
    m.set(id,new Promise(r=>{try{idbGet(id).then(v=>{DG.idb[id]={a,b:performance.now(),tem:!!v};r(v)},()=>r(null))}catch{r(null)}}))}
  return m})();
