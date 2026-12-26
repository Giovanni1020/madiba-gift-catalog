import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";

// Consentimento no navegador (ADR-0003 D3; ADR-0008 D3 e D4; achado F9).
// Regra inegociável: nenhum script nem evento de Meta ou Google antes do "Aceitar".

const KEY = "madiba:consent:analytics";
const PIXEL_ID = "000000000000000";
const ADS_ID = "AW-000000000";
const META = "https://connect.facebook.net/en_US/fbevents.js";
const GOOGLE = `https://www.googletagmanager.com/gtag/js?id=${ADS_ID}`;

let desmontar: () => void = () => {};

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  process.env.REACT_APP_FB_PIXEL_ID = PIXEL_ID;
  process.env.REACT_APP_GADS_SEND_TO = `${ADS_ID}/teste`;

  localStorage.clear();
  delete window.fbq;
  delete window._fbq;
  delete window.gtag;
  delete window.dataLayer;

  // As tags entram ANTES do primeiro <script> da página. Sem um script âncora
  // (no site, o do bundle) nada seria inserido, e "nenhum script" passaria à toa.
  document.head.innerHTML = '<script type="text/plain" id="ancora"></script>';
  document.body.innerHTML = '<div id="root"></div>';
});

afterEach(() => {
  desmontar();
  desmontar = () => {};
  jest.restoreAllMocks();
});

/**
 * Monta o banner como numa visita nova. As tags guardam "já carreguei" e os IDs no
 * módulo, por isso tudo é reimportado a cada teste (React junto, para ser um só).
 */
async function visitar() {
  jest.resetModules();
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { default: ConsentBanner } = await import("./ConsentBanner");

  const container = document.getElementById("root") as HTMLElement;
  const observer = new MutationObserver(() => {});
  observer.observe(container, { childList: true, subtree: true });

  const root = createRoot(container);
  act(() => root.render(<ConsentBanner />));
  // Tudo o que passou pelo DOM, inclusive o que já saiu: é assim que se vê o pisca.
  const piscou = observer.takeRecords().length > 0;
  observer.disconnect();
  desmontar = () => act(() => root.unmount());

  const banner = () => container.querySelector(".consent");
  const clicar = (texto: string) => {
    const botao = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === texto
    );
    if (!botao) throw new Error(`Botão "${texto}" não encontrado`);
    act(() => botao.click());
  };
  return { banner, clicar, piscou };
}

/** Endereços dos scripts inseridos no documento, fora a âncora do teste. */
function scripts(): string[] {
  return Array.from(document.querySelectorAll("script:not(#ancora)"))
    .map((s) => (s as HTMLScriptElement).src)
    .sort();
}

function esperarTagsCarregadas() {
  expect(scripts()).toEqual([META, GOOGLE].sort());
  expect(window.fbq?.queue).toEqual([
    ["init", PIXEL_ID],
    ["track", "PageView"],
  ]);
  const comandos = (window.dataLayer ?? []).map((c) =>
    Array.from(c as ArrayLike<unknown>)
  );
  expect(comandos).toEqual([
    ["js", expect.any(Date)],
    ["config", ADS_ID],
  ]);
}

function esperarNenhumaTag() {
  expect(scripts()).toEqual([]);
  expect(window.fbq).toBeUndefined();
  expect(window.gtag).toBeUndefined();
  expect(window.dataLayer).toBeUndefined();
}

test("indeciso: vê o banner e nenhuma tag carrega", async () => {
  const { banner } = await visitar();
  expect(banner()).not.toBeNull();
  esperarNenhumaTag();
});

test("indeciso que aceita: tags carregam, banner some e a escolha é gravada", async () => {
  const { banner, clicar } = await visitar();
  clicar("Aceitar");
  expect(banner()).toBeNull();
  expect(localStorage.getItem(KEY)).toBe("granted");
  esperarTagsCarregadas();
});

test("indeciso que recusa: nenhuma tag, banner some e a escolha é gravada", async () => {
  const { banner, clicar } = await visitar();
  clicar("Recusar");
  expect(banner()).toBeNull();
  expect(localStorage.getItem(KEY)).toBe("denied");
  esperarNenhumaTag();
});

test("granted gravado: o banner não aparece nem pisca, e as tags carregam", async () => {
  localStorage.setItem(KEY, "granted");
  const { banner, piscou } = await visitar();
  expect(banner()).toBeNull();
  expect(piscou).toBe(false);
  esperarTagsCarregadas();
});

test("denied gravado: o banner não aparece nem pisca, e nenhum script entra", async () => {
  localStorage.setItem(KEY, "denied");
  const { banner, piscou } = await visitar();
  expect(banner()).toBeNull();
  expect(piscou).toBe(false);
  esperarNenhumaTag();
});

test("sem localStorage: vê o banner, e a escolha vale para a sessão", async () => {
  const falhar = () => {
    throw new Error("localStorage indisponível");
  };
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(falhar);
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(falhar);

  const { banner, clicar } = await visitar();
  expect(banner()).not.toBeNull();
  esperarNenhumaTag();

  clicar("Aceitar");
  expect(banner()).toBeNull();
  esperarTagsCarregadas();
});
