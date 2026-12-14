import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, unlink, rmdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  CashierAgent,
  FileJournal,
  createStationApi,
  validateBackend,
} from "./cashier-agent.mjs";
const doc = {
  kind: "test",
  number: "TEST",
  issuedAt: 1,
  company: null,
  orderNumber: "TESTE",
  customer: "Fictício",
  modality: "Teste",
  attendant: null,
  issuedBy: { name: "Teste" },
  items: [
    {
      key: "test",
      name: "Pão",
      quantity: 1,
      saleUnit: "unidade",
      subtotalCents: 100,
      details: [],
    },
  ],
  subtotalCents: 100,
  discountCents: 0,
  deliveryCents: 0,
  totalCents: 100,
  receivedCents: 0,
  refundedCents: 0,
  balanceCents: 100,
  paymentIssue: false,
  payments: [],
  selectedPaymentKeys: [],
  paperWidthMm: 80,
  printableWidthMm: 72,
};
const job = () => ({
  jobId: "job123",
  attemptId: "job123:1:time",
  leaseUntil: Date.now() + 60000,
  document: structuredClone(doc),
  copies: 1,
  reprint: false,
  printerName: "Elgin i9",
});
function fixture(options = {}) {
  const records = new Map();
  for (const value of options.records ?? [])
    records.set(value.attemptId, value);
  const calls = [],
    printed = [];
  const jobs = options.jobs ?? [job()];
  let ackFailures = options.ackFailures ?? 0;
  const journal = {
    values: () => [...records.values()],
    save: async (record) => {
      records.set(record.attemptId, structuredClone(record));
    },
  };
  const api = async (kind, name, args) => {
    calls.push({ kind, name, args });
    if (name.endsWith(":settings")) return { printerName: "Elgin i9" };
    if (name.endsWith(":claim")) return jobs.shift() ?? null;
    if (name.endsWith(":acknowledge") && ackFailures-- > 0)
      throw new Error("network_lost");
    return {};
  };
  const printer = {
    check: async () => options.ready ?? true,
    print: async (payload) => {
      printed.push(payload);
      if (options.print) await options.print(payload);
    },
  };
  return {
    agent: new CashierAgent({ api, printer, journal }),
    records,
    calls,
    printed,
  };
}
test("prazo expirado é comunicado como incerto sem enviar ao driver", async () => {
  const late = job();
  late.leaseUntil = Date.now() - 1;
  const f = fixture({ jobs: [late] });
  await f.agent.runOnce();
  assert.equal(f.printed.length, 0);
  assert.equal([...f.records.values()][0].state, "uncertain");
});
test("backend HTTPS pode usar o prefixo do proxy aprovado", () => {
  assert.equal(
    validateBackend("https://padaria.local:5173/__convex/"),
    "https://padaria.local:5173/__convex",
  );
});
test("envia uma vez ao driver e confirma apenas envio ao spooler", async () => {
  const f = fixture();
  await f.agent.runOnce();
  assert.equal(f.printed.length, 1);
  assert.equal(
    f.calls.find((call) => call.name.endsWith(":acknowledge")).args.state,
    "sent",
  );
});
test("repetição da mesma tentativa não imprime papel de novo", async () => {
  const first = job();
  const f = fixture({ jobs: [first, first] });
  await f.agent.runOnce();
  await f.agent.runOnce();
  assert.equal(f.printed.length, 1);
});
test("perda da confirmação após envio recupera o diário sem reimprimir", async () => {
  const f = fixture({ ackFailures: 1 });
  await assert.rejects(() => f.agent.runOnce(), /network_lost/);
  assert.equal(f.printed.length, 1);
  await f.agent.runOnce();
  assert.equal(f.printed.length, 1);
  assert.equal([...f.records.values()][0].acknowledged, true);
});
test("reinício durante envio marca resultado incerto e exige decisão do operador", async () => {
  const pending = {
    jobId: "job123",
    attemptId: "job123:1:time",
    state: "dispatching",
    acknowledged: false,
  };
  const f = fixture({ records: [pending], jobs: [] });
  await f.agent.runOnce();
  assert.equal(f.printed.length, 0);
  assert.equal(
    f.calls.find((call) => call.name.endsWith(":acknowledge")).args.state,
    "uncertain",
  );
});
test("impressora indisponível conserva o trabalho na fila do ERP", async () => {
  const f = fixture({ ready: false });
  await f.agent.runOnce();
  assert.equal(f.printed.length, 0);
  assert.ok(!f.calls.some((call) => call.name.endsWith(":claim")));
});
test("erro anterior à impressão é falha; erro após iniciar é incerto", async () => {
  const before = fixture({
    print: async () => {
      throw Object.assign(new Error("offline"), {
        beforePrint: true,
        code: "printer_unavailable",
      });
    },
  });
  await before.agent.runOnce();
  assert.equal([...before.records.values()][0].state, "failed");
  const during = fixture({
    print: async () => {
      throw new Error("spooler_disconnected");
    },
  });
  await during.agent.runOnce();
  assert.equal([...during.records.values()][0].state, "uncertain");
});
test("execuções concorrentes no mesmo agente não reivindicam dois trabalhos", async () => {
  let finish;
  const blocked = new Promise((resolve) => {
    finish = resolve;
  });
  const f = fixture({ print: () => blocked });
  const first = f.agent.runOnce();
  while (!f.printed.length)
    await new Promise((resolve) => setImmediate(resolve));
  await f.agent.runOnce();
  finish();
  await first;
  assert.equal(
    f.calls.filter((call) => call.name.endsWith(":claim")).length,
    1,
  );
});
test("layout inválido é rejeitado antes de tocar no driver", async () => {
  const bad = job();
  bad.document.balanceCents = 7;
  const f = fixture({ jobs: [bad] });
  await f.agent.runOnce();
  assert.equal(f.printed.length, 0);
  assert.equal([...f.records.values()][0].state, "failed");
});
test("HTTP usa chave restrita à estação, sem chave administrativa nem servidor local", async () => {
  const requests = [];
  const api = createStationApi(
    {
      backendUrl: "https://example.convex.cloud",
      stationId: "station123",
      secret: "a".repeat(64),
    },
    async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        json: async () => ({ status: "success", value: { ready: true } }),
      };
    },
  );
  await api("mutation", "operations/printQueue:claim");
  const body = JSON.parse(requests[0].options.body);
  assert.equal(requests[0].url, "https://example.convex.cloud/api/mutation");
  assert.equal(body.args.stationId, "station123");
  assert.equal(body.args.secret, "a".repeat(64));
  assert.equal(body.format, "json");
  assert.equal(requests[0].options.redirect, "error");
  assert.equal(requests[0].options.headers.Authorization, undefined);
});
test("recusa backend inseguro e credenciais em URL, preservando localhost de teste", () => {
  assert.throws(
    () => validateBackend("http://192.168.1.2:3210"),
    /insecure_backend/,
  );
  assert.throws(
    () => validateBackend("https://usuario:senha@example.com"),
    /invalid_backend/,
  );
  assert.equal(
    validateBackend("http://127.0.0.1:3210"),
    "http://127.0.0.1:3210",
  );
});
test("erro de revogação é reconhecido sem expor chave ou corpo remoto", async () => {
  const api = createStationApi(
    {
      backendUrl: "https://example.convex.cloud",
      stationId: "station123",
      secret: "b".repeat(64),
    },
    async () => ({
      ok: true,
      json: async () => ({
        status: "error",
        errorData: "print_station_unauthorized",
        errorMessage: "PRIVATE_SECRET",
      }),
    }),
  );
  await assert.rejects(
    () => api("mutation", "operations/printQueue:claim"),
    (error) =>
      error.message === "station_unauthorized" &&
      !error.message.includes("PRIVATE_SECRET"),
  );
});
test("diário sobrevive à reinicialização sem armazenar dados do cliente ou chave", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "alvorada-print-524-"));
  const file = path.join(folder, "journal.json");
  try {
    const first = new FileJournal(file);
    await first.load();
    await first.save({
      jobId: "job123",
      attemptId: "attempt",
      state: "sent",
      acknowledged: false,
    });
    const next = new FileJournal(file);
    await next.load();
    assert.equal(next.values()[0].state, "sent");
    const text = await readFile(file, "utf8");
    assert.ok(!text.includes("secret") && !text.includes("customer"));
  } finally {
    await unlink(file).catch(() => {});
    await unlink(file + ".tmp").catch(() => {});
    await rmdir(folder);
  }
});
