import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { thermalLayout } from "./thermal-layout.mjs";

const directory = path.dirname(fileURLToPath(import.meta.url));
export function validateBackend(value) {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash)
    throw new Error("invalid_backend");
  if (
    url.protocol !== "https:" &&
    !(
      url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    )
  )
    throw new Error("insecure_backend");
  return url.origin + url.pathname.replace(/\/$/, "");
}
export function createStationApi(config, fetcher = fetch) {
  const base = validateBackend(config.backendUrl);
  if (
    !/^[a-zA-Z0-9_-]{1,128}$/.test(config.stationId) ||
    !/^[a-f0-9]{64}$/.test(config.secret)
  )
    throw new Error("invalid_connection");
  return async (kind, name, args = {}) => {
    const response = await fetcher(`${base}/api/${kind}`, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: name,
        args: { ...args, stationId: config.stationId, secret: config.secret },
        format: "json",
      }),
    });
    if (!response.ok) throw new Error("backend_unavailable");
    const result = await response.json();
    if (result.status !== "success")
      throw new Error(
        result.errorData === "print_station_unauthorized"
          ? "station_unauthorized"
          : result.errorData === "print_conflict"
            ? "job_conflict"
            : "backend_rejected",
      );
    return result.value;
  };
}
export class FileJournal {
  constructor(file) {
    this.file = file;
    this.entries = {};
  }
  async load() {
    try {
      const value = JSON.parse(await fs.readFile(this.file, "utf8"));
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error("invalid_journal");
      this.entries = value;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  values() {
    return Object.values(this.entries);
  }
  async save(record) {
    this.entries[record.attemptId] = record;
    const temporary = this.file + ".tmp";
    await fs.writeFile(temporary, JSON.stringify(this.entries), {
      encoding: "utf8",
      mode: 0o600,
    });
    await fs.rename(temporary, this.file);
  }
}
export class CashierAgent {
  constructor({ api, printer, journal, log = () => {} }) {
    this.api = api;
    this.printer = printer;
    this.journal = journal;
    this.log = log;
    this.running = false;
  }
  async flush() {
    for (const record of this.journal
      .values()
      .filter((value) => !value.acknowledged)) {
      const state = record.state === "dispatching" ? "uncertain" : record.state;
      try {
        await this.api("mutation", "operations/printQueue:acknowledge", {
          jobId: record.jobId,
          attemptId: record.attemptId,
          state,
          ...(state === "sent"
            ? {}
            : { failure: record.failure ?? "confirmation_lost" }),
        });
      } catch (error) {
        if (!["job_conflict", "job_attempt_changed"].includes(error.message))
          throw error;
      }
      await this.journal.save({ ...record, state, acknowledged: true });
    }
  }
  async runOnce() {
    if (this.running) return;
    this.running = true;
    try {
      await this.flush();
      const settings = await this.api(
        "query",
        "operations/printStations:settings",
      );
      const ready = await this.printer.check(settings.printerName);
      await this.api("mutation", "operations/printStations:heartbeat", {
        ready,
      });
      if (!ready) {
        this.log("printer_unavailable");
        return;
      }
      const job = await this.api("mutation", "operations/printQueue:claim");
      if (!job) return;
      if (
        !job.jobId ||
        !job.attemptId ||
        !Number.isInteger(job.copies) ||
        job.copies < 1 ||
        job.copies > 3
      )
        throw new Error("invalid_job");
      if (!Number.isFinite(job.leaseUntil) || job.leaseUntil <= Date.now()) {
        await this.journal.save({
          jobId: job.jobId,
          attemptId: job.attemptId,
          state: "uncertain",
          failure: "confirmation_lost",
          acknowledged: false,
        });
        await this.flush();
        return;
      }
      const existing = this.journal
        .values()
        .find((value) => value.attemptId === job.attemptId);
      if (existing) {
        await this.flush();
        return;
      }
      let layout;
      try {
        layout = thermalLayout(job.document, { reprint: job.reprint });
      } catch {
        await this.journal.save({
          jobId: job.jobId,
          attemptId: job.attemptId,
          state: "failed",
          failure: "print_failed",
          acknowledged: false,
        });
        await this.flush();
        this.log("invalid_document");
        return;
      }
      const record = {
        jobId: job.jobId,
        attemptId: job.attemptId,
        state: "dispatching",
        acknowledged: false,
      };
      // Persist before touching the spooler. A crash here must never cause automatic printing again.
      await this.journal.save(record);
      try {
        await this.printer.print({
          printerName: job.printerName,
          jobName: `Alvorada-${String(job.jobId)
            .replace(/[^a-zA-Z0-9_-]/g, "")
            .slice(0, 80)}`,
          copies: job.copies,
          layout,
        });
        await this.journal.save({ ...record, state: "sent" });
      } catch (error) {
        await this.journal.save({
          ...record,
          state: error.beforePrint === true ? "failed" : "uncertain",
          failure:
            error.code === "printer_unavailable"
              ? "printer_unavailable"
              : "print_failed",
        });
      }
      await this.flush();
      this.log("job_processed");
    } finally {
      this.running = false;
    }
  }
}
function powershell(mode, payload) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-File",
        path.join(directory, "print-windows.ps1"),
        "-Mode",
        mode,
      ],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    let output = "",
      errors = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(
        Object.assign(new Error("worker_timeout"), {
          beforePrint: mode !== "print",
        }),
      );
    }, 45_000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      if (output.length < 32_000) output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      if (errors.length < 256) errors += chunk;
    });
    child.on("error", () => {
      clearTimeout(timer);
      reject(
        Object.assign(new Error("worker_unavailable"), { beforePrint: true }),
      );
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let result;
      try {
        result = JSON.parse(output.trim());
      } catch {
        reject(
          Object.assign(new Error("worker_failed"), {
            beforePrint: mode !== "print",
          }),
        );
        return;
      }
      if (code !== 0 || !result.ok) {
        reject(
          Object.assign(new Error("worker_failed"), {
            code: result.code,
            beforePrint: result.beforePrint === true,
          }),
        );
        return;
      }
      resolve(result);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(payload));
  });
}
export async function runAgent(configFile) {
  if (process.platform !== "win32") throw new Error("windows_required");
  const config = JSON.parse(await fs.readFile(configFile, "utf8"));
  const secret = await powershell("secret", {
    protectedSecret: config.protectedSecret,
  });
  const api = createStationApi({ ...config, secret: secret.secret });
  const journal = new FileJournal(
    path.join(path.dirname(configFile), "journal.json"),
  );
  await journal.load();
  const lockFile = path.join(path.dirname(configFile), "agent.lock");
  let lock;
  try {
    lock = await fs.open(lockFile, "wx");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const previous = Number(await fs.readFile(lockFile, "utf8"));
    try {
      process.kill(previous, 0);
      throw new Error("agent_already_running");
    } catch (reason) {
      if (reason.code !== "ESRCH") throw reason;
    }
    await fs.unlink(lockFile);
    lock = await fs.open(lockFile, "wx");
  }
  await lock.writeFile(String(process.pid));
  let stop = false;
  const finish = () => {
    stop = true;
  };
  process.on("SIGINT", finish);
  process.on("SIGTERM", finish);
  const agent = new CashierAgent({
    api,
    journal,
    printer: {
      check: async (name) =>
        (await powershell("check", { printerName: name })).ready,
      print: (payload) => powershell("print", payload),
    },
    log: (message) =>
      process.stdout.write(`${new Date().toISOString()} ${message}\n`),
  });
  try {
    while (!stop) {
      let wait = 3000;
      try {
        await agent.runOnce();
      } catch (error) {
        if (error.message === "station_unauthorized") throw error;
        process.stderr.write(`${new Date().toISOString()} station_waiting\n`);
        wait = 10_000;
      }
      if (!stop) await new Promise((resolve) => setTimeout(resolve, wait));
    }
  } finally {
    process.off("SIGINT", finish);
    process.off("SIGTERM", finish);
    await lock.close();
    await fs.unlink(lockFile).catch(() => {});
  }
}
if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  const file = process.argv[2];
  if (!file) {
    process.stderr.write(
      "Informe o caminho do arquivo de configuração da estação.\n",
    );
    process.exitCode = 1;
  } else
    await runAgent(path.resolve(file)).catch((error) => {
      process.stderr.write(
        error.message === "station_unauthorized"
          ? "Conexão revogada. Configure a estação novamente.\n"
          : "Não foi possível iniciar a estação. Confira a configuração e o driver.\n",
      );
      process.exitCode = 1;
    });
}
