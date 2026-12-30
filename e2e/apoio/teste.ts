// O `test` que TODOS os roteiros importam, no lugar do de "@playwright/test": é ele que
// segura o relógio, corta a rede dos anúncios e do WhatsApp e reprova erro de console.

import { expect, test as base } from "@playwright/test";

/** O dia em que todos os testes rodam: uma quarta-feira, porque o checkout recusa domingo. */
export const HOJE = "2027-03-10";
const AGORA = new Date(`${HOJE}T10:00:00-03:00`); // 10h em São Paulo

/** Domínios que nenhum teste alcança. A tentativa de acesso é o que se confere. */
export const DOMINIOS_BLOQUEADOS = {
  meta: "connect.facebook.net",
  google: "googletagmanager.com",
  whatsapp: "wa.me",
} as const;
export type DominioBloqueado = (typeof DOMINIOS_BLOQUEADOS)[keyof typeof DOMINIOS_BLOQUEADOS];

export interface Tentativa {
  dominio: DominioBloqueado;
  url: string;
}

// Vale também para subdomínio (www.googletagmanager.com).
function dominioBloqueado(url: string): DominioBloqueado | undefined {
  const host = /^https?:\/\/([^/:?#]+)/i.exec(url)?.[1].toLowerCase() ?? "";
  return Object.values(DOMINIOS_BLOQUEADOS).find((d) => host === d || host.endsWith(`.${d}`));
}

// Cópia da `KEY` de src/hooks/useConsent.ts, que não é exportada. Se ela mudar lá, o banner
// volta a aparecer e o fumaca.spec.ts reprova.
const CHAVE_DO_CONSENTIMENTO = "madiba:consent:analytics";

interface Apoio {
  /**
   * Abre o site com os cookies já recusados, para o banner não cobrir os botões. O fluxo de
   * consentimento desliga com `test.use({ cookiesRecusados: false })`.
   */
  cookiesRecusados: boolean;
  /**
   * Cada pedido feito aos domínios bloqueados, na ordem. O pedido chega aqui depois do
   * clique: espere com `expect.poll(() => tentativas...)`.
   */
  tentativas: Tentativa[];
  /** Cada URL que o site pediu para abrir com `window.open`. Espere com `expect.poll`. */
  janelasPedidas: string[];
  /** Liga as travas. Roda sozinho em todo teste. */
  travas: void;
}

export const test = base.extend<Apoio>({
  cookiesRecusados: [true, { option: true }],

  storageState: async ({ cookiesRecusados, baseURL }, use) => {
    const localStorage = [{ name: CHAVE_DO_CONSENTIMENTO, value: "denied" }];
    await use(
      cookiesRecusados ? { cookies: [], origins: [{ origin: baseURL!, localStorage }] } : undefined,
    );
  },

  tentativas: async ({}, use) => use([]),
  janelasPedidas: async ({}, use) => use([]),

  // Tudo no contexto, e não na página: vale também para uma aba que o site abrir.
  travas: [
    async ({ context, page, tentativas, janelasPedidas }, use) => {
      const erros: string[] = [];
      context.on("weberror", (e) => erros.push(`exceção: ${e.error().stack ?? e.error()}`));
      context.on("console", (msg) => {
        if (msg.type() !== "error") return;
        const { url } = msg.location();
        // Única exceção: o aviso de que um recurso bloqueado por nós não carregou.
        if (msg.text().startsWith("Failed to load resource") && dominioBloqueado(url)) return;
        erros.push(`console: ${msg.text()} (${url})`);
      });

      await context.route(
        (url) => dominioBloqueado(url.href) !== undefined,
        async (route) => {
          const url = route.request().url();
          tentativas.push({ dominio: dominioBloqueado(url)!, url });
          await route.abort();
        },
      );

      await context.exposeFunction("__janelaPedida", (url: string) => {
        janelasPedidas.push(url);
      });
      await context.addInitScript(() => {
        // Devolve null, como o `window.open` de verdade com "noopener", que é o que o site usa.
        window.open = (url) => {
          (window as unknown as { __janelaPedida(url: string): void }).__janelaPedida(String(url));
          return null;
        };
      });

      // Só a data para: os timers do site continuam andando.
      await page.clock.setFixedTime(AGORA);

      await use();

      expect(erros, "a página não pode registrar erro no console nem lançar exceção").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
