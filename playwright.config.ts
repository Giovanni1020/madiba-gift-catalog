import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { parse } from "dotenv";

// Testes E2E contra o build de produção, com IDs de rastreamento falsos (F8 em
// docs/achados-pre-migracao.md). Rodar: `npm run e2e`.

const IDS_OBRIGATORIOS = ["REACT_APP_FB_PIXEL_ID", "REACT_APP_GADS_SEND_TO"];

// Sem um dos dois no ambiente do build, o Create React App usaria o do `.env.local`, que é
// o real. Por isso a falta de um deles para tudo aqui.
function lerIdsFalsos(): Record<string, string> {
  const ids = parse(fs.readFileSync(path.join(__dirname, ".env.test")));
  const faltando = IDS_OBRIGATORIOS.filter((nome) => !ids[nome]);
  if (faltando.length > 0) {
    throw new Error(`Falta no .env.test: ${faltando.join(", ")}. Os E2E não rodam sem os IDs falsos.`);
  }
  return ids;
}

// Tudo o que depende da base (CRA hoje, Next depois) fica neste objeto.
// O build vai para uma pasta própria: a `build/` nunca recebe IDs falsos.
const PORTA = Number(process.env.E2E_PORT || 4173);
const ENDERECO = `localhost:${PORTA}`;
const SERVIDOR = {
  url: `http://${ENDERECO}`,
  comando: `npm run build && npx serve -s build-e2e -l tcp://${ENDERECO} --no-port-switching --no-clipboard --no-request-logging`,
  env: { BUILD_PATH: "build-e2e", NO_UPDATE_CHECK: "1" },
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: SERVIDOR.url,
    browserName: "chromium",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true },
    },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: SERVIDOR.comando,
    url: SERVIDOR.url,
    // O Playwright aplica este `env` por cima do ambiente do shell: os falsos vencem.
    env: { ...SERVIDOR.env, ...lerIdsFalsos() },
    // Sempre false: aproveitar um servidor já aberto rodaria a suíte com os IDs reais.
    reuseExistingServer: false,
    timeout: 5 * 60_000, // inclui o build
    stdout: "pipe", // o Create React App escreve o erro de build na saída padrão
  },
});
