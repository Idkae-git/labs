import test from "node:test";
import assert from "node:assert/strict";
import { initial, valid, ping, command, ipNumber } from "./engine.js";
test("transmission par switch et isolation VLAN", () => {
  const s = initial();
  assert.equal(valid(s), s);
  assert.deepEqual(ping(s, 1, s.nodes[2].ip).path, [1, 2, 3]);
  command(s, 3, "vlan 9");
  assert.equal(ping(s, 1, s.nodes[2].ip).ok, false);
});
test("panne, restauration et adressage", () => {
  const s = initial();
  command(s, 2, "shutdown");
  assert.equal(ping(s, 1, s.nodes[2].ip).ok, false);
  command(s, 2, "no shutdown");
  command(s, 3, "ip address 10.1.1.1/24");
  assert.equal(ping(s, 1, "10.1.1.1").ok, false);
  assert.throws(() => ipNumber("256.1.1.1"));
  assert.throws(() => command(s, 3, "vlan 9999"));
});
test("configuration importée rejetée si un lien est orphelin", () => {
  const s = initial();
  s.links.push([3, 5]);
  assert.throws(() => valid(s));
});
test("routage entre deux VLAN via deux interfaces", () => {
  const s = initial();
  s.nodes[1].type = "Routeur";
  command(s, 2, "secondary 10.0.0.1/24 2");
  command(s, 1, "gateway 192.168.1.2");
  command(s, 3, "vlan 2");
  command(s, 3, "ip address 10.0.0.2/24");
  assert.equal(ping(s, 1, "10.0.0.2").ok, false);
  command(s, 3, "gateway 10.0.0.1");
  assert.deepEqual(ping(s, 1, "10.0.0.2").path, [1, 2, 3]);
});
test("apprentissage des voisins sur ping réussi", () => {
  const s = initial();
  command(s, 1, "ping 192.168.1.3");
  assert.equal(
    JSON.parse(command(s, 1, "show arp"))["192.168.1.3"],
    "02:00:00:00:00:03",
  );
  assert.equal(
    JSON.parse(command(s, 2, "show mac address-table"))["02:00:00:00:00:01"],
    1,
  );
});
test("services DHCP et DNS limités au réseau simulé", () => {
  const s = initial();
  command(s, 3, "dhcp-pool 192.168.1.100 192.168.1.101");
  command(s, 1, "dhcp renew");
  assert.equal(s.nodes[0].ip, "192.168.1.100");
  command(s, 3, "dns-record service.labs 192.168.1.3");
  assert.equal(command(s, 1, "nslookup service.labs"), "192.168.1.3");
  assert.match(command(s, 1, "ping service.labs"), /Écho ICMP/);
  command(s, 1, "vlan 2");
  assert.throws(() => command(s, 1, "dhcp renew"));
  assert.throws(() => command(s, 1, "nslookup service.labs"));
});
test("routes statiques multi-saut et chemin retour", () => {
  const s = initial();
  s.nodes[1].type = "Routeur";
  const r = { ...s.nodes[1], id: 4, name: "R4", ip: "10.0.0.2", vlan: 2 };
  s.nodes.push(r);
  s.links = [
    [1, 2],
    [2, 4],
    [4, 3],
  ];
  command(s, 1, "gateway 192.168.1.2");
  command(s, 2, "secondary 10.0.0.1/24 2");
  command(s, 4, "secondary 172.16.0.1/24 3");
  command(s, 3, "ip address 172.16.0.2/24");
  command(s, 3, "vlan 3");
  command(s, 3, "gateway 172.16.0.1");
  command(s, 2, "ip route 172.16.0.0/24 10.0.0.2");
  assert.equal(ping(s, 1, "172.16.0.2").ok, false);
  command(s, 4, "ip route 192.168.1.0/24 10.0.0.1");
  assert.deepEqual(ping(s, 1, "172.16.0.2").path, [1, 2, 4, 3]);
});
