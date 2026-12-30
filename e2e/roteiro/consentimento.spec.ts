// Fluxo 5: sem o "Aceitar", nenhum script de terceiro carrega (LGPD, ADR-0003 e ADR-0008).
//
// Toda ausência é conferida na rede E no `window`: os scripts são injetados por JavaScript, e
// uma prova sem a outra daria falso verde. E sempre depois de um sinal positivo (o banner
// apareceu ou sumiu, o produto entrou no carrinho), nunca depois de um tempo fixo.

import fs from "node:fs";
import path from "node:path";
import type { BrowserContext, Page } from "@playwright/test";
import { parse } from "dotenv";
// Só pelos tipos de `window.fbq` e `window.gtag`, que estes módulos declaram.
import type {} from "../../src/lib/analytics/googleAds";
import type {} from "../../src/lib/analytics/metaPixel";
import { produtoSimples } from "../apoio/catalogo";
import { carrinho, cartaoDoProduto } from "../apoio/tela";
import { DOMINIOS_BLOQUEADOS, expect, test, type Tentativa } from "../apoio/teste";
import { urls } from "../contrato/urls";

test.use({ cookiesRecusados: false });

const { meta, google } = DOMINIOS_BLOQUEADOS;

// Os IDs que o playwright.config.ts passou ao build. Lidos de lá, e não copiados aqui.
const idsFalsos = parse(fs.readFileSync(path.join(__dirname, "../../.env.test")));
const PIXEL_FALSO = idsFalsos.REACT_APP_FB_PIXEL_ID;
// O Google recebe só a conta, a parte antes da barra: "AW-123/rotulo" vira "AW-123".
const CONTA_FALSA = idsFalsos.REACT_APP_GADS_SEND_TO.split("/")[0];

const banner = (page: Page) =>
  // Com os escondidos, para um diálogo aberto por cima não fazer o banner parecer ausente.
  page.getByRole("dialog", { name: "Aviso de privacidade", includeHidden: true });

/** URL de cada script que a página pedir, de qualquer domínio. Chame antes do `goto`. */
function observarScripts(context: BrowserContext): string[] {
  const scripts: string[] = [];
  context.on("request", (pedido) => {
    if (pedido.resourceType() === "script") scripts.push(pedido.url());
  });
  return scripts;
}

const deFora = (page: Page, scripts: string[]) => {
  const { origin } = new URL(page.url());
  return scripts.filter((url) => new URL(url).origin !== origin);
};

/** Chame só depois de um sinal positivo na tela: esta função não espera nada. */
async function conferirQueNadaCarregou(page: Page, scripts: string[], tentativas: Tentativa[]) {
  expect(tentativas, "nenhum pedido à Meta nem ao Google").toEqual([]);
  expect(scripts, "os scripts do próprio site têm de aparecer na observação").not.toEqual([]);
  expect(deFora(page, scripts), "nenhum script de fora do site").toEqual([]);
  expect(
    await page.evaluate(() => ({ fbq: typeof window.fbq, gtag: typeof window.gtag })),
    "nem o fbq nem o gtag podem existir na página",
  ).toEqual({ fbq: "undefined", gtag: "undefined" });
}

test("enquanto a pessoa não decide, nenhum script de terceiro carrega", async ({
  context,
  page,
  tentativas,
}) => {
  const scripts = observarScripts(context);
  await page.goto(urls.catalogo());

  await expect(banner(page)).toBeVisible();
  await conferirQueNadaCarregou(page, scripts, tentativas);
});

test("recusar não carrega nenhum script de terceiro, nem ao recarregar e comprar", async ({
  context,
  page,
  tentativas,
}) => {
  const produto = produtoSimples();
  const scripts = observarScripts(context);
  await page.goto(urls.catalogo());

  await banner(page).getByRole("button", { name: "Recusar" }).click();
  await expect(banner(page)).toHaveCount(0);
  await conferirQueNadaCarregou(page, scripts, tentativas);

  await page.reload();
  await cartaoDoProduto(page, produto).click();
  await expect(carrinho(page)).toBeVisible();
  await expect(carrinho(page)).toContainText(produto.name);

  // Só aqui, e não logo após recarregar: o site lê a decisão depois do primeiro desenho da
  // tela, e antes disso o banner ainda não teria tido chance de voltar.
  await expect(banner(page)).toHaveCount(0);
  await conferirQueNadaCarregou(page, scripts, tentativas);
});

test("aceitar carrega os scripts da Meta e do Google, com os IDs falsos", async ({
  context,
  page,
  tentativas,
}) => {
  const scripts = observarScripts(context);
  await page.goto(urls.catalogo());

  await banner(page).getByRole("button", { name: "Aceitar" }).click();
  await expect(banner(page)).toHaveCount(0);
  await expect
    .poll(() => tentativas.map((t) => t.dominio))
    .toEqual(expect.arrayContaining([meta, google]));

  // Trava contra um build com os IDs reais da loja (F8 em docs/achados-pre-migracao.md).
  const contasPedidas = tentativas
    .filter((t) => t.dominio === google)
    .map((t) => new URL(t.url).searchParams.get("id"));
  expect(contasPedidas, "a conta do Google tem de ser a falsa").toEqual([CONTA_FALSA]);

  // O script da Meta não leva o ID na URL. Como a rede está cortada, ele nunca esvazia a fila
  // do `fbq`, e o ID fica nela, no comando `init`.
  const pixels = await page.evaluate(() =>
    (window.fbq?.queue as unknown[][] | undefined)
      ?.filter(([comando]) => comando === "init")
      .map(([, id]) => id),
  );
  expect(pixels, "o pixel da Meta tem de ser o falso").toEqual([PIXEL_FALSO]);

  // Contraprova da recusa: a mesma observação que lá fica vazia, aqui enxerga os dois.
  expect(deFora(page, scripts)).toEqual(expect.arrayContaining(tentativas.map((t) => t.url)));
});

test("quem aceitou não vê o banner de novo ao recarregar", async ({ page, tentativas }) => {
  await page.goto(urls.catalogo());
  await banner(page).getByRole("button", { name: "Aceitar" }).click();
  await expect
    .poll(() => tentativas.map((t) => t.dominio))
    .toEqual(expect.arrayContaining([meta, google]));
  const antes = tentativas.length;

  await page.reload();

  // Os scripts pedidos de novo, sem clique, são o sinal de que o site já leu a decisão.
  await expect
    .poll(() => tentativas.slice(antes).map((t) => t.dominio))
    .toEqual(expect.arrayContaining([meta, google]));
  await expect(banner(page)).toHaveCount(0);
});
