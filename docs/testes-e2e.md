# Testes de ponta a ponta (Playwright)

Os roteiros abrem o site num Chromium, no tamanho de celular (`mobile`) e de computador
(`desktop`), contra o **build de produção**. A configuração é o
[`playwright.config.ts`](../playwright.config.ts).

## Como rodar

Uma vez por máquina, baixe o navegador:

```bash
npx playwright install chromium
```

Depois:

```bash
npm run e2e                                  # a suíte inteira
npm run e2e:ui                               # com a interface do Playwright
npm run e2e -- e2e/roteiro/pedido.spec.ts    # um roteiro só
```

O próprio Playwright gera o build (em `build-e2e/`, sem tocar em `build/`) e sobe o servidor. Não
é preciso rodar nada antes.

## As camadas

| Onde | O que é |
|---|---|
| [`e2e/roteiro/`](../e2e/roteiro/) | Os fluxos do cliente. Nenhum escreve URL na mão. |
| [`e2e/contrato/urls.ts`](../e2e/contrato/urls.ts) | O único lugar que conhece caminho e query, nas duas bases (`cra` e `next`). |
| Testes com a tag `@expira-na-migracao` | Asserções que só valem na base CRA: a migração ([ADR-0009](adr/0009-migracao-nextjs.md)) muda o esperado. |

A pasta [`e2e/apoio/`](../e2e/apoio/) não é uma camada de teste: é o que os roteiros compartilham.
Todos importam o `test` de `apoio/teste.ts`, que para a data, recusa os cookies, bloqueia a rede
do Pixel, do Google e do WhatsApp e reprova erro no console. `apoio/catalogo.ts` escolhe os
produtos a partir do catálogo de verdade, e `apoio/tela.ts` junta os passos de tela repetidos.

## Variáveis

| Variável | Para quê | Padrão |
|---|---|---|
| `E2E_PORT` | Porta do servidor de teste. Duas execuções ao mesmo tempo precisam de portas diferentes **e** de pastas diferentes (uma worktree para cada): o build apaga e refaz `build-e2e/`. | `4173` |
| `E2E_BASE` | Base em teste, `cra` ou `next`: escolhe o dicionário de URL. | `cra` |

```bash
E2E_PORT=4174 npm run e2e                    # Git Bash
$env:E2E_PORT = "4174"; npm run e2e          # PowerShell
```

## Nunca use o `.env.local`

Ele tem os **IDs reais** do Pixel e do Google Ads, e um teste com eles mandaria evento para as
contas da loja. O config usa os IDs falsos do [`.env.test`](../.env.test), aplicados **por cima**
do ambiente, e **nunca reaproveita** um servidor já aberto. Não mude nenhuma das duas coisas.

## O que a suíte não cobre

- O "voltar" no Safari do iPhone e o zoom sobre o diálogo ficam no QA de aparelho (card #70).
- Arquivo que falta em `public/`: o `serve -s` responde o `index.html` no lugar, então uma foto
  que não existe **não reprova**.

## No GitHub

O workflow [`e2e.yml`](../.github/workflows/e2e.yml) roda a suíte em todo PR para `main` e `next`.
Ele **não é obrigatório** para o merge. Quando falha, o relatório fica na página da execução
(aba Actions), no artefato `playwright-report`, por 7 dias. Baixe, descompacte e abra com
`npx playwright show-report <pasta>`. Na sua máquina, `npx playwright show-report` abre o da
última execução.
