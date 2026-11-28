// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import {
  CourierRoutePreview,
  DeliveryRouteControl,
} from "./DeliveryRouteControl";

const route = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("convex/react", () => ({ useQuery: () => route.data }));

it("abre navegação para o endereço cadastrado, incluindo a cidade quando conhecida", () => {
  const address = {
    logradouro: "Rua Eça de Queiroz",
    numero: "5296",
    bairro: "Centro",
    cidade: "Ji-Paraná",
    uf: "RO",
    referencia: "Portão lateral",
  };
  const view = render(<DeliveryRouteControl address={address} />);
  const href = new URL(
    screen.getByRole("link", { name: "Abrir rota" }).getAttribute("href")!,
  );
  expect(href.hostname).toBe("www.google.com");
  expect(href.searchParams.get("destination")).toBe(
    "Rua Eça de Queiroz, 5296, Centro, Ji-Paraná, RO",
  );
  expect(href.searchParams.get("travelmode")).toBe("two-wheeler");
  expect(href.searchParams.get("dir_action")).toBe("navigate");
  view.rerender(<DeliveryRouteControl address={undefined} />);
  expect(screen.queryByRole("link", { name: "Abrir rota" })).toBeNull();
  view.unmount();
});

it("DEC559 abre o destino e o pedido de cada parada e mantém o retorno da saída acessível", () => {
  const first = { kind: "presencial", pedidoId: "first" };
  const second = { kind: "catalog", requestId: "second" };
  const address = { logradouro: "Rua Um", bairro: "Centro" };
  const orderInOuting = {
    id: "first",
    order: first,
    customer: "Cliente Um",
    protocol: "#000001",
    delivered: true,
    eligible: true,
  };
  route.data = {
    stops: [
      {
        id: "first",
        order: first,
        customer: "Cliente Um",
        protocol: "#000001",
        address,
        state: "assigned",
      },
      {
        id: "second",
        order: second,
        customer: "Cliente Dois",
        protocol: "#000002",
        address,
        point: { latitude: -11.1, longitude: -61.2 },
        state: "en_route",
      },
    ],
    outings: [{ id: "group", orders: [orderInOuting] }],
    limited: false,
  };
  const renderOrder = vi.fn(() => <p>Pedido aberto</p>);
  const view = render(
    <CourierRoutePreview
      credential="test"
      unit="matriz"
      renderOrder={renderOrder}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Rota de hoje/ }));
  const stop = screen.getByText("Cliente Dois").closest("li")!;
  const href = within(stop)
    .getByRole("link", { name: "Abrir rota" })
    .getAttribute("href")!;
  expect(new URL(href).searchParams.get("destination")).toBe("-11.1,-61.2");
  fireEvent.click(within(stop).getByRole("button", { name: "Ver pedido" }));
  expect(renderOrder).toHaveBeenLastCalledWith(
    second,
    false,
    expect.any(Function),
  );
  fireEvent.click(screen.getByRole("button", { name: "Voltar para a rota" }));
  fireEvent.click(screen.getByRole("button", { name: "Retorno à loja" }));
  expect(renderOrder).toHaveBeenLastCalledWith(first, true);
  view.unmount();
});
