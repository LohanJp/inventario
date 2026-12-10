/* Planograma Mobile — PEDIDO: lista, 🔎 depósito, gestos dos cartões (Framework7 swipeout) e ficha do produto.
   Ordem de carregamento (index.html): framework7 → leitura → estado → base → telas → encarte → oferta → pedido → precos → arquivos → nuvem → historico → ajuda.
   Todos são scripts comuns que compartilham o mesmo escopo global, então a ORDEM importa.
   Os dados do pedido (planograma_pedido no aparelho + live/pedido na nuvem) têm o MESMO formato da versão anterior. */

const LSP='planograma_pedido';let pedido=[];try{pedido=JSON.parse(localStorage.getItem(LSP)||'[]')}catch{}
pedido.forEach(x=>{if(!x.added)x.added=ymd0()});function ymd0(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date()),tomorrow=()=>{const d=new Date();d.setDate(d.getDate()+1);return ymd(d)};
const inPed=p=>pedido.find(x=>x.p===p&&!x.done);
/* v91: conjunto do pedido guardado para o filtro 🔥 (passesChip roda 1× por item); savePed invalida */
let pedSetR0=null;const pedSetR=()=>pedSetR0||(pedSetR0=pedSet());
const pedSet=()=>{const s=new Set();for(const x of pedido)if(!x.done)s.add(x.p);return s};   // ⚡ p/ filtrar 9 mil itens: inPed() varre o pedido inteiro a cada item
const inTransit=x=>{const r=byProd.get(x.p);return !!(transitLoaded&&r&&r._t>0)};   // mercadoria a caminho: não dá para pedir até chegar
const pend=()=>pedido.filter(x=>!x.done&&!inTransit(x)&&!x.rcd&&!pedFaltaCD(x));   // ⛔ ruptura no CD não conta como "para pedir"
/* ═══ URGÊNCIA e ⛔ RUPTURA NO CD (nov/2026) — ficam no próprio item do pedido (x.u = 'a' urgente | 'b' baixa · x.rcd = data),
   então vão para a nuvem junto com o pedido. Urgência manda na ordem: urgentes no topo, baixa no fim, em qualquer ordenação. */
const pedItem=p=>pedido.find(x=>x.p===p&&!x.done);
/* ⚠ FALTA NO CD no Pedido (nov/2026): liga sozinho toda vez que você entra no Pedido (go) — os itens que o CD não tem
   (Sist. 1, sem trânsito, abaixo de 40% do cadastro) saem de "Para pedir" e ficam no grupo ⊘ Ruptura CD. */
const pedFaltaCD=x=>{const r=byProd.get(x.p);return !!r&&cdRisk(r)};
/* há quantos dias o item está marcado como ⛔ Ruptura no CD · RCD_VELHO dias sem reconferir → pede para reconferir (grupo Ruptura CD do Pedido) */
const RCD_VELHO=7;
const rcdDias=x=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(String(x&&x.rcd||''));if(!m)return 0;const h=new Date();h.setHours(0,0,0,0);return Math.max(0,Math.round((h-new Date(+m[1],+m[2]-1,+m[3]))/864e5))};
const rcdVelhos=()=>pedido.filter(x=>x.rcd&&!x.done&&!inTransit(x)&&rcdDias(x)>=RCD_VELHO).length;
const URG={a:{t:'🔥 Urgente',c:'urg'},b:{t:'⬇ Baixa',c:'baixa'}};
/* ⏳ há quantos dias o item está em trânsito (data anotada pelo app a cada relatório de Trânsito) */
function trTag(r){const n=r?trDias(r):-1;return n<0?'':` <span class="ent trg${n>=TR_ATRASO?' atr':''}" title="Em trânsito desde ${isoBr(trDesde(r))}${n>=TR_ATRASO?' — atrasado':''}">⏳ ${n}d</span>`}
function pedTag(p){const x=pedItem(p);if(!x)return'';
  const d=rcdDias(x);
  return (x.rcd?` <span class="ent rcd" title="Ruptura CD confirmada ${x.rcdR?'pelo relatório do CD':'por você'} em ${esc(String(x.rcd).split('-').reverse().join('/'))}">⛔ Rupt. CD${d>0?' · '+d+'d':''}</span>`:'')+(URG[x.u]?` <span class="ent ${URG[x.u].c}">${URG[x.u].t}</span>`:'')+(x.done?'':trTag(byProd.get(p)))}
function setUrg(r,u){let x=pedItem(r.produto);if(!x){if(!u)return;addPed(r,'',true);x=pedItem(r.produto)}
  if(u)x.u=u;else delete x.u;savePed()}
function setRcd(r,v){let x=pedItem(r.produto);if(!x){if(!v)return;addPed(r,'',true);x=pedItem(r.produto)}
  if(!v&&x.rcdA){rcdSai(x,'mao');pedido=pedido.filter(y=>y!==x);savePed();return 'saiu'}   // v1.1: o relatório pôs no Pedido → desconfirmar tira do Pedido também (igual às outras saídas)
  if(v)x.rcd=today();else delete x.rcd;delete x.rcdR;delete x.rcdA;savePed()}   // v95: mexeu na mão → a marca passa a ser sua (não sai mais pelo relatório do CD)
/* v95 — SAÍDA DA ⛔ RUPTURA CD (vale para a confirmada na mão e para a do relatório de Ruptura do CD):
     · apareceu no Trânsito → o CD mandou ('tr')   · Última entrada da Cobertura depois da confirmação → chegou ('ent')
     · relatório novo do mesmo departamento sem o item → saiu da lista do CD ('rel', no rupcd.js)   · ↩ Desconfirmar na ficha (na mão)
   x.rcdR = departamento do relatório que confirmou · x.rcdA = o relatório que pôs o item no Pedido → ao sair, sai do Pedido também.
   Fica anotado em RUP.saiu (dia e motivo) por RCD_SAIU_DIAS dias, para a ficha mostrar "saiu em dd/mm". Devolve true se o item deve sair do Pedido. */
const RCD_SAIU_DIAS=7,RCD_POR={tr:'veio no trânsito',ent:'entrou no estoque',rel:'não veio no relatório novo do CD',mao:'desconfirmada na mão'};
function rcdSai(x,por,d){const tira=!!x.rcdA;delete x.rcd;delete x.rcdR;delete x.rcdA;
  if(typeof RUP!=='undefined'&&(typeof rupPronto==='undefined'||rupPronto)){if(!RUP)RUP={deps:{},at:0,dirty:false};(RUP.saiu||(RUP.saiu={}))[x.p]={d:d||today(),por};RUP.sdirty=true;if(typeof rupSave==='function')rupSave()}   // v1.1: só grava depois de a lista guardada ser lida (antes, abrir o Pedido durante a abertura gravava uma lista vazia por cima)
  return tira}
function rcdConfere(){if(typeof rupPronto!=='undefined'&&!rupPronto)return false;let mud=false;const tira=new Set();
  for(const x of pedido){if(!x.rcd||x.done)continue;const r=byProd.get(x.p);
    if(inTransit(x)){if(rcdSai(x,'tr'))tira.add(x);mud=true;continue}
    const ue=r&&r._ue?isoDmy(r._ue):'';if(ue&&ue>x.rcd){if(rcdSai(x,'ent',ue))tira.add(x);mud=true}}
  if(mud){if(tira.size)pedido=pedido.filter(x=>!tira.has(x));savePed();if(typeof rupAuto==='function')rupAuto()}
  return mud}
const rcdSaiu=p=>{const s=typeof RUP!=='undefined'&&RUP&&RUP.saiu&&RUP.saiu[p];return s&&isoDias(s.d,today())<RCD_SAIU_DIAS?s:null};
addEventListener('pagehide',()=>{try{localStorage.setItem(LSP,JSON.stringify(pedido))}catch{}});   // não perde o que está pendente
let badgeN=-1;function updBadge(){const n=pend().length,b=$('pbadge');b.textContent=n;b.style.display=n?'':'none';
  if(badgeN>=0&&n>badgeN&&!document.documentElement.classList.contains('abr'))anima(b,[{transform:'scale(1)'},{transform:'scale(1.35)',offset:.4},{transform:'scale(1)'}],240,EASE_POP);badgeN=n}   // v92 (A4): o carrinho "pula" só quando entra item (nunca na abertura)
/* 🔎 PROCURAR NO DEPÓSITO: marca por produto (independe do pedido). Guardada no aparelho e na nuvem em live/dep */
function saveDep(){try{localStorage.setItem(LSDEP,JSON.stringify(Object.keys(depMap)))}catch{}cloudWriteDep()}
function depRefresh(){refreshDep();const s=document.querySelector('section.on');if(!s)return;const id=s.id.slice(2);if(id==='ped')renderPed();else if(id==='prod')renderList(false);else if(id==='enc'&&axCur==='pan')renderPf();else if(id==='enc'&&axCur==='dia')renderOf()}
function setDep(p,v){if(v)depMap[p]=true;else delete depMap[p];saveDep();depRefresh()}
function toggleDep(p){const v=!depMap[p];setDep(p,v);if(navigator.vibrate)navigator.vibrate(15);
  toastUndo(v?'Marcado para o depósito':'Desmarcado do depósito',()=>setDep(p,!v))}
function savePed(){
  pedSetR0=null;   // v91: o filtro 🔥 refaz o conjunto do pedido
  try{localStorage.setItem(LSP,JSON.stringify(pedido))}catch{}
  updBadge();
  cloudWritePedido();   // só em ação do usuário
}
/* CONCLUÍDOS DO PEDIDO (nov/2026): antes ficavam para sempre no grupo "✓ Concluídos".
   Agora saem ao carregar o planograma de um DIA NOVO (igual aos feitos de Produtos) e há o botão "Limpar concluídos" no grupo. */
function pedLimpaConcl(){const n=pedido.filter(x=>x.done).length;if(n){pedido=pedido.filter(x=>!x.done);savePed()}return n}
/* ═══ FEITO É UM SÓ (nov/2026, v59): concluir no Pedido e marcar feito em Produtos são a MESMA coisa.
   Qualquer um dos três caminhos (deslizar em Produtos, deslizar no Pedido, botão "Feito" da ficha) passa por aqui e marca/desmarca os dois. */
function setFeito(prod,v){v=!!v;const r=byProd.get(prod);if(r&&!!r._d!==v){v?doneSet.add(key(r)):doneSet.delete(key(r));r._d=v;lsSave()}
  const x=pedido.find(y=>y.p===prod);if(x&&!!x.done!==v){x.done=v;if(v)x.dt=today();else delete x.dt;savePed()}}   // v1.1: dt = dia em que foi concluído (o relatório de Ruptura do CD não reabre o que foi concluído depois dele)
function addPed(r,q,noSave){if(inPed(r.produto))return false;
  const old=pedido.find(x=>x.p===r.produto&&x.done);   // v83 FEITO É UM SÓ: item concluído que volta ao pedido é REABERTO (mantém urgência/obs.) e deixa de ser feito em todo lugar
  if(old){old.done=false;delete old.dt;delete old.rcdA;old.date=tomorrow();if(q)old.q=q}   // v1.2: reaberto por você deixa de ser "posto pelo relatório" (antes sumia sozinho na saída da ruptura)
  else{pedido=pedido.filter(x=>x.p!==r.produto);pedido.push({p:r.produto,d:r.descricao,q:q||'',date:tomorrow(),added:today(),done:false})}
  if(r._d){doneSet.delete(key(r));r._d=false;lsSave()}
  if(!noSave)savePed();return true}
function renderBan(){const n=pend().length,t=pedido.filter(x=>!x.done&&inTransit(x)).length;
 const rn=typeof code==='function'&&code()?[relNovo.p&&'Planograma',relNovo.c&&'Cobertura',relNovo.t&&'Trânsito'].filter(Boolean):[];   // v65
 $('pban').innerHTML=(rn.length?`<button class="pban pb-nv" data-up="1" type="button"><span class="pb-ic">☁️</span><span class="pb-tx"><b>${typeof enviando!=='undefined'&&enviando?'Enviando '+rn.join(', ').replace(/, ([^,]*)$/,' e $1')+' para a nuvem…':rn.join(', ').replace(/, ([^,]*)$/,' e $1')+': só neste aparelho'}</b><small>${typeof enviando!=='undefined'&&enviando?'Não precisa fazer nada':navigator.onLine?'Vai para a nuvem sozinho em instantes · toque para enviar agora':'Sem internet — vai para a nuvem sozinho quando ela voltar'}</small></span><span class="pb-go">›</span></button>`:'')+(n||t?`<button class="pban" data-go="ped" type="button"><span class="pb-ic">${ico('cart',22)}</span><span class="pb-tx"><b>${n?`${n} ${n>1?'itens':'item'} para pedir`:'Nada para pedir agora'}</b>${t?`<small>${t} aguardando trânsito</small>`:'<small>Toque para abrir o pedido</small>'}</span><span class="pb-go">›</span></button>`:'')}
$('pban').onclick=e=>{if(e.target.closest('[data-up]'))return $('b-up').click();if(e.target.closest('[data-go]'))go('ped')};
/* ordem da lista do pedido (vale para Para pedir · Aguardando trânsito · Concluídos) — lembrada no aparelho */
const PED_ORD=[['nome','Nome A–Z'],['cob_a','Menor cobertura'],['cob_d','Maior cobertura'],['mdv_d','Maior MDV'],['mdv_a','Menor MDV']];
let pedSort='nome';try{const v=localStorage.getItem('planograma_pedsort');if(PED_ORD.some(o=>o[0]===v))pedSort=v}catch{}
const fOpen={};let pedGB={};   // v69: fornecedores abertos/fechados (Sist. 20) · corpo dos grupos montado só quando abre
const dropOpen={p20:true,pnd:true,trd:false,rup:false,dnd:false};   // lembra quais grupos do pedido estão abertos ("Para pedir" já começa aberto)
/* dica de gestos: aparece nas 3 primeiras vezes que o Pedido é aberto (ou até tocar no ✕) */
const LSHINT='planograma_dica_gestos';let hintN=0,hintCounted=false;try{hintN=+localStorage.getItem(LSHINT)||0}catch{}
const hintHtml=()=>hintN<=3?'<div class="hint"><span>Deslize → <b>Feito</b> · ← <b>Excluir</b> ou <b>'+ico('dep',15)+' Depósito</b> · <button type="button" class="lnk" data-aj="gestos">Ver gestos</button></span><button type="button" id="hint-x" aria-label="Fechar dica">✕</button></div>':'';
const CHEV='<svg class="ch" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
function renderPed(){if(abrindo)return;   // v72: sem o relatório os cartões apareceriam como "fora do planograma"

 /* ⛔ Ruptura no CD acaba quando o CD manda: apareceu trânsito → tira a marca (o item segue o caminho normal: trânsito → para pedir/concluir) */
 rcdConfere();   // v95: sai pelo trânsito (como antes) e também pela entrada no estoque
 updBadge();renderBan();   // badge e faixa acompanham a chave de falta no CD
 if(pedido.length&&!hintCounted){hintCounted=true;hintN++;try{localStorage.setItem(LSHINT,hintN)}catch{}}   // conta 1 vez por abertura do app
 const act0=pedido.filter(x=>!x.done&&!inTransit(x)&&!x.rcd),fcd=act0.filter(pedFaltaCD),act=act0.filter(x=>!pedFaltaCD(x)),
   tr=pedido.filter(x=>!x.done&&inTransit(x)),rc=pedido.filter(x=>!x.done&&!inTransit(x)&&x.rcd),dn=pedido.filter(x=>x.done),n=act.length;
 $('phead').closest('.card').style.display=pedido.length?'':'none';$('phead').innerHTML=''   // v73: sem a linha grande que repetia os números de baixo
  +(pedido.length?`<div class="ph-st">${rc.length+fcd.length?`<span><b class="num">${n}</b> pedir</span><span><b class="num">${tr.length}</b> trânsito</span><span><b class="num">${rc.length+fcd.length}</b> Rupt. CD</span>`:`<span><b class="num">${n}</b> pedir</span><span><b class="num">${tr.length}</b> trânsito</span>`}</div>`+(()=>{const tot=pedido.length,p=tot?dn.length/tot*100:0;return `<div class="ph-pg" role="img" aria-label="${dn.length} de ${pl(tot,'item','itens')} feitos"><i class="pg">${p?`<u style="width:${Math.max(2,p).toFixed(1)}%"></u>`:''}</i><span><b class="num">${dn.length}</b> de ${pl(tot,'item','itens')} feitos</span></div>`})():'');   // v92 (V14): quanto falta do pedido
 const row0=x=>{const r=byProd.get(x.p),di=depMap[x.p]?DEPI:'';
  if(!r)return `<div class="pi ${x.done?'done':''}${depMap[x.p]?' dep':''}" data-p="${esc(x.p)}"><div class="hd"><div class="nm">${esc(x.d)}</div><div class="acts">${di}</div></div><div class="sb">${esc(x.p)} · fora do planograma carregado</div></div>`;
  return `<div class="p pedc ${x.done?'done':''}${depMap[x.p]?' dep':''}" data-p="${esc(x.p)}" style="--c:${COLOR[r._k]}">${cardBody(r,di,'',true)}</div>`};
 const row=x=>swrap(row0(x),x.done,'del','Excluir','',x.p);   // v92 (G1): lixeira por máscara CSS
 const nome=(a,b)=>String(a.d||'').localeCompare(String(b.d||'')),R=x=>byProd.get(x.p);
 const cob=x=>{const r=R(x);return r&&r._ct!==null&&r._k!=='sg'?Math.max(r._ct,0):null},mdv=x=>{const r=R(x);return r&&r._m?r._m:null};
 const by=(f,dir)=>(a,b)=>{const va=f(a),vb=f(b);if(va===null||vb===null)return(va===null)-(vb===null)||nome(a,b);return(va-vb)*dir||nome(a,b)};   // sem número vai pro fim
 const ORD={nome,cob_a:by(cob,1),cob_d:by(cob,-1),mdv_d:by(mdv,-1),mdv_a:by(mdv,1)};
 const UO=x=>x.u==='a'?0:x.u==='b'?2:1;   // urgência primeiro, depois a ordenação escolhida
 const ord=l=>l.slice().sort((a,b)=>UO(a)-UO(b)||(ORD[pedSort]||nome)(a,b));
 /* v69: grupo fechado não monta os cartões (abre na hora, no toque) · título lido com pausas pelo leitor de tela */
 pedGB={};
 const det=(g,attr,open,title,sub,n,body,cls='')=>{pedGB[g]=body;return `<details class="trd${cls}" ${attr}${open?' open':''}><summary><span>${title}<small><span class="vh">, </span>${sub}</small></span><span class="cnt"><span class="vh">, </span>${n}<span class="vh"> ${n>1?'itens':'item'}</span></span>${CHEV}</summary><div class="trd-b" data-g="${esc(g)}">${open?body():''}</div></details>`};
 const drop=(id,title,sub,l,topo='')=>l.length?det(id,`id="${id}"`,dropOpen[id],title,sub,l.length,()=>topo+ord(l).map(row).join('')):'';
 /* v69 PARA PEDIR separado: Sist. 20 (direto ao fornecedor, um subgrupo por fornecedor) × Sist. 1 (pedido ao CD; inclui Sist. 10 e quem não tem sistemática) */
 const R20=x=>{const r=byProd.get(x.p);return !!r&&r._sist==='20'},A=act,a20=A.filter(R20),a1=A.filter(x=>!R20(x)),n10=a1.filter(x=>{const r=byProd.get(x.p);return r&&r._sist==='10'}).length;
 const G=new Map();for(const x of a20){const r=byProd.get(x.p),k=fgKey(r);let g=G.get(k);if(!g){g={k,o:k?fgMini(r):null,l:[]};G.set(k,g)}g.l.push(x)}
 const GA=[...G.values()].sort((a,b)=>!a.o-!b.o||fgTit(a.o).localeCompare(fgTit(b.o)));   // ordem fixa A–Z: concluir um item não troca os fornecedores de lugar
 const sub=g=>{const u=g.l.filter(x=>x.u==='a').length;return det('f:'+g.k,`data-fk="${esc(g.k)}"`,fOpen[g.k]!==false,esc(fgTit(g.o)),esc(fgCod(g.o))+(u?` · 🔥 ${u} urgente${u>1?'s':''}`:''),g.l.length,()=>ord(g.l).map(row).join(''),' trf')};
 const p20=a20.length?det('p20','id="p20"',dropOpen.p20,ico('phone',16,'tt')+'Para pedir · Sist. 20','Direto ao fornecedor · '+(GA.length>1?GA.length+' fornecedores':esc(fgTit(GA[0].o))),a20.length,()=>GA.length>1?GA.map(sub).join(''):ord(a20).map(row).join('')):'';
 const trHtml=p20+drop('pnd',a20.length?'Para pedir · Sist. 1':'Para pedir',(a20.length?'Pedido ao CD':'Ainda falta pedir')+(n10?` · inclui ${n10} da Sist. 10`:''),a1)+drop('trd',ico('clock',16,'tt')+'Aguardando trânsito','Ficam aqui até a mercadoria chegar',tr)+drop('rup',GLH('rcd')+'Ruptura CD',(()=>{   // v74 (Lohan): um grupo só com TODAS as rupturas de CD — as automáticas e as que você confirmou; a Ruptura loja continua em "Para pedir"
    const v=rc.filter(x=>rcdDias(x)>=RCD_VELHO).length;
    return 'O CD não tem'+(rc.length?` · ${rc.length} confirmada${rc.length>1?'s':''}`+(v?` · ${v} para reconferir`:''):'')})(),[...rc,...fcd])+drop('dnd',ico('ok',16,'tt')+'Feitos','Deslize → para reabrir · saem no planograma do dia seguinte',dn,`<button class="button button-small button-tonal dn-clr" id="pc-clr" type="button">🗑 Limpar ${pl(dn.length,'feito')}</button>`);
 const sortBar=`<div class="row2 pedsort"><label class="chip-btn chip-sel ps-sel"><svg class="ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg><select id="ped-sort" aria-label="Ordenar lista de pedido">${PED_ORD.map(([v,t])=>`<option value="${v}"${v===pedSort?' selected':''}>${t}</option>`).join('')}</select></label></div>`;
 /* v69: segura na tela o cartão que estava em cima — sem isso a lista "pula" ao concluir/excluir (os cartões fora da tela não têm altura medida) */
 /* mede só os cartões que estão na tela (medir um cartão fora da tela obrigaria o navegador a montá-lo — é o que o content-visibility evita) */
 const SP=$('s-ped');let ancs=[];if(curTab==='ped'&&SP.scrollTop>0){const b=SP.getBoundingClientRect(),hx=b.left+b.width/2;
  for(let y=b.top+90;y<b.top+500;y+=40){const a=document.elementFromPoint(hx,y),c=a&&a.closest('#plist [data-p]');
   if(c){const L=[...$('plist').querySelectorAll('[data-p]')],i=L.indexOf(c);ancs=L.slice(i,i+6).map(x=>[x.dataset.p,x.getBoundingClientRect().top]);break}}}
 $('plist').innerHTML=pedido.length?hintHtml()+sortBar+trHtml:vazio('cart','Pedido vazio','Busque acima, leia o código de barras ou deslize ← um cartão em Produtos.','<button class="button button-fill vz-b" id="pe-scan" type="button">Ler código de barras</button>')   // v92 (G3/C8)
 for(const [p,t] of ancs){const c=$('plist').querySelector(`[data-p="${CSS.escape(p)}"]`);if(c&&c.offsetParent){SP.scrollTop+=c.getBoundingClientRect().top-t;break}}}
$('plist').addEventListener('change',e=>{if(e.target.id!=='ped-sort')return;pedSort=e.target.value;try{localStorage.setItem('planograma_pedsort',pedSort)}catch{}renderPed()});
$('plist').addEventListener('toggle',e=>{const d=e.target;if(d.id in dropOpen)dropOpen[d.id]=d.open;else if(d.dataset&&d.dataset.fk)fOpen[d.dataset.fk]=d.open;
  const b=d.open&&d.querySelector(':scope>.trd-b');if(b&&!b.childElementCount&&pedGB[b.dataset.g])b.innerHTML=pedGB[b.dataset.g]();if(b&&d.dataset.anim){delete d.dataset.anim;anima(b,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],180)}},true);   // v92 (A8)   // aberto por outro caminho (Ctrl+F, leitor de tela): monta também   // lembra se o grupo está aberto
$('plist').addEventListener('click',e=>{const s=e.target.closest('summary');if(!s)return;const d=s.parentElement,b=d&&d.querySelector(':scope>.trd-b');   // v69: monta os cartões ANTES de abrir (sem piscar vazio)
  if(d&&!d.open)d.dataset.anim=1;if(d&&!d.open&&b&&!b.childElementCount){const f=pedGB[b.dataset.g];if(f)b.innerHTML=f()}},true);   // v92 (A8): só o toque do usuário anima   // lembra se o grupo está aberto
function swAddPed(r,li,c){
  if(inPed(r.produto))return toast('Já está no pedido');
  const conc=pedido.find(y=>y.p===r.produto&&y.done),antes=conc?{...conc}:null,eraFeito=!!r._d;   // v1.2: era um concluído → o Desfazer devolve como estava
  addS(r);if(eraFeito&&typeof pintaFeito==='function')pintaFeito(c,r.produto,false);const sp=li&&li.querySelector('[data-sw=add] span');if(sp){sp.textContent='Já no pedido';sp.parentNode.setAttribute('aria-label','Já no pedido')}   // v1.2: reabriu → o cartão deixa de aparecer riscado
  if(c&&!c.querySelector('.ent.ped')){const sb=c.querySelector('.sb');if(sb){const e1=sb.querySelector('.ent');if(e1)e1.insertAdjacentHTML('afterend',' '+PEDBADGE);else sb.insertAdjacentHTML('beforeend',' '+PEDBADGE)}}   // 🛒 logo depois do selo CD
  anima(c&&c.querySelector('.ent.ped'),[{transform:'scale(.4)',opacity:0},{transform:'scale(1)',opacity:1}],180,EASE_POP);   // v92 (A4): o selo entra no cartão
  toastUndo(addMsg(r),()=>{const i=pedido.findIndex(y=>y.p===r.produto&&!y.done);if(i<0)return;if(antes){pedido[i]=antes;savePed();if(eraFeito){setFeito(r.produto,true);if(typeof pintaFeito==='function')pintaFeito(c,r.produto,true)}}else{pedido.splice(i,1);savePed()}if(sp&&sp.isConnected)sp.textContent='Pedido';const b=c&&c.querySelector('.ent.ped');if(b)b.remove();updBadge();const s=document.querySelector('section.on');if(s&&s.id==='s-home')renderHome()})}   // v84: Desfazer também aqui (a ajuda promete em todos os gestos)
/* ═══ GESTOS (Framework7 swipeout) — Produtos, Pedido, Panfleto, Lâmina e Oferta do dia ═══
   → concluir / reabrir · ← pedido (Produtos e anexos) ou excluir (Pedido) + 🔎 depósito em todas. Arrastar até o fim já executa a ação. */
let swBlock=0;
app.on('swipeoutOpen swipeoutOpened',()=>{swBlock=Date.now()+350});      // evita o "clique fantasma" que abriria a ficha
/* T30 (v91): no teclado, o foco numa ação do deslizar abre o cartão para o lado dela (a ação aparece); sair do cartão fecha */
document.addEventListener('focusin',e=>{const a=e.target.closest&&e.target.closest('[data-sw]');if(!a)return;const li=a.closest('.swipeout');
  if(li&&!li.classList.contains('swipeout-opened'))app.swipeout.open(li,a.closest('.swipeout-actions-left')?'left':'right')});
document.addEventListener('focusout',e=>{const a=e.target.closest&&e.target.closest('[data-sw]');if(!a)return;const li=a.closest('.swipeout');
  if(li&&!li.contains(e.relatedTarget)&&li.classList.contains('swipeout-opened'))app.swipeout.close(li)});
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-sw]');if(!a)return;e.preventDefault();
  const li=a.closest('.swipeout'),c=li&&li.querySelector('.swipeout-content>[data-p]');if(!c)return;
  swBlock=Date.now()+350;const act=a.dataset.sw;
  if(act==='dep'){app.swipeout.close(li);const p=c.dataset.p;setTimeout(()=>{toggleDep(p);   // v75: 🔎 Depósito no deslizar ← (todas as telas)
    const v=!!depMap[p];c.classList.toggle('dep',v);if(a.isConnected){a.innerHTML=swDep(v);a.classList.toggle('on',v);a.setAttribute('aria-label',swLbl.dep(v))}
    const ac=c.querySelector('.acts'),di=c.querySelector('.depi');if(v&&!di&&ac)ac.insertAdjacentHTML('afterbegin',DEPI);else if(!v&&di)di.remove();   // v83: o 🔎 também nas telas que não redesenham
    if(li.closest('#h-top'))renderHome()},260);return}   // telas que não redesenham (Resumo, Encarte)
  if(li.closest('#plist')){                                              // PEDIDO
    const x=pedido.find(y=>y.p===c.dataset.p);if(!x){app.swipeout.close(li);return}
    if(act==='ok'){app.swipeout.close(li);setTimeout(()=>{const v=!x.done;setFeito(x.p,v);renderPed();   // → concluir: volta suave e alterna
      toastUndo(v?'✓ Feito':'↩ Reaberto',()=>{setFeito(x.p,!v);renderPed()})},260)}   // v73: aviso com Desfazer (como o excluir) · v92 (C18): o mesmo texto de Produtos, sem o nome do produto (regra 6)
    else if(act==='del'){app.swipeout.delete(li,()=>{let idx=pedido.indexOf(x);if(idx<0)idx=pedido.findIndex(y=>y.p===x.p&&!!y.done===!!x.done);if(idx<0)return;pedido.splice(idx,1);savePed();renderPed();   // ← excluir: sai da tela e aparece "Desfazer"
      toastUndo('Removido do pedido',()=>{if(pedido.some(y=>y.p===x.p))return;pedido.splice(Math.min(idx,pedido.length),0,x);savePed();renderPed()})})}   // v84: se o item já voltou (outro aparelho/leitor), não duplica
    return}
  const r=byProd.get(c.dataset.p);app.swipeout.close(li);if(!r)return;   // PRODUTOS / ANEXOS
  if(act==='ok')toggleDone(r,c);else if(act==='add')swAddPed(r,li,c);
  if(li.closest('#h-top'))setTimeout(renderHome,280)});   // v83: faixa do Resumo (#h-top) acompanha
$('plist').onclick=e=>{if(Date.now()<swBlock)return;
  if(e.target.closest('#hint-x')){hintN=99;try{localStorage.setItem(LSHINT,hintN)}catch{}renderPed();return}
  if(e.target.closest('#pc-clr')){const antes=pedido.slice(),n=pedLimpaConcl();renderPed();
    if(n)toastUndo(`${pl(n,'feito')} removido${n>1?'s':''} do pedido`,()=>{const tem=new Set(pedido.map(x=>x.p));pedido=[...pedido,...antes.filter(x=>x.done&&!tem.has(x.p))];savePed();renderPed()});return}
  if(e.target.closest('#pe-scan'))return $('b-scan2').click();
const c=e.target.closest('.pedc,.pi');if(!c||(c.classList.contains('pedc')&&!e.target.closest('.infb')))return;openSheet(byProd.get(c.dataset.p))};   // D8 recusado (dez/2026): a ficha abre só no ⓘ
$('pq').oninput=debounce(e=>{const T=toks(e.target.value);if(!T.length||T.join('').length<2){$('pres').innerHTML='';return}
 const P=pedSet();let m=allRecords.filter(r=>!P.has(r.produto)&&(r._s=score(r,T))>0);
 if(!m.length&&T.length>1)m=allRecords.filter(r=>!P.has(r.produto)&&(r._s=score(r,T,true))>0);
 m=m.sort((a,b)=>b._s-a._s).slice(0,8);
 $('pres').innerHTML=m.length?'<div class="list list-strong list-dividers inset pres-l"><ul>'+m.map(r=>`<li><a class="item-link item-content pr" data-p="${esc(r.produto)}"><div class="item-media"><i class="pdot" style="--c:${COLOR[r._k]}"></i></div><div class="item-inner"><div class="item-title">${esc(r.descricao)}<div class="item-footer">${esc(r.produto)} · estoque ${f0(r._e)} · ${sitLbl(r)}</div></div><div class="item-after"><b class="pr-add">+</b></div></div></a></li>`).join('')+'</ul></div>':'<div class="empty">Nenhum produto com essa busca</div>'},180);
$('pres').onclick=e=>{const c=e.target.closest('.pr');if(!c)return;addS(byProd.get(c.dataset.p));$('pq').value='';$('pres').innerHTML='';renderPed();toast(addMsg(byProd.get(c.dataset.p)))};


/* fornecedor = CÓDIGO · NOME. Planograma tem os dois em colunas separadas (nome mais completo); a Cobertura traz "11582844 HERSHEY DO BRASIL" junto */
function fornTxt(r){
  const x=estoqueLoaded?estoqueMap[r.produto]:null,m=/^(\d+)\s+(.*)$/.exec(String((x&&x.f)||'').trim());
  const cod=String(r.fornec||'').trim()||(m?m[1]:''),nm=(r._np?'':String(r.nome||'').trim())||(m?m[2]:String(r.nome||'').trim());
  return cod&&nm?cod+' · '+nm:cod||nm||'—'}
/* ═══ FICHA DO PRODUTO (folha do Framework7 que sobe de baixo; arraste para baixo para fechar)
   topo: situação + os 5 números principais · meio: entrega e datas (rolável, vazios em "Mais detalhes") · ações SEMPRE visíveis embaixo ═══ */
/* v88: lotes do trânsito na ficha, com ajuste à mão (conferindo as notas de entrada) */
function trLotesHtml(r){const g=trReg.reg[r.produto];if(!g)return '—';const L=(g.l&&g.l.length)?g.l:[{d:g.d,q:g.q,q0:g.q}];
  return (g.cf?`<b style="color:var(--am)">⚠ teve entrada em ${isoBr(g.cf)} mas o trânsito não baixou — confira as notas</b><br>`:'')+
   L.map((x,i)=>`<span class="tl-l">${isoBr(x.d)} · <b class="num">${f0(x.q)}</b> un${x.q0>x.q?` (de ${f0(x.q0)})`:''} <button type="button" class="lnk" data-lote="${i}" data-ac="tudo">chegou tudo</button> <button type="button" class="lnk" data-lote="${i}" data-ac="parte">chegou parte</button></span>`).join('<br>')}
let fichaR=null;   // v74: a ficha aberta (a ajuda volta para ela)
function openSheet(r){if(!r)return;fichaR=r;const kv=([a,b])=>`<div class="kv"><span>${a}</span><span>${b}</span></div>`;
 /* ═══ FICHA "MISTA" (nov/2026, v59): faixa na cor da situação com os dias de cobertura + 3 abas.
      Resumo    → selos, aviso, barra do cadastro do planograma, Estoque e MDV em destaque, blocos menores
      Movimento → linha do tempo (última entrada/venda, hoje, quando acaba) e as datas
      Cadastro  → código, categoria, planograma, fornecedor, preço
    Os botões (pedido, urgência, Ruptura no CD, depósito, feito) ficam sempre visíveis embaixo.
    ⚠ Os 3 números do planograma (ex.: 1×91×24) NÃO são espaço físico: são o cadastro (… × caixas × itens por caixa). ═══ */
 const sgk=r._k==='sg',ebx=num(r.emb)||1,x0=pedItem(r.produto)||{},cap=r._np?0:capOf(r);
 const cx=n=>ebx>1&&n>=ebx?` · ${f0(Math.floor(n/ebx))} cx`:'';
 const ctTxt=r._ct===null||sgk?'—':(r._ct>999?'+999':f0(Math.max(r._ct,0))),rcTxt=r._c999?'999':r._c===null||sgk?'':f0(Math.max(r._c,0));
 const sub=`${GLY[r._k]} ${sitLbl(r)}`;   // v74: só quando difere
 /* —— Resumo —— */
 const neg=r._e<0?(r._t>0?'<span class="ent">▼ negativo</span>':''):'';
 const selos=[r._sist?`<span class="ent e${esc(r._sist)}">Sist. ${esc(r._sist)} · ${esc(ENT[r._sist]||'')}</span>`:'',r.giro?`<span class="ent">Giro ${esc(r.giro)}${({A:' · rápido',B:' · médio',C:' · lento'})[giroR(r)]||''}</span>`:'',inPed(r.produto)?PEDBADGE:'',pedTag(r.produto),neg,r._d?'<span class="ent">✓ feito</span>':''].filter(Boolean).join(' ');
 const aviso=(t,c,m)=>`<div class="fnote" style="--c:${c}"><b>${t}</b> ${m}</div>`;
 const sS=trReg.saiu[r.produto];
 const alerta=(r._k==='nd'&&r._e>0?aviso('Sem MDV.','var(--mu)','Vende pouco (MDV 0 no relatório) — sem como calcular a cobertura.')
   :sgk?aviso('Sem giro.','var(--sg)',`Tem ${f0(r._e)} un em estoque e ${semVendaDias(r)===Infinity?'nenhuma venda registrada':'nenhuma venda há '+f0(semVendaDias(r))+' dias'} — confira se está na gôndola.`)
   :cdRisk(r)?aviso(r._vir?'⚠ Conferir estoque.':'Ruptura CD.','var(--rcd)',`${cap>0?'Menos de 40% do cadastro':'Estoque zerado'} e nada a caminho${r._vir?' — pela cobertura estaria Saudável (MDV baixo), pode ser estoque virtual':''}${x0.rcd?` — você confirmou a Ruptura CD em ${isoBr(x0.rcd)}`:''}.`)
   :r._e<0?(r._t>0?aviso('Estoque negativo.','var(--am)','Já em trânsito — aguardando chegada.'):aviso('Estoque negativo.','var(--cr)','Falta pedir o item.')):'')
   +(sS&&trSumiu(r)?aviso('Saiu do trânsito','var(--am)',`em ${isoBr(sS.d)}, sem entrada no estoque — ${f0(sS.q)} un estavam a caminho desde ${isoBr(sS.desde)}. <button type="button" class="lnk" id="sh-trok">já conferi ✓</button>`):'');
 /* v74: explica as duas coberturas numa linha (antes "R:" e "relatório diz" apareciam sem explicação) */
 const dd=t=>t+(t==='1'?' dia':' dias');
const tP0=r=>transitLoaded&&r._t>0;
 const cobExp=sgk?'':!(r._m>0)?'<div class="fcob"><b>Sem MDV</b>: sem venda média no relatório, não dá para calcular a cobertura</div>':ctTxt==='—'?'':`<div class="fcob"><b>Cobertura ${dd(ctTxt)}</b> = ${tP0(r)?'(estoque + trânsito)':'estoque'} ÷ MDV${rcTxt?(r._c999?' · o relatório veio <b>999</b> (sem cálculo)':r._c!==r._ct?` · <b>Relatório ${dd(rcTxt)}</b> = só o estoque, pela conta do sistema`:' · igual ao relatório'):''}</div>`;
 const eP=Math.max(r._e,0),tP=transitLoaded?Math.max(r._t,0):0;
 /* v92 (painéis V7): RÉGUA "ATÉ QUANDO DURA" — onde a cobertura cai entre Crítico (< 7 d), Atenção (7–14 d) e Saudável (15 d ou mais),
    com o fim do estoque (○ só o estoque) e o fim contando o trânsito (● com o trânsito). As faixas têm folga de 2 px e o glifo da situação
    embaixo (V10: os pares Crítico/Atenção se distinguem pela forma, não só pela cor). HTML/CSS puro, posição em %, sem medir a tela. */
 const regua=(()=>{if(sgk||!(r._m>0)||r._ct===null)return '';const M=30,pos=v=>Math.max(0,Math.min(M,v))/M*100;
   const ref0=dmy(estoqueMeta&&estoqueMeta.date)||dmy(currentMeta.date)||new Date(),em=n=>{const d=new Date(ref0);d.setDate(d.getDate()+n);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')};
   const so=Math.floor(eP/r._m),ct=Math.max(0,Math.floor(r._ct)),comT=tP>0&&ct>so;
   const mk=(v,cls,t)=>`<span class="rg-m ${cls}" style="left:${pos(v)}%"><i></i><em class="${pos(v)>70?'d':pos(v)<12?'e':''}">${t}</em></span>`;
   return `<div class="rgu${comT?' so2':''}" role="img" aria-label="Cobertura ${ct} dias${comT?` com o trânsito; só o estoque ${so} dias`:''}. Crítico abaixo de 7, Atenção de 7 a 14, Saudável de 15 em diante">
     <div class="rgu-h"><span>Até quando dura</span><span>${comT?`só o estoque acaba em <b>${em(so)}</b>`:`acaba em <b>${em(ct)}</b>`}</span></div>
     <div class="rgu-t"><s class="z1" style="width:${7/M*100}%"></s><s class="z2" style="width:${8/M*100}%"></s><s class="z3"></s>${comT?mk(so,'so',f0(so)+' d só est.'):''}${mk(ct,'ct',(ct>M?'30+':f0(ct))+' d'+(comT?' com trâns.':''))}</div>
     <div class="rgu-x"><span style="left:0">0</span><span class="zx" style="left:${3.5/M*100}%">${GLH('crit')}</span><span style="left:${7/M*100}%">7</span><span class="zx" style="left:${11/M*100}%">${GLH('aten')}</span><span style="left:${15/M*100}%">15</span><span class="zx" style="left:${22.5/M*100}%">${GLH('ok')}</span><span style="left:100%">30+ d</span></div></div>`})();
 const barra=cap>0?(()=>{const pe=Math.min(100,eP/cap*100),pt=Math.min(100-pe,tP/cap*100);
   return `<div class="fbar"><div class="fbar-h"><span>Cadastro do planograma · ${esc(r.altura||'—')}×${esc(r.largura||'—')}×${esc(r.prof||'—')}</span><b class="num">${f0(Math.round((eP+tP)/cap*100))}% do cadastrado</b></div>
    <div class="fbar-t${isCD(r)?' c40':''}" role="img" aria-label="Estoque ${f0(r._e)} e trânsito ${f0(tP)} de ${f0(cap)} cadastrados${isCD(r)?' · abaixo de 40% e sem trânsito vira Ruptura CD':''}"><i style="width:${pe.toFixed(1)}%"></i>${pt>0?`<i class="tr" style="width:${pt.toFixed(1)}%"></i>`:''}${isCD(r)?'<b class="f40" title="Abaixo de 40% do cadastro e sem trânsito = Ruptura CD"><span>40%</span></b>':''}</div>
    <div class="fbar-l"><span><i></i>Estoque ${f0(r._e)}</span>${transitLoaded?`<span><i class="tr"></i>Trânsito ${f0(tP)}</span>`:''}<span class="r">cadastrado: ${ebx>1?f0(Math.floor(cap/ebx))+' cx · ':''}${f0(cap)} un</span></div></div>`})():'';
 const tl=(l,v,s,c)=>`<div class="ft"><small>${l}</small><b class="num"${c?` style="color:${c}"`:''}>${v}</b><i>${s||'&nbsp;'}</i></div>`;
 const ref=dmy(estoqueMeta&&estoqueMeta.date)||dmy(currentMeta.date)||new Date(),mais_=n=>{const d=new Date(ref);d.setDate(d.getDate()+n);return d},dm=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');
 const soE=r._m>0&&eP>0?Math.floor(eP/r._m):null;                      // dias que SÓ o estoque dura (sem contar o trânsito)
 const pr=typeof precoDe==='function'?precoDe(r):null;
 const peq=[transitLoaded?tl('Trânsito',f0(tP)+' un',tP>0?(ebx>1?f0(Math.floor(tP/ebx))+' cx a caminho':'a caminho')+(trDias(r)>=0?' · '+trDiasTxt(trDias(r)):''):'nada a caminho',tP>0?'var(--in)':''):'',
   tP>0&&soE!==null?tl('Só o estoque dura',soE===1?'1 dia':f0(soE)+' dias','acaba em '+dm(mais_(soE)),soE<7?'var(--cr)':''):'',   // v74: a cobertura do relatório agora está na linha que explica as duas (não repete aqui)
   dmy(r._ue)?(()=>{const hj=new Date();hj.setHours(0,0,0,0);const n=Math.max(0,Math.round((hj-dmy(r._ue))/864e5));return tl('Última entrada',n===0?'hoje':n===1?'há 1 dia':'há '+f0(n)+' dias',esc(r._ue),n>30?'var(--am)':'')})():cap>0?tl('Cadastrado',ebx>1?f0(Math.floor(cap/ebx))+' cx':f0(cap)+' un',`${esc(r.altura)}×${esc(r.largura)}×${esc(r.prof)} = ${f0(cap)} un`):r._np?tl('Planograma','fora','sem cadastro'):''].filter(Boolean).join('');
 const resumo=`${selos?`<div class="fsel">${selos}</div>`:''}${alerta}${regua}${cobExp}${barra}
   <div class="fbig"><div class="ft"><small>Estoque</small><b class="num"${r._e<0?' style="color:var(--cr)"':''}>${f0(r._e)}</b><i>un${ebx>1&&r._e>=0?(r._e<ebx?` · menos de 1 cx de ${f0(ebx)}`:` · ${f0(Math.floor(r._e/ebx))} cx de ${f0(ebx)}`):''}</i></div><div class="ft"><small>MDV</small>${r._m?`<b class="num">${f1(r._m)}</b><i>un por dia</i>`:estoqueLoaded&&estoqueMap[r.produto]?'<b class="fsm">sem MDV</b><i>0 no relatório</i>':'<b class="num">—</b><i>não veio no relatório</i>'}</div></div>
   ${peq?`<div class="fpeq">${peq}</div>`:''}${pr&&pr.n?`<p class="fprc">Preço ${prcFmt(pr.n)}${pr.c?' · Clube '+prcFmt(pr.c):''}</p>`:''}${pr&&pr.promo?`<div class="ln fpromo">Promoção Clube: ${esc(pr.promo)}</div>`:''}<button type="button" class="lnk f-aj" data-aj="num">Como ler esta ficha</button>`;
 /* —— Movimento —— */
 const hojeD=new Date();hojeD.setHours(0,0,0,0);const refHoje=Math.abs(ref-hojeD)<864e5/2;
 const nos=[];{const ue=dmy(r._ue),uv=dmy(r._uv),td=trDesde(r);
   if(ue)nos.push([ue,'última entrada','var(--mu)',1]);if(uv)nos.push([uv,'última venda','var(--mu)',1]);
   if(td){const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(td);if(m)nos.push([new Date(+m[1],+m[2]-1,+m[3]),'entrou em trânsito','var(--tr2)',1])}
   if(x0.rcd){const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(x0.rcd);if(m)nos.push([new Date(+m[1],+m[2]-1,+m[3]),'Rupt. CD confirmada','var(--cr)',1])}
   nos.sort((a,b)=>a[0]-b[0]);while(nos.length>3)nos.shift();
   nos.push([ref,refHoje?'hoje':'relatório','var(--f7-theme-color)',1]);
   if(soE!==null&&!sgk){nos.push([mais_(soE),'fim do estoque',soE<7?'var(--cr)':'var(--mu)',0]);
     if(tP>0&&r._ct!==null&&r._ct<=999&&Math.floor(r._ct)>soE)nos.push([mais_(Math.floor(r._ct)),'fim c/ trânsito','var(--in)',0])}}
 /* v92 (painéis V11): posição PROPORCIONAL à data (antes 3 e 8 dias ficavam à mesma distância). Mesmo dia = um ponto com os dois nomes;
    pontos perto demais alternam o rótulo entre cima e baixo */
 const linha=(()=>{const G=[];for(const n of nos){const g=G.find(x=>dm(x[0])===dm(n[0]));if(g){g[1]+=' · '+n[1];if(n[3]){g[2]=n[2];g[3]=1}}else G.push([...n])}
   G.sort((a,b)=>a[0]-b[0]);const t0=+G[0][0],t1=+G[G.length-1][0],P=d=>G.length<2||t1===t0?50:6+(+d-t0)/(t1-t0)*88;const fim={b:-99,c:-99};   // fim do último rótulo em cada fileira (em %, largura estimada para 300 px: sem medir a tela)
   const H=G.map(([d,t,c,f])=>{const x=P(d),w=Math.max(40,t.length*6.4)/3,ini=x<14?x-2:x>86?x-w+2:x-w/2;let up=false;if(ini<fim.b+2){if(ini>=fim.c+2)up=true}const lin=up?'c':'b';fim[lin]=ini+w;
     return `<div class="ftl-q${up?' up':''}${x<14?' e':x>86?' d':''}" style="left:${x.toFixed(1)}%"><i style="border-color:${c};${f?'background:'+c:''}"></i><b class="num">${dm(d)}</b><span>${t}</span></div>`}).join('');
   return `<div class="ftl"><small>Linha do tempo</small><div class="ftl-p${H.includes('ftl-q up')?' dois':''}">${H}</div></div>`})();
 const mov=[transitLoaded?['Em trânsito',tP>0?`${f0(tP)} un${cx(tP)}`:'nada a caminho']:null,
   trDias(r)>=0?['Em trânsito desde',`${isoBr(trDesde(r))} · ${trDiasTxt(trDias(r))}${trDias(r)>=TR_ATRASO?' · <b style="color:var(--am)">atrasado</b>':''}${(p=>p?` · <b>parcial</b>: chegaram ${f0(p.ch)} de ${f0(p.de)}, faltam ${f0(p.falta)}`:'')(trParcial(r))}`]:null,   // v88
   trDias(r)>=0?['Lotes no trânsito',trLotesHtml(r)]:null,
   ['Última entrada',esc(dtTxt(r._ue,'sem registro'))],['Última venda',esc(dtTxt(r._uv,'sem venda registrada'))],
   ['Cobertura total (com o trânsito)',ctTxt==='—'?'—':ctTxt+' dias'],['Cobertura do relatório',r._c999?'999 no relatório (sem cálculo)':rcTxt?rcTxt+' dias':'—'],
   ['Entrega',entTxt(r)],x0.rcd?['Ruptura CD confirmada',`em ${isoBr(x0.rcd)}${rcdDias(x0)>0?' · há '+rcdDias(x0)+' dia'+(rcdDias(x0)>1?'s':''):''}${x0.rcdR&&typeof rupHtml==='function'&&rupDe(r)?' · pelo relatório do CD: '+rupHtml(r):x0.rcdR?' · pelo relatório do CD':''}`]:(s=>s?['Ruptura CD',`saiu em ${isoBr(s.d)} · ${RCD_POR[s.por]||s.por}`]:null)(rcdSaiu(r.produto))].filter(Boolean);
 /* —— Cadastro —— */
 const cad=[['Código · EAN',esc(r.produto)+(r.automacao?' · '+esc(r.automacao):'')],['Categoria',esc(String(r.categoria||'Sem categoria').split('->').join(' › '))],
   r._np?['Planograma','Fora do planograma']:['Planograma (cadastro)',`${esc(r.altura||'—')} × ${esc(r.largura||'—')} × ${esc(r.prof||'—')} = ${esc(r.total||f0(cap))} un`],
   r._np?null:['Cob. do planograma',r.cobplan?esc(r.cobplan)+' dias':'—'],['Embalagem',`caixa com ${f0(ebx)}`],['Giro',r.giro?esc(r.giro)+(({A:' · rápido',B:' · médio',C:' · lento'})[giroR(r)]||''):'—'],r.corredor&&r.corredor!=='0'?['Corredor',esc(r.corredor)]:null,
   ['Fornecedor',fgKey(r)?`<button type="button" class="kv-lnk" data-fg="${esc(r._fk)}" aria-label="Ver todos os itens de ${esc(fgTit(fgMini(r)))}">${esc(fornTxt(r))} ›</button>`:esc(fornTxt(r))],pr&&(pr.n||pr.promo)?['Preço',precoHtml(r)]:null].filter(Boolean);
 const TABS=[['res','Resumo',resumo],['mov','Movimento',linha+mov.map(kv).join('')],['cad','Cadastro',cad.map(kv).join('')],['hist','Histórico','']];   // v77: Histórico só carrega ao tocar
 const rcdBtn=(isCD(r)&&!(transitLoaded&&r._t>0))||x0.rcd,   // v83: só Sist. 1 sem trânsito (decisão do Lohan); já confirmado continua podendo desconfirmar
      rcdVelho=x0.rcd&&rcdDias(x0)>0;
 $('sheetc').innerHTML=`<div class="fb" style="--c:${COLOR[r._k]}"><div class="fb-n"><b class="num">${ctTxt}</b><small>${ctTxt==='—'?'&nbsp;':ctTxt==='1'?'dia':'dias'}</small></div>
   <div class="fb-t"><span class="fb-s">${sub}</span><h3>${esc(r.descricao)}</h3><span class="fb-c">${esc(r.produto)}${r.automacao?' · EAN '+esc(r.automacao):''}</span></div>
   <button class="shx" id="sh-x" type="button" aria-label="Fechar">✕</button></div>
 <div class="ftabs" role="tablist">${TABS.map(([k,t],i)=>`<button type="button" role="tab" id="ft-${k}" data-ft="${k}" aria-selected="${i===0}" aria-controls="fp-${k}" class="${i===0?'on':''}">${t}</button>`).join('')}</div>
 <div class="shb page-content">${TABS.map(([k,,h],i)=>`<div class="fpane" role="tabpanel" id="fp-${k}" aria-labelledby="ft-${k}"${i?' hidden':''}>${h}</div>`).join('')}</div>
 <div class="shf shf2"><div class="shf-r1${inPed(r.produto)?' in':''}"><button class="button ${inPed(r.produto)?'button-tonal':'button-fill'} button-large" id="sh-ped" type="button">${inPed(r.produto)?ico('trash')+' Tirar do pedido':ico('cart')+' Adicionar ao pedido'}</button>${inPed(r.produto)?[['a','🔥 Urgente'],['b','⬇ Baixa']].map(([v,l])=>`<button type="button" class="button button-tonal button-large shu-t${x0.u===v?' on':''}" data-u="${x0.u===v?'':v}" aria-pressed="${x0.u===v}">${l}</button>`).join(''):'<button type="button" class="button button-tonal button-large shu-t" data-u="a" title="Adiciona ao pedido já como urgente">🔥 Urgente</button>'}</div>
  ${rcdBtn&&rcdVelho?`<div class="grid grid-cols-2 grid-gap"><button class="button button-tonal button-large shr on" id="sh-rcd" type="button">↩ Desconfirmar</button><button class="button button-tonal button-large" id="sh-rcd2" type="button" title="Confirmada há ${pl(rcdDias(x0),'dia')}. Conferi hoje: o CD continua sem">⛔ Reconfirmar (${rcdDias(x0)}d)</button></div>`:''}
  <div class="grid grid-cols-${rcdBtn&&!rcdVelho?3:2} grid-gap sh3">${rcdBtn&&!rcdVelho?`<button class="button button-tonal button-large shr${x0.rcd?' on':''}" id="sh-rcd" type="button" aria-label="${x0.rcd?'Desfazer Ruptura CD confirmada':'Confirmar Ruptura CD: o CD está sem o produto'}" title="${x0.rcd?'Desfazer Ruptura CD confirmada':'Confirmar Ruptura CD: o CD está sem o produto'}">${x0.rcd?'↩ Rupt. CD':'⛔ Rupt. CD'}</button>`:''}<button class="button button-tonal button-large" id="sh-dep" type="button">${depMap[r.produto]?ico('undo')+' Depósito':ico('dep')+' Depósito'}</button><button class="button button-tonal button-large" id="sh-done" type="button" title="Marca o produto como feito — vale para a aba Produtos e para o Pedido.">${r._d?ico('undo')+' Feito':ico('ok')+' Feito'}</button></div></div>`;
 document.querySelectorAll('#sheetc [data-ft]').forEach((b,i)=>b.onclick=()=>{const k=b.dataset.ft;
   {const sb=document.querySelector('#sheetc .shb');if(sb&&!sb.style.minHeight)sb.style.minHeight=sb.offsetHeight+'px';document.querySelector('#sheetc .ftabs').style.setProperty('--i',i)}   // v92 (A9): a folha não encolhe ao trocar de aba; o indicador desliza
   document.querySelectorAll('#sheetc [data-ft]').forEach(o=>{const on=o===b;o.classList.toggle('on',on);o.setAttribute('aria-selected',on)});
   document.querySelectorAll('#sheetc .fpane').forEach(p=>{p.hidden=p.id!=='fp-'+k;if(!p.hidden)anima(p,[{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],140)});document.querySelector('#sheetc .shb').scrollTop=0;if(k==='hist')histAba(r)});
 shOn('sheet',true);if(!fichaSheet.opened)fichaSheet.open();pushOv('sheet');$('sh-x').onclick=closeSheet;
 const aba=()=>{const s=document.querySelector('section.on').id.slice(2);if(s==='enc')go('enc');else renderAtual()};   // v73: redesenha sem voltar a lista para o topo
 /* remover pela ficha agora tem "Desfazer" (volta o item inteiro: quantidade, urgência, ruptura no CD) */
 $('sh-ped').onclick=()=>{if(inPed(r.produto)){const tirados=pedido.map((x,i)=>[i,x]).filter(([,x])=>x.p===r.produto);pedido=pedido.filter(x=>x.p!==r.produto);savePed();
     toastUndo('Removido do pedido',()=>{for(const [i,x] of tirados)pedido.splice(Math.min(i,pedido.length),0,x);savePed();aba()})}else{addS(r);toast(addMsg(r))}closeSheet();aba()};
 /* ✓ concluir sem precisar deslizar (o mesmo que deslizar → no Pedido) */
 document.querySelectorAll('#sheetc [data-u]').forEach(b=>b.onclick=()=>{const u=b.dataset.u,novo=!inPed(r.produto)&&u;setUrg(r,u);
   toast(u?`${URG[u].t}${novo?' · adicionado ao pedido':''}`:'Urgência normal');closeSheet();aba()});
 if($('sh-trok'))$('sh-trok').onclick=()=>{delete trReg.saiu[r.produto];trReg.last=String(trReg.last||'').split('~')[0]+'~'+Date.now();trDirty=true;   // v1.1: carimbo novo → chega aos outros aparelhos
  trSalva();if(typeof trEnvia==='function')trEnvia();toast('Conferido — aviso removido');closeSheet();aba()};
 if($('sh-rcd2'))$('sh-rcd2').onclick=()=>{const x=pedItem(r.produto);if(x){x.rcd=today();delete x.rcdR;delete x.rcdA;savePed()}toast('⛔ Ruptura CD reconfirmada hoje');closeSheet();aba()};
 if($('sh-rcd'))$('sh-rcd').onclick=()=>{const x0=pedItem(r.produto),v=!(x0||{}).rcd,novo=v&&!inPed(r.produto),antes=x0?{...x0}:null,res=setRcd(r,v);
   if(res==='saiu'){toastUndo('Ruptura CD desfeita · saiu do pedido (foi o relatório do CD que pôs)',()=>{if(!inPed(r.produto)&&antes){pedido.push(antes);if(typeof RUP!=='undefined'&&RUP&&RUP.saiu)delete RUP.saiu[r.produto];savePed();aba()}})}
   else toast(v?`⛔ Ruptura CD confirmada${novo?' · foi para o pedido':''}`:'Ruptura CD desfeita');closeSheet();aba()};
 $('sh-dep').onclick=()=>{const v=!depMap[r.produto];setDep(r.produto,v);toast(v?'Marcado para o depósito':'Desmarcado do depósito');closeSheet()};
 /* v58: "Marcar feito" e "Concluir no pedido" viraram UM botão — marca feito e, se o item está no pedido, conclui lá também (e desfaz os dois juntos) */
 $('sh-done').onclick=()=>{const marking=!r._d;setFeito(r.produto,marking);if(marking)copyEAN(r.automacao||r.produto,'✓ Feito');else toast('↩ Reaberto');closeSheet();aba()}}   // ✓ Marcar feito: fica na aba em que estava (antes ia sempre para Produtos)


/* v70: tocar no fornecedor da ficha (aba Cadastro) → Produtos com todos os itens dele */
$('sheetc').addEventListener('click',e=>{const b=e.target.closest('[data-lote]');if(!b||!fichaR)return;const i=+b.dataset.lote,r=fichaR;
  if(b.dataset.ac==='parte'){const v=prompt('Quantas unidades desse lote chegaram? (confira na nota de entrada)');const n=Math.round(+String(v||'').replace(/\./g,'').replace(',','.'));if(!(n>0))return;const lq=(((trReg.reg[r.produto]||{}).l||[])[i]||{}).q;if(lq&&n>lq&&!confirm(`O lote tem ${f0(lq)} un e você digitou ${f0(n)}. Contar o lote inteiro como chegado?`))return;trAjusta(r.produto,i,Math.min(n,lq||n))}   // v1.2: "1.000" = mil (antes virava 1) e aviso quando passa do lote
  else{if(!confirm('Esse lote chegou todo? O que ainda estiver em trânsito passa a contar da última entrada.'))return;trAjusta(r.produto,i)}
  toast('Lotes do trânsito ajustados');openSheet(r);const t=document.querySelector('#sheetc [data-ft="mov"]');if(t)t.click()});
$('sheetc').addEventListener('click',e=>{const b=e.target.closest('.kv-lnk[data-fg]');if(!b)return;const k=b.dataset.fg;closeSheet();
  setTimeout(()=>{F={chip:'all',cat:'',q:'',sort:F.sort,ent:ENT0};fgEnter(k)},380)});   // espera a ficha fechar (e o voltar do histórico) antes de trocar de tela
