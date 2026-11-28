// @vitest-environment jsdom
import { useEffect, type CSSProperties } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contextualControlClassName } from "@/components/ui/buttonVariants";
import { InlineOrderSection } from "./InlineOrderSection";
import { OrderSummaryCard } from "./OrderSummaryCard";
import { TableQueuePresentation } from "./OrderQueueLayout";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
afterEach(cleanup);
it("DEC442 abre os itens de Servidos com um único chevron e conserva o conteúdo lazy", () => {
  const consulted = vi.fn();
  function Items() {
    useEffect(() => {
      consulted();
    }, []);
    return <p>Bebida registrada</p>;
  }
  render(
    <TableQueuePresentation enabled>
      <OrderSummaryCard
        compact
        operational
        title="Pedido #442"
        protocol="442"
        orderItems={
          <InlineOrderSection title="Pedido">
            <Items />
          </InlineOrderSection>
        }
      />
    </TableQueuePresentation>,
  );
  expect(consulted).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Expandir pedido #442" }));
  expect(consulted).toHaveBeenCalledOnce();
  expect(screen.getByText("Bebida registrada")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pedido #442" })).toBeNull();
});

describe("DEC-349 — metadados visíveis e chevron na linha do título", () => {
  it.each([false, true])(
    "mantém autor/hora fora do corpo lazy e somente o chevron expande: noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const consulted = vi.fn();
      function Details() {
        useEffect(() => {
          consulted();
        }, []);
        return <p>Configuração registrada</p>;
      }
      render(
        <InlineOrderSection
          title="Pedido atualizado"
          chevronOnly
          headerDetails={<p>Responsável registrado · Hora registrada</p>}
        >
          <Details />
        </InlineOrderSection>,
      );
      const title = screen.getByText("Pedido atualizado");
      const button = screen.getByRole("button", { name: "Pedido atualizado" });
      const metadata = screen.getByText(
        "Responsável registrado · Hora registrada",
      );
      const row = button.parentElement!;
      const section = button.closest("section")!;
      expect(row.children[0]).toBe(title.parentElement);
      expect(row.children[1]).toBe(button);
      expect(row.classList.contains("min-h-11")).toBe(true);
      expect(row.classList.contains("items-center")).toBe(true);
      expect(metadata.parentElement?.parentElement).toBe(section);
      expect(section.children[0]).toBe(row);
      expect(section.children[1]).toBe(metadata.parentElement);
      expect(button.contains(metadata)).toBe(false);
      expect(button.classList.contains("size-11")).toBe(true);
      expect(consulted).not.toHaveBeenCalled();
      fireEvent.click(title);
      fireEvent.click(metadata);
      expect(button.getAttribute("aria-expanded")).toBe("false");
      expect(consulted).not.toHaveBeenCalled();
      fireEvent.click(button);
      expect(consulted).toHaveBeenCalledOnce();
      expect(
        section.contains(screen.getByText("Configuração registrada")),
      ).toBe(true);
      expect(metadata.parentElement?.parentElement).toBe(section);
      expect(section.className).toContain("bg-[#fff1e8]");
      expect(section.className).toContain("dark:bg-[var(--surface-expanded)]");
      fireEvent.click(button);
      expect(screen.queryByText("Configuração registrada")).toBeNull();
      expect(
        screen.getByText("Responsável registrado · Hora registrada"),
      ).toBeTruthy();
      document.documentElement.classList.remove("dark");
    },
  );
  it("conteúdo do título conserva a cor aprovada e o nome acessível original", () => {
    render(
      <InlineOrderSection
        title="Autorização pendente"
        titleContent={
          <span className="text-amber-700 dark:text-amber-300">
            Autorização pendente
          </span>
        }
        headerDetails={<p>Solicitante registrado</p>}
        chevronOnly
      >
        <p>Proposta registrada</p>
      </InlineOrderSection>,
    );
    const button = screen.getByRole("button", { name: "Autorização pendente" });
    expect(screen.getByText("Autorização pendente").className).toContain(
      "text-amber-700",
    );
    expect(button.querySelector("button")).toBeNull();
    fireEvent.click(button);
    expect(screen.getByText("Proposta registrada")).toBeTruthy();
  });
});

describe("DEC-333 — partes internas independentes", () => {
  it("DEC-344 atalhos são irmãos independentes do chevron e não abrem a consulta", () => {
    const add = vi.fn(),
      edit = vi.fn(),
      consulted = vi.fn();
    function Private() {
      useEffect(() => {
        consulted();
      }, []);
      return <p>Itens consultados</p>;
    }
    render(
      <InlineOrderSection
        title="Pedido"
        summary="2 itens"
        actions={
          <>
            <button onClick={add}>Adicionar produto</button>
            <button onClick={edit}>Editar pedido</button>
          </>
        }
      >
        <Private />
      </InlineOrderSection>,
    );
    const chevron = screen.getByRole("button", { name: "Pedido 2 itens" });
    expect(chevron.className).toContain("size-11");
    for (const button of screen.getAllByRole("button"))
      expect(button.querySelector("button")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(add).toHaveBeenCalledOnce();
    expect(edit).toHaveBeenCalledOnce();
    expect(consulted).not.toHaveBeenCalled();
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(chevron);
    expect(consulted).toHaveBeenCalledOnce();
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(chevron.querySelector("svg")?.classList.contains("rotate-180")).toBe(
      true,
    );
    expect(chevron.closest("section")!.className).toContain(
      "dark:bg-[var(--surface-expanded)]",
    );
  });
  it("DEC-343 destaca toda a seção aberta nos dois temas e remove o foco ao recolher", () => {
    render(
      <InlineOrderSection title="Entrega">
        <p>Rua registrada</p>
      </InlineOrderSection>,
    );
    const button = screen.getByRole("button", { name: "Entrega" });
    const section = button.closest("section")!;
    expect(section.className).not.toContain("bg-[#fff1e8]");
    fireEvent.click(button);
    expect(section.className).toContain("bg-[#fff1e8]");
    expect(section.className).toContain("dark:bg-[var(--surface-expanded)]");
    expect(section.className).toContain("text-[#26281f]");
    expect(section.className).toContain("dark:text-foreground");
    expect(section.contains(screen.getByText("Rua registrada"))).toBe(true);
    fireEvent.click(button);
    expect(section.getAttribute("data-order-section-open")).toBeNull();
    expect(section.className).not.toContain("bg-[#fff1e8]");
    expect(screen.queryByText("Rua registrada")).toBeNull();
  });
  it("DEC-342 abre só a parte controlada solicitada para revisão e conserva as outras partes", () => {
    const change = vi.fn();
    const view = render(
      <>
        <InlineOrderSection title="Pedido" open={false} onOpenChange={change}>
          <p>Itens consultados</p>
        </InlineOrderSection>
        <InlineOrderSection title="Entrega">
          <p>Endereço consultado</p>
        </InlineOrderSection>
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedido" }));
    expect(change).toHaveBeenCalledWith(true);
    expect(screen.queryByText("Itens consultados")).toBeNull();
    view.rerender(
      <>
        <InlineOrderSection title="Pedido" open onOpenChange={change}>
          <p>Itens consultados</p>
        </InlineOrderSection>
        <InlineOrderSection title="Entrega">
          <p>Endereço consultado</p>
        </InlineOrderSection>
      </>,
    );
    expect(screen.getByText("Itens consultados")).toBeTruthy();
    expect(screen.queryByText("Endereço consultado")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pedido" }));
    expect(change).toHaveBeenLastCalledWith(false);
  });
  it("consulta conteúdos somente após abrir e permite manter mais de uma parte aberta", () => {
    const consulted = vi.fn();
    function Private({ name }: { name: string }) {
      useEffect(() => {
        consulted(name);
      }, [name]);
      return <p>Conteúdo {name}</p>;
    }
    render(
      <>
        <InlineOrderSection title="Pedido" summary="2 itens">
          <Private name="pedido" />
        </InlineOrderSection>
        <InlineOrderSection title="Entrega">
          <Private name="entrega" />
        </InlineOrderSection>
        <InlineOrderSection title="Pagamento">
          <Private name="pagamento" />
        </InlineOrderSection>
      </>,
    );
    expect(consulted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 2 itens" }));
    fireEvent.click(screen.getByRole("button", { name: "Entrega" }));
    expect(consulted.mock.calls.map(([name]) => name)).toEqual([
      "pedido",
      "entrega",
    ]);
    expect(
      screen
        .getByRole("button", { name: "Pedido 2 itens" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "Entrega" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "Pagamento" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "Entrega" })
        .querySelector("svg")
        ?.classList.contains("rotate-180"),
    ).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Pagamento" })
        .querySelector("svg")
        ?.classList.contains("rotate-180"),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Pedido 2 itens" }));
    expect(screen.queryByText("Conteúdo pedido")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Pedido 2 itens" })
        .querySelector("svg")
        ?.classList.contains("rotate-180"),
    ).toBe(false);
    expect(screen.getByText("Conteúdo entrega")).toBeTruthy();
  });
  it("parte crítica defaultOpen já nasce aberta com controle acessível", () => {
    render(
      <InlineOrderSection title="Pagamento" defaultOpen>
        <label>
          Valor recebido
          <input defaultValue="53,00" />
        </label>
      </InlineOrderSection>,
    );
    const button = screen.getByRole("button", { name: "Pagamento" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("textbox").getAttribute("value")).toBe("53,00");
    expect(
      document.getElementById(button.getAttribute("aria-controls")!)?.hidden,
    ).toBe(false);
  });
});

describe("DEC-348 — quantidade íntegra na segunda linha", () => {
  it.each([
    ["P", "0.94"],
    ["M", "1"],
    ["G", "1.18"],
  ])("conserva protocolo, contagem e atalhos na escala %s", (_label, scale) => {
    const add = vi.fn(),
      edit = vi.fn(),
      consulted = vi.fn();
    function Items() {
      useEffect(() => {
        consulted();
      }, []);
      return <p>Composição do pedido</p>;
    }
    render(
      <div style={{ "--catalog-text-scale": scale } as CSSProperties}>
        <OrderSummaryCard
          title="Pedido de Ana"
          operational
          protocol="000123"
          orderItems={
            <InlineOrderSection
              title="Pedido"
              summary="999 itens"
              actions={
                <>
                  <button onClick={add}>Adicionar produto</button>
                  <button onClick={edit}>Editar pedido</button>
                </>
              }
            >
              <Items />
            </InlineOrderSection>
          }
        />
      </div>,
    );
    const title = screen.getByText("Pedido #000123");
    const count = screen.getByText("999 itens");
    const caption = title.parentElement!;
    expect(count.parentElement).toBe(caption);
    expect(caption.children).toHaveLength(2);
    expect(caption.children[0]).toBe(title);
    expect(caption.children[1]).toBe(count);
    expect(title.classList.contains("block")).toBe(true);
    expect(count.classList.contains("block")).toBe(true);
    expect(count.classList.contains("whitespace-nowrap")).toBe(true);
    expect(count.className).not.toContain("ml-2");
    expect(caption.textContent).not.toContain("·");
    expect(caption.className).not.toContain("truncate");
    const toggle = screen.getByRole("button", {
      name: "Pedido #000123 · 999 itens",
    });
    const row = toggle.parentElement!;
    expect(row.children[0]).toBe(caption);
    expect(row.children[1].textContent).toBe("Adicionar produtoEditar pedido");
    expect(row.children[2]).toBe(toggle);
    expect(row.className).toContain(
      "text-[length:var(--catalog-reading-text)]",
    );
    expect(toggle.classList.contains("size-11")).toBe(true);
    expect(consulted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(add).toHaveBeenCalledOnce();
    expect(edit).toHaveBeenCalledOnce();
    expect(consulted).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(consulted).toHaveBeenCalledOnce();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.querySelector("svg")?.classList.contains("rotate-180")).toBe(
      true,
    );
  });

  it("também divide o título direto, sem protocolo, e preserva a leitura acessível", () => {
    render(
      <InlineOrderSection title="Pedido" summary="1 item">
        <p>Produto</p>
      </InlineOrderSection>,
    );
    const title = screen.getByText("Pedido"),
      count = screen.getByText("1 item");
    expect(title.classList.contains("block")).toBe(true);
    expect(count.classList.contains("block")).toBe(true);
    expect(count.classList.contains("whitespace-nowrap")).toBe(true);
    expect(title.parentElement).toBe(count.parentElement);
    const button = screen.getByRole("button", { name: "Pedido 1 item" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(screen.getByText("Produto")).toBeTruthy();
  });

  it("não acrescenta contagem ou linha vazia quando esse fato não foi fornecido", () => {
    render(
      <OrderSummaryCard
        title="Recorte de produção"
        operational
        protocol={73}
        orderItems={
          <InlineOrderSection title="Pedido">
            <p>Itens deste setor</p>
          </InlineOrderSection>
        }
      />,
    );
    const title = screen.getByText("Pedido #73");
    expect(title.parentElement?.children).toHaveLength(1);
    expect(screen.queryByText(/\d+ ite[ms]/)).toBeNull();
    expect(screen.getByRole("button", { name: "Pedido #73" })).toBeTruthy();
  });

  it("mantém resumo inline e conteúdo acessível das demais seções", () => {
    render(
      <InlineOrderSection title="Entrega" summary={<span>Centro</span>}>
        <p>Endereço</p>
      </InlineOrderSection>,
    );
    const title = screen.getByText("Entrega"),
      summary = screen.getByText("Centro").parentElement!;
    expect(title.className).toBe("font-bold");
    expect(summary.classList.contains("block")).toBe(false);
    expect(summary.classList.contains("whitespace-nowrap")).toBe(false);
    expect(summary.classList.contains("ml-2")).toBe(true);
    const button = screen.getByRole("button", { name: "Entrega Centro" });
    expect(button.hasAttribute("aria-label")).toBe(false);
    fireEvent.click(button);
    expect(screen.getByText("Endereço")).toBeTruthy();
  });
});

it.each([false, true])(
  "DEC409: expansão conserva o mesmo fundo tonal nos dois estados, chevronOnly=%s",
  (chevronOnly) => {
    render(
      <InlineOrderSection title="Entregador" chevronOnly={chevronOnly}>
        <p>Detalhes privados</p>
      </InlineOrderSection>,
    );
    const trigger = screen.getByRole("button", { name: "Entregador" });
    const tone = trigger.querySelector("svg")!.parentElement!;
    expect(tone.className).toContain(contextualControlClassName);
    expect(tone.classList.contains("size-11")).toBe(true);
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(tone.className).toContain(contextualControlClassName);
    expect(trigger.querySelector("svg")!.classList.contains("rotate-180")).toBe(
      true,
    );
  },
);

it.each([false, true])(
  "DEC410: nome inteiro permanece no cabeçalho aberto e fechado, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    render(
      <InlineOrderSection
        title="Entregador"
        summary="Ana Maria de Souza"
        keepSummaryTogether
      >
        <p>Problema</p>
      </InlineOrderSection>,
    );
    const name = screen.getByText("Ana Maria de Souza");
    const title = screen.getByText("Entregador");
    expect(name.parentElement).toBe(title.parentElement);
    expect(name.parentElement!.className).toContain("flex-wrap");
    expect(name.className).toContain("max-w-full");
    expect(name.className).not.toContain("truncate");
    const trigger = screen.getByRole("button", {
      name: "Entregador Ana Maria de Souza",
    });
    fireEvent.click(trigger);
    expect(name.isConnected).toBe(true);
    expect(screen.getAllByText("Ana Maria de Souza")).toHaveLength(1);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    document.documentElement.classList.remove("dark");
  },
);
