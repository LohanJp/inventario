# Planograma Mobile — versão Framework7

Interface nova feita com **Framework7 9.3** (tema automático: visual de iPhone no iOS e Material no Android).
A leitura dos relatórios, os cálculos, a nuvem, o backup e o .csv são **os mesmos** da versão anterior.

## O que mudou e o que não mudou

| Arquivo | Situação |
|---|---|
| `js/leitura.js`, `js/estado.js`, `js/base.js` | **iguais** (leitura dos .txt, cobertura, 999 → "—", situações, sugestão em caixas) |
| `js/nuvem.js`, `js/encarte.js`, `js/oferta.js`, `js/arquivos.js` | **iguais** (Firebase, Encarte, Panfleto, Oferta do dia, backup .json/.csv, leitor de código) |
| `js/telas.js` | **novo**: app Framework7, tema claro/escuro, abas, Resumo, Produtos com lista virtual, filtros e categorias, cartão de produto |
| `js/pedido.js` | **novo visual**: gestos do Framework7 (swipeout) e ficha em folha que sobe de baixo — dados do pedido no mesmo formato |
| `index.html`, `css/app.css` | **novos** |
| `lib/framework7/` | biblioteca salva junto do app (versão enxuta, ~266 KB de JS) — **não usa CDN** |
| `sw.js` | igual, mais a pasta `lib/framework7` no cache · versão `planograma-condor-v20-f7` |

A ordem dos scripts continua importando: **framework7 → leitura → estado → base → telas → encarte → oferta → pedido → arquivos → nuvem**.

## Nomes na tela (out/2026)

Na tela, o antigo **Encarte** agora se chama **Panfleto**, e o antigo **Panfleto** agora se chama **Lâmina**.
No código, na memória do aparelho e na nuvem os nomes internos continuam os mesmos (`enc`, `pf`, `encarte`, `panfleto-d…`, `live/enc`, `live/pf`),
para não perder o que já está salvo e para continuar sincronizando com a versão anterior.

## Gestos

- **Produtos / Panfleto / Lâmina / Oferta:** deslize → **Feito** (ou **Reabrir**) · ← adicionar ao pedido ou **🔎 Depósito**.
- **Pedido:** → **Feito** · ← excluir (com "Desfazer") ou **🔎 Depósito**.
- Arrastar até o fim já executa a ação. No teclado, Tab chega às ações do deslizar (o cartão abre para o lado da ação) e Enter executa.
- A ficha do produto abre **só** no botão **ⓘ** e fecha arrastando para baixo, no ✕ ou no voltar do celular.

## Testes

```
node tests/testar-leitura.js          # leitura dos .txt (sem navegador)
npm install && npx playwright install chromium
npm run test:app                      # app no navegador com os .txt de tests/relatorios/
npm run test:app:nuvem                # o mesmo, abrindo o planograma_nuvem_*.json
```

O teste do app agora também confere a lista virtual, os gestos, a ficha, o tema e o botão voltar.
**Não suba a pasta `tests/` para o servidor.**

## Remontar o Framework7 (só se quiser outra versão)

`build-framework7/` tem a receita: `npm i framework7 esbuild less`, depois
`npx esbuild build-framework7/f7-entry.js --bundle --minify --format=iife --outfile=lib/framework7/framework7.min.js`
e `npx lessc build-framework7/f7.less lib/framework7/framework7.css` (minifique com esbuild).
Os ícones `icon-*.png` deste pacote são provisórios — pode trocar pelos do app atual.

## ⏱ Cronômetro da abertura (v89)

`js/diag.js` + marcas `dgM(...)` em estado/base/telas/arquivos/nuvem. Só **mede** — não muda cálculos, nuvem nem dados.
Em **Dados › Aplicativo** aparece uma linha com o tempo da última abertura e o botão **⏱ Copiar diagnóstico da abertura**,
que copia a linha do tempo, as etapas, o tamanho dos registros do banco, os travamentos (com o script culpado, no Chrome 123+),
os toques que demoraram e as causas prováveis. Guarda as últimas 5 aberturas no aparelho (`localStorage` › `planograma_diag`).

## v90 — abertura enxuta (dez/2026)

- Saíram o **"Para fazer hoje"** do Resumo e os **selos ⭐ 🧾 📋** de anexos nos cartões e na ficha (ideia a retrabalhar). A busca por nome das Lâminas/Ofertas em todos os itens travava a abertura ~5 s.
- Ordem da abertura: cálculo → **Produtos/Pedido prontos** → preços → **Resumo por último** (`homeEspera` em telas.js; classe `resw` no `<html>` mantém os esqueletos dele).
- Panfleto, Lâmina e Oferta só fazem a busca quando a aba **Anexos** é aberta (a sincronização da nuvem marca `encDirty` em vez de desenhar escondido).

## Revisão de interface v91 (dez/2026)

Revisão de textos (itens T e P) e de design (itens D e m), aprovada pelo Lohan. Só HTML, CSS e textos — nada mudou na abertura, nos cálculos, na nuvem nem nos dados salvos; sem animação nova.

- **Recusado:** D8 (tocar em qualquer parte do cartão para abrir a ficha). A ficha continua abrindo **só no ⓘ**.
- **Textos:** um único "Feito" (Feito / Feitos / Reabrir / Limpar feitos); medidas do planograma = "Cadastro (lastro × caixas × itens na caixa)"; Panfleto / Lâmina / Oferta do dia; "venda estimada" no Histórico; plural certo com `pl()` (em `leitura.js`, que carrega antes do `base.js`, há o `plL()` local); datas "dd/mm hh:mm" com `dtCurta()`; status dos relatórios em Dados no formato "✓ dd/mm · N produtos · arquivo" (`cobStatusTxt()` para a Cobertura); erros na 1ª pessoa ("Não consegui ler o arquivo: …"); a coluna exportada do Panfleto escreve **"Ruptura CD"** (antes "Falta no CD").
- **Contraste (D1):** no tema claro, texto pequeno nas cores de situação usa a cor escurecida 22 %; barras, faixas e números grandes continuam com a cor viva.
- **Produtos (D2, D9):** filtros ligados aparecem como chips removíveis no topo fixo; contador e ⤓ Baixar rolam com a lista.
- **Ficha (D3):** rodapé em 2 linhas (Urgente ao lado do Pedido); MDV 0 mostra "sem MDV"; MDV ausente diz "não veio no relatório".
- **Pedido (D4, D18, D19):** contadores numa linha, sem títulos de bloco; vazio aparece uma vez só; contagem dos grupos neutra.
- **Resumo (D5, D6, D7, D11):** um só seletor de sistemática no topo (`hSist`) para anel, cartões e categorias; sem os chips repetidos; barra das categorias empilhada Ruptura + Crítico; cartões com 0 mais apagados.
- **Anexos (D12):** a fileira de dias começa em **hoje** e segue em ordem (hoje → +6). Continua 1 registro por dia da semana; a data esperada de cada dia agora é a próxima ocorrência (`ofDateFor`, 0 a +6 dias).
- **Filtros (D13, D14, D15):** folha em dois grupos, **Situação** (Todos, Ruptura loja, Ruptura CD, Crítico, Atenção, Saudável, Sem giro, Sem MDV, 🔥 Top em risco) e **Lista** (Em trânsito, Alertas, Pendentes, Feitos, 🔎 Depósito); o escolhido usa a cor do tema; "Limpar" some de vez quando não há o que limpar; alvos de toque de 44 px.
- **Navegação (D17):** Produtos com ícone de caixa; a engrenagem fica acesa em Dados.
- **Aviso com Desfazer (D16):** não some enquanto o dedo, o mouse ou o foco estiver nele.
- **Cores (m3, m4):** selo "CD" neutro (o azul é do trânsito); **Depósito = ardósia** (`--dep`) no deslizar, no contorno do cartão e no filtro.
- **Acessibilidade (T30, m6):** ⓘ diz "Abrir ficha: NOME"; ações do deslizar com nome ("Marcar feito", "Adicionar ao pedido", "Marcar para o depósito", "Excluir") e alcançáveis no teclado; engrenagem com dica no mouse.
- **Limpeza:** saíram o seletor de sistemática das Categorias (`catSist`) e os restos do "Para fazer hoje" (`F.todo`, `F.forn`, chip "fornecedor · cobertura baixa").

### Guia de estilo dos textos (use nas próximas mudanças)

1. **Um nome por coisa, em todo o app.** Os nomes fixos estão na regra 11. Antes de criar um rótulo novo, procure se o termo já existe.
2. **Situações são nomes próprios:** sempre com inicial maiúscula e escritas iguais em cartões, chips, filtros, ajuda e toasts (Ruptura loja, Ruptura CD, Crítico, Atenção, Saudável, Sem giro, Sem MDV, Em trânsito, 🔥 Top em risco). "Ruptura loja" só na Sist. 1; na 10 e 20, só "Ruptura".
3. **Abreviar só quando não cabe**, sempre com a mesma forma: **Sist. · Cob. · Est. · Trâns. · Rupt. · Forn. · cód. · emb. · Plano**. A abreviação de palavra leva ponto. Unidade não leva ponto e vai colada ao número: **un, cx, d, %**. MDV, CD e EAN são siglas, sem ponto. A forma longa fica no title/aria-label.
4. **Botão = verbo + objeto** ("Carregar relatórios do dia", "Limpar feitos", "Trocar código"). Em botão de 1/3 de largura, use **ícone + substantivo** ("🔎 Depósito", "⛔ Rupt. CD", "✓ Feito"). Para desfazer, troque o ícone por **↩** e mantenha o substantivo ("↩ Depósito", "↩ Feito").
5. **Um só "feito":** Feito / Feitos / Reabrir / Limpar feitos. Não use Concluir, Concluídos nem Zerar.
6. **Toast = o que aconteceu, até ~40 caracteres, sem repetir o nome do item** ("✓ Feito · EAN copiado", "Removido do pedido"). Se dá para voltar, sempre com [Desfazer].
7. **Erro = o que falhou + o que fazer**, na 1ª pessoa do app ("Não consegui abrir a câmera", "⚠ Faltou enviar: trânsito. Toque em ⬆ Enviar de novo."). Status HTTP só entre parênteses; mensagem técnica vai para o diagnóstico.
8. **Estado vazio = o que falta + o próximo passo + um botão.** Nunca dois estados vazios na mesma tela, nem "0 itens" sem dados.
9. **Plural sempre certo:** use `pl(n,'item','itens')`. Nada de "(s)".
10. **Datas: dd/mm** (sem ano quando é da semana), **hora hh:mm** (sem segundos, sem vírgula). Para tempo decorrido, use "há 3 dias" ou "há 3d". Prazo no futuro: "acaba em 12/12".
11. **Termos fixos:**
    - "**Cadastro**" ou "lastro × caixas × itens na caixa" para os 3 números do planograma. Nunca espaço, nunca capacidade.
    - **Panfleto** (planilha da semana), **Lâmina** (lista colada), **Oferta do dia**. Nunca Encarte.
    - **Venda estimada** sempre que for estimativa.
    - Preço só na ficha, sem destaque.
12. **Maiúscula só no início** de títulos, botões, rótulos e descrições ("Campo do meio = …"). Exceções: nomes próprios e situações. Nada de CAIXA ALTA na interface; o nome do produto vem do relatório e fica como está.
13. **Celular de 360 px é a medida:**
    - placeholder ≤ 24 caracteres;
    - botão de 1/3 ≤ 12 caracteres;
    - opção de select ≤ 22 caracteres;
    - subtítulo de grupo ≤ 2 linhas.
    Se não cabe, encurte o texto antes de cortar com "…".
14. **Sem repetição entre camadas:** se o corpo explica, o cabeçalho não repete (e vice-versa). O mesmo vale para ajuda e quadro de arrastar, título e subtítulo, ou topo e lista.

## Tokens e padrões visuais (v92)

Revisão de consistência entre as telas (aprovada pelo Lohan). Só CSS e 2 linhas de JS (texto do aviso "Feito" no Pedido; vermelho do F7 = `--cr`). Nada mudou na abertura, nos cálculos nem nos dados.
Os tokens ficam no começo de `css/app.css` (`:root` e `.dark`); as regras de cada item estão no bloco **"v92 · CONSISTÊNCIA ENTRE AS TELAS"** no fim do arquivo.
**Use os tokens em vez de números soltos.** Se precisar de um valor novo, crie o token aqui e na tabela.

| Grupo | Token | Valor | Para quê |
|---|---|---|---|
| Raio | `--r1` | 6 px | marcas mínimas (legenda, barra) |
| | `--r2` | 10 px | bloco dentro de cartão (`.st3`, `.ft`), botão pequeno, botão dentro do segmentado, aviso em linha |
| | `--r3` | 14 px | **cartão**, campo, botão, segmentado, aviso em bloco, toast, menu, dias, cartão do F7 |
| | `--r4` | 22 px | folha que sobe |
| | `--pill` | 999 px | chip, selo, contagem, badge |
| Espaço | `--s1`…`--s5` | 4 · 8 · 12 · 16 · 24 | margem das **listas de cartões** (Produtos, Pedido, Anexos) = `--s3` (12); Resumo e Dados (blocos do F7) = 16; entre cartões = 8 |
| Texto | `--t-xs` | 11,5 | rótulo de bloco, selo |
| | `--t-sm` | 12,5 | texto secundário, subtítulo, aviso em linha |
| | `--t-md` | 14 | corpo, botão, chip, título de seção (600) |
| | `--t-lg` | 15 | nome do produto, número no cartão, botão grande |
| | `--t-xl` | 17 | título de folha e de cabeçalho; número em bloco de 3 colunas |
| | `--t-2x` | 19 | número em bloco de 2 colunas (texto grande: contraste 3:1) |
| | `--t-3x` | 22 | número de destaque (Resumo) |
| | — | 30 e 44 | só os números grandes da ficha |
| Peso | — | 400 · 500 · 600 · 700 · 800 | **sem 550, 650, 750, 900**: o navegador arredonda de um jeito em cada celular |
| Altura | `--h-selo` | 18 | selo do cartão |
| | `--h-cont` | 24 | contagem dos grupos |
| | `--h-ico` | 26 | ícone redondo (ⓘ, ?, ✕ em linha), com área de toque de 44 |
| | `--h-chip` | 40 | chip (Filtros, Ordenar, filtro ligado) |
| | `--h-seg` / `--h-campo` / `--h-btn` | 46 / 46 / 48 | segmentado / busca / botão grande |
| Sombra | `--sh-1` | = `--shadow` | cartão (no escuro: sem sombra, borda `--bd`) |
| | `--sh-2` | 0 10 30 .22 | coisa flutuante: toast, menus, sugestões, novidades |
| Cor | `--tr2` | = `--in` | trânsito é **azul em todo lugar**, inclusive na ficha |
| | `--est` | = `--mu` | estoque na barra da ficha (neutro) |
| | `--seg-bg` / `--seg-on` | trilho / escolhido | segmentado |
| | `--on-accent` | #fff · escuro #0b1a33 | texto sobre a cor do tema |
| | `--nav-*`, `--toast-*`, `--scan-fg` | — | menu flutuante, aviso do pé, leitor (antes eram cores fixas) |

**Padrões de componente.**
- **Cores de situação só pintam situação.** Âmbar = Atenção e avisos (não selo do pedido, não preço). Azul `--in` = trânsito. A cor do tema = ação e seleção. Sistemática (CD, Sist. 10, Fornecedor) **não tem cor**: selo neutro. O badge do Pedido usa `--cr`.
- **O Framework7 não decide forma por tema:** raio, altura, fonte do botão, tonal, busca e título de seção estão amarrados aos tokens em `html.ios, html.md` (iOS e Material iguais). Não use `button-round`.
- **Seleção:**
  - **segmentado** (escolha única entre 2 a 4 opções): trilho cinza, escolhido em pílula clara com texto `--tx` 700;
  - **grade** (situação, dias, números): contorno de 2 px na cor do tema com fundo tingido;
  - **abas** (ficha): sublinhado.
- **Título de seção:** 14/600 `--mu`, sem caixa alta, igual em todo lugar. **Grupo** = cartão `.trd`. **Subgrupo** = linha neutra de 44 px, com filete `--bd`.
- **Aviso:**
  - **bloco**: raio 14, padding 12/14, borda fina no tom;
  - **linha**: raio 10, padding 8/10, 12,5 px, sem borda;
  - tons: atenção, erro, info e neutro.
  
  Tracejado só no quadro de escolher arquivo.
- **Esqueleto = geometria do real:** mesma margem, raio, altura e grade. Se o cartão de Produtos mudar de altura (121 px hoje), ajuste `.p.sk`.
- **Ícones** e **estados vazios**: veja "Ícones e movimento (v92)" logo abaixo. Use `--h-ico` e os raios acima.
- Tamanhos de **glifos e ícones** (✕, +, setas, emoji grande dos estados vazios) não entram na escala de texto.
- **Removido (C19):** `--ax-*`, `--e10`, `--e20`, `.ent.ax-*`, `.axe`, `.todo-l`/`.td-*`, `.shu`, `.sk-row`, `.ph-vz`, `.sg.okk`.

## Ícones e movimento (v92)

Revisão gráfica e de movimento aprovada pelo Lohan (G1–G4 e A1–A12). Nada mudou nos cálculos, nos dados nem na ordem da abertura. As regras CSS ficam no bloco **"v92 · ÍCONES E MOVIMENTO"** no fim do `css/app.css`.

**Folha de símbolos.** No começo do `index.html` há um `<svg>` escondido com um `<symbol id="i-…">` por ícone. Use `ico('cart',18)` no JS (função em `base.js`) ou `<svg class="ico" width="18" height="18"><use href="#i-cart"/></svg>` no HTML. O traço é 2,2 na cor do texto (`.ico`).

**Um ícone, um sentido:**

| Símbolo | Quer dizer |
|---|---|
| `i-cart` | Pedido (adicionar, selo "no pedido", faixa do Resumo, "Já no pedido") |
| `i-dep` | Depósito (armazém, cor `--dep`) |
| `i-ok` | Feito |
| `i-undo` | Desfazer ou reabrir |
| `i-trash` | Excluir ou limpar |
| `i-search` | Busca |
| `i-filter` | Filtros |
| `i-folder` | Escolher arquivo |
| `i-doc` | Relatório |
| `i-phone` | Pedir ao fornecedor (Sist. 20) |
| `i-clock` | Aguardando trânsito |
| `i-cloudx` | Nuvem sem resposta |
| `i-chart` | Histórico |

- **Emoji só onde é nome ou cor do sistema:** 🔥 (Top em risco e Urgente), 📋 Panfleto, 🧾 Lâmina e ⭐ Oferta no segmentado. Nunca dentro de botão colorido.
- **Na lista virtual não use `<svg>`.** Os ícones do deslizar, o armazém do cartão (`.depi`) e o carrinho do selo (`.ent.ped::before`) são **máscara CSS**, com 0 nó a mais por cartão.
- **Glifos das situações:** `GLH(k)` gera `<i class="gl gl-k">`, desenhado com o mesmo tamanho ótico em qualquer celular e na cor do texto. As chaves são `rup`, `rcd`/`cd`, `crit`, `aten`, `ok`, `sg`, `nd`, `tr` e `top` (🔥). No cartão da lista use a classe `g-k` no `<small>` (é um `::before`). O `GLY` (texto) continua para exportações, `title` e aria.
- **Estado vazio = `vazio(ícone, título, linha, botão)`:** ícone 32 num disco tingido, título 15/600, 1 linha `--mu` e no máximo 1 botão (regra 8). O tracejado fica só para "escolher arquivo".
- **Lâmina e Oferta:** o nome do item termina em "›" (toque abre o produto). Não use 🔍.

**Movimento.**
- **Regra geral:** só `transform` e `opacity`.
- **Curvas** (tokens no `:root`): `--ease-in` (0.2,0,0,1) para entrar ou mudar na tela, `--ease-out` (0.3,0,1,1) para sair.
- **Durações:** `--dur-1` 140 ms (toque, troca), `--dur-2` 180 ms (retorno de ação), `--dur-3` 220 ms (crescer, entrar). O aviso entra em 200 ms; a barra de abertura leva 350 ms.
- **No JS:** `anima(el, quadros, ms, curva)` (`base.js`) usa o Web Animations, não força layout e **não faz nada com "reduzir movimento"**. A regra global do CSS zera as transições.

| O quê | Como |
|---|---|
| A1 Barra de abertura | `transform: scaleX` (antes `width`, que gerava layout a cada quadro) |
| A2 Esqueletos | um pulso por bloco (`.skw`), não por traço |
| A3 iOS | sem o `backdrop-filter` do F7 na folha e na busca (são opacas; não muda nenhum pixel) |
| A4 Carrinho | o número "pula" (240 ms) só quando **aumenta**, nunca na abertura; o selo entra no cartão |
| A5 Feito | o cartão esmaece em 180 ms |
| A6 Aviso | entra em 200 ms e sai em 140 ms; mensagem trocada = "toque" de 140 ms |
| A7 Troca de aba | opacidade em 140 ms, **menos em Produtos** |
| A8 Grupo do Pedido | ao abrir pelo toque, o conteúdo desce 6 px em 180 ms; fechar é imediato |
| A9 Abas da ficha | a altura trava na 1ª troca (a folha não encolhe); o indicador desliza (`.ftabs::after`, `--i` = aba, `--n` = nº de abas); o painel entra em 140 ms |
| A10 Resumo | ao **trocar** a sistemática, toda barra com `class="cresce"` cresce da esquerda (220 ms) e o `#h-ring` esmaece de volta. Quem mudar o Resumo só marca as barras novas com `cresce` |
| A12 Toque | `scale(.97)` em chips, botões de grade, `<summary>`, barras (ⓘ `.88`) |

**O que NÃO animar.**
- Nada dentro da lista virtual de Produtos (nem entrada de cartões nem stagger), e nada durante a rolagem.
- Nada na abertura.
- Números contando para cima (seria um loop em JS).
- Altura de grupos, folhas e avisos. A exceção medida é o excluir do F7, que fica como está.
- `box-shadow`, `filter`, `blur`, `width` e o traço do anel.
- A pílula do menu de baixo crescendo.
- Esmaecer a aba Produtos (+100 a 150 ms de CPU a 4×).
- Deslocar seções que têm `content-visibility` (gera layout a cada quadro).
- Nada em loop. O único pulso é o dos esqueletos, que some quando os dados chegam.

## Painéis (v92)

Revisão da leitura dos painéis (V1–V16), aprovada pelo Lohan. Não muda cálculo, dado salvo nem ordem da abertura: o Resumo continua o último a ser desenhado e o Histórico só desenha quando a aba abre. As regras CSS ficam no bloco **"v92 · PAINÉIS"** no fim do `css/app.css`.

**O que cada painel responde (em 3 s):**

| Painel | Pergunta | Como |
|---|---|---|
| Resumo · topo | Quanto pede ação agora? | **Alertas** = Ruptura (loja) + Crítico, número grande; o toque abre Produtos › Alertas. Barra fina com a divisão inteira, na ordem dos cartões. Tendência da ruptura dos relatórios guardados, com eixo a partir de 0 e ▲▼ do período |
| Resumo · cartões | Onde está cada situação? | Os 4 de ação primeiro (Ruptura loja, Ruptura CD, Crítico, 🔥). Número na cor do texto; a cor fica no glifo e na barra; 0 sem barra. 🔥 em "% dos alertas" |
| Categorias | Onde estão os alertas e quanto pesam? | Total + "% da categoria" (na mesma sistemática); Ruptura e Crítico com 2 px de folga e contagem com o glifo |
| Ficha · Resumo | Até quando dura? | Régua 0–7–15–30+ d com as faixas de status: ● com o trânsito, ○ só o estoque. Barra do Cadastro: estoque cinza, trânsito azul, marca de 40% na Sist. 1. Preço numa linha cinza |
| Ficha · Movimento | Quando aconteceu cada coisa? | Linha do tempo com distância proporcional às datas |
| Ficha · Histórico | A venda caiu por falta, procura ou preço? Tem padrão? | Venda estimada em barras cinza; média de cada metade (a conta do quadro de cima) desenhada; MDV em cinza; início de mês marcado; ▲ azul = chegou mercadoria; preço em cinza. **30 d · 90 d · 13 m** (13 m = uma barra por semana, carregado só ao tocar). "Padrões da venda estimada": dia da semana e parte do mês (1–7 salário, 25–31 aposentados), só com dias que tinham estoque, com a tabela em "Ver os números" |
| Pedido · topo | Quanto falta? | Contadores (pedir, trânsito, Rupt. CD) + barra fina "N de M itens feitos" |
| Produtos/Anexos | Cobertura do item | A calculada grande na cor da situação; a do relatório é só um número pequeno cinza (o "Rel." aparece no computador e no `title`) |
| Dados · cronômetro | A abertura está boa? | 1º desenho → telas prontas, com sinal **✓ boa** (até 3 s), **◆ lenta** (3 a 6 s), **● ruim** (acima de 6 s) e a média das últimas aberturas |

**Cores e formas.**
- Cada cor de situação vem **sempre junto do seu glifo** (`GLH(k)`): ● Ruptura, ⊘ Ruptura CD, ▲ Crítico, ◆ Atenção, ✓ Saudável, ■ Sem giro, – Sem MDV, ⇢ Em trânsito, 🔥 Top em risco. Os pares que ficam perto em daltonismo (Crítico × Atenção, Ruptura × Crítico, Trânsito × Sem giro) se distinguem pela forma.
- **Azul só para trânsito**: barra da ficha, chegadas no Histórico, "fim c/ trânsito". A venda estimada é **cinza**, nunca azul. Âmbar só para Atenção: o preço é cinza.
- **🔥 = brasa** (`--fire` #6a2300 claro / #a25325 escuro). Separa de Ruptura loja com ΔE 23,9 / 19,7 (visão normal) e ≥ 14 em daltonismo; antes era 5,1 / 4,0. O texto do chip usa `--fire-t`.
- Barras, faixas e números grandes podem ter a cor viva. Texto pequeno fica na tinta (`--tx`/`--mu`), com o glifo colorido ao lado.
- Gráficos: eixo a partir de 0, rótulo só no que importa (média, fim, maior coluna), linhas com 2 px de folga na cor do fundo quando passam por cima de barras. Sem biblioteca: SVG e HTML à mão.
- Barras novas do Resumo levam `class="cresce"` (A10).
