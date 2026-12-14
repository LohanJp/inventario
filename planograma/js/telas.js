/* Planograma Mobile — TELAS (interface Framework7): app, tema claro/escuro, navegação/voltar, Resumo, Produtos
   (lista virtual), filtros, categorias e o cartão de produto usado em todas as telas.
   Ordem de carregamento (index.html): framework7 → leitura → estado → base → telas → encarte → oferta → pedido → arquivos → nuvem.
   Todos são scripts comuns que compartilham o mesmo escopo global, então a ORDEM importa.
   ⚠ Os cálculos (cobertura, situação, sugestão) continuam só no base.js — aqui é só desenho da tela. */

/* ═══ FRAMEWORK7 ═══ tema "auto": visual de iPhone no iOS e Material no Android */
let NOVA=null;try{const v=parseInt(localStorage.getItem('planograma_cobnova'),10);if(v>0)NOVA=v}catch{}   // dias da nova cobertura: fora do F, que é recriado ao carregar/abrir
dgM('Framework7 criando o app');const app=new Framework7({el:'#app',theme:'auto',name:'Planograma',clicks:{externalLinks:'.external, a[download]'},   // ⚠ sem isso o F7 cancela os links de download (.txt, .csv, .json, .xlsx)
 
  colors:{primary:'#0b63ce'},
  touch:{tapHold:false,touchClicksDistanceThreshold:8},
  swipeout:{actionsNoFold:false,removeElements:false},
  sheet:{backdrop:true,closeByBackdropClick:true,swipeToClose:true},init:false});
app.colors={primary:'#0b63ce',red:'#d92d20'};   // v92 (C14): primary = --f7-theme-color e red = --cr do app.css (antes #ff3b30, um 3º vermelho) — se mudar lá, mude aqui;   // ⚡ o F7 calcula um esquema Material (HCT) por cor: só as 2 usadas (antes 16 → ~0,7 s no boot com CPU 4×)
app.init();dgM('Framework7 iniciado');

/* ═══ TEMA ═══ substitui o applyTheme do base.js (mesma assinatura): Automático · Claro · Escuro */
const mqDark=matchMedia('(prefers-color-scheme: dark)');let themePref='auto';
function applyTheme(t){if(t!=='light'&&t!=='dark')t='auto';themePref=t;
  try{localStorage.setItem('planograma_theme',t)}catch{}
  const r=document.documentElement,dark=t==='dark'||(t==='auto'&&mqDark.matches);
  if(t==='auto')delete r.dataset.theme;else r.dataset.theme=t;
  r.classList.toggle('dark',dark);
  document.querySelectorAll('#theme-seg button').forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);b.classList.toggle('button-active',on)});
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=dark?'#0e1013':'#f3f5f8'}   // igual ao fundo (--bg)
try{mqDark.addEventListener('change',()=>{if(themePref==='auto')applyTheme('auto')})}catch{}

/* ═══ FOLHAS QUE SOBEM DE BAIXO (ficha, filtro, categoria) ═══ */
const shOn=(id,on)=>$(id).classList.toggle('on',on);
const mkSheet=(id,o)=>{const el=$(id);if(el){el.setAttribute('role','dialog');el.setAttribute('aria-modal','true')}   // leitor de tela: é uma janela por cima
 return app.sheet.create({el:'#'+id,swipeToClose:true,backdrop:true,closeByBackdropClick:true,closeOnEscape:true,...(o||{}),
  on:{open(){shOn(id,true)},opened(){const f=el&&el.querySelector('button:not([disabled]),[href],input,select,textarea,[tabindex="0"]');if(f&&matchMedia('(pointer:fine)').matches)f.focus({preventScroll:true})},closed(){shOn(id,false);
    if(sheetSwap){sheetSwap=false;return}                                   // trocando de folha (Filtros ⇄ Categoria): a entrada do histórico continua
    if(id==='flt-sheet')D=null;
    if(id==='cat-sheet'&&D){openFlt(true);return}                           // fechou a Categoria: volta para a folha de Filtros
    if(id==='help-sheet'&&typeof helpVolta!=='undefined'&&helpVolta)return;  // v74: a ajuda aberta pela ficha/filtros volta para eles (a entrada do histórico continua)
    popOv()}}})};
let D=null,sheetSwap=false;   // D = rascunho dos filtros enquanto a folha está aberta (só vale ao tocar em "Ver N itens")
const fichaSheet=mkSheet('sheet'),fltSheet=mkSheet('flt-sheet'),catSheet=mkSheet('cat-sheet');

/* ═══ BOTÃO ATUALIZAR (ao lado da engrenagem, em todas as abas) ═══ substituiu o "puxar para baixo" (nov/2026: o gesto
   disparava sem querer ao rolar as listas). Confere a nuvem (só baixa relatório se houver um NOVO; pedido e concluídos
   vêm sempre) e redesenha a aba atual, mantendo a aba, a busca e os filtros. Sem internet/código: só recalcula com os dados do aparelho. */
let ptrBusy=false;
async function puxarAtualizar(){
  if(ptrBusy)return;ptrBusy=true;const bt=$('fresh-upd');bt.classList.add('gira');bt.setAttribute('aria-busy','true');
  const aba=curTab,f={...F},q=$('q').value,c=code(),realGo=go;
  let nuvemOk=false,quer=null;
  try{
    if(c&&navigator.onLine!==false){
      go=()=>{};                                                 // loadRecords() voltaria para o Resumo e limparia os filtros: segura enquanto baixa
      try{nuvemOk=await loadFromCloud(c);if(nuvemOk)startSSE(c)}finally{go=realGo}}
    if(allRecords.length){if(!nuvemOk)derive();F=f;$('q').value=q}
    {const ta=document.querySelector('.tabs>.tab-active');quer=ta&&ta.id?ta.id.slice(2):null}
    go(quer||aba,true);   // v1.2: fica na aba que você tocou durante o Atualizar (antes voltava sozinho para a anterior)
    toast(nuvemOk?'Atualizado com a nuvem ✓':c&&(navigator.onLine===false||cloudErr)?'⚠ Sem conexão com a nuvem — mostrando os dados do aparelho':'Atualizado ✓');   // v73: não diz "Atualizado" quando a nuvem falhou
  }catch(e){toast('⚠ Não consegui atualizar: '+(e&&e.message||e))}
  finally{ptrBusy=false;bt.classList.remove('gira');bt.removeAttribute('aria-busy')}}
$('fresh-upd').onclick=()=>puxarAtualizar();

/* navegação */
/* ═══ BOTÃO/GESTO VOLTAR ═══ cada tela e cada janela (ficha, leitor) vira uma entrada do histórico:
   voltar fecha a janela → volta ao Resumo → (só aí) sai do app. Pilha máxima: Resumo → aba → janela. */
let curTab='home',tabPushed=false,ovHist=false,skipPop=false,inGo=false,pushDepois='';   // pushDepois (v83): aba aberta enquanto o "voltar" do app ainda não terminou
function pushOv(k){if(ovHist)history.replaceState({o:k},'');else{history.pushState({o:k},'');ovHist=true}}   // ficha após leitor reaproveita a mesma entrada
function popOv(){if(ovHist){ovHist=false;skipPop=true;history.back()}}
function closeSheet(){if(fichaSheet.opened)fichaSheet.close();else{shOn('sheet',false);popOv()}}
addEventListener('popstate',e=>{
  if(skipPop){skipPop=false;if(pushDepois){history.pushState({s:pushDepois},'');tabPushed=true;pushDepois=''}return}   // voltar disparado pelo próprio app · v83: só empilha a aba nova DEPOIS que ele termina (antes saía do app)
  if(ovHist){ovHist=false;[fichaSheet,fltSheet,catSheet,typeof helpSheet!=='undefined'?helpSheet:null].forEach(s=>{if(s&&s.opened)s.close()});if(scanStream)scanStop(true);if($('pf-ask').style.display!=='none')pfAskClose(true);return}   // 1º voltar: fecha ficha/leitor
  const st=e.state||{s:'home'};if(st.o)return;
  tabPushed=st.s!=='home';if(st.s&&st.s!==curTab)go(st.s,true) // 2º voltar: volta à aba anterior
});
try{history.replaceState({s:'home'},'')}catch{}
const TITLES={home:'Resumo',prod:'Produtos',ped:'Pedido',enc:'Anexos',data:'Dados'};
function go(s,fromPop){

 const el=$('s-'+s);
 document.querySelectorAll('.tabs>section').forEach(e=>e.classList.toggle('on',e===el));
 if(!el.classList.contains('tab-active')){inGo=true;try{app.tab.show(el,false)}finally{inGo=false}}
 document.querySelectorAll('#nav .tab-link').forEach(b=>b.classList.toggle('tab-link-active',b.dataset.s===s));
 $('tab-title').textContent=TITLES[s]||'';
 if(s==='home')renderHome();if(s==='prod')renderList(true);if(s==='data')renderData();if(s==='ped')renderPed();
 if(s==='enc'){axSeg();if(axCur==='pan')pfOpen();if(axCur==='dia')ofOpen();if(axCur==='enc'&&(encDirty||encItems.length))renderEnc()}   // v1.2: sempre redesenha ao abrir
 if(s!=='prod'||prodY>0)el.scrollTop=0;   // v1.5: em Produtos o renderList(true) já voltou ao topo (sem escrita = sem layout forçado)
 if(s!==curTab&&s!=='prod'&&!document.documentElement.classList.contains('abr'))anima(el,[{opacity:0},{opacity:1}],140);   // v92 (A7): só opacidade e sem Produtos (medido: com a lista virtual custa +100 a 150 ms de CPU a 4×; deslocar recalcula os content-visibility)
 if(!fromPop&&s!==curTab){                                      // registra no histórico (home → aba; entre abas não empilha)
   if(s==='home'){pushDepois='';if(tabPushed){tabPushed=false;skipPop=true;history.back()}else if(!skipPop)history.replaceState({s:'home'},'')}
   else if(curTab==='home'){if(skipPop)pushDepois=s;else{history.pushState({s},'');tabPushed=true}}
   else history.replaceState({s},'')}
 {const g=$('fresh-gear');g.classList.toggle('on',s==='data');if(s==='data')g.setAttribute('aria-current','page');else g.removeAttribute('aria-current')}   // D17: engrenagem acesa em Dados
 curTab=s;renderFresh()}
let tabJust=false;   // ⚡ o tabShow do F7 roda ANTES deste click: sem a marca, a aba nova era desenhada 2 vezes
app.on('tabShow',el=>{if(inGo||!el||!el.id)return;const s=el.id.slice(2);if(s!==curTab){tabJust=true;setTimeout(()=>{tabJust=false},0);go(s)}});   // toque na aba de baixo
$('nav').addEventListener('click',e=>{if(tabJust)return;const b=e.target.closest('.tab-link');if(b&&b.dataset.s===curTab)go(curTab)});   // tocar na aba atual: atualiza e volta ao topo (igual à versão anterior)

/* ═══ RESUMO ═══ */
/* v92 (painéis V3): o anel "60% saudável" abria pela boa notícia e repetia os cartões. O topo agora é o que pede ação:
   ALERTAS = Ruptura + Crítico (o mesmo nome do filtro e das "Categorias com mais alertas"); tocar abre Produtos › Alertas.
   Embaixo, uma barra fina com a divisão inteira (ordem e cores dos cartões, 2 px de folga entre as partes, sem texto: os números estão nos cartões). */
const KORD=['rup','rcd','crit','aten','ok','sg','nd'];
function ring(c,n){const al=c.rup+c.crit,p=al/n*100;
  return `<span class="hx-n">${f0(al)}</span><span class="hx-l"><b>Alertas</b><span>${hSist==='1'?'Ruptura loja':'Ruptura'} + Crítico · ${p>0&&p<0.1?'&lt;0,1':f1(p)}% dos produtos</span></span><span class="hx-go" aria-hidden="true">›</span>`}
const segBar=(c,n)=>`<div class="sgb cresce" role="img" aria-label="${KORD.filter(k=>c[k]).map(k=>SLBL[k]+' '+f1(c[k]/n*100)+'%').join(', ')}">${KORD.filter(k=>c[k]).map(k=>`<i style="flex:${c[k]};background:${COLOR[k]}"></i>`).join('')}</div>`;
/* Resumo por SISTEMÁTICA (nov/2026): '' = todas · '1' · '10' · '20' — botões acima da "Situação dos produtos" (iguais aos das categorias).
   Vale para os Alertas, os números e a lista que abre ao tocar. Lembrado no aparelho; começa na Sist. 1. */
let hSist='1';try{const v=localStorage.getItem('planograma_hsist');if(v===''||v==='10'||v==='20')hSist=v}catch{}
const hSistOk=r=>!hSist||(hSist==='1'?isCD(r):r._sist===hSist);
const setHSist=v=>{const mudou=v!==hSist;hSist=v;try{localStorage.setItem('planograma_hsist',v)}catch{}renderHome();if(mudou)resumoCresce()};
/* v92 (A10): ao TROCAR a sistemática (nunca na abertura), toda barra do Resumo com a classe "cresce" cresce da esquerda em 220 ms e o gráfico do topo (#h-ring) entra.
   Convenção para quem mexer no Resumo: marque a barra com class="cresce" (transform-origin à esquerda no CSS) — não precisa mexer aqui. */
function resumoCresce(){if(mqRM.matches)return;document.querySelectorAll('#s-home .cresce').forEach(u=>anima(u,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],220));anima($('h-ring').firstElementChild,[{opacity:.35},{opacity:1}],220)}
let homeEspera=true;   // v90 (Lohan): na abertura o Resumo é o ÚLTIMO a ser desenhado (depois de Produtos, Pedido e preços) — nuvem.js › depoisDeAbrir libera
function renderHome(){if(typeof rcdConfere==='function')rcdConfere();   // v1.2: o Resumo também confere a saída da ⛔ Ruptura CD
if(abrindo||homeEspera)return;let n=allRecords.length;   // v72: na abertura ficam os esqueletos até os dados chegarem
renderBan();
 {const f=[!estoqueLoaded&&'Cobertura',!transitLoaded&&'Trânsito'].filter(Boolean),e=$('h-parc');e.hidden=!n||!f.length;   // v83: relatório faltando → avisa que os números são parciais
  if(n&&f.length)e.textContent=`⚠ Falta ${f.join(' e ')}: números parciais${!transitLoaded?' (sem Trânsito não há Ruptura CD)':''}`}
 $('home-dados').hidden=!n;$('home-cats').hidden=!n;$('kpis-sw').hidden=!n;$('h-load').hidden=!!n;$('h-aj').hidden=!!n;                            // sem dados: só o cartão com o botão de carregar (nada de "—" soltos)
 $('h-ring').closest('.hero-card').classList.toggle('vz',!n);   // v92 (C8): Resumo vazio no mesmo molde (ícone 32, título 15/600, 1 linha, 1 botão)
 if(!n){$('h-fil').textContent='Nenhum relatório carregado';$('h-sub').textContent='Escolha Planograma, Cobertura e Trânsito de uma vez.';$('h-ring').innerHTML='<span class="vz-ic">'+ico('doc',32)+'</span>';$('h-health').innerHTML='';$('h-hist').innerHTML='';$('kpis').innerHTML='';$('cats').innerHTML='';return}
 /* v60: o Resumo NÃO depende de nenhum filtro (antes o "Esconder falta no CD / em trânsito" dos Filtros mudava os números).
    Cada item conta na sua situação (base.js): a Ruptura CD tem número próprio e fica fora de Crítico/Atenção/Saudável. */
 const R=hSist?allRecords.filter(hSistOk):allRecords;n=R.length||1;   // toque no círculo: só a Sistemática 1 (isCD, igual ao filtro "1")
 const c={rup:0,rcd:0,crit:0,aten:0,ok:0,nd:0,sg:0,tr:0,top:0};
 pedSetR0=null;for(const r of R){c[r._k]++;if(r._t>0)c.tr++;if(emRisco(r))c.top++}
 $('h-fil').textContent=(currentMeta.filial||'Filial').replace(/ - Produtos.*/i,'');
 $('h-sub').innerHTML=(hSist?`<b class="s1t">Sist. ${esc(hSist)}</b> · ${f0(R.length)} produtos`:`${esc(currentMeta.date||'')} ${esc(currentMeta.hora||'')} · ${f0(R.length)} produtos`);
 $('h-ring').title='Ver os alertas em Produtos';
 document.querySelectorAll('#kpis-sw button').forEach(b=>{const on=b.dataset.hs===hSist;b.classList.toggle('on',on);b.classList.toggle('button-active',on)});
 $('h-ring').innerHTML=ring(c,n);
 const pc=k=>Math.round(c[k]/n*1000)/10;
 $('h-health').innerHTML=segBar(c,n);   // v92 (V3): a divisão inteira numa barra fina (os % ficam nos cartões)
 histGrava();renderHist();
 /* v92 (painéis V5): 🔥 logo depois de Crítico (os 4 que pedem ação primeiro) · número na cor do texto (a cor fica no símbolo e na barra) ·
    0 sem barra · 🔥 é uma PARTE dos alertas (Ruptura + Crítico): a barra e o % dele são sobre os alertas, não sobre os produtos */
 const K=[['rup',hSist==='1'?'Ruptura loja':'Ruptura',hSist==='1'?'sem estoque na loja, com trânsito a caminho':'estoque zerado ou negativo','var(--cr)'],   // v74: "loja" só na Sist. 1
['rcd','Ruptura CD','Sist. 1, sem trânsito e com menos de 40% do cadastro do planograma','var(--rcd)'],['crit','Crítico','cobertura total < 7 dias (sem Ruptura CD)','var(--crit)'],['top','Top em risco','Top em risco: giro A ou B (venda rápida/média) em ruptura ou crítico, com venda, sem trânsito e fora do pedido · abre do maior MDV','var(--fire)'],['aten','Atenção','cobertura total de 7 a 14 dias (sem Ruptura CD)','var(--am)'],['ok','Saudável','cobertura total de 15 dias ou mais','var(--ok)'],['sg','Sem giro',`com estoque, MDV 0 e sem venda há mais de ${SG_DIAS} dias`,'var(--sg)'],['nd','Sem MDV','sem MDV para calcular a cobertura','var(--mu)']];
 if(transitLoaded)K.push(['tr','Em trânsito','itens com entrada a caminho','var(--in)']);   // não é situação: faixa larga embaixo
 const al=c.rup+c.crit,base=k=>k==='top'?(al||1):n;
 const pct=k=>{const v=c[k]/base(k)*100;return v>0&&v<0.1?'&lt;0,1%':f1(v)+'%'};   // % de todos os produtos (🔥: dos alertas)
 $('kpis').innerHTML=K.filter(k=>!(k[0]==='rcd'&&(hSist==='10'||hSist==='20'))).map(k=>{const v=c[k[0]],w=v?Math.max(2,v/base(k[0])*100):0;
   return `<button class="kpi${k[0]==='tr'?' kw':''}" data-k="${k[0]}" style="--c:${k[3]}" title="${k[2]}" type="button"><span class="n num${v?'':' z'}">${f0(v)}</span><span class="l"><b><span class="kg" aria-hidden="true">${GLH(k[0])}</span>${k[1]}</b></span><span class="kr"><i class="kb">${w?`<u class="cresce" style="width:${w.toFixed(1)}%"></u>`:''}</i><span class="pc num">${pct(k[0])}${k[0]==='top'?' <small>dos alertas</small>':''}</span></span></button>`}).join('');
 renderCats()}
/* v91 (Lohan) — 🔥 MAIS VENDIDOS EM RISCO virou um cartão da "Situação dos produtos": conta os itens de GIRO A ou B (giro rápido/médio) em Ruptura loja ou Crítico,
   com venda (MDV > 0), sem trânsito, fora do pedido e não feitos; tocar abre Produtos com o filtro 🔥, do maior MDV para o menor.
   (Antes era uma faixa que abria com os 10 de maior MDV.) */
const emRisco=r=>(giroR(r)==='A'||giroR(r)==='B')&&(r._k==='rup'||r._k==='crit')&&r._m>0&&!(transitLoaded&&r._t>0)&&!pedSetR().has(r.produto)&&!r._d;
/* Categorias com mais alertas — por sistemática. Só a Sist. 1 (CD) tem a divisão "dá para pedir" × "sem no CD" */
/* v90 (Lohan): o "Para fazer hoje" saiu do Resumo — a ideia vai ser retrabalhada. Os selos de Panfleto/Lâmina/Oferta nos cartões também saíram. */
/* fornecedor: chave sem zeros à esquerda (o mesmo fornecedor vem como 00543219 e 543219) · nome para mostrar = "código · nome" */
const fornKey=r=>{const t=fornTxt(r),m=/^0*(\d+)/.exec(t);return m?m[1]:t};
const fornNome=r=>{const t=fornTxt(r),m=/^0*(\d+)\s*·\s*(.*)$/.exec(t);return m?m[1].padStart(8,'0')+' · '+m[2]:t};   // código sempre com 8 dígitos
/* ═══ v69 — FORNECEDOR NA BUSCA (desenho: agente de design · fluidez: agente de IHM)
   Digitou 3+ letras (ou 4+ dígitos do código) → até 3 fornecedores aparecem sob o campo (5 no computador), sem mexer na lista.
   Tocou num → o campo mostra "código · nome" e a lista traz TODOS os itens dele, de qualquer sistemática (v70).
   Um fornecedor = um código (o mesmo nome com códigos diferentes aparece separado, com o código para diferenciar). ═══ */
const fnNorm=s=>norm(s).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
/* um fornecedor = um CÓDIGO (código diferente com o mesmo nome fica separado; o código aparece na sugestão e no Pedido para diferenciar).
   Sem código → pelo nome. O nome mostrado é o que mais aparece naquele código. */
const fgParts=r=>{const t=fornNome(r),m=/^(\d+)\s*·\s*(.+)$/.exec(t),c=/^(\d+)/.exec(t);return {t,cod:c?c[1]:'',nome:m?m[2].trim():(/^\d+$/.test(t)?'':t)}};
/* chave do fornecedor de UM item, calculada 1 vez e guardada no item (não precisa do índice inteiro) */
const fgKey=r=>{if(r._fk!==undefined)return r._fk;const f=fgParts(r),n=fnNorm(f.nome);return r._fk=f.cod?'c:'+f.cod.replace(/^0+/,''):n?'n:'+n:''};
const fgMini=r=>{const f=fgParts(r);return {nome:f.nome,cod:new Set(f.cod?[f.cod]:[])}};   // nome + código para títulos (Pedido, ficha)
let FG=null,FGsrc=null,fgObra=0;   // índice dos fornecedores (só para as sugestões da busca): chave → {k,nome,cod,n,s} · refeito quando muda o relatório
function fgAdd(M,r){const k=fgKey(r);if(!k)return;const f=fgParts(r);let o=M.get(k);if(!o){o={k,nm:{},cod:new Set(),n:0,s:{}};M.set(k,o)}
  if(f.nome)o.nm[f.nome]=(o.nm[f.nome]||0)+1;if(f.cod)o.cod.add(f.cod);o.n++;const si=sisK(r);o.s[si]=(o.s[si]||0)+1}
function fgFecha(M){for(const o of M.values()){const ns=Object.entries(o.nm).sort((a,b)=>b[1]-a[1]||b[0].length-a[0].length);o.nome=ns.length?ns[0][0]:'';   // nome que mais aparece
   o._h=norm(ns.map(x=>x[0]).join(' ')+' '+[...o.cod].join(' ')+' '+[...o.cod].map(c=>c.replace(/^0+/,'')).join(' '))}return M}
function fornIdx(){if(FG)return FG;fgObra++;const M=new Map();for(const r of allRecords)fgAdd(M,r);return FG=fgFecha(M)}   // na hora (quando alguém precisa já)
/* v72: montado em pedaços, com o app parado (antes era 1 tarefa de ~0,1 s a cada derive, travando o toque) */
async function fornIdxAos(){if(FG)return;const obra=++fgObra,L=allRecords,M=new Map();let t=performance.now();
  for(let i=0;i<L.length;i++){fgAdd(M,L[i]);if((i&127)===127&&performance.now()-t>30){await ceder();if(FG||obra!==fgObra||L!==allRecords)return;t=performance.now()}}
  if(!FG&&L===allRecords)FG=fgFecha(M)}
const sisK=r=>r._sist==='20'||r._sist==='10'?r._sist:'1';   // sem sistemática conta como Sist. 1 (igual ao isCD)
const fgTit=o=>o?(o.nome||'Fornecedor '+[...o.cod][0]):'Sem fornecedor';
const fgCod=o=>o&&o.cod.size?'cód. '+[...o.cod].sort().join(', '):'sem código';
/* v70 (Lohan): sem "modo fornecedor" — tocar no fornecedor põe o nome dele no campo de busca e a lista mostra todos os itens dele,
   de qualquer sistemática (como uma busca: os filtros não escondem nada). Mexer no texto ou tocar no X volta à busca normal. */
function fgEnter(k){clearTimeout(qT);F.fg=k;F.q='';{const o=fornIdx().get(k);$('q').value=(o&&o.cod.size?[...o.cod].sort().join(', ')+' · ':'')+fgTit(o)}fsugHide();$('q').blur();if(curTab==='prod')renderList(true);else go('prod')}   // v73: com o código, para diferenciar fornecedores de mesmo nome
let fsugL=[],fsugI=-1,fsugAll=false;
function fsugHide(){const el=$('fsug');fsugI=-1;fsugAll=false;if(el.hidden)return;el.hidden=true;el.innerHTML='';$('q').setAttribute('aria-expanded','false');$('q').removeAttribute('aria-activedescendant')}
function fsugShow(){const q=$('q');if(F.fg||document.activeElement!==q||!allRecords.length)return fsugHide();
 const T=toks(q.value),s=T.join('');if(!T.length||!(s.replace(/\d/g,'').length>=3||/^\d{4,}$/.test(s)))return fsugHide();
 const M=[];for(const o of fornIdx().values()){const v=score(o,T);if(v>0)M.push([v,o])}
 if(!M.length)return fsugHide();
 M.sort((a,b)=>b[0]-a[0]||b[1].n-a[1].n||fgTit(a[1]).localeCompare(fgTit(b[1])));
 fsugL=M.slice(0,fsugAll?30:innerWidth>=1000?5:3).map(x=>x[1]);const mais=M.length-fsugL.length;if(fsugI>=fsugL.length)fsugI=-1;
 const el=$('fsug');
 el.innerHTML=fsugL.map((o,i)=>`<div class="fs-o${i===fsugI?' on':''}" role="option" id="fs-o${i}" aria-selected="${i===fsugI}" data-i="${i}" aria-label="Fornecedor ${esc(fgTit(o))}, ${esc(fgCod(o))}, ${pl(o.n,'item','itens')}"><span class="fs-ic" aria-hidden="true">🏭</span><span class="fs-t"><b>${esc(fgTit(o))}</b><small>Fornecedor · ${esc(fgCod(o))} · ${pl(o.n,'item','itens')}</small></span><span class="fs-go" aria-hidden="true">›</span></div>`).join('')
  +(mais>0?`<div class="fs-o fs-mais" role="option" data-mais="1">Mais ${f0(mais)} fornecedor${mais>1?'es':''} com “${esc(q.value.trim())}”</div>`:'');
 if(el.hidden){const f=q.closest('form');el.style.top=(f.offsetTop+f.offsetHeight+4)+'px';el.hidden=false;q.setAttribute('aria-expanded','true')}
 if(fsugI>=0){q.setAttribute('aria-activedescendant','fs-o'+fsugI);const o=$('fs-o'+fsugI);if(o)o.scrollIntoView({block:'nearest'})}else q.removeAttribute('aria-activedescendant')}
/* escolheu o fornecedor: põe "código · nome" no campo, fecha o teclado e desenha a lista 1 vez */
/* ═══ HISTÓRICO LEVE (nov/2026): 1 resumo por data de planograma (% por situação, todos e só Sist. 1), últimos 60 dias.
   O Resumo mostra a tendência da ruptura com uma linha pequena — dá para ver se o trabalho está fazendo efeito. ═══ */
const LSH='planograma_hist3';try{localStorage.removeItem('planograma_hist');localStorage.removeItem('planograma_hist2')}catch{}   // hist3 (v60): situações novas (Ruptura loja × Ruptura CD) — recomeça   // hist2: a conta mudou (sem falta no CD) — recomeça para não comparar com a conta antiga
let HIST={};try{HIST=JSON.parse(localStorage.getItem(LSH)||'{}')||{}}catch{HIST={}}
const isoDe=s=>{const d=dmy(s);return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):''};
function histGrava(){const k=isoDe(currentMeta&&currentMeta.date);if(!k||!allRecords.length||!estoqueLoaded||!transitLoaded)return;   // sem Cobertura (ou, v1.2, sem Trânsito) a base de cálculo é outra: não grava
  const conta=R=>{const c={n:R.length,rup:0,rcd:0,crit:0,aten:0,ok:0};for(const r of R)if(r._k in c)c[r._k]++;return c};
  const base=allRecords,novo={t:conta(base),s1:conta(base.filter(isCD))},velho=HIST[k];
  if(velho&&JSON.stringify(velho)===JSON.stringify(novo))return;
  HIST[k]=novo;const ks=Object.keys(HIST).sort();while(ks.length>60)delete HIST[ks.shift()];
  try{localStorage.setItem(LSH,JSON.stringify(HIST))}catch{}}
/* v92 (painéis V4): a linha antiga ia do menor ao maior valor (0,5 p.p. parecia um tombo) e comparava só com o dia anterior.
   Agora: eixo a partir de 0, os relatórios guardados (até 30) com início e fim escritos, linha na cor da Ruptura (identidade) e a seta ▲▼ colorida
   diz se melhorou no período. viewBox fixo esticado pelo CSS: não mede a tela no meio do desenho. */
function renderHist(){const el=$('h-hist');if(!el)return;const ks=Object.keys(HIST).sort().slice(-30),m=hSist==='1'?'s1':hSist?'':'t';if(!m){el.innerHTML='';return}
  const pts=ks.map(k=>{const c=HIST[k][m];return c&&c.n?{k,v:c.rup/c.n*100}:null}).filter(Boolean);
  if(pts.length<2){el.innerHTML='';return}
  const a=pts[0],b=pts[pts.length-1],d=b.v-a.v,dd=k=>k.slice(8,10)+'/'+k.slice(5,7);
  const W=300,H=46,px=4,mx=Math.max(...pts.map(p=>p.v))*1.15||1;
  const t0=+new Date(a.k),t1=+new Date(b.k),X=p=>px+(+new Date(p.k)-t0)/((t1-t0)||1)*(W-2*px),Y=v=>H-3-v/mx*(H-8);
  const xy=pts.map(p=>`${X(p).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
  const bom=d<-0.05,ruim=d>0.05,nome=hSist==='1'?'Ruptura loja':'Ruptura';
  el.innerHTML=`<div class="hist2" title="${nome} por data de planograma (${pts.length} relatórios guardados)"><div class="h2-t"><span>${GLH('rup')}${nome} desde ${dd(a.k)}</span><span class="h2-d ${bom?'bom':ruim?'ruim':''}">${Math.abs(d)<0.05?'igual':(d<0?'▼ ':'▲ ')+f1(Math.abs(d))+' p.p.'}</span></div>
   <div class="h2-f"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${H-3}" y2="${H-3}" stroke="var(--bd)" vector-effect="non-scaling-stroke"/><polygon points="${X(a).toFixed(1)},${H-3} ${xy} ${X(b).toFixed(1)},${H-3}" fill="var(--cr)" opacity=".1"/><polyline points="${xy}" fill="none" stroke="var(--cr)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><i class="h2-dot" style="left:${(X(b)/W*100).toFixed(2)}%;top:${Y(b.v).toFixed(1)}px"></i></div>
   <div class="h2-x"><span>${f1(a.v)}% em ${dd(a.k)}</span><span><b>${f1(b.v)}%</b> em ${dd(b.k)}</span></div></div>`}
/* v92 (painéis V6): itens por categoria, para o "% da categoria" — contado 1 vez por relatório e sistemática, não a cada desenho */
let CTOT={src:null,m:{}};
function catTot(cs){if(CTOT.src!==allRecords)CTOT={src:allRecords,m:{}};if(CTOT.m[cs])return CTOT.m[cs];const t={};
  for(const r of allRecords)if(!cs||(cs==='1'?isCD(r):r._sist===cs))t[r.categoria]=(t[r.categoria]||0)+1;return CTOT.m[cs]=t}
function renderCats(){   // D5/D7 (dez/2026): segue a sistemática do topo do Resumo · barra empilhada Ruptura + Crítico
  if(!allRecords.length){$('cats').innerHTML='<div class="empty">—</div>';return}
  const cs=hSist,g={};
  for(const r of allRecords)if((r._k==='rup'||r._k==='crit')&&(!cs||(cs==='1'?isCD(r):r._sist===cs))){const o=g[r.categoria]||(g[r.categoria]={y:0,r:0,c:0});o.y++;r._k==='rup'?o.r++:o.c++}
  const rows=Object.entries(g).sort((a,b)=>b[1].y-a[1].y).slice(0,6),mx=Math.max(...rows.map(([,v])=>v.y),1),tot=catTot(cs);
  /* v92 (V6): % da categoria ao lado do total (184 num corredor de 300 itens ≠ 184 num de 1.500) · 2 px entre Ruptura e Crítico · contagens com o glifo da situação */
  $('cats').innerHTML=rows.length?rows.map(([k,v])=>{const t=tot[k]||v.y;return `<button class="bar" data-c="${esc(k)}" type="button" aria-label="${esc(short(k))}: ${v.r} em ruptura e ${v.c} críticos, ${f1(v.y/t*100)}% dos ${t} itens"><span class="r"><span>${esc(short(k))}</span><b class="num">${v.y}<small class="bp"> · ${Math.round(v.y/t*100)}%</small></b></span><i><u class="cresce" style="width:${v.y/mx*100}%"><s style="flex:${v.r};background:var(--cr)"></s><s style="flex:${v.c};background:var(--crit)"></s></u></i><span class="bk2"><span class="c-rup">${GLH('rup')}${v.r}</span><span class="c-crit">${GLH('crit')}${v.c}</span><span class="bt">de ${f0(t)} itens</span></span></button>`}).join(''):'<div class="empty">Sem alertas nessa sistemática</div>'}
$('h-load').onclick=()=>$('f-multi').click();                                // Resumo vazio: abre direto o seletor do relatório
$('h-ring').onclick=()=>{if(!allRecords.length)return;F={chip:'alert',cat:'',q:'',sort:'cobt',ent:hSist,src:'kpi'};$('q').value='';go('prod')};   // v92 (V3): o topo abre os Alertas (a sistemática troca só no seletor)
$('kpis-sw').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.hs===hSist)return;setHSist(b.dataset.hs)};
$('h-ring').setAttribute('role','button');
$('kpis').onclick=e=>{const b=e.target.closest('.kpi');if(!b)return;const k=b.dataset.k;F={chip:k==='tr'?'trans':k==='rcd'?'cd':k,cat:'',q:'',sort:k==='crit'||k==='rcd'||k==='top'?'mdv_d':k==='ok'?'nome':'cobt',ent:hSist,src:'kpi'};$('q').value='';go('prod')};   // Crítico abre do maior MDV para o menor   // a lista bate com o número tocado (todas ou só Sist. 1)
$('cats').onclick=e=>{const b=e.target.closest('.bar');if(!b)return;F={chip:'alert',cat:b.dataset.c,q:'',sort:'cobt',ent:hSist,src:'cat'};$('q').value='';go('prod')};
/* ═══ PRODUTOS ═══ */
const CHIPS=[['all','Todos'],['cd','Ruptura CD','warn'],['dep','Depósito'],['alert','Alertas'],['rup','Ruptura loja'],['crit','Crítico'],['aten','Atenção'],['ok','Saudável'],['sg','Sem giro'],['top','Top em risco'],['nd','Sem MDV'],['trans','Em trânsito'],['pend','Pendentes'],['done','Feitos'],['cdx','Rupt. CD confirmada']];
const CHIP_C={top:'var(--fire-t)',rup:'var(--cr)',crit:'var(--crit)',aten:'var(--am)',ok:'var(--ok)',sg:'var(--sg)',nd:'var(--mu)',alert:'var(--cr)',cd:'var(--rcd)',trans:'var(--in)',dep:'var(--dep)',done:'var(--ok)',cdx:'var(--cr)'};   // m4 (v91): Depósito = ardósia (--dep) em todo lugar
/* 🔎 itens do pedido marcados para procurar no depósito (atualizado a cada renderList) */
const LSDEP='planograma_dep';let depMap={};try{(JSON.parse(localStorage.getItem(LSDEP)||'[]')||[]).forEach(k=>{if(k)depMap[k]=true})}catch{}   // ⚠ precisa vir ANTES de refreshDep: a Oferta do dia chama refreshDep() na abertura
let DEP=new Set();function refreshDep(){DEP=new Set(Object.keys(depMap))}
const FORD=['all','rup','cd','crit','aten','ok','sg','nd','top','trans','alert','pend','done','dep','cdx'];
const FLT_SHORT={dep:'Depósito',all:'Situação'};
const FLT_SIT=new Set(['all','rup','cd','crit','aten','ok','sg','nd','top']);   // D14: grupo "Situação" da folha de Filtros (o resto vai para "Lista")
/* lista virtual do Framework7: só os cartões visíveis existem na tela (9 mil itens sem travar) */
let vl=null,CH=0;
/* ⚡ altura fixa: todo cartão de Produtos tem a mesma altura (nome em 2 linhas com "…", 1 linha de código/medidas/selos,
   números sem quebrar). Mede-se UM cartão e o Framework7 posiciona os outros por conta — sem medir 9 mil cartões ao rolar. */
function medeCartao(){const L=$('list'),r=list[0]||allRecords[0];if(!L||!r||!L.offsetWidth)return 0;
  const u=document.createElement('ul');u.style.cssText='position:absolute;left:0;right:0;top:0;visibility:hidden;margin:0;padding:0;list-style:none';if(vlCols()>1)u.style.right='50%';
  L.style.removeProperty('--ph');u.innerHTML=card(r);L.appendChild(u);const li=u.firstElementChild,p=li.querySelector('.p');
  const h=li.offsetHeight,ph=p?p.offsetHeight:0;u.remove();if(ph)L.style.setProperty('--ph',ph+'px');return h}
const vlCols=()=>innerWidth>=1000?2:1;   // v65: no computador os cartões ficam lado a lado
function ajustaAltura(){if(!vl)return;if(vl.params.cols!==vlCols()){vl.destroy();vl=null;CH=0;ensureVL().replaceAllItems(list);return}const h=medeCartao();if(h&&h!==CH){CH=h;vl.params.height=h;vl.setListSize();vl.render(true)}}
function ensureVL(){if(vl)return vl;CH=medeCartao();
  vl=app.virtualList.create({el:$('list'),items:[],height:CH||120,renderItem:r=>card(r),scrollableParentEl:$('s-prod'),setListHeight:true,cols:vlCols(),rowsBefore:10,rowsAfter:5});   // janela menor = cada redesenho troca menos cartões (tranco menor ao rolar rápido)
  return vl}
window.addEventListener('resize',debounce(ajustaAltura,150));   // girou o celular / mudou o tamanho da letra: mede de novo
/* v1.5 (consultoria, execução F1) — Produtos mede a tela 1 vez em vez de 3 a cada toque: 1) a lista virtual do F7 se redesenhava ao mostrar a aba
   (evento DOM tab:show → handleResize, com layout forçado) e logo depois o renderList(true) redesenhava de novo. O renderList SEMPRE roda depois
   de mostrar Produtos (go → renderList), então o tab:show do #s-prod não chega mais na lista (o app usa o app.on('tabShow'), outro canal).
   2) a posição da rolagem fica guardada por um ouvinte passivo: o renderList não precisa LER scrollTop (a leitura forçava outro layout).
   Medido (celular 4× lento): abrir Produtos 432 → 328 ms · ordenar 144 → 60 ms · PC 128 → 88 ms. */
$('s-prod').parentNode.addEventListener('tab:show',e=>{if(e.target===$('s-prod'))e.stopPropagation()},true);
let prodY=0;$('s-prod').addEventListener('scroll',()=>{prodY=$('s-prod').scrollTop},{passive:true});
function renderList(reset){if(abrindo)return;   // v72: o texto digitado fica guardado em F.q e é aplicado quando os dados chegam
const T=toks(F.q);
 refreshDep();{const n=nFiltros(),fb=$('flt-btn');$('flt-n').textContent=n;$('flt-n').hidden=!n;fb.classList.toggle('on',!!n);   // botão "Filtros" com quantos estão ligados
  const nm=F.chip==='all'?'':(FLT_SHORT[F.chip]||(CHIPS.find(c=>c[0]===F.chip)||[])[1]||'');fb.title='Filtros'+(nm?' · '+nm:'');fb.setAttribute('aria-label',fb.title)}
 /* v71: com o filtro "Em trânsito" ligado aparece a ordem "Mais tempo em trânsito" (dias desde que entrou em trânsito; sem data vai para o fim) */
 {const trOn=F.chip==='trans'&&transitLoaded,sel=$('sort'),o=sel.querySelector('option[value="trd"]');
  if(trOn&&!o)sel.options[0].insertAdjacentHTML('afterend','<option value="trd">Mais tempo em trânsito</option>');else if(!trOn&&o)o.remove();
  if(!trOn&&F.sort==='trd')F.sort='prio'}
 $('sort').value=F.sort;
 $('catx').innerHTML=(F.chip!=='all'?`<button class="catx sit" data-x="chip" type="button" style="--c:${CHIP_C[F.chip]||'var(--f7-theme-color)'}" aria-label="Tirar o filtro ${esc(FLT_SHORT[F.chip]||(CHIPS.find(c=>c[0]===F.chip)||[])[1]||'')}"><span class="x">✕</span> ${F.chip==='dep'?ico('dep',15):GLH(F.chip)} ${esc(F.chip==='rup'&&F.ent!=='1'?'Ruptura':F.chip==='top'?'Top em risco':(FLT_SHORT[F.chip]||(CHIPS.find(c=>c[0]===F.chip)||[])[1]||''))}</button>`:'')+((F.ent||'')!==ENT0?`<button class="catx" data-x="ent" type="button"><span class="x">✕</span> ${F.ent?(F.ent==='np'?'Sem plano':'Sist. '+esc(F.ent)):'Todas as sist.'}</button>`:'')+(F.cat?`<button class="catx" data-x="cat" type="button">✕ ${esc(short(F.cat))}</button>`:'')+(F.cob?`<button class="catx" data-x="cob" type="button">✕ ${cobTxt(F.cob)}</button>`:'')+(F.giro?`<button class="catx" data-x="giro" type="button">✕ Giro ${esc(F.giro)}</button>`:'')+(F.capx?`<button class="catx" data-x="capx" type="button">✕ Cadastro &lt; 1 caixa</button>`:'')+(F.cadx?`<button class="catx" data-x="cadx" type="button">✕ Não entraram no cadastro</button>`:'');
 $('catx').hidden=!$('catx').childElementCount;const fAct=nFiltros()>0;   // v83: contava a Sistemática padrão como filtro   // algum filtro ligado?
 const semCD=r=>catOk(r)&&(F.chip==='dep'||entOk(r))&&cobPass(r,F.cob)&&(!F.d111||is111(r))&&(!F.capx||capMenor(r))&&giroOk(r)&&(!F.cadx||cadNao.has(r.produto));   // todos os filtros, menos o chip e o "Esconder Ruptura CD"
 const FM=!!F.fg,fo=FM?fornIdx().get(F.fg):null;   // fornIdx() também garante r._fk em todos
if(FM&&!fo){F.fg='';$('q').value=F.q}   // fornecedor sumiu (relatório novo): volta à busca normal
 const base=F.fg?(r=>r._fk===F.fg):T.length?(()=>true):r=>semCD(r)&&passesChip(r);   // BUSCANDO: os filtros (chip, categoria, sistemática, Esconder Ruptura CD) não escondem nada · v69 FORNECEDOR: tudo dele, a busca procura dentro
 let rel=false;
 list=allRecords.filter(r=>base(r)&&(!T.length||(r._s=score(r,T))>0));
 if(T.length>1&&!list.length){rel=true;list=allRecords.filter(r=>base(r)&&(r._s=score(r,T,true))>0)}   // nada tem TODAS as palavras → mostra os que têm parte
 const S={cobt:(a,b)=>Math.max(a._ct??1e9,0)-Math.max(b._ct??1e9,0)||(b._m||0)-(a._m||0),   /* cobertura total (estoque + trânsito) ÷ MDV; sem MDV vai pro fim */
  cob:(a,b)=>Math.max(a._c??1e9,0)-Math.max(b._c??1e9,0)||(b._m||0)-(a._m||0),   /* cobertura mín. 0; empate → quem mais vende primeiro */
  est:(a,b)=>a._e-b._e,nome:(a,b)=>a.descricao.localeCompare(b.descricao)};
 /* mesmas ordens do Pedido: maior cobertura · maior MDV · menor MDV (item sem número vai para o fim; empate → nome A–Z) */
 const cobV=r=>r._ct!==null&&r._k!=='sg'?Math.max(r._ct,0):null,mdvV=r=>r._m||null;
 const by=(f,dir)=>(a,b)=>{const va=f(a),vb=f(b);if(va===null||vb===null)return(va===null)-(vb===null)||S.nome(a,b);return(va-vb)*dir||S.nome(a,b)};
 /* v65 Prioridade: o que dá para resolver primeiro (Ruptura loja → Crítico → Atenção, do maior MDV para o menor); Ruptura CD por último */
 {const RK={rup:0,crit:1,aten:2,ok:3,nd:4,sg:5,rcd:6};S.prio=(a,b)=>RK[a._k]-RK[b._k]||(b._m||0)-(a._m||0)||S.nome(a,b)}
 {const f=r=>r._t>0&&trDias(r)>=0?trDias(r):-1;S.trd=(a,b)=>f(b)-f(a)||(b._m||0)-(a._m||0)||S.nome(a,b)}   // v71: mais dias em trânsito primeiro; empate → quem mais vende
 S.cob_d=by(cobV,-1);S.mdv_d=by(mdvV,-1);S.mdv_a=by(mdvV,1);
 /* Altura × Largura: sem medidas cadastradas primeiro, depois 1×1, 1×2, 1×3… 2×1, 2×2…; empate → profundidade, depois nome A–Z */
 S.dim=(a,b)=>{const A=num(a.altura),B=num(b.altura),la=num(a.largura),lb=num(b.largura),sa=!(A&&la),sb=!(B&&lb);
  return (sb-sa)||(sa?S.nome(a,b):A-B||la-lb||num(a.prof)-num(b.prof)||S.nome(a,b))};if(!S[F.sort])F.sort='prio';
 list.sort(T.length?(a,b)=>b._s-a._s||S[F.sort](a,b):S[F.sort]);$('cnt').textContent=(rel&&list.length?'Nenhum com todas as palavras · '+pl(list.length,'parecido'):pl(list.length,'item','itens'))+(T.length||F.fg?(fAct?' · busca ignora os filtros':''):(()=>{if(!noCD||SIT_CH.has(F.chip)||F.chip==='dep')return '';const h=allRecords.filter(r=>hideCD(r)&&semCD(r)&&passesChip(r,F.chip,true)),a=h.filter(cdRisk).length,b=h.length-a;return h.length?' · ocultando '+[a?f0(a)+' Ruptura CD':'',b?f0(b)+' em trânsito':''].filter(Boolean).join(' e '):''})());   // conta com TODOS os filtros ligados (antes ignorava giro, 1×1, fornecedor…)
 $('q-x').classList.toggle('on',!!(F.q||F.fg));
 if(!list.length){const le=$('list-empty');if(!allRecords.length)$('cnt').textContent='';   // v65: a tela vazia diz o motivo e oferece o botão certo
  le.innerHTML=!allRecords.length?vazio('doc','Nenhum relatório carregado','Escolha Planograma, Cobertura e Trânsito de uma vez.','<button class="button button-fill vz-b" type="button" id="le-load">'+ico('folder')+' Carregar relatórios do dia</button>')   // v92 (G3/C8): um molde só
   :T.length?vazio('search','Nenhum produto com essa busca','Confira o nome ou tente o código ou o EAN.','<button class="button button-tonal vz-b" type="button" id="le-q">Limpar busca</button>')
   :vazio('filter','Nenhum produto com esses filtros','Tire um filtro ou limpe todos.','<button class="button button-tonal vz-b" type="button" id="le-clr">Limpar filtros</button>');
  if($('le-q'))$('le-q').onclick=()=>$('q-x').click();   // o mesmo do ✕ da busca
  if($('le-load'))$('le-load').onclick=()=>$('f-multi').click();
  if($('le-clr'))$('le-clr').onclick=()=>{F={chip:'all',cat:'',q:'',sort:F.sort,ent:ENT0};noCD=false;noCDTr=false;salvaCD();renderList(true)}}
 $('list-empty').hidden=!!list.length;$('exp-txt').hidden=!list.length;
 if(!$('s-prod').classList.contains('on')&&!vl)return;                     // a lista virtual nasce quando a aba abre (precisa da altura da tela)
 ensureVL().replaceAllItems(list);if(!CH)ajustaAltura();   // aba estava escondida na 1ª vez: mede agora
 if(reset&&prodY>0){$('s-prod').scrollTop=0;prodY=0}}
/* escolheu (abriu) um item achado na busca que algum filtro esconderia → desmarca só esse(s) filtro(s), para ele não sumir da lista depois */
function relaxFiltersFor(r){
  const off=[];
  if(!cobPass(r,F.cob)){F.cob=null;off.push('cobertura')}
  if(F.d111&&!is111(r)){F.d111=false;off.push('1×1')}
  if(F.capx&&!capMenor(r)){F.capx=false;off.push('cadastro < 1 caixa')}
  if(!giroOk(r)){F.giro='';off.push('giro')}
  if(!catOk(r)){F.cat='';off.push('categoria')}
  if(!entOk(r)){F.ent='';off.push('sistemática')}
  if(!passesChip(r,F.chip,true)){off.push(FLT_SHORT[F.chip]||(CHIPS.find(c=>c[0]===F.chip)||[])[1]||'filtro');F.chip='all'}
  if(hideCD(r)&&F.chip!=='cd'&&F.chip!=='dep'){const t=cdRisk(r)?'Esconder Ruptura CD':'Esconder em trânsito';F.src='';if(hideCD(r)){if(cdRisk(r))noCD=false;else noCDTr=false;salvaCD()}off.push(t)}
  if(F.cadx&&!cadNao.has(r.produto)){F.cadx=false;off.push('cadastro')}
  if(!off.length)return;
  renderList();toast((off.length>1?'Filtros desmarcados: ':'Filtro desmarcado: ')+off.join(', '))}

/* ═══ CARTÃO DE PRODUTO ═══ o MESMO em Produtos, Pedido, Panfleto, Lâmina e Oferta do dia:
   nome · código · alt×larg×prof = capacidade · embalagem · selos · Estoque | Trânsito | MDV | Situação (cobertura total | R: relatório) */
const dimTxt=r=>{const a=num(r.altura),l=num(r.largura),p=num(r.prof),t=capOf(r);if(!(a||l||p||t))return 'sem medidas';
  return `<span title="Cadastro do planograma (lastro × caixas × itens na caixa)${t?' = '+f0(t)+' un':''}">${f0(a)}×${f0(l)}×${f0(p)}</span>`};   // só as medidas no cartão (a capacidade fica na ficha)
const infoBtn=nm=>'<button type="button" class="infb" aria-label="Abrir ficha: '+esc(nm)+'" title="Abrir ficha"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 11v6M12 7v.01"/></svg></button>';   // m6 (v91): o leitor de tela diz qual produto abre   // só ele abre a ficha do produto
const PEDBADGE='<span class="ent ped" title="No pedido" role="img" aria-label="No pedido"></span>';   // v92 (G1): carrinho por máscara CSS (o mesmo da folha de símbolos, 0 nó a mais)   // só o símbolo 🛒
const DEPI='<span class="depi" title="Procurar no depósito" role="img" aria-label="Procurar no depósito"></span>';   // v92 (G1): armazém por máscara CSS
const embTxt=r=>{const e=num(r.emb);return e?`emb. ${f0(e)}`:'emb. —'};   // P2: abreviação leva ponto
function cardBody(r,acts,extra,noPed,nova){
  const dias=v=>v>999?'+999':f0(Math.max(v,0));   // coberturas já vêm arredondadas (dias inteiros)
  const rel=r._c!==null,relDif=r._c999||(rel&&r._c!==r._ct);   // v74: a cobertura do relatório só aparece quando é DIFERENTE da calculada (trânsito, arredondamento ou 999)
  const ebx=num(r.emb)||1;
  /* v65: as caixas vão na linha do rótulo ("Estoque      12 cx") e só as unidades ficam grandes — antes "300un | 12cx" quebrava e cortava */
  const cxN=n=>ebx>1&&n>0?(n>0&&n<ebx?'&lt;1':f0(Math.floor(n/ebx)))+' cx':'';
  const lab=(t,n,ex)=>`<small class="lb2"><span data-ab="${t==='Estoque'?'Est.':t==='Trânsito'?'Trâns.':t}">${t}</span><em>${cxN(n)}</em></small><b class="num${ex?' bx':''}"><span class="un">${f0(n)}<i>un</i></span>${ex||''}</b>`;
  const trd=trDias(r)>=0?`<u class="trdl${trDias(r)>=TR_ATRASO?' atr':''}" title="Em trânsito desde ${isoBr(trDesde(r))}">${trDias(r)}d</u>`:'';   // há quantos dias está a caminho
  const neg=r._e<0&&r._k!=='rcd'?` <span class="neg" title="Estoque negativo${r._t>0?' · já em trânsito':isCD(r)?' · Ruptura CD':' · falta pedir ao fornecedor'}">▼ negativo</span>`
    :r._vir?` <span class="neg cdw" title="Pela cobertura estaria Saudável (MDV baixo), mas tem menos de 40% do cadastro e nada a caminho — pode ser estoque virtual">⚠ conferir estoque</span>`:'';   // estoque 0 ou positivo também (nov/2026)
  const sel=(r._sist?`<span class="ent e${esc(r._sist)}">${esc(ENT[r._sist]||'Sist. '+r._sist)}</span>`:'')+(!noPed&&inPed(r.produto)?' '+PEDBADGE:'')+pedTag(r.produto)+neg;
  const cob=r._k==='sg'?(semVendaDias(r)===Infinity?'—':'<i>há </i>'+f0(semVendaDias(r))+'<i>d</i>'):r._ct===null?'—':dias(r._ct)+'<i>d</i>'+(relDif?`<span class="relp" title="Rel. = cobertura que o relatório de Cobertura traz (só o estoque)${r._c999?' — veio 999 = sem cálculo':''}"><i class="rr">Rel. </i>${rel?dias(r._c):'—'}</span>`:'');   // v92 (V13): a calculada manda; a do relatório é nota pequena e cinza (sem o "|")
  return `<div class="hd"><div class="nm">${esc(r.descricao)}</div><div class="acts">${acts}${infoBtn(r.descricao)}</div></div>
 <div class="sb"><span class="sbt"><span class="cod">${esc(r.produto)}</span> · ${r._np?'<span title="Fora do planograma">sem plano</span>':(nova===undefined?dimTxt(r):nova?(()=>{const i=novaInfo(r,NOVA)||{};return `<b class="nv" title="Medida nova (era ${dimTxt(r).replace(/<[^>]+>/g,'')}): ${NOVA} dias × MDV ${f1(r._m)} ÷ emb. ${f0(num(r.emb)||1)} = ${i.quer}${i.cap?` · cortado no máximo do sistema (${LIMITE} dias ≈ ${f0(i.q)} un)`:''}">➜ 1×${nova}×${porCx(r)}${i.cap?' <small class="nvx">máx.</small>':''}</b>`})():`<b class="nv nv0" title="Sem MDV: não dá para calcular (fica fora do TXT)">${dimTxt(r).replace(/<[^>]+>/g,'')} · sem MDV</b>`)+(nova?'':' · '+embTxt(r))}</span>${sel?`<span class="sbb"> ${sel}</span>`:''}</div>
 <div class="st3">
  <div class="es">${lab('Estoque',r._e)}</div>
  <div class="es">${transitLoaded?lab('Trânsito',r._t,trd):'<small>Trânsito</small><b class="num">—</b>'}</div>
  <div><small>MDV</small><b class="num">${r._m?f1(r._m):'—'}</b></div>
  <div class="cv" title="Dias de cobertura = (estoque + trânsito) ÷ MDV · Rel. = o que o relatório diz (só o estoque), quando é diferente"><small class="g-${r._k}">${r._k==='rup'?(isCD(r)?'Rupt. loja':'Ruptura'):r._k==='rcd'?'Rupt. CD':SLBL[r._k]}</small><b class="num">${cob}</b></div>
 </div>${extra||''}`}
/* cartão deslizável (Framework7 swipeout): → concluir/reabrir · ← pedido (Produtos) ou excluir (Pedido) */
const swOk=d=>`<b class="ia${d?' u':''}" aria-hidden="true"></b><span>${d?'Reabrir':'Feito'}</span>`;
const swDep=d=>`<b class="ia" aria-hidden="true"></b><span>${d?'Desmarcar':'Depósito'}</span>`;   // v75: botão Depósito ao lado do Pedido/Excluir (substitui o segurar)
/* T30 (v91): as ações do deslizar também funcionam no teclado e no leitor de tela (role/tabindex pelo A11Y_CLICK, nome completo no aria-label) */
const swLbl={ok:d=>d?'Reabrir':'Marcar feito',dep:d=>d?'Desmarcar do depósito':'Marcar para o depósito',add:t=>t==='Já no pedido'?t:'Adicionar ao pedido',del:()=>'Excluir'};
const swli=(inner,done,cls,txt,ico,p)=>`<li class="swipeout swr"><div class="swipeout-content">${inner}</div>${done===null?'':`<div class="swipeout-actions-left"><a class="swipeout-overswipe sw-ok" data-sw="ok" aria-label="${swLbl.ok(done)}">${swOk(done)}</a></div>`}<div class="swipeout-actions-right">${p===undefined?'':`<a class="sw-dep${depMap[p]?' on':''}" data-sw="dep" aria-label="${swLbl.dep(depMap[p])}">${swDep(depMap[p])}</a>`}<a class="swipeout-overswipe sw-${cls}" data-sw="${cls}" aria-label="${esc((swLbl[cls]||(()=>txt))(txt))}"><b>${ico}</b><span>${txt}</span></a></div></li>`;
const swrap=(inner,done,cls,txt,ico,p)=>`<div class="swl"><ul>${swli(inner,done,cls,txt,ico,p)}</ul></div>`;   // fora da lista virtual (Pedido, Panfleto, Lâmina, Oferta do dia)
/* v1.2: a lista virtual troca os cartões ao redesenhar → repinta o cartão que está NA TELA agora (antes o Desfazer pintava um cartão que já tinha saído) */
const cartaoAtual=(c,p)=>c&&c.isConnected?c:document.querySelector(`section.on .p[data-p="${CSS.escape(p)}"]`)||c;
function pintaFeito(c,p,d){const el=cartaoAtual(c,p);if(!el)return;el.classList.toggle('done',d);const g=el.closest('.swr');if(g){const a=g.querySelector('[data-sw=ok]');if(a){a.innerHTML=swOk(d);a.setAttribute('aria-label',swLbl.ok(d))}}}
function toggleDone(r,c){setFeito(r.produto,!r._d);updBadge();c.classList.toggle('done',r._d);
  const pinta=()=>pintaFeito(c,r.produto,r._d);pinta();
  if(r._d)copyEAN(r.automacao||r.produto,'',true);
  toastUndo(r._d?'✓ Feito · EAN copiado':'↩ Reaberto',   // v84: aviso com Desfazer, como no Pedido
   ()=>{setFeito(r.produto,!r._d);updBadge();pinta()})}
function card(r){const dp=DEP.has(r.produto);return swli(`<div class="p ${r._d?'done':''}${dp?' dep':''}" data-p="${esc(r.produto)}" style="--c:${COLOR[r._k]}">${cardBody(r,dp?DEPI:'',undefined,undefined,F.d111&&NOVA>0&&is111(r)?novaDim(r):undefined)}</div>`,r._d,'add',inPed(r.produto)?'Já no pedido':'Pedido','',r.produto)}

/* ═══ Exportar a lista da tela (filtros + ordem) para o script de cadastro: lista_cadastro.txt = produto;altura;largura;profundidade ═══ */
function exportaCadastro(){if(!list.length)return toast('Nenhum item na lista');
  const L=[],sem=[];
  for(const r of list){let a=num(r.altura),l=num(r.largura),p=num(r.prof);
    if(F.d111&&NOVA>0&&is111(r)){const n=novaLarg(r,NOVA);if(!n){sem.push(r.produto);continue}a=1;l=n;p=porCx(r)}   // 1 × (dias × MDV ÷ emb) × itens por caixa
    else if(!(a&&l&&p)){a=1;l=1;p=num(r.emb)||1}                                                           // sem medidas: 1 × 1 × embalagem (igual ao script antigo)
    L.push(`${r.produto};${a};${l};${p}`)}
  if(!L.length)return toast('Nenhum item para exportar (todos sem MDV)');
  cadGuarda(L);   // guarda o que foi mandado para conferir com o planograma de amanhã
  const d=new Date(),dt=d.toLocaleString('pt-BR');
  const H=[`# Lista para cadastro - ${dt} - ${L.length} itens`,`# ${(currentMeta.filial||'').replace(/ - Produtos.*/i,'')}${F.d111&&NOVA>0?` - 1x1 com nova cobertura de ${NOVA} dias`:''}`,'# produto;1;dias x MDV / emb;itens por caixa'];
  downloadBlob(new Blob(['\ufeff'+[...H,...L].join('\r\n')+'\r\n'],{type:'text/plain;charset=utf-8'}),'lista_cadastro.txt');
  toast(`${f0(L.length)} itens exportados`+(sem.length?` · ${f0(sem.length)} sem MDV ficaram de fora`:''))}
/* ═══ BAIXAR (nov/2026): botão "⤓ Baixar" com 2 opções — Planograma (.txt p/ o script) ou Relatório (planilha .xlsx) ═══ */
function fechaBaixar(){const m=$('exp-menu');if(m)m.remove();document.removeEventListener('click',foraBaixar,true)}
function foraBaixar(e){if(!e.target.closest('#exp-menu')&&!e.target.closest('#exp-txt'))fechaBaixar()}
$('exp-txt').onclick=()=>{if($('exp-menu'))return fechaBaixar();
  const b=$('exp-txt'),m=document.createElement('div');m.id='exp-menu';m.className='exp-menu';
  m.innerHTML=`<button type="button" data-exp="txt"><b>📄 Planograma (.txt)</b><small>Lista para o script de cadastro</small></button>
   <button type="button" data-exp="xlsx"><b>📊 Relatório (planilha)</b><small>${pl(list.length,'item','itens')} da tela, prontos para imprimir</small></button>`;
  b.parentNode.style.position='relative';b.parentNode.appendChild(m);
  m.onclick=e=>{const x=e.target.closest('[data-exp]');if(!x)return;fechaBaixar();x.dataset.exp==='txt'?exportaCadastro():exportaRelatorio()};
  setTimeout(()=>document.addEventListener('click',foraBaixar,true),0)};

/* Relatório .xlsx montado do zero (JSZip): cada produto = bloco de 3 linhas igual ao cartão
   (nome · código/medidas/emb/selos · Estoque | Trânsito | MDV | Situação), faixa com a cor da situação à esquerda,
   e a folha pronta para imprimir igual à exportação do Panfleto: A4 retrato, 1 página de largura,
   margens mínimas, sem cabeçalho/rodapé — e sem cortar um bloco entre duas páginas. */
const REL_COR={rup:['E03131','FDECEC'],rcd:['A61E4D','FDE8EF'],crit:['E8590C','FFF0E6'],aten:['B7791F','FFF6DB'],ok:['2F9E44','E9F7EC'],nd:['6B7280','F1F3F5'],sg:['7048E8','F1ECFE']};
const REL_K=['rup','rcd','crit','aten','ok','nd','sg'];
const xEsc=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const semTag=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent.replace(/\s+/g,' ').trim()};
function relFiltros(){const p=[];
  if(F.chip!=='all')p.push(FLT_SHORT[F.chip]||(CHIPS.find(c=>c[0]===F.chip)||[])[1]||F.chip);
  if(F.ent)p.push('Sistemática '+((ENTS.find(e=>e[0]===F.ent)||[])[1]||F.ent));
  if(F.giro)p.push('Giro '+F.giro);if(F.cat)p.push(short(F.cat));if(F.cob)p.push('Cobertura '+cobTxt(F.cob));
  if(F.d111)p.push('Só 1×1'+(NOVA>0?` · nova cobertura ${NOVA} dias`:''));if(cdOn())p.push('sem Ruptura CD'+(cdTrOn()?' (nem em trânsito)':''));
  if(F.q)p.push('busca "'+F.q+'"');return p.join(' · ')}
function relLinha(r){
  const ebx=num(r.emb)||1,unCx=n=>`${f0(n)} un`+(ebx>1&&n>=0?` | ${n>0&&n<ebx?'<1':f0(Math.floor(n/ebx))} cx`:'');
  const dias=v=>v>999?'+999':f0(Math.max(v,0)),rel=r._c!==null;
  const cob=r._k==='sg'?(semVendaDias(r)===Infinity?'—':f0(semVendaDias(r))+' d s/ venda'):r._ct===null?'—':dias(r._ct)+(rel||r._c999?' | R: '+(rel?dias(r._c):'—'):' d');
  const nova=F.d111&&NOVA>0&&is111(r)?novaDim(r):undefined;
  const dim=r._np?'Fora do planograma':nova===undefined?semTag(dimTxt(r)):nova?`➜ 1×${nova}×${porCx(r)} (nova${(novaInfo(r,NOVA)||{}).cap?', máx. do sistema':''})`:'1×1 · sem MDV';
  const selos=[r._sist?(ENT[r._sist]||'Sist. '+r._sist):'',inPed(r.produto)?'🛒 no pedido':'',
    r._e<0?'▼ negativo'+(r._t>0?' · em trânsito':''):cdRisk(r)?'⊘ Ruptura CD':''].filter(Boolean).join(' · ');
  return {k:REL_K.includes(r._k)?r._k:'nd',nome:r.descricao||'',sb:[r.produto,dim,embTxt(r),selos].filter(Boolean).join(' · '),
    est:unCx(r._e),tr:transitLoaded?unCx(r._t):'—',mdv:r._m?f1(r._m):'—',sit:`${GLY[r._k]||''} ${r._k?sitLbl(r):''}`.trim(),cob}}
async function exportaRelatorio(){
  if(!list.length)return toast('Nenhum item na lista');
  try{await ensureJSZip()}catch(e){return toast('Não consegui montar a planilha — '+e.message)}
  toast('Montando a planilha…');await new Promise(r=>setTimeout(r,30));
  const fil=(currentMeta.filial||'').replace(/ - Produtos.*/i,''),hoje=new Date().toLocaleDateString('pt-BR');
  /* estilos: fontes · preenchimentos · bordas · formatos de célula */
  const fonts=['<font><sz val="11"/><name val="Calibri"/></font>','<font><b/><sz val="12"/><name val="Calibri"/></font>','<font><sz val="9"/><color rgb="FF6B7280"/><name val="Calibri"/></font>',
    '<font><b/><sz val="15"/><name val="Calibri"/></font>','<font><sz val="10"/><color rgb="FF6B7280"/><name val="Calibri"/></font>'];
  const fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>','<fill><patternFill patternType="solid"><fgColor rgb="FFF1F3F5"/><bgColor indexed="64"/></patternFill></fill>'];
  REL_K.forEach(k=>fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${REL_COR[k][1]}"/><bgColor indexed="64"/></patternFill></fill>`));   // 3..8
  const W='<right style="thin"><color rgb="FFFFFFFF"/></right>';
  const borders=['<border><left/><right/><top/><bottom/><diagonal/></border>',`<border><left/>${W}<top/><bottom/><diagonal/></border>`];
  REL_K.forEach(k=>borders.push(`<border><left style="thick"><color rgb="FF${REL_COR[k][0]}"/></left>${W}<top/><bottom/><diagonal/></border>`));                // 2..7
  const xf=(f,fi,b,al)=>`<xf numFmtId="0" fontId="${f}" fillId="${fi}" borderId="${b}" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al}/></xf>`;
  const L='horizontal="left" vertical="center" wrapText="1" indent="1"',C='horizontal="left" vertical="center" wrapText="1" indent="1"';
  const xfs=[xf(0,0,0,'vertical="center"'),xf(3,0,0,'vertical="center"'),xf(4,0,0,'vertical="center" wrapText="1"')];   // 0 padrão · 1 título · 2 subtítulo
  const S={};REL_K.forEach((k,i)=>{S[k]={nome:xfs.push(xf(1,0,2+i,L))-1,sb:xfs.push(xf(2,0,2+i,L))-1,box1:xfs.push(xf(0,2,2+i,C))-1,sit:xfs.push(xf(0,3+i,1,C))-1}});
  const BOX=xfs.push(xf(0,2,1,C))-1;
  const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  /* células */
  const run=(t,o)=>`<r><rPr>${o.b?'<b/>':''}<sz val="${o.sz}"/><color rgb="FF${o.c}"/><rFont val="Calibri"/></rPr><t xml:space="preserve">${xEsc(t)}</t></r>`;
  const caixa=(ref,s,rot,val,cor)=>`<c r="${ref}" s="${s}" t="inlineStr"><is>${run(rot,{sz:8,c:cor||'6B7280'})}${run('\n'+val,{b:1,sz:12,c:cor||'111827'})}</is></c>`;
  const txt=(ref,s,t)=>`<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xEsc(t)}</t></is></c>`;
  const vazio=(ref,s)=>`<c r="${ref}" s="${s}"/>`;
  const rows=[],merges=[],breaks=[];let n=1;
  rows.push(`<row r="${n}" ht="24" customHeight="1">${txt('A'+n,1,`Relatório do Planograma${fil?' — '+fil:''}`)}</row>`);merges.push(`A${n}:D${n}`);n++;
  const flt=relFiltros();
  rows.push(`<row r="${n}" ht="30" customHeight="1">${txt('A'+n,2,`${hoje} · ${f0(list.length)} itens${currentMeta.date?' · planograma de '+currentMeta.date:''}${flt?' · filtros: '+flt:''}`)}</row>`);merges.push(`A${n}:D${n}`);n++;
  rows.push(`<row r="${n}" ht="8" customHeight="1"/>`);n++;
  const POR_PAG=10;let naPag=1;   // 1ª página já tem o título (conta como 1 bloco)
  for(const r of list){const x=relLinha(r),s=S[x.k],cor=REL_COR[x.k][0];
    if(naPag>=POR_PAG){breaks.push(n-1);naPag=0}naPag++;
    rows.push(`<row r="${n}" ht="20" customHeight="1">${txt('A'+n,s.nome,x.nome)}${vazio('B'+n,0)}${vazio('C'+n,0)}${vazio('D'+n,0)}</row>`);merges.push(`A${n}:D${n}`);n++;
    rows.push(`<row r="${n}" ht="16" customHeight="1">${txt('A'+n,s.sb,x.sb)}${vazio('B'+n,0)}${vazio('C'+n,0)}${vazio('D'+n,0)}</row>`);merges.push(`A${n}:D${n}`);n++;
    rows.push(`<row r="${n}" ht="34" customHeight="1">${caixa('A'+n,s.box1,'Estoque',x.est)}${caixa('B'+n,BOX,'Trânsito',x.tr)}${caixa('C'+n,BOX,'MDV',x.mdv)}${caixa('D'+n,s.sit,x.sit,x.cob,cor)}</row>`);n++;
    rows.push(`<row r="${n}" ht="9" customHeight="1"/>`);n++}
  const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:D${n-1}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="26" customWidth="1"/><col min="2" max="2" width="24" customWidth="1"/><col min="3" max="3" width="12" customWidth="1"/><col min="4" max="4" width="26" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.2" right="0.2" top="0.2" bottom="0.2" header="0" footer="0"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/><headerFooter/>${breaks.length?`<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map(b=>`<brk id="${b}" max="16383" man="1"/>`).join('')}</rowBreaks>`:''}</worksheet>`;
  const zip=new JSZip();
  zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Relatório" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  zip.file('xl/styles.xml',styles);zip.file('xl/worksheets/sheet1.xml',sheet);
  const out=await zip.generateAsync({type:'arraybuffer',compression:'DEFLATE'});
  const d=new Date(),dt=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  downloadBlob(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`relatorio_planograma_${dt}.xlsx`);
  toast(`Relatório com ${f0(list.length)} itens baixado · pronto para imprimir`)}
/* ═══ CONFERÊNCIA DO CADASTRO (nov/2026) ═══
   Ao baixar o TXT, guarda produto → medidas mandadas (+ quando). Quando entra um planograma gerado DEPOIS desse envio,
   compara: medidas iguais = entrou certo (sai da lista) · diferentes = NÃO entrou (fica para recadastrar).
   Fica no aparelho (planograma_cadconf) até entrar certo ou você limpar. */
const LSCAD='planograma_cadconf';let CAD={};try{CAD=JSON.parse(localStorage.getItem(LSCAD)||'{}')||{}}catch{CAD={}}
let CADOK=0,cadNao=new Set();try{CADOK=+localStorage.getItem('planograma_cadok')||0}catch{}   // CADOK = quantos entraram certo na última conferência · cadNao = códigos que não entraram
const cadSalva=()=>{try{localStorage.setItem(LSCAD,JSON.stringify(CAD))}catch{}};
function cadGuarda(L){const ts=Date.now();for(const ln of L){const [p,a,l,f]=ln.split(';'),r=byProd.get(p);
    if(r&&num(r.altura)===+a&&num(r.largura)===+l&&num(r.prof)===+f)continue;   // medida igual à atual: não é cadastro novo, não entra na conferência
    CAD[p]=[+a,+l,+f,ts]}cadSalva();cadConfere()}
const planoTs=()=>{const d=dmy(currentMeta&&currentMeta.date);if(!d)return 0;const h=/(\d\d):(\d\d)/.exec(currentMeta.hora||'');if(h)d.setHours(+h[1],+h[2]);else d.setHours(23,59);return +d};
function cadConfere(){cadNao=new Set();const pt=planoTs();let ok=0,mud=false;
  if(pt&&allRecords.length)for(const p in CAD){const [a,l,f,ts]=CAD[p];if(pt<=ts)continue;              // planograma é de antes do envio: ainda não dá para saber
    const r=byProd.get(p);if(!r)continue;
    if(num(r.altura)===a&&num(r.largura)===l&&num(r.prof)===f){delete CAD[p];ok++;mud=true}else cadNao.add(p)}
  if(mud){CADOK+=ok;cadSalva();try{localStorage.setItem('planograma_cadok',CADOK)}catch{}}}
const cadEspera=()=>{const pt=planoTs();let n=0;for(const p in CAD)if(!(pt>CAD[p][3]))n++;return n};
function renderCadBan(){const el=$('cadban');if(!el)return;const n=cadNao.size,ag=cadEspera();
  if(!n&&!CADOK&&!ag){el.hidden=true;el.innerHTML='';return}el.hidden=false;
  el.innerHTML=`<div class="cadb"><b>📋 Conferência do cadastro</b><span>${CADOK?`✅ <b>${f0(CADOK)}</b> entraram certo`:''}${CADOK&&n?' · ':''}${n?`❌ <b>${f0(n)}</b> não entraram`:''}${(CADOK||n)&&ag?' · ':''}${ag?`⏳ ${f0(ag)} aguardando o planograma de amanhã`:''}</span>
   <div class="cadb-b">${n?'<button type="button" class="button button-small button-fill" id="cad-ver">Ver os que não entraram</button>':''}<button type="button" class="button button-small button-tonal" id="cad-limpa">${n||ag?'Limpar conferência':'Entendi'}</button></div></div>`}
$('cadban').onclick=e=>{
  if(e.target.closest('#cad-ver')){F={chip:'all',cat:'',q:'',sort:F.sort||'cobt',ent:'',cadx:true};$('q').value='';go('prod');return}
  if(e.target.closest('#cad-limpa')){const tudo=cadNao.size||cadEspera();if(tudo&&!confirm('Limpar a conferência? Os itens deixam de ser acompanhados.'))return;
    if(tudo){CAD={};cadSalva();cadNao=new Set()}CADOK=0;try{localStorage.setItem('planograma_cadok',0)}catch{}if(F.cadx)F.cadx=false;renderCadBan();toast('Conferência limpa')}};
let qT=0;const qGo=()=>{clearTimeout(qT);qT=setTimeout(()=>renderList(true),180)};   // mesmo atraso de antes; v69: dá para cancelar ao escolher um fornecedor
$('q').oninput=e=>{F.fg='';F.q=e.target.value;qGo();fsugShow()};   // mexeu no texto: deixa de ser o fornecedor e vira busca comum   // sugestões na hora (índice pronto, <1 ms); a lista espera a pausa
$('q').addEventListener('focus',()=>{if(!FG&&allRecords.length)fornIdxAos();fsugShow()});$('q').addEventListener('blur',fsugHide);
$('q').addEventListener('keydown',e=>{const on=!$('fsug').hidden;
 if(e.key==='ArrowDown'&&on){e.preventDefault();fsugI=Math.min(fsugI+1,fsugL.length-1);fsugShow()}
 else if(e.key==='ArrowUp'&&on){e.preventDefault();fsugI=Math.max(fsugI-1,-1);fsugShow()}
 else if(e.key==='Enter'){e.preventDefault();if(on&&fsugI>=0)fgEnter(fsugL[fsugI].k);else{fsugHide();$('q').blur()}}   // Enter sem sugestão marcada só fecha o teclado
 else if(e.key==='Escape'&&on){e.preventDefault();fsugHide()}});   // 1º Esc fecha as sugestões, o 2º limpa (padrão do campo)
$('fsug').addEventListener('pointerdown',e=>e.preventDefault());   // tocar na sugestão não tira o foco do campo antes do clique
$('fsug').onclick=e=>{if(e.target.closest('[data-mais]')){fsugAll=true;return fsugShow()}const o=e.target.closest('[data-i]');if(o)fgEnter(fsugL[+o.dataset.i].k)};
$('q-x').onclick=()=>{$('q').value='';F.q='';F.fg='';renderList(true);$('q').focus()};
$('sort').onchange=e=>{F.sort=e.target.value;renderList(true)};
$('catx').onclick=e=>{const b=e.target.closest('.catx');if(!b)return;if(b.dataset.x==='cob')F.cob=null;else if(b.dataset.x==='giro')F.giro='';else if(b.dataset.x==='cadx')F.cadx=false;else if(b.dataset.x==='capx')F.capx=false;else if(b.dataset.x==='chip'){F.chip='all';F.src=''}else if(b.dataset.x==='ent')F.ent=ENT0;else F.cat='';renderList(true)};

/* ── Categoria em árvore: toca num nível com filhos → entra; "Filtrar …" aplica aquele nível; folha aplica direto ── */
let catPath=[];   // caminho atual, ex.: ['MERCEARIA','LIMPEZA']
/* Esconder Ruptura CD › em trânsito: qualquer item com trânsito a caminho (só esconde se a sub-opção estiver ligada) */
let noCDTr=false;try{noCDTr=localStorage.getItem('planograma_nocdtr')==='1'}catch{}
const cdTr=r=>r._t>0;   // v64: esconde TODO item com trânsito a caminho, de qualquer sistemática e qualquer estoque (pedido do Lohan)
/* v83: lista aberta por um atalho do Resumo (F.src) usa o MESMO critério da contagem — sem mexer no que o usuário deixou salvo.
   'kpi' = conta tudo · 'todo'/'cat' = sem Ruptura CD (e sem o "também em trânsito") · atalhos que contam a Ruptura CD não escondem nada */
const cdOn=()=>F.src==='kpi'?false:F.src?true:noCD;
const cdTrOn=()=>F.src?false:noCDTr;
const hideCD=(r,on=cdOn(),tr=cdTrOn())=>on&&(cdRisk(r)||(tr&&cdTr(r)));
const salvaCD=()=>{try{localStorage.setItem('planograma_nocd',noCD?'1':'0');localStorage.setItem('planograma_nocdtr',noCDTr?'1':'0')}catch{}};
/* ═══ 1×1 + nova cobertura (nov/2026). No sistema: 1º campo = 1 · campo do meio = dias × MDV ÷ embalagem · 3º campo = itens por caixa.
   Filtro "Só 1×1" (olha só os 2 primeiros campos) e, com dias informados, medida proposta 1 × (dias × MDV ÷ emb) × itens por caixa ═══ */
const is111=r=>num(r.altura)===1&&num(r.largura)===1;
/* CAPACIDADE MENOR QUE 1 CAIXA (nov/2026): a caixa fechada não cabe no espaço cadastrado → candidatos a recadastro */
const capMenor=r=>{if(r._np)return false;const c=capOf(r);return c>0&&c<(num(r.emb)||1)};
const porCx=r=>num(r.prof)||num(r.emb)||1;   // 3º campo = itens na caixa (sem ele, usa a embalagem)
/* TETO DO SISTEMA: ele recusa se a quantidade do planograma passar de LIMITE dias de cobertura, calculada com o MDV DELE
   (que não é o MDV da tela). O MDV dele sai do próprio relatório de planograma: total ÷ Cob.Plan. Como o sistema TRUNCA
   a cobertura (37,6 → "37"), usa-se total ÷ (Cob.Plan + 1): o MDV mais baixo possível → o teto nunca passa do limite. */
let LIMITE=30;try{const v=parseInt(localStorage.getItem('planograma_limcob'),10);if(v>0)LIMITE=v}catch{}
const qMaxSis=r=>{const cp=num(r.cobplan),tot=capOf(r);if(!(tot>0)||String(r.cobplan??'').trim()===''||cp>=999)return null;return Math.floor(LIMITE*tot/(cp+1))};
function novaInfo(r,d){if(!(r._m>0&&d>0))return null;
  const quer=Math.max(1,Math.ceil(d*r._m/(num(r.emb)||1)));                         // a sua conta: dias × MDV ÷ embalagem, para cima
  const q=qMaxSis(r),lMax=q===null?Infinity:Math.max(1,Math.floor(q/porCx(r)));     // o máximo que o sistema aceita (para baixo)
  return {l:Math.min(quer,lMax),quer,cap:quer>lMax,q}}
const novaLarg=(r,d)=>{const i=novaInfo(r,d);return i?i.l:null};
const novaDim=r=>F.d111&&NOVA>0&&is111(r)?novaLarg(r,NOVA):null;
/* GIRO (nov/2026): filtro da folha de Filtros de Produtos ('' = todos) */
const giroR=r=>String(r.giro||'').trim().toUpperCase();
const giroOk=(r,g=F.giro)=>!g||giroR(r)===g;
const catOk=r=>F.src==='cat'?(r.categoria||'')===(F.cat||''):!F.cat||r.categoria===F.cat||(r.categoria||'').startsWith(F.cat+'->');   // nível pai inclui os filhos · v1.2: a barra do Resumo conta a categoria EXATA, e a lista que ela abre também (antes vinham os filhos e o número não batia)
/* v61: os filtros "Esconder Ruptura CD" e "também os em trânsito" valem em TODA lista (na v60 paravam de agir com uma situação
   escolhida, e o botão parecia quebrado). Só o Resumo ignora os filtros; quando a lista esconde algo, o contador avisa quanto. */
const SIT_CH=new Set(['cd','trans','cdx']);   // v95: "Rupt. CD confirmada" (⛔ do Pedido, na mão ou pelo relatório do CD) mostra todas, mesmo com "Esconder Ruptura CD" · na lista "Em trânsito" o filtro de trânsito não age (senão ela ficaria vazia)
function passesChip(r,ch=F.chip,ignNoCD){
  return (ignNoCD||SIT_CH.has(ch)||ch==='dep'||!hideCD(r))&&
    (ch==='all'||ch===r._k||
    (ch==='alert'&&(r._k==='rup'||r._k==='crit'))||
    (ch==='trans'&&r._t>0)||(ch==='pend'&&!r._d)||
    (ch==='done'&&r._d)||
    (ch==='cd'&&cdRisk(r))||(ch==='top'&&emRisco(r))||(ch==='dep'&&DEP.has(r.produto))||(ch==='cdx'&&!!(pedItem(r.produto)||{}).rcd));}
function buildCatTree(){const counts={};
  allRecords.forEach(r=>{if(!(dChip(r)&&dEnt(r)&&cobPass(r,D.cob)))return;const segs=(r.categoria||'').split('->');
    for(let i=1;i<=segs.length;i++){const k=segs.slice(0,i).join('->');counts[k]=(counts[k]||0)+1}});
  return counts}
const csItem=(cls,data,label,cnt,arrow)=>`<li><a class="item-link item-content cs-item${cls}" ${data}><div class="item-inner"><div class="item-title">${label}</div><div class="item-after"><span class="cs-count">${cnt}</span>${arrow?'<span class="cs-arrow">›</span>':''}</div></div></a></li>`;
function renderCatLevel(){
  const counts=buildCatTree(),depth=catPath.length,prefix=catPath.join('->');
  const children={};
  Object.entries(counts).forEach(([k,v])=>{const segs=k.split('->');if(segs.length===depth+1&&(depth===0||k.startsWith(prefix+'->')))children[k]=v});
  const sorted=Object.entries(children).sort((a,b)=>b[1]-a[1]);
  const hasGrandchildren=key=>Object.keys(counts).some(k=>k.startsWith(key+'->'));
  const breadParts=['Todas',...catPath];
  $('cs-bread').innerHTML=breadParts.map((p,i)=>{const isCurrent=i===breadParts.length-1;
    return (i>0?`<span class="cs-crumb-sep">›</span>`:'')+`<button class="cs-crumb${isCurrent?' active':''}" data-lvl="${i}" type="button">${esc(p==='Todas'?p:p.split('->').pop())}</button>`}).join('');
  $('cs-title').textContent=depth===0?'Categoria':catPath[catPath.length-1].split('->').pop();
  $('cs-back-row').style.display=depth>0?'block':'none';
  const applyRow=$('cs-apply-row');
  if(depth>0){applyRow.style.display='block';$('cs-apply-btn').dataset.cat=prefix;
    const label=catPath[catPath.length-1].split('->').pop();
    $('cs-apply-btn').textContent=`Filtrar "${label}" (${pl(counts[prefix]||0,'item','itens')}) →`;   // textContent: sem esc (senão "&" aparecia como "&amp;")
  }else applyRow.style.display='none';
  const allCount=depth===0?allRecords.filter(r=>dChip(r)&&dEnt(r)&&cobPass(r,D.cob)).length:(counts[prefix]||0);
  const allActive=D.cat===''&&depth===0;
  let html=csItem(allActive?' on':'','data-c="" data-action="all"',depth===0?'Todos os itens':'Todos em '+esc(catPath[catPath.length-1].split('->').pop()),f0(allCount));
  html+=sorted.map(([k,v])=>{const hasKids=hasGrandchildren(k);
    return csItem((D.cat===k?' on':'')+(hasKids?' has-children':''),`data-c="${esc(k)}" data-action="${hasKids?'drill':'apply'}"`,esc(k.split('->').pop()),f0(v),hasKids)}).join('');
  $('cat-list').innerHTML='<ul>'+html+'</ul>';
  $('cat-list').scrollTop=0}
function openCatPicker(){                                                   // aberta de dentro da folha de Filtros
  catPath=D.cat?D.cat.split('->').slice(0,-1):[];   // abre no nível de cima da categoria escolhida
  renderCatLevel();sheetSwap=true;fltSheet.close();catSheet.open();pushOv('cat')}
function closeCat(){if(catSheet.opened)catSheet.close()}
const setCat=v=>{D.cat=v;closeCat()};                                      // escolheu → volta para Filtros com a categoria marcada

/* ═══ FILTROS (uma folha só): Situação · Sistemática · Categoria · Esconder Ruptura CD → toca em "Ver N itens" ═══ */
const nFiltros=()=>(F.chip!=='all')+(F.d111?1:0)+(F.capx?1:0)+(F.giro?1:0)+(F.cadx?1:0)+(!!F.cat)+((F.ent||'')!==ENT0)+(cdOn()?1:0)+(F.cob?1:0);
/* COBERTURA TOTAL maior/menor que N dias — usa o mesmo número arredondado do cartão; "Sem giro" e item sem MDV/cobertura ficam de fora */
const cobDia=r=>r._ct!==null&&r._k!=='sg'?Math.max(r._ct,0):null;
const cobOn=c=>!!(c&&(c.op==='lt'||c.op==='gt')&&Number.isFinite(c.d)&&c.d>=0);
const cobPass=(r,c)=>{if(!cobOn(c))return true;const v=cobDia(r);return v!==null&&(c.op==='lt'?v<c.d:v>c.d)};
const cobTxt=c=>`Cob. ${c.op==='lt'?'<':'>'} ${f0(c.d)} dias`;
const dCat=r=>!D.cat||r.categoria===D.cat||(r.categoria||'').startsWith(D.cat+'->');
const dEnt=r=>!D.ent||(D.ent==='np'?!!r._np:D.ent==='1'?isCD(r):r._sist===D.ent);
const dChip=(r,ch=D.chip)=>(SIT_CH.has(ch)||ch==='dep'||!hideCD(r,D.noCD,D.noCDTr))&&passesChip(r,ch,true);
const ENT0='1';   // filtro padrão de Sistemática (ao abrir o app e no "Limpar")
const ENTS=[['','Todas'],['1','1'],['10','10'],['20','20'],['np','Sem plano']];
const COBOPS=[['','Qualquer'],['lt','Menor que'],['gt','Maior que']];
/* só os números (contagens e "Ver N itens") — usado enquanto digita os dias, sem redesenhar a folha */
function fltCounts(){
  const bs=[...document.querySelectorAll('#flt-list .fs-s')],ch=bs.map(b=>b.dataset.c),n=ch.map(()=>0);let sel=0;
  const ext=r=>D.limpou||!F.cadx||cadNao.has(r.produto);   // filtro da conferência do cadastro (Não entraram no cadastro)
  for(const r of allRecords){if(!(dCat(r)&&dEnt(r)&&cobPass(r,D.cob)&&(!D.d111||is111(r))&&(!D.capx||capMenor(r))&&giroOk(r,D.giro)&&ext(r)))continue;   // ⚡ 1 passada: conta todas as situações juntas (mesmo dChip de antes)
    for(let i=0;i<ch.length;i++)if(dChip(r,ch[i]))n[i]++;if(dChip(r))sel++}
  bs.forEach((b,i)=>{b.querySelector('small').textContent=f0(n[i])});
  $('flt-apply').textContent='Ver '+pl(sel,'item','itens');
  $('flt-clear').hidden=!(D.chip!=='all'||D.cat||(D.ent||'')!==ENT0||D.noCD||D.d111||D.capx||D.giro||cobOn(D.cob)||(!D.limpou&&F.cadx))}   // m11: some de vez (antes visibility:hidden deixava um buraco)
function renderFlt(){refreshDep();
  const btn=c=>{   // v65: mesma ordem do Resumo
    const g=c[0]==='dep'?ico('dep',14):c[0]==='cdx'?'⛔':GLH(c[0])||(c[2]?ic(c[2],13):'');   // v92: glifo desenhado (GLH) e Depósito = armazém   // v73: Ruptura CD com ⊘ como no Resumo (⚠ parecia o ▲ de Crítico)
    return `<button type="button" class="fs-s${D.chip===c[0]?' on':''}" data-c="${c[0]}" style="--c:${CHIP_C[c[0]]||'var(--tx)'}"><b>${g?`<i>${g}</i>`:''}${c[0]==='rup'&&D.ent!=='1'?'Ruptura':c[1]}</b><small></small></button>`};
  /* D14 (v91): dois grupos — "Situação" (as situações + 🔥) e "Lista" (recortes que não são situação) */
  const chs=CHIPS.slice().sort((a,b)=>FORD.indexOf(a[0])-FORD.indexOf(b[0])).filter(c=>c[0]!=='trans'||transitLoaded);
  const sit=chs.filter(c=>FLT_SIT.has(c[0])).map(btn).join(''),lst=chs.filter(c=>!FLT_SIT.has(c[0])).map(btn).join('');
  const op=D.cob?D.cob.op:'',dd=D.cob&&Number.isFinite(D.cob.d)?D.cob.d:'';
  $('flt-list').innerHTML=`<h5>Situação</h5><div class="fs-grid">${sit}</div><h5>Lista</h5><div class="fs-grid">${lst}</div>
   <h5>Cobertura total <span class="fs-hint">(estoque + trânsito) ÷ MDV</span></h5><div class="fs-seg">${COBOPS.map(([v,l])=>`<button type="button" data-cop="${v}" class="${op===v?'on':''}">${l}</button>`).join('')}</div>
   ${op?`<div class="fs-cob"><div class="fs-num"><button type="button" data-cstep="-1" aria-label="Menos 1 dia">−</button><input id="fs-cobd" type="number" inputmode="numeric" min="0" step="1" value="${dd}" aria-label="Dias de cobertura"><span>dias</span><button type="button" data-cstep="1" aria-label="Mais 1 dia">+</button></div><div class="fs-q">${[3,7,15,30].map(n=>`<button type="button" data-cq="${n}" class="${dd===n?'on':''}">${n}</button>`).join('')}</div></div>`:''}
   <h5>Planograma</h5>
   <label class="fs-ln"><span>Só 1×1<small>Os dois primeiros campos = 1 (qualquer quantidade por caixa)</small></span><input type="checkbox" id="fs-111" class="sw-i"${D.d111?' checked':''}><span class="sw-t fs-tg"></span></label>${D.d111?`
   <div class="fs-nova"><span class="fs-nl">Nova cobertura<small>Campo do meio = dias × MDV ÷ emb., arredondado para cima</small></span><div class="fs-cob"><div class="fs-num"><button type="button" data-nstep="-1" aria-label="Menos 1 dia">−</button><input id="fs-nova" type="number" inputmode="numeric" min="0" step="1" value="${D.nova>0?D.nova:''}" placeholder="—" aria-label="Dias da nova cobertura"><span>dias</span><button type="button" data-nstep="1" aria-label="Mais 1 dia">+</button></div><div class="fs-q">${[7,15,21,30].map(n=>`<button type="button" data-nq="${n}" class="${D.nova===n?'on':''}">${n}</button>`).join('')}</div></div>
   <span class="fs-nl fs-lim">Limite do sistema<small>Máximo de dias que o sistema aceita (campo Cob. Limite). A medida é cortada nele.</small></span><div class="fs-cob"><div class="fs-num"><input id="fs-lim" type="number" inputmode="numeric" min="1" step="1" value="${D.lim||LIMITE}" aria-label="Limite de cobertura do sistema em dias"><span>dias</span></div></div></div>`:''}
   <label class="fs-ln"><span>Cadastro menor que 1 caixa<small>O cadastro dá menos de 1 caixa fechada: candidato a recadastro</small></span><input type="checkbox" id="fs-capx" class="sw-i"${D.capx?' checked':''}><span class="sw-t fs-tg"></span></label>
   ${(()=>{const gs=[...new Set(allRecords.map(giroR).filter(Boolean))].sort();return gs.length?`<h5>Giro</h5><div class="fs-seg">${[['','Todos'],...gs.map(g=>[g,g])].map(([v,l])=>`<button type="button" data-giro="${esc(v)}" class="${(D.giro||'')===v?'on':''}">${esc(l)}</button>`).join('')}</div>`:''})()}
   <h5>Sistemática</h5><div class="fs-seg">${ENTS.map(([v,l])=>`<button type="button" data-ent="${v}" class="${(D.ent||'')===v?'on':''}">${l}</button>`).join('')}</div>
   <h5>Categoria</h5><button type="button" class="fs-ln" id="cat-pick-btn"><span>${D.cat?esc(short(D.cat)):'Todas as categorias'}<small>${D.cat?'Toque para trocar':'Toque para escolher na árvore'}</small></span>${D.cat?'<i class="fs-cx" id="fs-catx" role="button" aria-label="Tirar categoria">✕</i>':'<i class="fs-ar">›</i>'}</button>
   <label class="fs-ln"><span>Esconder Ruptura CD<small>Sist. 1 sem trânsito e com menos de 40% do cadastro</small></span><input type="checkbox" id="fs-nocd" class="sw-i"${D.noCD?' checked':''}><span class="sw-t fs-tg"></span></label>${D.noCD?`
   <label class="fs-ln fs-sub"><span>Esconder também os em trânsito<small>Todo item com trânsito a caminho, de qualquer estoque</small></span><input type="checkbox" id="fs-nocdtr" class="sw-i"${D.noCDTr?' checked':''}><span class="sw-t fs-tg"></span></label>`:''}`;
  fltCounts()}
function openFlt(keep){if(!keep||!D)D={src:F.src||'',cd0:cdOn(),cdtr0:cdTrOn(),chip:F.chip,cat:F.cat||'',ent:F.ent||'',giro:F.giro||'',noCD:cdOn(),noCDTr:cdTrOn(),d111:!!F.d111,capx:!!F.capx,nova:NOVA||null,cob:F.cob?{...F.cob}:null};renderFlt();fltSheet.open();pushOv('flt')}
function closeFlt(){if(fltSheet.opened)fltSheet.close()}
$('flt-btn').onclick=()=>openFlt();
$('flt-sheet-x').onclick=closeFlt;$('flt-cancel').onclick=closeFlt;
$('flt-clear').onclick=()=>{D={chip:'all',cat:'',ent:ENT0,giro:'',noCD:false,noCDTr:false,d111:false,capx:false,nova:D.nova,cob:null,limpou:true};renderFlt()};
$('flt-apply').onclick=()=>{F.src='';if(D.limpou)F.cadx=false;   // Limpar também tira o filtro da conferência do cadastro
  F.chip=D.chip;F.cat=D.cat;F.ent=D.ent;F.giro=D.giro||'';F.cob=cobOn(D.cob)?{op:D.cob.op,d:D.cob.d}:null;if(!D.src||D.limpou||D.noCD!==D.cd0||!!D.noCDTr!==!!D.cdtr0){noCD=D.noCD;noCDTr=!!D.noCDTr;salvaCD()}   // v1.2: vindo de um atalho do Resumo, só grava "Esconder Ruptura CD" se você mexeu nele (antes trocava a preferência sozinho)
  if(D.lim>0){LIMITE=D.lim;try{localStorage.setItem('planograma_limcob',LIMITE)}catch{}}F.d111=!!D.d111;F.capx=!!D.capx;NOVA=D.nova>0?D.nova:null;try{localStorage.setItem('planograma_cobnova',NOVA||'')}catch{};closeFlt();renderList(true)};
$('flt-list').onclick=e=>{
  const nq=e.target.closest('[data-nq]');if(nq){D.nova=+nq.dataset.nq;return renderFlt()}
  const ns=e.target.closest('[data-nstep]');if(ns){D.nova=Math.max(0,(D.nova>0?D.nova:0)+ +ns.dataset.nstep)||null;return renderFlt()}
  const b=e.target.closest('.fs-s');if(b){D.chip=b.dataset.c;return renderFlt()}
  const co=e.target.closest('[data-cop]');if(co){const v=co.dataset.cop;D.cob=v?{op:v,d:D.cob&&Number.isFinite(D.cob.d)?D.cob.d:7}:null;return renderFlt()}
  const st=e.target.closest('[data-cstep]');if(st&&D.cob){D.cob.d=Math.max(0,(Number.isFinite(D.cob.d)?D.cob.d:0)+ +st.dataset.cstep);return renderFlt()}
  const q=e.target.closest('[data-cq]');if(q&&D.cob){D.cob.d=+q.dataset.cq;return renderFlt()}
  const g=e.target.closest('[data-ent]');if(g){D.ent=g.dataset.ent;return renderFlt()}
  const gi=e.target.closest('[data-giro]');if(gi){D.giro=gi.dataset.giro;return renderFlt()}
  if(e.target.closest('#fs-catx')){D.cat='';return renderFlt()}
  if(e.target.closest('#cat-pick-btn'))openCatPicker()};
$('flt-list').onchange=e=>{if(e.target.id==='fs-nocd'){D.noCD=e.target.checked;renderFlt()}if(e.target.id==='fs-nocdtr'){D.noCDTr=e.target.checked;renderFlt()}if(e.target.id==='fs-111'){D.d111=e.target.checked;renderFlt()}if(e.target.id==='fs-capx'){D.capx=e.target.checked;fltCounts()}};
$('flt-list').addEventListener('input',e=>{if(e.target.id==='fs-lim'){const v=parseInt(e.target.value,10);D.lim=v>0?v:null;return}
  if(e.target.id==='fs-nova'){const v=parseInt(e.target.value,10);D.nova=v>0?v:null;
  document.querySelectorAll('#flt-list [data-nq]').forEach(b=>b.classList.toggle('on',+b.dataset.nq===D.nova));return}
  if(e.target.id!=='fs-cobd'||!D.cob)return;const v=parseInt(e.target.value,10);D.cob.d=Number.isFinite(v)&&v>=0?v:NaN;
  document.querySelectorAll('#flt-list [data-cq]').forEach(b=>b.classList.toggle('on',+b.dataset.cq===D.cob.d));fltCounts()});   // digitando: só atualiza os números
$('cat-sheet-x').onclick=closeCat;
$('cs-bread').onclick=e=>{const b=e.target.closest('.cs-crumb');if(!b||b.classList.contains('active'))return;
  const lvl=parseInt(b.dataset.lvl);catPath=lvl===0?[]:catPath.slice(0,lvl);renderCatLevel()};
$('cs-back-btn').onclick=()=>{catPath=catPath.slice(0,-1);renderCatLevel()};
$('cs-apply-btn').onclick=()=>setCat($('cs-apply-btn').dataset.cat);
$('cat-list').onclick=e=>{
  const item=e.target.closest('.cs-item');if(!item)return;
  const action=item.dataset.action;
  if(action==='all')setCat(catPath.length?(item.dataset.c||catPath.join('->')):'');
  else if(action==='drill'){catPath=item.dataset.c.split('->');renderCatLevel()}
  else if(action==='apply')setCat(item.dataset.c)};
$('list').onclick=e=>{if(Date.now()<swBlock)return;if(!e.target.closest('.infb'))return;const c=e.target.closest('.p');if(!c)return;   // D8 recusado: a ficha abre só no ⓘ
const r=byProd.get(c.dataset.p);
if(r&&toks(F.q).length)relaxFiltersFor(r);openSheet(r)};

/* ═══ ANEXOS: botões Panfleto · Lâmina · Oferta do dia (usa o axShow do oferta.js) ═══ */
function axSeg(){document.querySelectorAll('#ax-seg button').forEach(b=>{const on=b.dataset.axs===axCur;b.classList.toggle('button-active',on);b.classList.toggle('on',on)})}
$('ax-seg').onclick=e=>{const b=e.target.closest('button[data-axs]');if(!b)return;axShow(b.dataset.axs);axSeg()};

/* ═══ TECLADO E LEITOR DE TELA (revisão nov/2026) ═══
   1) Tudo que é clicável mas não é <button> (links do F7 sem href, cartões de lista, ações do deslizar…) ganha
      tabindex="0" + role="button" e passa a funcionar com Enter/Espaço.
   2) Botões de escolha (segmentados, situação, giro, dias, urgência, chips) anunciam se estão ligados (aria-pressed).
   Um único observador cuida das telas que são redesenhadas pelo JS. */
const A11Y_CLICK='a.item-link:not([href]),a.link:not([href]),.urg,.pfh,.pfn,#h-ring,.enc-drop,[data-sw]';
const A11Y_PRESS='.fs-s,.fs-seg button,.ofdays button,#theme-seg .button,#ax-seg .button,#kpis-sw .button,[data-u]';
function a11yFix(root){if(!root||!root.querySelectorAll)return;
  const all=sel=>[...(root.matches&&root.matches(sel)?[root]:[]),...root.querySelectorAll(sel)];
  for(const e of all(A11Y_CLICK)){if(!e.hasAttribute('tabindex'))e.setAttribute('tabindex','0');if(!e.hasAttribute('role'))e.setAttribute('role','button')}
  for(const e of all(A11Y_PRESS)){const on=e.classList.contains('on')||e.classList.contains('button-active');if(e.getAttribute('aria-pressed')!==String(on))e.setAttribute('aria-pressed',String(on))}}
a11yFix(document.body);
new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes')a11yFix(m.target);else for(const n of m.addedNodes)if(n.nodeType===1)a11yFix(n)}})
  .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const t=e.target;
  if(!t||!t.matches||t.matches('button,input,textarea,select,a[href]'))return;
  if(t.matches('[role=button],[tabindex="0"]')){e.preventDefault();t.click()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('exp-menu')){fechaBaixar();$('exp-txt').focus()}});
