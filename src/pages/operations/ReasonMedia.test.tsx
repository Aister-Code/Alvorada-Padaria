// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { useState } from "react";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import { ReasonMediaComposer, ReasonMediaList } from "./ReasonMedia";
import { useReasonMedia } from "./useReasonMedia";
import type { ReasonMediaScope } from "./reasonMediaApi";
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    footer,
  }: {
    children: ReactNode;
    footer: ReactNode;
  }) => (
    <div role="dialog">
      {children}
      {footer}
    </div>
  ),
}));
const state = vi.hoisted(() => ({
  mutation: vi.fn(),
  fetch: vi.fn(),
  sequence: 0,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.mutation(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++state.sequence).toString(16).padStart(64, "0"),
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({
    file,
    compact,
  }: {
    file: File;
    compact?: { onRemove: () => void };
  }) => (
    <>
      <p>{compact ? file.name : `Prévia: ${file.name}`}</p>
      {compact && (
        <button aria-label={`Remover ${file.name}`} onClick={compact.onRemove}>
          Remover
        </button>
      )}
    </>
  ),
}));
vi.mock("../chat/api", () => ({
  chatMediaEndpoint: () => "http://padaria.local:5173/__chat_media",
  chatFileKind: (file: File) => {
    if (file.type === "application/pdf") return "document";
    if (!file.size || file.size > 25 * 1024 * 1024)
      throw new Error("Arquivo inválido");
    return file.type.startsWith("audio/")
      ? "audio"
      : file.type.startsWith("video/")
        ? "video"
        : "image";
  },
}));
const scope = {
  credential: "f".repeat(64),
  unit: "matriz",
  mode: "atendimento",
  purpose: "return",
  order: { kind: "presencial", pedidoId: "fake-order" },
} as ReasonMediaScope;
function Example() {
  const media = useReasonMedia(scope),
    [reason, setReason] = useState(""),
    [saved, setSaved] = useState(false);
  return (
    <>
      <OperationalReasonField audioReason value={reason} onChange={setReason}>
        <ReasonMediaComposer
          files={media.drafts}
          onChange={media.changeDrafts}
          onRecordingChange={media.setRecording}
        />
      </OperationalReasonField>
      <button
        disabled={!media.validReason(reason)}
        onClick={async () => {
          try {
            const ids = await media.upload();
            await state.mutation("command", { reason, attachmentIds: ids });
            media.committed();
            setSaved(true);
          } catch {
            setSaved(false);
          }
        }}
      >
        Retornar
      </button>
      <button onClick={media.reset}>Manter</button>
      {saved && <p>Salvo</p>}
    </>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  state.sequence = 0;
  state.mutation.mockImplementation(async (name) =>
    name.endsWith(":prepareUpload") ? { attachmentId: "attachment-one" } : {},
  );
  state.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ attachmentId: "attachment-one" }),
  });
  vi.stubGlobal("fetch", state.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("dark");
});
describe("DEC402/403: texto ou áudio como motivo", () => {
  it.each([false, true])(
    "mantém motivo obrigatório e só envia após confirmar, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(<Example />);
      for (const label of [
        "Tirar foto",
        "Gravar vídeo",
        "Anexar mídia",
        "Gravar áudio",
      ])
        expect(screen.getByRole("button", { name: label })).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
        target: {
          files: [new File(["foto"], "evidencia.png", { type: "image/png" })],
        },
      });
      expect(screen.getByText("evidencia.png")).toBeTruthy();
      expect(state.mutation).not.toHaveBeenCalled();
      expect(state.fetch).not.toHaveBeenCalled();
      expect(
        (screen.getByRole("button", { name: "Retornar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Embalagem danificada" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await screen.findByText("Salvo");
      expect(state.mutation).toHaveBeenCalledWith("command", {
        reason: "Embalagem danificada",
        attachmentIds: ["attachment-one"],
      });
      expect(state.fetch.mock.calls[0][0]).toBe(
        "http://padaria.local:5173/__reason_media",
      );
      expect(
        state.mutation.mock.calls.filter((call) =>
          call[0].endsWith(":cancelUpload"),
        ),
      ).toHaveLength(0);
    },
  );
  it.each([false, true])(
    "áudio substitui texto, remoção bloqueia e falha de upload não registra, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(<Example />);
      const input = screen.getByLabelText("Arquivo do motivo"),
        button = screen.getByRole("button", {
          name: "Retornar",
        }) as HTMLButtonElement;
      expect(
        screen.queryByText(
          "Texto ou áudio obrigatório. Foto e vídeo opcionais.",
        ),
      ).toBeNull();
      const add = () =>
        fireEvent.change(input, {
          target: {
            files: [
              new File(["OggSconteudo"], "motivo.ogg", { type: "audio/ogg" }),
            ],
          },
        });
      expect(button.disabled).toBe(true);
      add();
      expect(button.disabled).toBe(false);
      expect((screen.getByLabelText("Motivo") as HTMLInputElement).value).toBe(
        "",
      );
      expect(state.fetch).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Remover motivo.ogg" }),
      );
      expect(button.disabled).toBe(true);
      add();
      state.fetch.mockRejectedValueOnce(new Error("offline"));
      fireEvent.click(button);
      await waitFor(() => expect(state.fetch).toHaveBeenCalledOnce());
      expect(
        state.mutation.mock.calls.some(([name]) => name === "command"),
      ).toBe(false);
      expect(screen.getByText("motivo.ogg")).toBeTruthy();
      fireEvent.click(button);
      await screen.findByText("Salvo");
      expect(state.mutation).toHaveBeenCalledWith("command", {
        reason: "",
        attachmentIds: ["attachment-one"],
      });
      expect(
        state.mutation.mock.calls.filter(([name]) =>
          name.endsWith(":prepareUpload"),
        ),
      ).toHaveLength(1);
    },
  );
  it("gravação ativa não pode servir de motivo mesmo com áudio anterior", () => {
    function Recording() {
      const media = useReasonMedia(scope);
      return (
        <>
          <button
            onClick={() =>
              media.changeDrafts([
                {
                  key: "audio",
                  file: new File(["OggS"], "motivo.ogg", { type: "audio/ogg" }),
                },
              ])
            }
          >
            Áudio concluído
          </button>
          <button onClick={() => media.setRecording(true)}>
            Iniciar outra gravação
          </button>
          <button disabled={!media.validReason("")}>Confirmar motivo</button>
        </>
      );
    }
    render(<Recording />);
    fireEvent.click(screen.getByRole("button", { name: "Áudio concluído" }));
    expect(
      (
        screen.getByRole("button", {
          name: "Confirmar motivo",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Iniciar outra gravação" }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Confirmar motivo",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("recusa PDF e conserva alternativa de arquivo de áudio no HTTP local", async () => {
    vi.stubGlobal("isSecureContext", false);
    render(<Example />);
    fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
      target: {
        files: [new File(["pdf"], "x.pdf", { type: "application/pdf" })],
      },
    });
    expect(screen.getByRole("alert").textContent).toContain(
      "foto, áudio ou vídeo",
    );
    fireEvent.click(screen.getByRole("button", { name: "Gravar áudio" }));
    expect(
      await screen.findByText(/Para gravar, abra o ERP em HTTPS/),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Escolher arquivo de áudio" }),
    ).toBeTruthy();
    expect(state.fetch).not.toHaveBeenCalled();
  });
  it("Manter descarta rascunhos sem upload ou comando", () => {
    render(<Example />);
    fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
      target: {
        files: [new File(["audio"], "motivo.ogg", { type: "audio/ogg" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(screen.queryByText("motivo.ogg")).toBeNull();
    expect(state.mutation).not.toHaveBeenCalled();
    expect(state.fetch).not.toHaveBeenCalled();
  });
  it("reintenta upload com a mesma reserva e cancela o arquivo removido", async () => {
    state.fetch.mockRejectedValueOnce(new Error("offline"));
    function Retry() {
      const media = useReasonMedia(scope);
      const [error, setError] = useState("");
      return (
        <>
          <ReasonMediaComposer
            files={media.drafts}
            onChange={media.changeDrafts}
            onRecordingChange={media.setRecording}
          />
          <button
            onClick={() =>
              void media.upload().catch(() => setError("Sem conexão"))
            }
          >
            Enviar
          </button>
          {error && <p>{error}</p>}
        </>
      );
    }
    render(<Retry />);
    fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
      target: {
        files: [new File(["video"], "problema.mp4", { type: "video/mp4" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Sem conexão");
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(2));
    expect(
      state.mutation.mock.calls.filter((call) =>
        call[0].endsWith(":prepareUpload"),
      ),
    ).toHaveLength(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Remover problema.mp4" }),
    );
    await waitFor(() =>
      expect(
        state.mutation.mock.calls.filter((call) =>
          call[0].endsWith(":cancelUpload"),
        ),
      ).toHaveLength(1),
    );
  });
});

describe("DEC402: leitura privada do anexo", () => {
  it("DEC686 abre a mídia sob demanda pelo botão e encerra a leitura ao recolher", async () => {
    state.fetch.mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["áudio"], { type: "audio/ogg" }),
      headers: new Headers({ "Content-Disposition": "inline; filename*=UTF-8''motivo.ogg" }),
    });
    render(<ReasonMediaList ids={["attachment-one" as never]} scope={scope} openLabel="Abrir anexo do motivo" />);
    const button = screen.getByRole("button", { name: "Abrir anexo do motivo" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(state.fetch).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(await screen.findByText("Prévia: motivo.ogg")).toBeTruthy();
    const [url, request] = state.fetch.mock.calls[0];
    expect(url).not.toContain(scope.credential);
    expect(JSON.parse(request.body)).toEqual({ scope, attachmentId: "attachment-one" });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Prévia: motivo.ogg")).toBeNull();
    expect(request.signal.aborted).toBe(true);
  });

  it("busca somente ao expandir e envia credencial no corpo, com cancelamento ao desmontar", async () => {
    state.fetch.mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["foto"], { type: "image/png" }),
      headers: new Headers({
        "Content-Disposition": "inline; filename*=UTF-8''evidencia.png",
      }),
    });
    const shown = render(
      <ReasonMediaList ids={["attachment-one" as never]} scope={scope} />,
    );
    expect(state.fetch).not.toHaveBeenCalled();
    const details = screen
      .getByText("Anexos do motivo · 1")
      .closest("details")!;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(await screen.findByText("Prévia: evidencia.png")).toBeTruthy();
    const [url, request] = state.fetch.mock.calls[0];
    expect(url).not.toContain(scope.credential);
    expect(JSON.parse(request.body)).toEqual({
      scope,
      attachmentId: "attachment-one",
    });
    expect(request.credentials).toBe("omit");
    shown.unmount();
    expect(request.signal.aborted).toBe(true);
  });
});
