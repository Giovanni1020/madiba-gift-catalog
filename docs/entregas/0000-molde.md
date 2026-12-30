# Molde: plano de entrega (`/entrega`)

<!--
Copie para `NNNN-nome-em-kebab-case.md` com o próximo número livre, apague estes comentários e
preencha o cabeçalho e as seções 1 e 2. A sessão que roda `/entrega` valida o plano antes de começar
(campo faltando = não começa), preenche o `card:` do cabeçalho, reescreve as seções 3 e 4 e, no fim,
transforma as decisões em cards no Trello.

O plano é versionado e entra no PR da entrega, junto com o código: quem revisa o PR vê o que foi
pedido ao lado do que foi feito. Este repositório é PÚBLICO: nada de dado de cliente, credencial ou
regra interna da loja aqui. Isso fica no card.
-->

**Entrega é** um conjunto de até **10 itens** que saem juntos num **PR só**. Cada entrega tem um card
no Trello, com um checklist de itens, e cada item é feito por um subagent (worker) numa cópia
separada do repo (worktree). Itens da mesma **onda** rodam ao mesmo tempo; a onda seguinte começa
depois, já vendo o que a anterior fez. No fim, um revisor em **Opus** revisa a entrega inteira; o que
ele apontar e tiver resposta certa é corrigido na hora, por outros subagents, sem esperar ninguém; o
que for decisão de negócio, de usabilidade, técnica ou ambígua vira um **card de decisão** no Trello.
Essa primeira rodada (revisão e correção) é automática; uma segunda, terceira ou mais só roda se quem
está desenvolvendo pedir. Só depois disso a entrega sobe e abre o PR sozinha: **o portão é o merge**,
que é sempre de uma pessoa, depois de revisar no PR com o preview da Vercel. Se o plano tem um passo
de gente antes do push, `portao: push` no cabeçalho faz a sessão parar antes do push e esperar o
"aprovado".

**Quando vale a pena:** a tarefa se quebra em partes que dá para fazer sem uma esperar a outra
(a função, o componente, o estilo). Tarefa de um item só, ou em que tudo mexe no mesmo arquivo: faça
direto numa sessão normal, sem `/entrega`.

**Montar o plano com o Claude:** dá para pedir a uma sessão que ajude a quebrar a tarefa em itens,
a partir do card. A escolha dos itens, da ordem e do que fica fora é sua.

---

```yaml
entrega: NNNN
titulo: <uma linha>
data: AAAA-MM-DD
branch: feat/<nome>          # nasce da base; feat/, fix/, docs/ ou chore/ (docs/branches-e-deploy.md)
base: main                   # opcional: main (padrão) ou next (na v1.2, os itens que docs/branches-e-deploy.md manda para lá)
card: "<link do Trello>"     # o card da entrega; ou "nenhum: <de onde veio o pedido>", e a /entrega cria o card
paralelo: 5                  # workers ao mesmo tempo; o .claude/settings.json não deixa passar de 5
revisao: opus                # revisão final antes do PR; a 1ª rodada é automática, outras só se o dev pedir (sugerida em entrega complexa ou sensível)
portao: merge                # opcional: merge (padrão; sobe e abre o PR sozinha) ou push (para antes do push, para um passo de gente)
```

## 1. Itens

| # | Item | Tipo | Complexidade | Modelo | Onda | Depende de | Entradas (arquivos e seções) | Saída esperada | Teste que prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | <o que fazer, uma frase> | feat / fix / docs / chore | baixa / média / alta | sonnet | 1 | nada | `src/x.ts` (função `y`); `docs/z.md` § W | `src/novo.ts` + `src/novo.test.ts` | `npm test -- --watchAll=false` |
| 2 | | | | | 1 | nada | | | |
| 3 | | | | | 2 | 1 | | | |

Regras de preenchimento:

- **Modelo pela complexidade:** baixa e média = `sonnet`; alta = `opus`. Também `opus` sempre que o
  item toca uma **área sensível** (abaixo).
- **Onda** = itens que rodam juntos. **Itens da mesma onda não podem tocar o mesmo arquivo.**
- **Depende de** aponta só para item de onda anterior.
- **Entradas** apontam arquivo e função ou seção, nunca "leia a pasta toda". O worker só sabe o que
  estiver aqui.
- **Saída** são os arquivos que mudam ou nascem. O worker devolve um relatório de até 10 linhas.
- **Teste** é um ou mais destes comandos. Item sem comando de teste só se for `docs`.
  - `npx tsc --noEmit` (tipos; não há script de typecheck);
  - `npm test -- --watchAll=false` (**nunca** `npm test` puro, que fica em modo watch e trava o
    worker);
  - `npm run build` (também roda o ESLint; não há script de lint);
  - `npm run e2e` (ponta a ponta; ver [`testes-e2e.md`](../testes-e2e.md)). Workers que rodem ao
    mesmo tempo precisam cada um de um `E2E_PORT` diferente.
  - Na `next`, depois que a base trocar de ferramenta, valem os comandos do `package.json` de lá.
- **Quando a prova é olhar a tela**, escreva também o que olhar e em qual aparelho de
  [`aparelhos-suportados.md`](../aparelhos-suportados.md). O worker não abre navegador: isso vai para
  o "Como testar" do PR, e uma pessoa confere no preview da Vercel.
- **Item que muda dependência** (`package.json`) fica sozinho na onda dele: os outros workers usam o
  `node_modules` da pasta principal.

### Áreas sensíveis

Erro aqui é caro e silencioso. Item que toca uma delas vai em `opus`, e a sessão sugere a 2ª rodada
do revisor no fim.

| Área | Onde mora |
|---|---|
| Preço e promoção | `src/data/products.ts`, `src/context/HojeContext.tsx` |
| Mensagem do pedido e checkout | `src/components/checkoutMessage.ts`, `src/hooks/useCheckoutForm.ts` |
| Consentimento e rastreamento | `src/hooks/useConsent.ts`, `src/lib/analytics/` |
| URL e histórico | `src/hooks/useFilter.ts`, `src/overlayHistory.ts` |

Os caminhos são os da `main`. Na `next` eles podem mudar: o que conta é a área.

## 2. O que fica fora

- <o que foi considerado e ficou para depois, com o motivo>

## 3. Estado

_A orquestradora reescreve ao fechar cada onda. É o que permite retomar se a sessão cair._

- Onda atual: 1. Itens fechados: nenhum. Itens abertos: todos.
- Decisões tomadas no caminho: nenhuma.

## 4. Resultado

_Preenchido no fechamento, e copiado para o corpo do PR._

- Por item: o que foi feito, modelo usado, teste.
- Veredito do revisor e o que foi corrigido por causa dele, por rodada (a 1ª automática, as outras a
  pedido).
- Os cards de decisão que ficaram abertos: só a pergunta e o link.

---

## Decisões (rascunho que vira card)

_Esta seção é só o formato: não preencha aqui. A orquestradora escreve o rascunho no fechamento, em
`.handoffs/entrega-NNNN-decisoes.md` (fora do git), e transforma cada bloco num card **❓ DECISÃO** no
Trello (padrão em [`trello-padrao.md`](../trello-padrao.md), "Card de decisão"). É onde fica tudo o
que **não** foi corrigido sozinho porque é escolha de gente: o que o revisor marcou como decisão, o
que um worker não pôde decidir e o que ficou ambíguo no caminho. A resposta vai no card; se ela muda o
site, vira card novo (ou ADR, se passar no gate de 3 SIM). No PR entram só a pergunta e o link do
card, porque o PR é público. Se o Trello falhar, o rascunho fica em `.handoffs/` e a sessão avisa:
arquivo de decisões nunca é commitado._

Formato do rascunho (cada bloco `D<n>` vira um card):

```
# Decisões da entrega NNNN: <título da entrega>

Plano: docs/entregas/NNNN-nome.md · Card da entrega: <link> · Pendentes: <n>

Enquanto ninguém decidir, vale o que o código da entrega faz hoje (linha "Se ninguém decidir").

### D<n>. <a pergunta, em uma linha, respondível com sim/não ou com uma das opções>
- **Card:** <link, preenchido assim que o card for criado>
- **Tipo:** negócio | usabilidade | técnica | ambíguo · **De onde veio:** revisor | worker do item <n> | orquestradora
- **Hoje:** o que o código da entrega faz agora, em português de loja, com um exemplo.
- **O que muda:** o que passa a acontecer com cada resposta.
- **O que não muda:** o que fica igual, para dar o tamanho da coisa.
- **Por que importa:** o ganho ou o risco.
- **Recomendação:** a escolha da sessão e o motivo, numa frase.
- **O que você faz:** só responder, ou a ação exata.
- **Se ninguém decidir:** o que fica valendo.
```

Sem nada pendente, o rascunho diz "Nenhuma decisão pendente", e o PR também: assim quem lê sabe que
a pergunta foi feita e não esquecida.
