// DEC-CATALOGO-398. Local-link name only; no DNS server, tunnel or app changes.
import dgram from "node:dgram";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createHash, randomInt } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { pathToFileURL } from "node:url";

export const hostname = "padaria.local";
const group = "224.0.0.251";
const port = 5353;
const ttl = 120;

function wireName(name) {
  return Buffer.concat([
    ...name
      .split(".")
      .map((label) =>
        Buffer.concat([Buffer.from([label.length]), Buffer.from(label)]),
      ),
    Buffer.from([0]),
  ]);
}

function readName(data, start) {
  const labels = [];
  const seen = new Set();
  let position = start;
  let end;
  for (let steps = 0; steps < 128; steps++) {
    if (position >= data.length || seen.has(position))
      throw new Error("Invalid DNS name");
    seen.add(position);
    const length = data[position];
    if ((length & 0xc0) === 0xc0) {
      if (position + 1 >= data.length) throw new Error("Truncated pointer");
      end ??= position + 2;
      position = ((length & 0x3f) << 8) | data[position + 1];
      continue;
    }
    if (length > 63 || position + 1 + length > data.length)
      throw new Error("Invalid label");
    position++;
    if (!length)
      return { name: labels.join(".").toLowerCase(), end: end ?? position };
    labels.push(data.toString("ascii", position, position + length));
    position += length;
  }
  throw new Error("DNS name too long");
}

export function decodePacket(data) {
  if (data.length < 12 || data.length > 9000)
    throw new Error("Invalid packet size");
  const counts = [4, 6, 8, 10].map((offset) => data.readUInt16BE(offset));
  if (
    counts[0] > 64 ||
    counts.slice(1).reduce((sum, count) => sum + count, 0) > 128
  )
    throw new Error("Too many records");
  let position = 12;
  const questions = [];
  const records = [];
  for (let index = 0; index < counts[0]; index++) {
    const label = readName(data, position);
    position = label.end;
    if (position + 4 > data.length) throw new Error("Truncated question");
    questions.push({
      name: label.name,
      type: data.readUInt16BE(position),
      klass: data.readUInt16BE(position + 2),
    });
    position += 4;
  }
  for (let section = 1; section < 4; section++) {
    for (let index = 0; index < counts[section]; index++) {
      const label = readName(data, position);
      position = label.end;
      if (position + 10 > data.length) throw new Error("Truncated record");
      const type = data.readUInt16BE(position);
      const klass = data.readUInt16BE(position + 2);
      const lifetime = data.readUInt32BE(position + 4);
      const length = data.readUInt16BE(position + 8);
      position += 10;
      if (position + length > data.length) throw new Error("Truncated data");
      records.push({
        name: label.name,
        type,
        klass,
        ttl: lifetime,
        data: data.subarray(position, position + length),
        section,
      });
      position += length;
    }
  }
  return {
    id: data.readUInt16BE(0),
    flags: data.readUInt16BE(2),
    questions,
    records,
  };
}

function questionBytes(question) {
  const fields = Buffer.alloc(4);
  fields.writeUInt16BE(question.type);
  fields.writeUInt16BE(question.klass & 0x7fff, 2);
  return Buffer.concat([wireName(question.name), fields]);
}

function recordBytes(record) {
  const fields = Buffer.alloc(10);
  fields.writeUInt16BE(record.type);
  fields.writeUInt16BE(record.klass, 2);
  fields.writeUInt32BE(record.ttl, 4);
  fields.writeUInt16BE(record.data.length, 8);
  return Buffer.concat([wireName(hostname), fields, record.data]);
}

function encodePacket({
  id = 0,
  flags = 0,
  questions = [],
  answers = [],
  authorities = [],
}) {
  const header = Buffer.alloc(12);
  header.writeUInt16BE(id);
  header.writeUInt16BE(flags, 2);
  header.writeUInt16BE(questions.length, 4);
  header.writeUInt16BE(answers.length, 6);
  header.writeUInt16BE(authorities.length, 8);
  return Buffer.concat([
    header,
    ...questions.map(questionBytes),
    ...answers.map(recordBytes),
    ...authorities.map(recordBytes),
  ]);
}

function addressRecord(address, lifetime = ttl, flush = true) {
  return {
    type: 1,
    klass: flush ? 0x8001 : 1,
    ttl: lifetime,
    data: Buffer.from(address.split(".").map(Number)),
  };
}

function noIpv6Record(lifetime = ttl, flush = true) {
  // RFC 6762 section 6.1: NSEC proves A exists and AAAA does not.
  return {
    type: 47,
    klass: flush ? 0x8001 : 1,
    ttl: lifetime,
    data: Buffer.concat([
      wireName(hostname),
      Buffer.from([0, 6, 0x40, 0, 0, 0, 0, 1]),
    ]),
  };
}

export function responseFor(query, address, sourcePort) {
  if (query.flags & 0xf800) return null; // Ignore responses/nonstandard opcodes.
  const matching = query.questions.filter(
    (question) =>
      question.name === hostname &&
      [1, 255].includes(question.klass & 0x7fff) &&
      [1, 28, 255].includes(question.type),
  );
  if (!matching.length) return null;
  const legacy = sourcePort !== port;
  const unicast =
    legacy || matching.some((question) => question.klass & 0x8000);
  const lifetime = legacy ? 10 : ttl;
  const wantsA = matching.some((question) => question.type !== 28);
  const answers = [
    wantsA
      ? addressRecord(address, lifetime, !legacy)
      : noIpv6Record(lifetime, !legacy),
  ];
  if (
    !unicast &&
    query.records.some(
      (record) =>
        record.section === 1 &&
        record.name === hostname &&
        record.type === answers[0].type &&
        record.ttl >= ttl / 2 &&
        record.data.equals(answers[0].data),
    )
  )
    return null;
  return {
    unicast,
    packet: encodePacket({
      id: legacy ? query.id : 0,
      flags: 0x8400,
      questions: legacy ? query.questions : [],
      answers,
    }),
  };
}

export function privateAddress(address) {
  if (!net.isIPv4(address)) return false;
  const [a, b] = address.split(".").map(Number);
  return (
    a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
  );
}

function integer(address) {
  return address
    .split(".")
    .reduce((value, octet) => (value << 8) | Number(octet), 0);
}

export function sameSubnet(address, entry) {
  return (
    net.isIPv4(address) &&
    (integer(address) & integer(entry.netmask)) ===
      (integer(entry.address) & integer(entry.netmask))
  );
}

export function interfaceChanges(previous, next) {
  const key = (entry) => `${entry.address}/${entry.netmask}`;
  return {
    removed: previous.filter(
      (entry) => !next.some((candidate) => key(candidate) === key(entry)),
    ),
    added: next.filter(
      (entry) => !previous.some((candidate) => key(candidate) === key(entry)),
    ),
  };
}

function interfaces() {
  const candidates = Object.values(os.networkInterfaces())
    .flat()
    .filter(
      (entry) =>
        entry &&
        !entry.internal &&
        entry.family === "IPv4" &&
        privateAddress(entry.address),
    );
  // One advertised address per subnet also covers Wi-Fi + cable on the same LAN.
  const subnets = new Set();
  return candidates.filter((entry) => {
    const subnet = `${integer(entry.address) & integer(entry.netmask)}/${entry.netmask}`;
    if (subnets.has(subnet)) return false;
    subnets.add(subnet);
    return true;
  });
}

export function nameConflict(packet, address) {
  return packet.records.some(
    (record) =>
      record.name === hostname &&
      (record.klass & 0x7fff) === 1 &&
      record.ttl > 0 &&
      (packet.flags & 0x8000 || record.section === 2) &&
      ((record.type === 1 &&
        record.data.length === 4 &&
        !record.data.equals(addressRecord(address).data)) ||
        record.type === 28),
  );
}

export async function run(stateDir) {
  mkdirSync(stateDir, { recursive: true });
  const stateFile = path.join(stateDir, "status.json");
  const stopFile = path.join(stateDir, "stop");
  const logFile = path.join(stateDir, "local-name.log");
  const log = (event, details = {}) => {
    if (existsSync(logFile) && statSync(logFile).size > 1024 * 1024)
      renameSync(logFile, `${logFile}.previous`);
    appendFileSync(
      logFile,
      `${JSON.stringify({ time: new Date().toISOString(), event, ...details })}\n`,
    );
  };
  const hash = createHash("sha256")
    .update(stateDir.toLowerCase())
    .digest("hex")
    .slice(0, 20);
  const singleton = net.createServer((connection) => connection.end());
  try {
    await new Promise((resolve, reject) => {
      singleton.once("error", reject);
      singleton.listen(`\\\\.\\pipe\\alvorada-padaria-${hash}`, resolve);
    });
  } catch (error) {
    if (error.code === "EADDRINUSE") return; // Existing instance owns this user's name.
    throw error;
  }
  if (existsSync(stopFile)) unlinkSync(stopFile);
  const socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
  let entries = [];
  let closing = false;
  const timers = new Set();
  const clients = new Set();
  const started = new Date().toISOString();
  let tick;
  let refresh;
  let stopCheck;
  const publishStatus = () => {
    writeFileSync(
      `${stateFile}.tmp`,
      JSON.stringify(
        {
          pid: process.pid,
          script: path.resolve(process.argv[1]),
          node: process.execPath,
          hostname,
          url: `http://${hostname}:5173`,
          started,
          addresses: entries.map(({ address, ready }) => ({ address, ready })),
          externalCommunication: false,
        },
        null,
        2,
      ),
    );
    renameSync(`${stateFile}.tmp`, stateFile);
  };
  const later = (callback, delay) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!closing) callback();
    }, delay);
    timers.add(timer);
  };
  const send = (packet, entry, destination = group, destinationPort = port) => {
    if (closing || !entries.includes(entry)) return;
    try {
      socket.setMulticastInterface(entry.address);
      socket.send(packet, destinationPort, destination, (error) => {
        if (error && !closing)
          log("send-error", { code: error.code, address: entry.address });
      });
    } catch (error) {
      log("send-error", { code: error.code, address: entry.address });
    }
  };
  const announce = (entry, lifetime = ttl) =>
    send(
      encodePacket({
        flags: 0x8400,
        answers: [
          addressRecord(entry.address, lifetime),
          noIpv6Record(lifetime),
        ],
      }),
      entry,
    );
  const shutdown = (code = 0, reason = "stopped") => {
    if (closing) return;
    for (const entry of entries.filter((candidate) => candidate.ready))
      announce(entry, 0);
    closing = true;
    clearInterval(tick);
    clearInterval(refresh);
    clearInterval(stopCheck);
    for (const timer of timers) clearTimeout(timer);
    log(reason);
    setTimeout(() => {
      try {
        socket.close();
      } catch {
        /* Binding may have failed before opening. */
      }
      singleton.close();
      if (existsSync(stateFile)) unlinkSync(stateFile);
      if (existsSync(stopFile)) unlinkSync(stopFile);
      process.exitCode = code;
    }, 150);
  };
  socket.on("error", (error) => {
    log("socket-error", { code: error.code });
    shutdown(1, "socket-failure");
  });
  socket.on("message", (data, remote) => {
    const entry = entries.find((candidate) =>
      sameSubnet(remote.address, candidate),
    );
    if (!entry || closing) return;
    let packet;
    try {
      packet = decodePacket(data);
    } catch {
      return;
    }
    if (nameConflict(packet, entry.address)) {
      log("name-conflict", { from: remote.address });
      shutdown(2, "name-unavailable");
      return;
    }
    if (!entry.ready) return;
    const response = responseFor(packet, entry.address, remote.port);
    if (!response) return;
    if (!clients.has(remote.address)) {
      clients.add(remote.address);
      log("query", { from: remote.address });
    }
    if (response.unicast)
      send(response.packet, entry, remote.address, remote.port);
    else later(() => send(response.packet, entry), randomInt(20, 121));
  });
  await new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.bind(port, "0.0.0.0", resolve);
  });
  socket.setMulticastTTL(255);
  socket.setMulticastLoopback(true);
  const reconcile = () => {
    const changes = interfaceChanges(entries, interfaces());
    for (const removed of changes.removed) {
      if (removed.ready) announce(removed, 0);
      try {
        socket.dropMembership(group, removed.address);
      } catch {
        /* The adapter may already be gone. */
      }
      entries = entries.filter((entry) => entry !== removed);
    }
    for (const candidate of changes.added) {
      try {
        socket.addMembership(group, candidate.address);
      } catch (error) {
        log("interface-unavailable", {
          address: candidate.address,
          code: error.code,
        });
        continue;
      }
      const entry = { ...candidate, ready: false };
      entries.push(entry);
      const probe = encodePacket({
        questions: [{ name: hostname, type: 255, klass: 0x8001 }],
        authorities: [addressRecord(entry.address, ttl, false)],
      });
      const delay = randomInt(0, 251);
      for (let attempt = 0; attempt < 3; attempt++)
        later(() => send(probe, entry), delay + attempt * 250);
      later(() => {
        if (!entries.includes(entry)) return;
        entry.ready = true;
        announce(entry);
        later(() => announce(entry), 1000);
        log("ready", { hostname, address: entry.address });
        publishStatus();
      }, delay + 750);
    }
    publishStatus();
  };
  reconcile();
  tick = setInterval(reconcile, 5000);
  refresh = setInterval(() => {
    for (const entry of entries.filter((candidate) => candidate.ready))
      announce(entry);
  }, 60000);
  stopCheck = setInterval(() => {
    if (
      existsSync(stopFile) &&
      readFileSync(stopFile, "utf8").trim() === String(process.pid)
    )
      shutdown();
  }, 500);
  process.on("SIGINT", () => shutdown());
  process.on("SIGTERM", () => shutdown());
  log("started", { pid: process.pid, hostname, externalCommunication: false });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const stateDir = process.argv[2];
  if (!stateDir || !path.isAbsolute(stateDir))
    throw new Error("Expected an absolute per-user state directory");
  run(stateDir).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
