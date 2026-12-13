/* Planograma Mobile — RUPTURA DO CD (opcional, dez/2026): lista dos itens que o CD não atendeu por falta de estoque.
   Ordem de carregamento (index.html): … → pedido → precos → rupcd → arquivos → nuvem → …

   Relatório "Pedido Reposicao — ConsultaPedidoReposicao" (um arquivo por pedido/departamento, ex.: "Pedido 3186458 - MERCEARIA"):
     A * CB 01229897 ACUCAR DOCESUCAR EXTRA FINO 5K        0006    1,00    0,00    0,00 PRODUTO S/ ESTO       0,00    0,00     0,00     0,00
     └St └* └Cl └código  └descrição                       └emb   └solic. └atend. └NF     └motivo            └estoque └MDV    └cob.    └cob.tot
   → liga no planograma pelo CÓDIGO do produto. Estoque/MDV/cobertura do arquivo NÃO são usados (o app já tem os da Cobertura).

   Cada departamento fica separado: carregar de novo a MERCEARIA troca só a MERCEARIA (se o arquivo não for mais velho que o guardado).
   v95 — usa a MESMA marca do ⛔ Confirmar Ruptura CD (x.rcd no item do Pedido, pedido.js): cada item da lista que está no planograma
   (Sist. 1 e sem trânsito, igual ao botão da ficha) vai para o grupo Ruptura CD do Pedido com a data do relatório. Relatório novo = reconfirma.
   Saída: ver rcdSai/rcdConfere no pedido.js (trânsito, entrada no estoque, relatório novo sem o item, desconfirmar na mão). */

/* RUP = {deps:{DEP:{date:'dd/mm/aaaa',hora,ped,cd,m:{codigo:[solic,atend,motivo('' = PRODUTO S/ ESTO)]}}}, name, savedAt, at, dirty} */
let RUP=null,rupPronto=false;   // v1.1: rupPronto = a lista guardada no aparelho já foi lida (antes disso nada grava por cima)
const rupNum=s=>{const n=parseFloat(String(s).replace(/\./g,'').replace(',','.'));return isFinite(n)?n:0};
const rupTs=D=>rupDia(D&&D.date)+String((D&&D.hora)||'00:00:00').replace(/\D/g,'').padEnd(6,'0');   // v1.1: data + HORA (o do mesmo dia mais cedo não troca o mais novo)
const rupDia=s=>{const m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s||'');return m?m[3]+m[2]+m[1]:''};   // dd/mm/aaaa → aaaammdd (para comparar)
const RUP_LIN=/^\s*[A-Z]\s+\*?\s*[A-Z]{1,2}\s+(\d{8})\s+.+?\s+\d{3,4}\s+(-?[\d.]+,\d\d)\s+(-?[\d.]+,\d\d)\s+-?[\d.]+,\d\d\s+(\S.*?)\s+-?[\d.]+,\d\d\s+-?[\d.]+,\d\d\s+-?[\d.]+,\d\d\s+-?[\d.]+,\d\d\s*$/;
const ehRupCD=t=>/ConsultaPedidoReposicao|Pedido Reposi[cç][aã]o/i.test(t||'');

function rupParse(text){const out={};let dep='',meta={};
  for(const l of text.split(/\r?\n/)){let m;
    if((m=/Pedido\s+(\d+)\s+-\s+(\S.*?)(?:\s{2,}|\s*$)/i.exec(l))){dep=m[2].trim().toUpperCase();meta.ped=m[1];const c=/CD:\s*(\d+)/.exec(l);if(c)meta.cd=c[1];
      const d=/Data:\s*(\d\d\/\d\d\/\d{4})/.exec(l);if(d)meta.date=d[1];
      if(!out[dep])out[dep]={...meta,m:{}};continue}
    if(!meta.date&&(m=/Data:\s*(\d\d\/\d\d\/\d{4})/.exec(l)))meta.date=m[1];
    if(!meta.hora&&(m=/Hora:\s*(\d\d:\d\d:\d\d)/.exec(l)))meta.hora=m[1];
    if((m=RUP_LIN.exec(l))){const k=zeros(m[1]);if(!k)continue;const d=dep||'SEM DEPARTAMENTO',o=out[d]||(out[d]={...meta,m:{}});
      const mot=m[4].replace(/\s+/g,' ').trim();o.m[k]=[rupNum(m[2]),rupNum(m[3]),/S\/\s*ESTO/i.test(mot)?'':mot]}}
  for(const d in out){out[d].hora=out[d].hora||meta.hora||'';out[d].date=out[d].date||meta.date||'';if(!Object.keys(out[d].m).length)delete out[d]}
  return out}

/* item do planograma → {dep, date, s: solicitado, a: atendido, mot} (o relatório mais novo que tiver o item) ou null */
function rupDe(r){if(!RUP||!r)return null;const k=zeros(r.produto);let x=null;
  for(const d in RUP.deps){const D=RUP.deps[d],v=D.m[k];if(v&&(!x||rupDia(D.date)>rupDia(x.date)))x={dep:d,date:D.date,s:v[0],a:v[1],mot:v[2]||''}}
  return x}
const rupTot=()=>RUP?Object.values(RUP.deps).reduce((s,D)=>s+Object.keys(D.m).length,0):0;
/* linha "CD sem estoque" da ficha */
function rupHtml(r){const x=rupDe(r);if(!x)return'';
  return`pediu ${f0(x.s)}, o CD atendeu ${f0(x.a)}${x.mot?' · '+esc(x.mot.toLowerCase()):''}`}

function rupStatus(){const el=$('d-rup');if(!el)return;
  if(!RUP||!rupTot()){el.textContent='Não carregado · Pedido Reposição (itens que o CD não tem)';return}
  const ds=Object.keys(RUP.deps).sort(),pend=RUP.dirty?' · <span style="color:var(--am)">⏳ falta enviar</span>':'';
  el.innerHTML=`<b>✓ ${f0(rupTot())} itens</b> · `+ds.map(d=>`${esc(d.charAt(0)+d.slice(1).toLowerCase())} ${esc(String(RUP.deps[d].date||'').slice(0,5))}`).join(' · ')+pend}
const rupPoda=()=>{const s=(RUP&&RUP.saiu)||{};for(const p in s)if(isoDias(s[p].d,today())>=RCD_SAIU_DIAS)delete s[p];return s};   // "saiu" só vale 7 dias
const rupSave=()=>{if(!rupPronto)return;if(idb&&RUP)idbSave({id:'rupcd',...RUP}).catch(()=>{})};
async function rupRestaura(){try{const r=await idbGet('rupcd');if(r&&r.deps){const{id,...resto}=r;RUP=resto}}catch{}rupPronto=true;rupStatus()}

const rupIso=s=>{const m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s||'');return m?`${m[3]}-${m[2]}-${m[1]}`:''};
/* um departamento do relatório → ⛔ Ruptura CD confirmada no Pedido (+ tira a marca dos itens desse departamento que não vieram mais) */
function rupAplica(dep,D,st){const di=rupIso(D.date)||today(),ix=new Map();for(const r of byProd.values())ix.set(zeros(r.produto),r);
  const tem=new Set(Object.keys(D.m));
  for(const k of tem){const r=ix.get(k);if(!r){st.fora++;continue}
    if(!isCD(r)||(transitLoaded&&r._t>0)){st.tr++;continue}              // mesma regra do botão ⛔ da ficha
    const nunca=!pedido.some(y=>y.p===r.produto);let x=pedItem(r.produto);
    if(!x){const cc=pedido.find(y=>y.p===r.produto&&y.done);   // v1.1: concluído DEPOIS do relatório (ou sem data) não é reaberto; feito em Produtos fora do pedido também não
      if(cc?!(cc.dt&&cc.dt<di):r._d){st.cc++;continue}
      addPed(r,'',true);x=pedItem(r.produto);if(!x)continue;if(nunca)x.rcdA=1}
    if(!x.rcd||x.rcd<=di){if(!x.rcd||x.rcdR)x.rcdR=dep;x.rcd=di}          // reconfirma com a data do relatório (nunca volta a data; confirmada na mão continua sua)
    if(RUP&&RUP.saiu)delete RUP.saiu[r.produto];st.ok++}
  const tira=new Set();
  for(const x of pedido)if(x.rcd&&x.rcdR===dep&&!x.done&&!tem.has(zeros(x.p))&&di>=x.rcd){if(rcdSai(x,'rel',di))tira.add(x);st.sai++}
  if(tira.size)pedido=pedido.filter(x=>!tira.has(x))}
async function loadRupFiles(files){if(!rupPronto)await rupRestaura();busy(true,'Lendo a ruptura do CD…');const ok=[],ruim=[],velho=[],novos=[];
  for(const f of files)try{const text=await readReport(f);if(!ehRupCD(text.slice(0,6000))){ruim.push(f.name);continue}
    if(typeof outraFilial==='function'&&outraFilial(text)){ruim.push(f.name+' (filial '+outraFilial(text)+')');continue}   // v1.1
    const p=rupParse(text),ds=Object.keys(p);if(!ds.length){ruim.push(f.name);continue}
    const R=RUP||{deps:{}};
    for(const d of ds){const ant=R.deps[d];if(ant&&rupTs(ant)>rupTs(p[d])){velho.push(d);continue}
      R.deps[d]=p[d];if(!novos.includes(d))novos.push(d);ok.push(`${d.charAt(0)+d.slice(1).toLowerCase()} ${f0(Object.keys(p[d].m).length)}`)}
    RUP={...R,name:f.name,savedAt:new Date().toLocaleString('pt-BR'),at:R.at||0,dirty:R.dirty||ok.length>0}
  }catch{ruim.push(f.name)}
  const st={ok:0,fora:0,tr:0,sai:0,cc:0};
  if(RUP&&ok.length){for(const d of novos)rupAplica(d,RUP.deps[d],st);savePed();RUP.dirty=true;rupSave()}
  busy(false);rupStatus();
  const foi=ok.length&&!multiCarregando?await rupAuto():false;rupStatus();   // v1.4: no "Carregar relatórios" sobe junto com os outros, no fim
  if(ok.length){try{const s=document.querySelector('section.on');if(s)go(s.id.slice(2))}catch{}}
  toast((ok.length?`⛔ Ruptura do CD (${ok.join(' · ')}): ${f0(st.ok)} confirmadas no Pedido`+(st.sai?` · ${f0(st.sai)} saíram`:'')+(st.cc?` · ${f0(st.cc)} já concluídos depois do relatório`:'')+(st.tr?` · ${f0(st.tr)} com trânsito ou fora da Sist. 1`:'')+(st.fora?` · ${f0(st.fora)} fora do planograma`:'')+(foi?' · nuvem ✓':multiCarregando?'':code()?' — sem internet: vai para a nuvem sozinho depois':''):'')
    +(velho.length?(ok.length?' · ':'')+'Mais velho que o guardado: '+velho.join(', '):'')
    +(ruim.length?(ok.length||velho.length?' · ':'')+'Não reconheci: '+ruim.join(', ')+' (esperado: relatório de Pedido Reposição)':''))}
$('f-rup').onchange=e=>{const fs=[...e.target.files];if(fs.length)loadRupFiles(fs);e.target.value=''};

/* ── NUVEM: /planograma/{code}/rup = {at, d: RUP.deps em TEXTO (JSON)} — em texto para o Firebase não mexer nos códigos.
   Só envia o que foi carregado neste aparelho e ainda não foi; baixa só quando o carimbo mudou. */
async function rupEnvia(c,now){if(!RUP)return false;
  if(!RUP.dirty){if(!RUP.sdirty)return false;                            // só mudou o "saiu": manda só ele, e só se a lista da nuvem é a mesma deste aparelho
    const at=await cf(cu(c,'rup/at')).then(r=>r.json()).catch(()=>undefined);if(at===undefined)throw Error('rup');
    if(at&&at!==RUP.at){RUP.sdirty=false;rupSave();return false}
    const r=await cf(cuG(c,'rup'),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({at:now,s:JSON.stringify(rupPoda())})});if(!r.ok)throw Error('rup');
    RUP.at=now;RUP.sdirty=false;rupSave();return true}
  const r=await cf(cuG(c,'rup'),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({at:now,name:RUP.name||'',savedAt:RUP.savedAt||'',d:JSON.stringify(RUP.deps),s:JSON.stringify(rupPoda())})});if(!r.ok)throw Error('rup');
  RUP.at=now;RUP.dirty=false;RUP.sdirty=false;rupSave();return true}
async function rupAuto(){const c=code();if(!c||!navigator.onLine||!RUP||!(RUP.dirty||RUP.sdirty))return false;
  try{return await rupEnvia(c,Date.now())}catch{return false}}
async function rupSync(c){if(!rupPronto)await rupRestaura();await rupAuto();const at=await cf(cu(c,'rup/at')).then(r=>r.json()).catch(()=>null);
  if(!at||(RUP&&(RUP.dirty||RUP.sdirty||RUP.at===at)))return false;
  const v=await cf(cu(c,'rup')).then(r=>r.json()).catch(()=>null);let deps=null,saiu={};try{deps=v&&typeof v.d==='string'?JSON.parse(v.d):null;saiu=v&&typeof v.s==='string'?JSON.parse(v.s)||{}:{}}catch{}
  if(!deps||typeof deps!=='object')return false;
  RUP={deps,saiu,name:v.name||'nuvem',savedAt:v.savedAt||'',at:v.at,dirty:false};rupSave();rupStatus();
  try{const s=document.querySelector('section.on');if(s&&s.id!=='t-data')go(s.id.slice(2))}catch{}
  return true}
