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
