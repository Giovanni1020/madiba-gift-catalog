import { buqueComAdicionais, TODOS } from "../apoio/catalogo";
import { cartaoDoProduto } from "../apoio/tela";
import { expect, test } from "../apoio/teste";
import { esperarUrl, urls } from "../contrato/urls";

test("o catálogo carrega e mostra os produtos", async ({ page }) => {
  await page.goto(urls.catalogo());

  await expect(page.getByTestId("product-card")).toHaveCount(TODOS.length);
  await expect(cartaoDoProduto(page, buqueComAdicionais())).toBeVisible();
  await esperarUrl(page, urls.catalogo());

  // A recusa gravada antes de abrir vale: sem ela, o banner cobriria os botões dos roteiros.
  await expect(page.getByRole("dialog", { name: "Aviso de privacidade" })).toBeHidden();
});
