/** @jest-environment node */
import { test, expect } from "@jest/globals";
import { renderToString } from "react-dom/server";

// HTML do servidor (achado F9): lá não existe localStorage, então o banner não pode
// sair no HTML. Se saísse, quem já escolheu o veria piscar na hidratação.

test("o HTML do servidor sai vazio, mesmo com as tags configuradas", async () => {
  // As tags leem o ambiente ao serem importadas: IDs falsos antes do import.
  process.env.REACT_APP_FB_PIXEL_ID = "000000000000000";
  process.env.REACT_APP_GADS_SEND_TO = "AW-000000000/teste";
  const { isPixelConfigured } = await import("../lib/analytics/metaPixel");
  const { isAdsConfigured } = await import("../lib/analytics/googleAds");
  const { default: ConsentBanner } = await import("./ConsentBanner");

  // Sem isto o teste passaria à toa: sem tag configurada o banner nunca aparece.
  expect(isPixelConfigured()).toBe(true);
  expect(isAdsConfigured()).toBe(true);

  expect(renderToString(<ConsentBanner />)).toBe("");
});
