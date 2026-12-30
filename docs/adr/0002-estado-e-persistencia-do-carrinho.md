# ADR-0002 — Estado e persistência do carrinho

- **Status:** Aceito — 2026-06-01
- **Contexto do projeto:** SPA em Create React App (React 18.2, TS 4.9), sem lib de estado.
  Já existe `src/context/CartContext.tsx`.

## Contexto

O carrinho precisa ser:

- **compartilhado** entre componentes (badge no `Header`, `CartDrawer`, checkout);
- **resistente a reload acidental** no mobile (a jornada sofre interrupções: o cliente sai
  para buscar o endereço, olha outra coisa, etc.).

Os produtos vêm de um `src/data/products.ts` estático (sem backend). O pedido também carrega
dados de cliente e de entrega — parte deles é PII que queremos lembrar entre sessões, mas só
com consentimento.

## Decisão

**Compartilhamento de estado:** Context + `useReducer`, evoluindo o `CartContext.tsx` atual.
Actions previstas: `add`, `remove`, `updateQty`, `clear` (e tratamento de `extras`).

**Persistência do carrinho:** `sessionStorage`.
- Sobrevive a reload acidental; **morre ao fechar a aba** → elimina o problema de carrinho
  velho (item sazonal / preço defasado), que assim **não existe** no v1.
- Hidratar na inicialização; sincronizar a cada mudança; **guardar contra `JSON.parse`
  quebrado/ausente**.

**Persistência dos dados de cliente/entrega:** `localStorage`, **opt-in** via checkbox
"lembrar meus dados". Só grava quando o usuário marca; expõe forma de limpar.

**Modelo do pedido** (consequência dos extras e do toggle retirada/entrega):

```
item    = { produto, qtd, extras[] }
pedido  = { itens: item[], total, cliente: { nome, telefone },
            entrega: { tipo: 'retirada' | 'entrega', endereco? } }
endereco = { cep, rua, numero, bairro }   // sem complemento
```

## Consequências

**Positivas**
- Zero dependência nova; reaproveita o Context existente.
- Carrinho sobrevive a reload acidental sem arrastar dado velho.
- PII opt-in: privacidade respeitada, implementação trivial (um checkbox controla o write).

**Negativas / custos**
- Context re-renderiza todos os consumidores a cada mudança — aceitável nesta escala e
  frequência (carrinho muda pouco). Se virar gargalo, migrar para Zustand depois.
- Fiação manual de persistência (efeito de hidratar/sincronizar) e parsing defensivo.

## Alternativas consideradas

- **Zustand + middleware `persist`:** menos boilerplate (estado + persistência) e re-render
  seletivo. Rejeitada no v1 para evitar dependência e manter o código didático; reavaliar se
  o boilerplate ou a performance incomodarem.
- **Carrinho inteiro em `localStorage`:** rejeitada — reintroduz o problema de carrinho velho
  (item sazonal/preço) por um ganho marginal. `sessionStorage` casa com a necessidade real
  (só reload acidental).

## Adendo — 2026-12-30: persistência implementada

O texto acima permanece como está. A persistência do carrinho em `sessionStorage` e o limite de
linhas entraram na [entrega 0003](../entregas/0003-carrinho-e-testes-e2e.md). As regras puras estão
em [`carrinho.ts`](../../src/context/carrinho.ts), e a leitura e a gravação em
[`CartContext.tsx`](../../src/context/CartContext.tsx).

**Leitura depois da montagem**, no lugar de "hidratar na inicialização": o carrinho começa vazio,
igual ao HTML do servidor, e o salvo entra num efeito
([ADR-0009](0009-migracao-nextjs.md), adendo 2, D).

**Gravação na própria mudança do carrinho**, e nunca ao montar a página, para o vazio inicial não
apagar o que está salvo. Se o armazenamento estiver bloqueado, o carrinho segue só em memória.

**O que é gravado:** id do produto, id da variante, quantidade e adicionais, com um número de
versão. **Nunca nome nem preço:** o preço é sempre o do site atual.

**Na leitura**, texto ausente, quebrado ou de outra versão vira carrinho vazio. Uma linha cai
**inteira**, sem ser remontada pela metade, quando:

- o produto não existe mais ou está esgotado;
- a quantidade não é um inteiro positivo;
- a variante gravada não existe, ou o produto exige uma e não há;
- algum adicional não existe mais no site ou não é mais oferecido por aquele produto (inclui
  chocolate indisponível ou acima do máximo).

**Limite de 10 linhas.** Conta linhas, não unidades: somar quantidade a uma linha que já existe
vale mesmo com o carrinho cheio. Ao tentar a 11ª, nada muda e o site mostra um aviso pedindo para
finalizar o pedido ou remover um item.
