/* Planograma Mobile — ⏱ CRONÔMETRO DA ABERTURA (v89). Só MEDE: não muda cálculos, nuvem nem dados.
   As marcas são anotadas durante a abertura (dgM em estado.js, telas.js, arquivos.js e nuvem.js).
   Aqui: fecha o relatório da abertura, guarda as últimas 5 no aparelho e, em Dados › Aplicativo,
   mostra uma linha de resumo e o botão que COPIA o diagnóstico completo (com causas e comentários) para colar na conversa. */
const LSDG='planograma_diag';
const dgS=ms=>(ms/1000).toFixed(2).replace('.',',');               // 1234 ms → "1,23"
const dgMB=b=>b>=1048576?(b/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(b/1024))+' KB';
const dgEt=n=>{const e=DG.et.find(x=>x[0].startsWith(n));return e?e[1]:null};
const DG_NOMES={current:'Planograma (records + trânsito)',estoque:'Cobertura (estoque/MDV)',encarte:'Panfleto (planilha)',carimbo:'carimbos',transitmeta:'data do trânsito',
  preco_p:'Preços (PRODUTO.TXT)',preco_c:'Preços do Clube'};
const dgNome=id=>DG_NOMES[id]||(/^oferta-d/.test(id)?'Oferta do dia ('+id.slice(-1)+')':/^panfleto-d/.test(id)?'Lâmina ('+id.slice(-1)+')':id);

/* Fecha (ou atualiza) o relatório desta abertura — pode ser chamado mais de uma vez: sempre regrava o mesmo registro */
let dgId=0;
function dgFecha(){try{
  const n=performance.getEntriesByType('navigation')[0]||{},fcp=(performance.getEntriesByType('paint').find(p=>p.name==='first-contentful-paint')||{}).startTime||null;
  const res=performance.getEntriesByType('resource').filter(r=>/\.(js|css)(\?|$)/.test(r.name)&&r.startTime<20000)
    .map(r=>({u:r.name.split('/').slice(-2).join('/').split('?')[0],ini:r.startTime,fim:r.responseEnd,kb:Math.round((r.decodedBodySize||0)/1024),rede:r.transferSize>0}));
  const pronto=dgEt('TELAS PRONTAS');
  const rel={at:Date.now(),ver:typeof APP_VER!=='undefined'?APP_VER:'?',pronto,fcp,
    nav:{sw:n.workerStart||0,ini:n.fetchStart||0,resp:n.responseStart||0,html:n.responseEnd||0,inter:n.domInteractive||0,dcl:n.domContentLoadedEventEnd||0,load:n.loadEventEnd||0,tipo:n.type||''},
    head:window.DG0||null,f7a:window.DGF7a||null,f7b:window.DGF7b||null,et:DG.et.slice(),idb:{...DG.idb},lt:DG.lt.slice(),ev:DG.ev.slice(),res,
    disp:{nucleos:navigator.hardwareConcurrency||0,mem:navigator.deviceMemory||0,ua:navigator.userAgent,app:matchMedia('(display-mode: standalone)').matches,sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller)},
    qtd:{plano:typeof planoRecs!=='undefined'?planoRecs.length:0,cob:typeof estoqueMap!=='undefined'?Object.keys(estoqueMap).length:0,tr:typeof transitMap!=='undefined'?Object.keys(transitMap).length:0}};
  if(!dgId)dgId=rel.at;rel.id=dgId;
  let L=[];try{L=JSON.parse(localStorage.getItem(LSDG)||'[]')||[]}catch{}
  L=L.filter(x=>x&&x.id!==dgId);L.unshift(rel);L=L.slice(0,5);
  try{localStorage.setItem(LSDG,JSON.stringify(L))}catch{try{localStorage.setItem(LSDG,JSON.stringify([rel]))}catch{}}
  dgResumo()}catch(e){console.warn('diag',e)}}

const dgLista=()=>{try{return JSON.parse(localStorage.getItem(LSDG)||'[]')||[]}catch{return []}};
function dgResumo(){const el=$('dg-res');if(!el)return;const r=dgLista()[0];
  if(!r){el.textContent='⏱ Abertura: medindo… (fica pronto uns 10 s depois de abrir)';return}
  const tr=r.lt.filter(x=>x.d>=200).length,esp=r.ev.reduce((m,e)=>Math.max(m,e.esp+e.d),0);
  /* v92 (painéis V15): sinal bom (até 3 s) · lento (3 a 6 s) · ruim (acima de 6 s), com forma + cor + palavra; na ordem em que acontece (1º desenho → telas prontas) */
  const L=dgLista().filter(x=>x.pronto),mm=L.length>1?L.reduce((a,x)=>a+x.pronto,0)/L.length:0,sg=!r.pronto?'':r.pronto<=3000?['ok','boa']:r.pronto<=6000?['aten','lenta']:['rup','ruim'];
  el.innerHTML=`⏱ Última abertura: ${r.fcp?`1º desenho em ${dgS(r.fcp)} s · `:''}telas prontas em <b>${r.pronto?dgS(r.pronto)+' s':'—'}</b>${sg?` <span class="dg-s dg-${sg[0]}">${GLH(sg[0])}${sg[1]}</span>`:''}`+(mm?` · média das ${L.length} últimas ${dgS(mm)} s`:'')+(tr?` · ${tr} travada${tr>1?'s':''} longa${tr>1?'s':''}`:'')+(esp>=300?` · um toque esperou ${dgS(esp)} s`:'')}

/* Tamanho aproximado de cada registro do banco (medido NA HORA de copiar, sem pesar a abertura) */
async function dgTamanhos(){const out=[];if(!idb)return out;
  const ids=await new Promise(r=>{try{const q=idb.transaction(IDB_STORE,'readonly').objectStore(IDB_STORE).getAllKeys();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>r([])}catch{r([])}});
  for(const id of ids){try{const a=performance.now(),v=await idbGet(id),ler=performance.now()-a;let bin=0;
      const txt=JSON.stringify(v,(k,x)=>{if(x instanceof ArrayBuffer){bin+=x.byteLength;return 0}if(ArrayBuffer.isView(x)){bin+=x.byteLength;return 0}return x})||'';
      out.push({id,b:txt.length+bin,ler});await ceder()}catch{}}
  return out.sort((a,b)=>b.b-a.b)}

/* Monta o texto copiável: linha do tempo, etapas, banco, travamentos, toques, CAUSAS e comentários */
async function dgTexto(){const L=dgLista(),r=L[0];if(!r)return 'Ainda não há medição — feche e abra o app, espere uns 10 s e tente de novo.';
  const tam=await dgTamanhos(),T=[],P=s=>T.push(s),dt=new Date(r.at);
  const ua=r.disp.ua,and=(/Android [\d.]+/.exec(ua)||[''])[0],chr=(/Chrome\/(\d+)/.exec(ua)||['',''])[1],mod=(/;\s*([^;)]+)\sBuild/.exec(ua)||['',''])[1];
  P(`⏱ DIAGNÓSTICO DA ABERTURA — Planograma ${r.ver}`);
  P(`${dt.toLocaleString('pt-BR')} · ${and||'?'} · Chrome ${chr||'?'}${mod?' · '+mod:''} · ${r.disp.nucleos||'?'} núcleos · ${r.disp.mem?r.disp.mem+' GB':'memória ?'} · ${r.disp.app?'app instalado':'navegador'} · service worker ${r.disp.sw?'ativo':'NÃO ativo'} · abertura: ${r.nav.tipo||'?'}`);
  P(`Dados: ${f0(r.qtd.plano)} itens no planograma · ${f0(r.qtd.cob)} na cobertura · ${f0(r.qtd.tr)} no trânsito`);
  P('');P(`RESUMO: 1º desenho ${r.fcp?dgS(r.fcp)+' s':'?'} · telas prontas ${r.pronto?dgS(r.pronto)+' s':'?'} (tempos contados desde o Chrome começar a abrir a página)`);

  /* etapas grandes */
  const nv=r.nav,est=dgEt0(r,'estado.js'),dom=dgEt0(r,'todos os scripts'),bo=dgEt0(r,'abertura (boot)'),cur=dgEt0(r,'registro current'),pl=dgEt0(r,'Planograma pronto'),
    c1=dgEt0(r,'cálculo das situações começou'),c2=dgEt0(r,'cálculo das situações terminou'),pr=r.pronto,p1=dgEt0(r,'preços: começou'),p2=dgEt0(r,'preços: restaurados'),
    f7i=dgEt0(r,'Framework7 criando'),f7f=dgEt0(r,'Framework7 iniciado');
  const E=[];const add=(nome,a,b,dica)=>{if(a!=null&&b!=null&&b>=a)E.push({nome,ms:b-a,dica})};
  add('Chrome → pedir a página (service worker acordando)',0,nv.resp||nv.html,'');
  add('Receber o index.html',nv.resp,nv.html,'');
  add('Ler o CSS e o HTML até o Framework7',nv.html,r.f7a,'');
  add('Ler e rodar o framework7.min.js (~270 KB)',r.f7a,r.f7b,'');
  add('Rodar leitura.js, estado.js e base.js',r.f7b,f7i,'');
  add('Criar e iniciar o Framework7 (telas.js)',f7i,f7f,'');
  add('Rodar o resto dos scripts (telas → diag)',f7f,dom,'');
  add('Esperar o banco do aparelho (registros da abertura)',bo,pl,'');
  add('Calcular as situações (fatiado)',c1,c2,'');
  add('Desenhar a tela atual',c2,pr,'');
  add('Restaurar preços (depois das telas prontas)',p1,p2,'');
  P('');P('ETAPAS (duração):');E.forEach(e=>P(`  ${dgS(e.ms).padStart(6)} s  ${e.nome}`));

  P('');P('LINHA DO TEMPO (s):');
  const linhas=[[nv.sw,'service worker acordou'],[nv.html,'index.html recebido'],[r.head,'<head> começou a ser lido'],[r.f7a,'vai ler o Framework7'],[r.f7b,'Framework7 lido'],[r.fcp,'1º desenho na tela'],[nv.dcl,'DOMContentLoaded'],[nv.load,'load (página completa)'],...r.et.map(x=>[x[1],x[0]])]
    .filter(x=>x[0]).sort((a,b)=>a[0]-b[0]);
  linhas.forEach(([t,n])=>P(`  ${dgS(t).padStart(6)}  ${n}`));

  P('');P('BANCO DO APARELHO (registros pedidos na abertura: quando chegaram · tamanho medido agora):');
  const tm=Object.fromEntries(tam.map(x=>[x.id,x]));
  Object.entries(r.idb).filter(([,v])=>v.tem).sort((a,b)=>a[1].b-b[1].b).forEach(([id,v])=>P(`  ${dgS(v.b).padStart(6)} s  ${dgNome(id)}${tm[id]?' · '+dgMB(tm[id].b):''}`));
  const fora=tam.filter(x=>!(x.id in r.idb)&&x.b>100*1024);
  if(fora.length)P('  outros registros grandes (lidos depois da abertura): '+fora.map(x=>`${dgNome(x.id)} ${dgMB(x.b)}`).join(' · '));
  P(`  total no banco: ${dgMB(tam.reduce((s,x)=>s+x.b,0))} em ${tam.length} registros`);

  const lt=r.lt.slice().sort((a,b)=>b.d-a.d);
  P('');P(`TRAVAMENTOS (tela sem responder ≥ 80 ms): ${r.lt.length} · somam ${dgS(r.lt.reduce((s,x)=>s+x.d,0))} s · maiores:`);
  lt.slice(0,8).forEach(x=>P(`  ${dgS(x.d).padStart(6)} s às ${dgS(x.s)} s${x.sc&&x.sc.length?' · '+x.sc.map(s=>`${s.u||'?'}${s.f?' '+s.f+'()':''}${s.i?' ['+s.i+']':''} ${dgS(s.d)} s${s.fd>50?' (layout forçado '+dgS(s.fd)+' s)':''}`).join(' + '):''}`));
  if(!r.lt.length)P('  nenhum registrado (o aparelho pode não informar)');

  P('');P('TOQUES QUE DEMORARAM A RESPONDER:');
  if(r.ev.length)r.ev.slice(0,8).forEach(e=>P(`  às ${dgS(e.s)} s · ${e.n}${e.a?' em "'+e.a+'"':''} · esperou ${dgS(e.esp)} s para começar, ${dgS(e.d)} s até a tela responder`));
  else P('  nenhum (ou você não tocou durante a abertura)');

  P('');P('ARQUIVOS DO APP (de onde vieram):');
  r.res.forEach(x=>P(`  ${x.u.padEnd(30)} ${String(x.kb).padStart(4)} KB · ${x.rede?'REDE':'cache'} · pronto às ${dgS(x.fim)} s`));

  /* ── causas automáticas: as etapas mais longas e os sinais conhecidos ── */
  const C=[];
  const pior=E.slice().sort((a,b)=>b.ms-a.ms);
  pior.slice(0,3).filter(e=>e.ms>=400).forEach(e=>C.push(`${e.nome}: ${dgS(e.ms)} s`));
  const grandes=tam.filter(x=>x.b>=1.5*1048576);
  if(grandes.length)C.push(`registros grandes no banco (${grandes.map(x=>dgNome(x.id)+' '+dgMB(x.b)).join(', ')}) — o celular monta cada um de uma vez, sem fatiar, e a tela trava enquanto isso`);
  const ltIdb=r.lt.filter(x=>(x.sc||[]).some(s=>/IDB|onsuccess|idb/i.test(s.i+s.f)));
  if(ltIdb.length)C.push(`${ltIdb.length} travada(s) vindas da leitura do banco (IDBRequest), somando ${dgS(ltIdb.reduce((s,x)=>s+x.d,0))} s`);
  const ltL=r.lt.filter(x=>(x.sc||[]).some(s=>s.fd>50));
  if(ltL.length)C.push(`${ltL.length} travada(s) por “layout forçado” (o código mede a tela no meio de uma mudança)`);
  if(r.ev.some(e=>e.esp>=500))C.push(`toque esperou até ${dgS(Math.max(...r.ev.map(e=>e.esp)))} s para ser atendido — algo ocupou o celular nesse momento (ver travamentos no mesmo horário)`);
  if(r.res.some(x=>x.rede))C.push('algum arquivo do app veio da REDE em vez do cache (service worker não pegou)');
  if(!r.disp.sw)C.push('service worker não estava controlando a página — sem cache, tudo vem da internet');
  if((nv.resp||0)>800)C.push(`o Chrome levou ${dgS(nv.resp)} s só para pedir a página (service worker acordando ou aparelho ocupado)`);
  if(r.fcp&&r.fcp>2000)C.push(`1º desenho só em ${dgS(r.fcp)} s — até lá o Android mostra a tela branca com o ícone`);
  if(r.disp.nucleos&&r.disp.nucleos<=4||r.disp.mem&&r.disp.mem<=3)C.push('aparelho com poucos núcleos/memória: tudo que é pesado fica mais lento');
  P('');P('PRINCIPAIS CAUSAS (automático, para conferir):');(C.length?C:['nenhuma etapa passou de 0,4 s']).forEach((c,i)=>P(`  ${i+1}. ${c}`));

  P('');P('COMENTÁRIOS:');
  P('  • O tempo do Android abrindo o Chrome ANTES da página não aparece aqui: se a tela branca com o ícone durou mais que o “1º desenho”, a diferença é o Chrome iniciando.');
  P('  • Os tamanhos do banco foram medidos agora, ao copiar (aproximados, em texto).');
  P('  • “Telas prontas” = a faixa “abrindo” saiu. Preços e a nuvem vêm depois, em segundo plano.');
  if(L.length>1)P('  • Últimas aberturas (telas prontas): '+L.map(x=>(x.pronto?dgS(x.pronto)+' s':'?')+' ('+new Date(x.at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+')').join(' · '));
  return T.join('\n')}
const dgEt0=(r,n)=>{const e=r.et.find(x=>x[0].startsWith(n));return e?e[1]:null};

$('b-diag').onclick=async()=>{const b=$('b-diag'),t0=b.textContent;b.disabled=true;b.textContent='⏱ Montando o diagnóstico…';
  try{const txt=await dgTexto();
    try{await navigator.clipboard.writeText(txt)}
    catch{const t=document.createElement('textarea');t.value=txt;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();document.execCommand('copy');document.body.removeChild(t)}
    toast('Diagnóstico copiado — cole na conversa com o Claude')}
  catch(e){toast('Não consegui montar o diagnóstico: '+(e&&e.message||e))}
  finally{b.disabled=false;b.textContent=t0}};
dgResumo();
