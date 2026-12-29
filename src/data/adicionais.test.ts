import { test, expect } from "@jest/globals";
import { readdirSync } from "fs";
import { join } from "path";
import {
  BALAO_EXEMPLO,
  BALOES,
  PLAQUINHA_EXEMPLO,
  PLAQUINHAS,
  buscarAdicionais,
} from "./adicionais";

// Ler a pasta (em vez de testar arquivo por arquivo) diferencia maiúscula de
// minúscula também no Windows, como o servidor de produção faz.
const arquivos = readdirSync(join(__dirname, "../../public/images")).map(
  (arquivo) => `/images/${arquivo}`,
);

const nomes = (itens: readonly { nome: string }[]) => itens.map((i) => i.nome);
const buscar = (termo: string) => nomes(buscarAdicionais(termo, PLAQUINHAS));

// As listas comparadas com [] fazem a falha mostrar o item culpado.
const repetidos = (todos: string[]) =>
  todos.filter((nome, i) => todos.indexOf(nome) !== i);

test("nenhum nome se repete em cada lista", () => {
  expect(repetidos(nomes(PLAQUINHAS))).toEqual([]);
  expect(repetidos(nomes(BALOES))).toEqual([]);
});

test("toda imagem das listas existe em public/", () => {
  const imagens = [...PLAQUINHAS, ...BALOES].map((i) => i.imagem);
  expect(imagens.filter((imagem) => !arquivos.includes(imagem))).toEqual([]);
});

test("toda foto plaquinha-* de public/images está na lista", () => {
  const usadas = PLAQUINHAS.map((p) => p.imagem);
  const fotos = arquivos.filter((a) => a.startsWith("/images/plaquinha-"));
  expect(fotos.length).toBeGreaterThan(0);
  expect(fotos.filter((foto) => !usadas.includes(foto))).toEqual([]);
});

test("os exemplos saem das listas", () => {
  expect(PLAQUINHA_EXEMPLO.nome).toBe("Formatura Morena");
  expect(BALAO_EXEMPLO.nome).toBe("Com Carinho");
});

test("a busca ignora acento, no termo e no nome", () => {
  expect(buscar("gratidao")).toEqual(["Gratidão"]);
  expect(buscar("gratidão")).toEqual(["Gratidão"]);
  expect(buscar("súcesso")).toEqual(["Sucesso"]);
});

test("a busca ignora maiúscula", () => {
  expect(buscar("BAILARINA")).toEqual(["Bailarina Loira", "Bailarina Morena"]);
});

test("a busca exige todas as palavras, em qualquer ordem", () => {
  expect(buscar("mae especial")).toEqual(["Mãe Você é Especial"]);
  expect(buscar("especial mae")).toEqual(["Mãe Você é Especial"]);
  expect(buscar("amo mae")).toEqual(["Te Amo Mãe", "Mãe Te Amo"]);
});

test("a busca aceita a palavra pela metade", () => {
  expect(buscar("  quer   cas ")).toEqual(["Quer Casar Comigo?"]);
});

test.each(["", "   "])("termo vazio (%j) devolve tudo, na ordem da lista", (termo) => {
  expect(buscar(termo)).toEqual(nomes(PLAQUINHAS));
});

test("sem resultado devolve lista vazia", () => {
  expect(buscar("natal")).toEqual([]);
  expect(buscar("mae natal")).toEqual([]);
});

test("a busca serve também para os balões", () => {
  expect(nomes(buscarAdicionais("parabens rosa", BALOES))).toEqual(["Parabéns (Rosa)"]);
});
