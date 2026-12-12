/* Planograma Mobile — BASE DA INTERFACE: utilitários, busca e cálculo de situação (derive).
   Ordem de carregamento (index.html): leitura → estado → base → telas → encarte → oferta → pedido → arquivos → nuvem.
   Todos são scripts comuns que compartilham o mesmo escopo global, então a ORDEM importa. */

/* ═══ INTERFACE ═══ */
/* v92 · MOVIMENTO (LEIA-ME › "Ícones e movimento"): só transform/opacity, 120–240 ms, pelo Web Animations (não força layout).
   Com "reduzir movimento" no sistema não anima nada (devolve null) — a regra global do app.css zera as transições de CSS. */
const mqRM=matchMedia('(prefers-reduced-motion: reduce)');
const EASE_IN='cubic-bezier(.2,0,0,1)',EASE_OUT='cubic-bezier(.3,0,1,1)',EASE_POP='cubic-bezier(.34,1.56,.64,1)';   // entrar · sair · "pop" (só em coisa pequena)
const anima=(el,kf,ms=160,ease=EASE_IN)=>{if(!el||mqRM.matches||!el.animate)return null;try{return el.animate(kf,{duration:ms,easing:ease})}catch{return null}};
/* v92 · ÍCONES: folha de símbolos no index.html (<symbol id="i-…">) — um ícone, um sentido. Na lista virtual NÃO use isto: lá os ícones são máscara CSS (0 nó a mais) */
const ico=(k,sz=18,cls='')=>`<svg class="ico${cls?' '+cls:''}" width="${sz}" height="${sz}" aria-hidden="true"><use href="#i-${k}"/></svg>`;
/* v92 · ESTADO VAZIO: um molde só (regra 8 do guia) — ícone 32 px, título 15/600, 1 linha --mu, no máximo 1 botão */
const vazio=(k,tit,linha,btn)=>`<div class="vazio"><span class="vz-ic">${ico(k,32)}</span><p class="vz-t">${tit}</p>${linha?`<p class="vz-l">${linha}</p>`:''}${btn||''}</div>`;

const $=id=>document.getElementById(id);
const num=v=>parseFloat(String(v||'0').replace(/\./g,'').replace(',','.'))||0;
const NF0=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}),NF1=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const f0=v=>NF0.format(+v||0),f1=v=>NF1.format(+v||0);
const pl=(n,s,p)=>f0(n)+' '+(Math.abs(+n||0)===1?s:(p||s+'s'));   // plural: 1 item · 2 itens   // +v: sempre número (dado vindo da nuvem nunca vira HTML)
/* P17/P18 (v91): data curta "dd/mm hh:mm" (sem ano, vírgula e segundos) — aceita o texto do toLocaleString('pt-BR'), Date ou ms */
const dtCurta=v=>{const s=typeof v==='number'||v instanceof Date?new Date(v).toLocaleString('pt-BR'):String(v||'');return s.replace(/\/\d{4},?/,'').replace(/(\d\d:\d\d):\d\d/,'$1').trim()};
/* T21 (v91): status da Cobertura em Dados no mesmo formato dos outros relatórios: "✓ dd/mm · N produtos · arquivo" */
const cobStatusTxt=nome=>{const d=String(estoqueMeta&&estoqueMeta.date||'').slice(0,5);return `<b>✓${d?' '+esc(d):''}</b> · ${pl(Object.keys(estoqueMap).length,'produto')}${nome?' · '+esc(nome):''}`};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
GLY.rcd='⊘';SLBL.rcd='Ruptura CD';SLBL.rup='Ruptura loja';
/* v92 (G2) · GLIFO DA SITUAÇÃO desenhado (máscara CSS .gl-*, mesmo tamanho ótico em qualquer celular, cor = cor do texto).
   Use GLH(k) em HTML (k = rup, rcd/cd, crit, aten, ok, sg, nd, tr, top). O GLY (texto) continua para exportações, title e aria. Na lista virtual: classe g-k no <small> (::before, 0 nó). */
const GLH=k=>k==='top'?'🔥':GLY[k==='cd'?'rcd':k]||k==='tr'?`<i class="gl gl-${k==='cd'?'rcd':k}" aria-hidden="true"></i>`:'';
/* v74 (Lohan): "loja" só faz sentido na Sist. 1 (onde existe a Ruptura CD); na 10 e 20 é só "Ruptura" */
const sitLbl=r=>r._k==='rup'&&!isCD(r)?'Ruptura':SLBL[r._k];
const COLOR={rup:'var(--cr)',rcd:'var(--rcd)',crit:'var(--crit)',aten:'var(--am)',ok:'var(--ok)',nd:'var(--mu)',sg:'var(--sg)'};   // Crítico (laranja) ≠ Ruptura (vermelho), igual ao Resumo
const LBL={rup:'Rupt. loja',rcd:'Rupt. CD',crit:'Crítico',aten:'Atenção',ok:'OK',nd:'Sem MDV',sg:'Sem giro'};
/* aviso (toast): máx. 2 linhas (texto inteiro no title); com janela/folha aberta aparece no TOPO, para não cobrir os botões */
const overlayOn=()=>['sheet','scan','flt-sheet','cat-sheet'].some(i=>{const e=$(i);return !!e&&e.classList.contains('on')})||(()=>{const e=$('pf-ask');return !!e&&!!e.style.display&&e.style.display!=='none'})();   // folhas do F7 marcam aberta com .on
let tmr,tLeft=0,tEnd=0;const tHold=new Set();
function tFim(){clearTimeout(tmr);tHold.clear();$('toast').classList.remove('on','act')}
function showToast(html,act,ms){const t=$('toast');if(t.classList.contains('on'))anima(t,[{scale:.96},{scale:1}],140);t.innerHTML=html;   // v92 (A6b): mensagem trocada dá um "toque" (scale independente do translate)
  t.title=t.textContent;t.classList.toggle('act',act);t.classList.toggle('top',overlayOn());t.classList.add('on');
  clearTimeout(tmr);tLeft=ms;tEnd=Date.now()+ms;if(!tHold.size)tmr=setTimeout(tFim,ms)}
function toastUndo(msg,fn){showToast(`<span class="tt">${esc(msg)}</span><button class="tu" id="tu">Desfazer</button>`,true,5000);$('tu').onclick=()=>{fn();tFim()}}
/* D16 (v91): o aviso com "Desfazer" não some enquanto o dedo, o mouse ou o foco estiver nele; ao soltar, o tempo volta a contar (mín. 1,5 s) */
function tPausa(k,on){if(!$('toast').classList.contains('on'))return;
  if(on){if(!tHold.size){clearTimeout(tmr);tLeft=Math.max(0,tEnd-Date.now())}tHold.add(k)}
  else if(tHold.delete(k)&&!tHold.size){const ms=Math.max(tLeft,1500);tEnd=Date.now()+ms;tmr=setTimeout(tFim,ms)}}
{const t=$('toast');
  t.addEventListener('pointerenter',()=>tPausa('p',true));t.addEventListener('pointerdown',()=>tPausa('p',true));
  t.addEventListener('pointerleave',()=>tPausa('p',false));t.addEventListener('pointercancel',()=>tPausa('p',false));
  t.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')tPausa('p',false)});   // toque: soltou o dedo = volta a contar
  t.addEventListener('focusin',()=>tPausa('f',true));t.addEventListener('focusout',e=>{if(!t.contains(e.relatedTarget))tPausa('f',false)})}
/* v65: relatórios carregados de ARQUIVO neste aparelho e ainda não enviados para a nuvem (p = planograma, c = cobertura, t = trânsito) → aviso no Resumo */
const LSRN='planograma_relnovo';let relNovo={};try{relNovo=JSON.parse(localStorage.getItem(LSRN)||'{}')||{}}catch{}
/* v1.3 — cada relatório pendente guarda a HORA em que foi carregado (antes era só true). O envio tira a marca só se ela ainda é a mesma
   que ele viu ao começar (relLimpa): um relatório carregado DURANTE o envio continua pendente e sobe no envio seguinte.
   Antes, o envio que estava terminando apagava a marca do relatório novo e ele ficava para trás. */
function setRelNovo(k,v){if(k===null)relNovo={};else if(!v&&!relNovo[k])return;else if(v)relNovo[k]=Date.now();else delete relNovo[k];
  try{localStorage.setItem(LSRN,JSON.stringify(relNovo))}catch{}if(typeof renderBan==='function')renderBan();
  if(v&&typeof agendaEnvio==='function')agendaEnvio()}   // v85: anexou → envia sozinho
function relLimpa(k,marca){if(relNovo[k]&&relNovo[k]!==marca)return false;setRelNovo(k,false);return true}   // v1.3: só tira se não foi recarregado no meio do envio
function toast(m){showToast(`<span class="tt">${esc(m)}</span>`,false,3200)}
/* diagnóstico: qualquer erro de JavaScript aparece na tela (antes o app só "parava" sem dizer nada) */
let errAt=0;const showErr=m=>{if(Date.now()-errAt<4000)return;errAt=Date.now();try{toast('⚠ Erro no app: '+String(m||'desconhecido').slice(0,140))}catch{}};
addEventListener('error',e=>showErr(e.message+(e.lineno?' (linha '+e.lineno+')':'')));
addEventListener('unhandledrejection',e=>showErr(e.reason&&e.reason.message||e.reason));
/* Tela de carregamento: só aparece se a ação passar de 1 s (now=true: trabalho pesado que trava a tela, mostra já) */
let busyT=null,busyH=null,busyMsg='Carregando…';
let abrindo=true;
/* v72 — ABERTURA PROGRESSIVA (desenho: agente de design · fluidez: agente de IHM · dados: agente de BD)
   A casca e os esqueletos já vêm no HTML; as abas respondem desde o início. Etapas: 1) estoque + planograma + trânsito → telas prontas;
   2) preços; 3) nuvem em segundo plano. O andamento aparece no subtítulo do topo e numa linha fina embaixo dele. */
const ceder=()=>globalThis.scheduler&&scheduler.yield?scheduler.yield():new Promise(r=>setTimeout(r,0));   // deixa o toque e a pintura passarem
function abrTxt(t,p){const f=$('fresh-t');if(t){f.textContent=t;f.classList.add('abr')}if(p!=null){const b=$('abr-bar');b.classList.remove('fim');b.firstElementChild.style.transform='scaleX('+(+p).toFixed(3)+')'}}
function abrFim(){if(!abrindo)return;abrindo=false;document.documentElement.classList.remove('abr');
  document.querySelectorAll('[aria-busy="true"]').forEach(e=>e.setAttribute('aria-busy','false'));
  $('fresh-t').classList.remove('abr');renderFresh();renderAtual();dgM('TELAS PRONTAS (faixa "abrindo" saiu)')}
function renderAtual(){const id=curTab;if(id==='home')renderHome();else if(id==='prod')renderList(false);else if(id==='ped')renderPed();else if(id==='data'&&typeof renderData==='function')renderData();updBadge()}   // v67: true do carregamento da página até o boot terminar
function busy(on,m,now){
  const L=$('load');
  if(abrindo){if(on&&m)abrTxt(m);return}   // v72: durante a abertura nada cobre a tela — o recado vai para o subtítulo do topo
  if(!on){clearTimeout(busyT);clearTimeout(busyH);busyT=busyH=null;L.classList.remove('on');return}
  if(m)busyMsg=m;
  if(L.classList.contains('on')){$('lmsg').textContent=busyMsg;return}      // já visível: só troca o texto
  if(busyT&&!now)return;                                                   // já aguardando 1 s
  clearTimeout(busyT);
  const show=()=>{busyT=null;$('lmsg').textContent=busyMsg;$('lhint').textContent='';L.classList.add('on');
    clearTimeout(busyH);busyH=setTimeout(()=>{$('lhint').textContent='Ainda trabalhando… pode levar alguns segundos'},6000)};
  if(now)show();else busyT=setTimeout(show,1000);
}
const tick=()=>new Promise(r=>setTimeout(r,30));
/* ⚡ ECONOMIA: debounce (agrupa rajadas de digitação), idle (trabalho não urgente quando a CPU está livre; iOS não tem rIC),
   schedule (junta várias renderizações em UM quadro via requestAnimationFrame), byProd (busca O(1) no lugar de find() em 7 mil itens) */
const debounce=(fn,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}};
const idle=(fn,ms=2000)=>'requestIdleCallback' in window?requestIdleCallback(fn,{timeout:ms}):setTimeout(fn,200);
const rafQ=new Set();let rafId=0;
function schedule(fn){rafQ.add(fn);if(!rafId)rafId=requestAnimationFrame(()=>{rafId=0;const q=[...rafQ];rafQ.clear();q.forEach(f=>f())})}
let byProd=new Map();
/* ═══ BUSCA FÁCIL ═══ cada palavra digitada só precisa aparecer em QUALQUER lugar do nome:
   ordem livre ("1,6 omo" = "omo 1,6"), sem acento, maiúsc./minúsc. iguais e vírgula = ponto (1,6 = 1.6).
   Resultados com palavra no INÍCIO de uma palavra do nome ("omo" em "OMO LIMPEZA") sobem na lista. */
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/,/g,'.');
const toks=q=>norm(q).split(/[\s*+\/\-·,;]+/).filter(Boolean).map(t=>/^\d+$/.test(t)?t.replace(/^0+(?=\d)/,''):t);   // código digitado: ignora zeros à esquerda
const NUM=/^[\d.]+$/,AN=/[a-z0-9]/;
function score(r,T,rel){const h=r._h;let sc=0;
  for(const t of T){const wt=NUM.test(t)?1:3;let w=0,i=h.indexOf(t);                 // número pesa menos que palavra
    if(i>=0){w=1;while(i>=0){if(i===0||!AN.test(h[i-1])){w=2;break}i=h.indexOf(t,i+1)}}  // 2 = começa uma palavra · 1 = no meio
    if(!w&&t.length>=5&&!NUM.test(t))for(let k=t.length-1;k>=3&&!w;k--){                            // abreviação: "liquido" acha "LIQ." · v1.2: só em palavras (código ou EAN que não existe mostrava outro produto)
      const q=t.slice(0,k);let j=h.indexOf(q);
      while(j>=0){if((j===0||!AN.test(h[j-1]))&&!AN.test(h[j+k]||' ')){w=1;break}j=h.indexOf(q,j+1)}}
    if(w)sc+=wt*w;else if(!rel)return 0}                                              // modo parcial (rel) aceita palavras faltando
  return sc}
let currentMeta={},savedInfo=null,F={chip:'all',cat:'',q:'',sort:'prio',ent:'1'},list=[];
const key=r=>r.automacao||r.produto;

/* (nov/2026, v57) A SUGESTÃO DE QUANTIDADE foi removida do app a pedido: não era usada. Continua existindo só a
   "Nova cobertura" do filtro 1×1 (telas.js: novaInfo), que gera o TXT para o cadastro automático do planograma. */
const TR_ATRASO=4,TR_SAIU_DIAS=7;   // trânsito: 4+ dias = atrasado (normal: 2–3) · aviso de "saiu sem entrar no estoque" dura 7 dias
const capOf=r=>{const c=num(r.total);return c>0?c:num(r.altura)*num(r.largura)*num(r.prof)};
/* ═══ SITUAÇÕES (nov/2026, v60 — regras do Lohan) ═══
   Ruptura loja → estoque ≤ 0 (com trânsito a caminho, ou fora da Sist. 1)
   Ruptura CD   → Sist. 1, SEM trânsito e estoque < 40% do cadastro do planograma (sem cadastro: estoque ≤ 0)
                  = a antiga "falta no CD". Pedir não resolve, por isso Crítico/Atenção/Saudável NÃO contam esses itens.
   Sem giro / Sem MDV → valem mesmo se o item estiver em Ruptura CD
   Crítico < 7 dias · Atenção 7 a 14 · Saudável 15+ (cobertura total = estoque + trânsito ÷ MDV)
   r._vir: Ruptura CD que pela cobertura seria Saudável (MDV caiu) → selo "⚠ conferir estoque" (pode ser estoque virtual) */
const isCD=r=>!r._sist||r._sist==='1';   // Ruptura CD só vale p/ sistemática 1; sist 10/20 ≤ 0 = Ruptura loja (falta pedir ao fornecedor)
const RCD_PCT=0.4;
const abaixoCD=r=>{const c=r._np?0:capOf(r);return c>0?r._e<RCD_PCT*c:r._e<=0};   // estoque abaixo de 40% do cadastro (sem cadastro: zerado)
const faltaCD=r=>isCD(r)&&transitLoaded&&!(r._t>0)&&abaixoCD(r);   // v83: sem o relatório de Trânsito não dá para saber se está "sem trânsito" — não vira Ruptura CD
const cdRisk=r=>r._k==='rcd';   // Ruptura CD (o selo, o filtro "Esconder Ruptura CD" e o Pedido usam este)
let noCD=false;try{noCD=localStorage.getItem('planograma_nocd')==='1'}catch{}
const addMsg=r=>transitLoaded&&r&&r._t>0?'Adicionado · fica em "Aguardando trânsito"':r&&cdRisk(r)?'Adicionado · fica em "Ruptura CD"':'Adicionado ao pedido';
const addS=r=>addPed(r);
/* ═══ TIPO DE ENTREGA + DATAS ═══ Sist 1 = CD · 20 = fornecedor direto · 10 = fornecedor através do CD */
const ENT={'1':'CD','10':'Forn. via CD','20':'Fornecedor'};
const entTxt=r=>r._sist?`<b class="ent e${esc(r._sist)}">${esc(ENT[r._sist]||'Sist. '+r._sist)}</b> <small>(Sist. ${esc(r._sist)})</small>`:'—';
function dtTxt(s,vazio){const m=/^(\d\d)\/(\d\d)\/(\d\d)$/.exec(s||'');if(!m)return vazio||'—';
  const d=new Date(2000+ +m[3],+m[2]-1,+m[1]),h=new Date();h.setHours(0,0,0,0);const n=Math.round((h-d)/864e5);
  return `${m[1]}/${m[2]}/20${m[3]} · ${n<=0?'hoje':n===1?'ontem':'há '+f0(n)+' dias'}`}
const entOk=r=>!F.ent||(F.ent==='np'?!!r._np:F.ent==='1'?isCD(r):r._sist===F.ent);
const rawRec=r=>{const o={};for(const k in r)if(k[0]!=='_')o[k]=r[k];return o};   // tira os campos calculados (_e, _k…) antes de salvar/enviar
/* junta o planograma com TODOS os itens da Cobertura: quem não está no planograma (sist 10/20) entra com os dados da Cobertura/Trânsito */
let _mFor={p:null,e:null,l:null};
function mergeRecs(){
  if(_mFor.p===planoRecs&&_mFor.e===estoqueMap&&_mFor.l===estoqueLoaded)return;
  _mFor={p:planoRecs,e:estoqueMap,l:estoqueLoaded};
  const out=planoRecs.slice();
  if(estoqueLoaded){const have=new Set(planoRecs.map(r=>r.produto));
    for(const p in estoqueMap){const x=estoqueMap[p];if(!x||!(x.d||x.nd)||have.has(p))continue;   // v76: nd = descrição ficou no planograma (nuvem enxuta)
      out.push({st:'A',automacao:'',produto:p,descricao:x.d||'Cód. '+p,emb:'',referencia:x.r||'',fornec:'',nome:x.f||'',sist:x.sist||'',giro:'',corredor:'',altura:'',largura:'',prof:'',total:'',cobplan:'',qtdestoque:'',categoria:x.c||'',_np:true})}}
  allRecords=out}
/* ═══ SEM GIRO ═══ tem estoque, MDV 0 e nenhuma venda há mais de SG_DIAS dias (conta a partir da data do relatório de Cobertura).
   O MDV do relatório vem sem casas decimais: MDV 0 com venda recente é só item que vende pouco (fica pela cobertura normal). */
const SG_DIAS=30;
const dmy=s=>{const m=/^(\d\d)\/(\d\d)\/(\d{2,4})$/.exec(String(s||'').trim());if(!m)return null;const y=+m[3];return new Date(y<100?2000+y:y,+m[2]-1,+m[1])};
const semVendaDias=r=>{const ref=dmy(estoqueMeta&&estoqueMeta.date)||new Date(),uv=dmy(r._uv);return uv?Math.round((ref-uv)/864e5):Infinity};
const semGiro=r=>estoqueLoaded&&r._e>0&&!r._m&&semVendaDias(r)>SG_DIAS;
/* derive = preparar (deriveIni) + calcular cada item (deriveUm) + avisar o resto (deriveFim).
   v72: na abertura usa deriveFatiado — o mesmo cálculo em pedaços de ~40 ms, deixando a tela responder entre eles. */
function derive(){deriveIni();for(const r of allRecords)deriveUm(r);deriveFim()}
async function deriveFatiado(){deriveIni();const L=allRecords;let t=performance.now();
  for(let i=0;i<L.length;i++){deriveUm(L[i]);if((i&127)===127&&performance.now()-t>40){await ceder();if(allRecords!==L)return derive();t=performance.now()}}
  deriveFim()}
function deriveIni(){mergeRecs();byProd=new Map(allRecords.map(r=>[r.produto,r]));if(FGsrc!==allRecords){FG=null;FGsrc=allRecords}}   // índice de fornecedores só é refeito quando muda o relatório (v72)
function deriveUm(r){
 const t=transitLoaded?transitMap[r.produto]:null;
 const _x=estoqueLoaded?estoqueMap[r.produto]:null;
 // ESTOQUE vem da Cobertura (mais recente); o Planograma só serve de reserva (e para a capacidade alt × larg × prof)
 r._e=_x&&typeof _x.estq==='number'?_x.estq:num(r.qtdestoque);r._t=t?t.qt_transito:0;
 r._sist=(_x&&_x.sist)||String(r.sist||'').trim().replace(/^0+(?=\d)/,'');r._ue=(_x&&_x.ue)||'';r._uv=(_x&&_x.uv)||'';
 const _es=estoqueLoaded?estoqueMap[r.produto]:null;
 r._m=_es&&_es.mdv>0?_es.mdv:null;
 r._c=_es?_es.cob:null; // cobertura do relatório (vem em número inteiro)
 // 999 no relatório = "sem cálculo" (aparece até em item que vende: Açúcar 1 un, MDV 2 → 999). Não é cobertura de verdade: vira "R: —"
 r._c999=r._c!==null&&r._c>=999;if(r._c999)r._c=null;
 // relatório arredonda: 0 com estoque na loja → usa estoque (un) ÷ MDV com casas decimais
 if(r._c===0&&r._e>0&&r._m>0)r._c=r._e/r._m;
 // COBERTURA TOTAL = (estoque + trânsito) ÷ MDV — com casas decimais. A cobertura do relatório (r._c) continua separada.
 r._ct=r._m>0?(Math.max(r._e,0)+(r._t>0?r._t:0))/r._m:(r._c===0&&r._e>0?null:r._c);   // MDV 0 com estoque e "cobertura 0" no relatório = vende pouco → "Sem MDV" (antes virava Crítico · 0 dias)   // sem MDV: só a cobertura do relatório (se ela for 999 = sem cálculo → situação "Sem MDV")
 // ARREDONDA as duas coberturas para dias inteiros: ,5 ou mais sobe · abaixo de ,5 desce (6,4 → 6 · 6,5 → 7). A situação usa o número arredondado, igual ao que aparece na tela.
 const rnd=v=>v===null?null:Math.round(v);r._c=rnd(r._c);r._ct=rnd(r._ct);
 // SITUAÇÃO pela cobertura TOTAL: item com mercadoria a caminho não fica "Crítico" à toa. Ruptura continua sendo estoque ≤ 0 (gôndola vazia agora).
 {const fc=faltaCD(r);r._k=r._e<=0?(fc?'rcd':'rup'):semGiro(r)?'sg':r._ct===null?'nd':fc?'rcd':r._ct<7?'crit':r._ct<15?'aten':'ok';r._vir=r._k==='rcd'&&r._e>0&&r._ct!==null&&r._ct>=15}r._d=doneSet.has(key(r));if(!r._h)r._h=norm(r.descricao+' '+r.produto+' '+r.automacao+' '+String(r.produto||'').replace(/^0+(?=\d)/,'')+' '+String(r.automacao||'').replace(/^0+(?=\d)/,''))}
/* derive leve (sugestão do agente de BD): quando só mudaram pedido/concluídos vindos da nuvem — relatório, Cobertura e Trânsito são os mesmos — não recalcula as 9 mil situações */
let _dFor=null;
const deriveChave=()=>[planoRecs,estoqueMap,transitMap,estoqueLoaded,transitLoaded,estoqueMeta,allRecords.length];
function deriveLive(){const k=deriveChave();if(!_dFor||k.some((v,i)=>v!==_dFor[i]))return derive();
  for(const r of allRecords)r._d=doneSet.has(key(r));deriveFim()}
function deriveFim(){_dFor=deriveChave();
  if(typeof rcdConfere==='function')rcdConfere();   // v1.2: a ⛔ Ruptura CD sai (trânsito/entrada) assim que o relatório chega, não só ao abrir o Pedido
  updBadge();
  if(encItems.length){encDirty=true;if(curTab==='enc'&&axCur==='enc')setTimeout(renderEnc,0)}   // ⚡ Encarte escondido: só marca (redesenha ao abrir)
  if($('pf-txt'))setTimeout(pfSync,0);            // e o Panfleto
  if($('of-list'))setTimeout(ofSync,0)}            // e a Oferta do dia
const short=c=>(c||'Sem categoria').split('->').slice(-2).join(' › ');
