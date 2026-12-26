/** @jest-environment node */
import { renderToString } from "react-dom/server";
import { test, expect } from "@jest/globals";
import { HojeProvider, useHoje } from "./HojeContext";

// HTML do servidor (SSG): o relógio ali é o do dia da build, então não há data.
function Sonda() {
  return <p>{JSON.stringify(useHoje())}</p>;
}

test("no HTML do servidor a data é null", () => {
  const html = renderToString(
    <HojeProvider>
      <Sonda />
    </HojeProvider>,
  );
  expect(html).toBe("<p>null</p>");
});

test("useHoje fora do provider lança erro", () => {
  expect(() => renderToString(<Sonda />)).toThrow("<HojeProvider>");
});
