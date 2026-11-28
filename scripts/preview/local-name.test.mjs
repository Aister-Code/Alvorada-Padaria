import test from "node:test";
import assert from "node:assert/strict";
import {
  decodePacket,
  responseFor,
  privateAddress,
  sameSubnet,
  interfaceChanges,
  nameConflict,
} from "./local-name.mjs";

// Independent wire vectors, including Android/RFC 6762 one-shot queries.
const wire = "0770616461726961056c6f63616c00";
const query = (type = "0001", klass = "0001", id = "a127") =>
  Buffer.from(`${id}00000001000000000000${wire}${type}${klass}`, "hex");
const address = "192.168.1.136";

test("legacy mobile lookup preserves transaction/question and caps cache lifetime", () => {
  const result = responseFor(decodePacket(query()), address, 49231);
  assert.equal(result.unicast, true);
  assert.equal(
    result.packet.toString("hex"),
    `a12784000001000100000000${wire}00010001${wire}000100010000000a0004c0a80188`,
  );
});

test("multicast and QU queries use ID zero, unique cache flush and normal lifetime", () => {
  for (const [klass, unicast] of [
    ["0001", false],
    ["8001", true],
  ]) {
    const result = responseFor(
      decodePacket(query("0001", klass)),
      address,
      5353,
    );
    const response = decodePacket(result.packet);
    assert.equal(result.unicast, unicast);
    assert.equal(response.id, 0);
    assert.equal(response.questions.length, 0);
    assert.equal(response.records[0].klass, 0x8001);
    assert.equal(response.records[0].ttl, 120);
  }
});

test("AAAA lookup receives negative NSEC rather than an invented IPv6 address", () => {
  const result = responseFor(decodePacket(query("001c")), address, 5353);
  const response = decodePacket(result.packet);
  assert.equal(response.records[0].type, 47);
  assert.equal(
    response.records[0].data.toString("hex"),
    `${wire}0006400000000001`,
  );
});

test("no forwarding, replies to unrelated names, classes, services or responses", () => {
  const unrelated = decodePacket(query());
  unrelated.questions[0].name = "example.com";
  assert.equal(responseFor(unrelated, address, 5353), null);
  assert.equal(responseFor(decodePacket(query("0021")), address, 5353), null);
  assert.equal(
    responseFor(decodePacket(query("0001", "0003")), address, 5353),
    null,
  );
  assert.equal(
    responseFor({ ...decodePacket(query()), flags: 0x8400 }, address, 5353),
    null,
  );
});

test("known-answer suppression prevents needless multicast without suppressing legacy replies", () => {
  const packet = decodePacket(query());
  packet.records = [
    {
      name: "padaria.local",
      type: 1,
      section: 1,
      ttl: 110,
      data: Buffer.from([192, 168, 1, 136]),
    },
  ];
  assert.equal(responseFor(packet, address, 5353), null);
  assert.ok(responseFor(packet, address, 49000));
  packet.records[0].ttl = 10;
  assert.ok(responseFor(packet, address, 5353));
});

test("compressed/case insensitive names work; truncation and pointer loops are rejected", () => {
  const packet = Buffer.from(
    `000000000002000000000000${wire}00010001c00c001c0001`,
    "hex",
  );
  assert.equal(decodePacket(packet).questions[1].name, "padaria.local");
  const uppercase = query();
  uppercase[13] = 0x50;
  assert.equal(decodePacket(uppercase).questions[0].name, "padaria.local");
  for (const malformed of [
    Buffer.alloc(11),
    Buffer.from("000000000001000000000000c00c00010001", "hex"),
    query().subarray(0, -1),
  ])
    assert.throws(() => decodePacket(malformed));
});

test("other host's active address or IPv6 claim fails closed; goodbye/cache is not a conflict", () => {
  const record = {
    name: "padaria.local",
    klass: 1,
    type: 1,
    ttl: 120,
    section: 1,
    data: Buffer.from([192, 168, 1, 80]),
  };
  assert.equal(
    nameConflict({ flags: 0x8400, records: [record] }, address),
    true,
  );
  assert.equal(
    nameConflict(
      {
        flags: 0x8400,
        records: [{ ...record, data: Buffer.from([192, 168, 1, 136]) }],
      },
      address,
    ),
    false,
  );
  assert.equal(
    nameConflict({ flags: 0x8400, records: [{ ...record, ttl: 0 }] }, address),
    false,
  );
  assert.equal(nameConflict({ flags: 0, records: [record] }, address), false);
  assert.equal(
    nameConflict({ flags: 0, records: [{ ...record, section: 2 }] }, address),
    true,
  );
  assert.equal(
    nameConflict(
      { flags: 0x8400, records: [{ ...record, type: 28 }] },
      address,
    ),
    true,
  );
});

test("network boundaries exclude public, loopback, link-local and clients on other subnets", () => {
  for (const ip of ["10.1.1.56", "172.16.0.2", "172.31.255.1", address])
    assert.equal(privateAddress(ip), true);
  for (const ip of [
    "8.8.8.8",
    "127.0.0.1",
    "169.254.1.2",
    "172.32.0.1",
    "999.1.1.1",
    "::1",
  ])
    assert.equal(privateAddress(ip), false);
  const entry = { address, netmask: "255.255.255.0" };
  assert.equal(sameSubnet("192.168.1.10", entry), true);
  assert.equal(sameSubnet("192.168.2.10", entry), false);
  assert.equal(sameSubnet("::1", entry), false);
});

test("DHCP and network changes withdraw old address and probe new one; unchanged IP is kept", () => {
  const old = { address, netmask: "255.255.255.0" };
  const current = { address: "10.1.1.56", netmask: "255.255.255.0" };
  assert.deepEqual(interfaceChanges([old], [current]), {
    removed: [old],
    added: [current],
  });
  assert.deepEqual(interfaceChanges([old], [{ ...old }]), {
    removed: [],
    added: [],
  });
  assert.deepEqual(interfaceChanges([old], []), { removed: [old], added: [] });
});
