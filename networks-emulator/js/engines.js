/* ============================================================================
   Net Studio — Pure-JS Networking Engines
   IPv4 CIDR/FLSM/VLSM, IPv6 Analyzer, Header Specs, OSPF Dijkstra,
   Bellman-Ford, BGP Tie-Breaker, TCP Tahoe/Reno/GBN/SR, Firewall & Dissector
   ============================================================================ */
(function (global) {
  "use strict";

  // =========================================================================
  // 1. IPv4 CIDR, FLSM & VLSM ENGINE
  // =========================================================================
  function ipToInt(ip) {
    if (typeof ip !== "string") return null;
    const parts = ip.trim().split(".");
    if (parts.length !== 4) return null;
    const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
    if (nums.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return null;
    return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3]) >>> 0;
  }

  function intToIp(n) {
    const u = n >>> 0;
    return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join(".");
  }

  function intToBin(n) {
    const u = n >>> 0;
    return [24, 16, 8, 0].map((s) => ((u >>> s) & 255).toString(2).padStart(8, "0")).join(".");
  }

  function ipInCidr(ipStr, cidrStr) {
    if (!cidrStr || cidrStr.toUpperCase() === "ANY" || cidrStr === "0.0.0.0/0") return true;
    const ipInt = ipToInt(ipStr);
    if (ipInt === null) return false;
    if (cidrStr.includes("/")) {
      const c = calcCIDR(cidrStr);
      if (!c.ok) return false;
      const mask = c.prefix === 0 ? 0 : (0xFFFFFFFF << (32 - c.prefix)) >>> 0;
      return ((ipInt & mask) >>> 0) === c.netInt;
    }
    const targetInt = ipToInt(cidrStr);
    return targetInt !== null && ipInt === targetInt;
  }

  function calcCIDR(cidrStr) {
    const m = String(cidrStr || "").trim().match(/^(\d+\.\d+\.\d+\.\d+)\s*\/\s*(\d+)$/);
    if (!m) return { ok: false, error: "Use format IP/PREFIX (e.g. 192.168.10.45/26)" };
    const ipInt = ipToInt(m[1]);
    const prefix = parseInt(m[2], 10);
    if (ipInt === null || prefix < 0 || prefix > 32) {
      return { ok: false, error: "Invalid IPv4 address or prefix (0–32)" };
    }

    const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const totalAddrs = Math.pow(2, 32 - prefix);
    const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddrs - 2);
    const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
    const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

    const o1 = (ipInt >>> 24) & 255;
    const o2 = (ipInt >>> 16) & 255;
    let scope = "Public";
    if (o1 === 0) scope = "This Network (RFC 1122)";
    else if (o1 === 10 || (o1 === 172 && o2 >= 16 && o2 <= 31) || (o1 === 192 && o2 === 168)) scope = "Private (RFC 1918)";
    else if (o1 === 100 && o2 >= 64 && o2 <= 127) scope = "CGNAT (RFC 6598)";
    else if (o1 === 127) scope = "Loopback (RFC 1122)";
    else if (o1 === 169 && o2 === 254) scope = "Link-Local / APIPA (RFC 3927)";
    else if (o1 >= 224 && o1 <= 239) scope = "Multicast (RFC 5771)";
    else if (o1 >= 240) scope = "Reserved / Experimental";

    const ipClass = o1 < 128 ? "A" : o1 < 192 ? "B" : o1 < 224 ? "C" : o1 < 240 ? "D (Multicast)" : "E (Experimental)";

    return {
      ok: true,
      ip: m[1], prefix,
      mask: intToIp(mask),
      wildcard: intToIp(wildcard),
      network: intToIp(network),
      broadcast: intToIp(broadcast),
      firstHost: intToIp(firstHost),
      lastHost: intToIp(lastHost),
      totalAddrs, usableHosts,
      ipClass, scope,
      ipBin: intToBin(ipInt),
      maskBin: intToBin(mask),
      netInt: network,
      bcastInt: broadcast
    };
  }

  function splitSubnets(baseNet, targetPrefix, limit = 16) {
    if (!baseNet.ok || targetPrefix <= baseNet.prefix || targetPrefix > 32) return { totalCount: 0, subnets: [] };
    const subSize = Math.pow(2, 32 - targetPrefix);
    const totalCount = Math.pow(2, targetPrefix - baseNet.prefix);
    const out = [];
    for (let i = 0; i < Math.min(totalCount, limit); i++) {
      const net = (baseNet.netInt + i * subSize) >>> 0;
      const bcast = (net + subSize - 1) >>> 0;
      const usable = targetPrefix === 32 ? 1 : targetPrefix === 31 ? 2 : subSize - 2;
      out.push({
        index: i + 1,
        cidr: `${intToIp(net)}/${targetPrefix}`,
        first: targetPrefix >= 31 ? intToIp(net) : intToIp((net + 1) >>> 0),
        last: targetPrefix >= 31 ? intToIp(bcast) : intToIp((bcast - 1) >>> 0),
        broadcast: intToIp(bcast),
        usable
      });
    }
    return { totalCount, subnets: out };
  }

  function allocateVLSM(baseCidrStr, reqStr) {
    const base = calcCIDR(baseCidrStr);
    if (!base.ok) return { ok: false, error: base.error };

    const rawItems = String(reqStr || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!rawItems.length) return { ok: false, error: "Enter host requirements (e.g. 100, 50, 20, 2 or Sales:100, P2P:2)" };

    const reqs = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      let label = `Subnet ${i + 1}`;
      let countStr = item;
      if (item.includes(":")) {
        const idx = item.indexOf(":");
        label = item.slice(0, idx).trim() || label;
        countStr = item.slice(idx + 1).trim();
      }
      const needed = parseInt(countStr, 10);
      if (Number.isNaN(needed) || needed < 1) {
        return { ok: false, error: `Invalid host count: "${item}"` };
      }
      // RFC 3021 /31 supports exactly 2 hosts for point-to-point links; otherwise need +2 for net & bcast
      const blockSize = needed === 1 ? 2 : Math.pow(2, Math.ceil(Math.log2(needed + 2)));
      const prefix = 32 - Math.round(Math.log2(blockSize));
      const usable = prefix >= 31 ? blockSize : blockSize - 2;
      reqs.push({ label, needed, blockSize, prefix, usable });
    }

    // Sort largest requirement first (optimal VLSM packing)
    reqs.sort((a, b) => b.blockSize - a.blockSize || b.needed - a.needed);

    let cursor = base.netInt;
    const baseEnd = base.bcastInt;
    const allocations = [];
    const overflow = [];
    let totalNeeded = 0;
    let totalAllocated = 0;

    reqs.forEach((r) => {
      totalNeeded += r.needed;
      // Align cursor to blockSize boundary
      const rem = (cursor - base.netInt) % r.blockSize;
      if (rem !== 0) cursor = (cursor + (r.blockSize - rem)) >>> 0;
      const end = cursor + r.blockSize - 1;
      if (end > baseEnd || cursor > baseEnd) {
        overflow.push(r);
        return;
      }
      const net = cursor >>> 0;
      const bcast = end >>> 0;
      const mask = r.prefix === 0 ? 0 : (0xFFFFFFFF << (32 - r.prefix)) >>> 0;
      const waste = Math.max(0, r.usable - r.needed);
      const utilPct = Math.round((r.needed / r.usable) * 1000) / 10;
      allocations.push({
        ...r,
        cidr: `${intToIp(net)}/${r.prefix}`,
        network: intToIp(net),
        mask: intToIp(mask),
        first: r.prefix >= 31 ? intToIp(net) : intToIp((net + 1) >>> 0),
        last: r.prefix >= 31 ? intToIp(bcast) : intToIp((bcast - 1) >>> 0),
        broadcast: intToIp(bcast),
        waste,
        utilPct,
        offsetPct: ((net - base.netInt) / base.totalAddrs) * 100,
        widthPct: (r.blockSize / base.totalAddrs) * 100
      });
      totalAllocated += r.blockSize;
      cursor = (end + 1) >>> 0;
    });

    const freeAddrs = Math.max(0, base.totalAddrs - totalAllocated);
    const spaceUsedPct = Math.round((totalAllocated / base.totalAddrs) * 1000) / 10;
    const hostEfficiencyPct = totalAllocated > 0 ? Math.round((totalNeeded / totalAllocated) * 1000) / 10 : 0;

    return {
      ok: true,
      base,
      allocations,
      overflow,
      totalNeeded,
      totalAllocated,
      freeAddrs,
      spaceUsedPct,
      hostEfficiencyPct
    };
  }

  // =========================================================================
  // 2. IPv6 COMPRESSOR / EXPANDER & PREFIX ANALYZER
  // =========================================================================
  function analyzeIPv6(raw) {
    const input = String(raw || "").trim();
    if (!input) return { ok: false, error: "Enter an IPv6 address (e.g. 2001:db8::1 or fe80::a65e:60ff:fec1:881f)" };

    // Strip optional zone ID (%eth0) and prefix length (/64)
    let addrPart = input;
    let prefixLen = null;
    let zone = "";
    if (addrPart.includes("%")) {
      const zIdx = addrPart.indexOf("%");
      zone = addrPart.slice(zIdx + 1);
      addrPart = addrPart.slice(0, zIdx);
    }
    if (addrPart.includes("/")) {
      const parts = addrPart.split("/");
      if (parts.length !== 2) return { ok: false, error: "Invalid IPv6 prefix syntax" };
      addrPart = parts[0];
      prefixLen = parseInt(parts[1], 10);
      if (Number.isNaN(prefixLen) || prefixLen < 0 || prefixLen > 128) {
        return { ok: false, error: "IPv6 prefix length must be 0–128" };
      }
    }

    // Check for IPv4-mapped suffix like ::ffff:192.0.2.1
    const v4Match = addrPart.match(/:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Match) {
      const v4Int = ipToInt(v4Match[1]);
      if (v4Int === null) return { ok: false, error: "Invalid embedded IPv4 address" };
      const hi = ((v4Int >>> 16) & 0xFFFF).toString(16);
      const lo = (v4Int & 0xFFFF).toString(16);
      addrPart = addrPart.slice(0, addrPart.length - v4Match[1].length) + `${hi}:${lo}`;
    }

    const dblParts = addrPart.split("::");
    if (dblParts.length > 2) return { ok: false, error: "Invalid IPv6: multiple '::' compressions are forbidden" };

    let groups = [];
    if (dblParts.length === 2) {
      const left = dblParts[0] ? dblParts[0].split(":") : [];
      const right = dblParts[1] ? dblParts[1].split(":") : [];
      const missing = 8 - (left.length + right.length);
      if (missing < 1) return { ok: false, error: "Invalid IPv6: too many hextets for '::'" };
      groups = [...left, ...Array(missing).fill("0"), ...right];
    } else {
      groups = addrPart.split(":");
      if (groups.length !== 8) return { ok: false, error: `Invalid IPv6: expected 8 hextets, got ${groups.length}` };
    }

    const normalized = [];
    for (const g of groups) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return { ok: false, error: `Invalid hextet: "${g}"` };
      normalized.push(g.toLowerCase().padStart(4, "0"));
    }

    const expanded = normalized.join(":");
    const stripped = normalized.map((g) => g.replace(/^0+/, "") || "0");

    // RFC 5952 longest run of consecutive zero hextets (length >= 2)
    let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    for (let i = 0; i < 8; i++) {
      if (stripped[i] === "0") {
        if (curStart === -1) curStart = i;
        curLen++;
        if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
      } else {
        curStart = -1; curLen = 0;
      }
    }

    let compressed;
    if (bestLen >= 2) {
      const left = stripped.slice(0, bestStart).join(":");
      const right = stripped.slice(bestStart + bestLen).join(":");
      compressed = `${left}::${right}`;
    } else {
      compressed = stripped.join(":");
    }

    // Parse 16-bit integer values
    const vals = normalized.map((g) => parseInt(g, 16));
    const first = vals[0];
    const allZero = vals.every((v) => v === 0);

    // Prefix & type detection
    let type = "Reserved / Other";
    let rfc = "IANA";
    let scope = "Special";
    let isUnicast = true;

    if (allZero) {
      type = "Unspecified Address (::/128)";
      rfc = "RFC 4291";
      scope = "Host startup / No route";
      isUnicast = false;
    } else if (vals.slice(0, 7).every((v) => v === 0) && vals[7] === 1) {
      type = "Loopback (::1/128)";
      rfc = "RFC 4291";
      scope = "Host-local (same as 127.0.0.1)";
    } else if (vals.slice(0, 5).every((v) => v === 0) && vals[5] === 0xFFFF) {
      type = "IPv4-Mapped IPv6 (::ffff:0:0/96)";
      rfc = "RFC 4291";
      scope = "Dual-stack socket mapping";
    } else if (first === 0x2001 && vals[1] === 0x0DB8) {
      type = "Documentation (2001:db8::/32)";
      rfc = "RFC 3849";
      scope = "Examples & docs (non-routable)";
    } else if (first >= 0x2000 && first <= 0x3FFF) {
      type = "Global Unicast (2000::/3)";
      rfc = "RFC 4291";
      scope = "Globally routable Internet";
    } else if ((first & 0xFE00) === 0xFC00) {
      type = "Unique Local Address — ULA (fc00::/7)";
      rfc = "RFC 4193";
      scope = (first & 0x0100) ? "Private / Locally assigned (fd00::/8)" : "ULA Reserved (fc00::/8)";
    } else if ((first & 0xFFC0) === 0xFE80) {
      type = "Link-Local Unicast (fe80::/10)";
      rfc = "RFC 4291";
      scope = "Single LAN link only (non-routable)";
    } else if ((first & 0xFF00) === 0xFF00) {
      isUnicast = false;
      rfc = "RFC 4291";
      if (first === 0xFF02 && vals[1] === 0 && vals[2] === 0 && vals[3] === 0 && vals[4] === 0 && vals[5] === 1 && (vals[6] & 0xFF00) === 0xFF00) {
        type = "Solicited-Node Multicast (ff02::1:ff00:0/104)";
        scope = "Link-local NDP neighbor discovery";
      } else {
        const mcScopeMap = { 1: "Interface-Local", 2: "Link-Local", 4: "Admin-Local", 5: "Site-Local", 8: "Org-Local", 14: "Global" };
        const mcScope = mcScopeMap[first & 0x000F] || "Reserved";
        type = "Multicast (ff00::/8)";
        scope = `${mcScope} multicast group`;
      }
    }

    // Solicited-Node Multicast for unicast addresses (ff02::1:ffXX:XXXX)
    const last24Hex = normalized[6].slice(2) + normalized[7];
    const solicitedNode = isUnicast ? `ff02::1:ff${last24Hex.slice(0, 2)}:${last24Hex.slice(2)}` : "N/A (not unicast)";

    // EUI-64 check
    const isEui64 = normalized[5].startsWith("ff") && normalized[6].startsWith("fe") ? false : (normalized[5].slice(2) === "ff" && normalized[6].slice(0, 2) === "fe");
    const networkPrefix = `${normalized.slice(0, 4).join(":")}::/64`;
    const interfaceId = normalized.slice(4).join(":");
    const binaryFirst32 = normalized.slice(0, 2).map((h) => parseInt(h, 16).toString(2).padStart(16, "0")).join(" ");

    return {
      ok: true,
      input,
      expanded,
      compressed: prefixLen !== null ? `${compressed}/${prefixLen}` : compressed,
      compressedAddr: compressed,
      prefixLen,
      zone,
      type, rfc, scope,
      solicitedNode,
      networkPrefix,
      interfaceId,
      isEui64,
      binaryFirst32,
      hextets: normalized
    };
  }

  // =========================================================================
  // 3. OSI 7-LAYER & REAL BYTE-HEADER FIELD SPECIFICATIONS
  // =========================================================================
  const OSI_LAYERS = [
    { num: 7, name: "Application", tcpip: "Application", pdu: "Data", color: "#38bdf8", header: "HTTP/DNS", protocols: "HTTP/3, DNS, SMTP, SSH, FTP, DHCP, gRPC", devices: "App Servers, Proxies, L7 Load Balancers", desc: "Provides network services and structured APIs directly to user applications." },
    { num: 6, name: "Presentation", tcpip: "Application", pdu: "Data", color: "#60a5fa", header: "TLS/Enc", protocols: "TLS 1.3, X.509, JSON, Protobuf, UTF-8, gzip", devices: "TLS Terminators, API Gateways", desc: "Handles encryption, compression, serialization, and character encoding." },
    { num: 5, name: "Session", tcpip: "Application", pdu: "Data", color: "#818cf8", header: "Sess", protocols: "RPC, SIP, TLS Sessions, OS Sockets", devices: "Session Gateways, SBCs", desc: "Establishes, checkpoints, manages, and terminates dialogs between endpoints." },
    { num: 4, name: "Transport", tcpip: "Transport", pdu: "Segment / Datagram", color: "#c084fc", header: "TCP/UDP", protocols: "TCP, UDP, QUIC, SCTP", devices: "L4 Firewalls, NAT/PAT, L4 Load Balancers", desc: "End-to-end delivery, port multiplexing, reliability, flow & congestion control." },
    { num: 3, name: "Network", tcpip: "Internet", pdu: "Packet", color: "#34d399", header: "IPv4/v6", protocols: "IPv4, IPv6, ICMP, OSPF, BGP, IPSec", devices: "Routers, L3 Switches", desc: "Logical addressing (IP), fragmentation, TTL, and multi-hop routing across ASes." },
    { num: 2, name: "Data Link", tcpip: "Link", pdu: "Frame", color: "#fbbf24", header: "Eth II", protocols: "Ethernet (802.3), Wi-Fi (802.11), ARP, VLAN (802.1Q)", devices: "Switches, Bridges, APs, NICs", desc: "MAC addressing, framing, CRC error detection (FCS), and local switching." },
    { num: 1, name: "Physical", tcpip: "Link", pdu: "Bits", color: "#fb923c", header: "10110...", protocols: "Cat6A, Fiber Optics, RF, PAM4/OFDMA", devices: "Transceivers, Cables, Repeaters, Antennas", desc: "Transmits raw electrical, optical, or radio symbols over the physical medium." }
  ];

  // Byte/bit-level header layouts (rowSpan is out of 32 bits for standard RFC rows)
  const HEADER_SPECS = {
    eth: {
      title: "Ethernet II Frame Header (14 Bytes + 4-Byte FCS)",
      total: "18 bytes overhead (1500B MTU payload)",
      rows: [
        [
          { name: "Preamble + SFD", bits: "8 B", span: 16, color: "#64748b", val: "AA..AA AB", desc: "7-byte clock sync pattern + 1-byte Start Frame Delimiter (10101011). Stripped by NIC before OS." },
          { name: "Destination MAC", bits: "6 B (48b)", span: 16, color: "#fbbf24", val: "A4:5E:60:C1:88:1F", desc: "Hardware address of next-hop receiver (or FF:FF:FF:FF:FF:FF broadcast)." }
        ],
        [
          { name: "Source MAC", bits: "6 B (48b)", span: 16, color: "#f59e0b", val: "00:1A:2B:3C:4D:5E", desc: "48-bit IEEE OUI + NIC identifier of transmitting interface (rewritten at each L3 hop)." },
          { name: "EtherType", bits: "2 B (16b)", span: 8, color: "#38bdf8", val: "0x0800", desc: "Identifies L3 payload: 0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP, 0x8100 802.1Q VLAN tag." },
          { name: "FCS (CRC-32)", bits: "4 B (32b)", span: 8, color: "#fb7185", val: "0x9C4F21A0", desc: "Frame Check Sequence trailing the payload for hardware corruption detection." }
        ],
        [
          { name: "Payload (IPv4 / IPv6 / ARP)", bits: "46–1500 B", span: 32, color: "#34d399", val: "MTU 1500 bytes (Jumbo: 9000B)", desc: "Upper-layer PDU. Minimum 46 bytes (zero-padded if smaller so frame ≥ 64 bytes)." }
        ]
      ]
    },
    ipv4: {
      title: "IPv4 Packet Header (RFC 791 — 20 Bytes Fixed)",
      total: "20 bytes (up to 60B with Options)",
      rows: [
        [
          { name: "Version", bits: "4b", span: 4, color: "#34d399", val: "4 (0100)", desc: "IP version number (4 for IPv4, 6 for IPv6)." },
          { name: "IHL", bits: "4b", span: 4, color: "#10b981", val: "5 (20 B)", desc: "Internet Header Length in 32-bit words (5 × 4 = 20 bytes minimum, max 15 = 60B)." },
          { name: "DSCP", bits: "6b", span: 6, color: "#38bdf8", val: "0x00 (BE)", desc: "Differentiated Services Code Point for QoS traffic priority (VoIP, video, etc.)." },
          { name: "ECN", bits: "2b", span: 2, color: "#0ea5e9", val: "00", desc: "Explicit Congestion Notification — lets routers warn TCP before dropping packets." },
          { name: "Total Length", bits: "16b", span: 16, color: "#818cf8", val: "0x0038 (56 B)", desc: "Entire IPv4 packet length (header + payload), max 65,535 bytes." }
        ],
        [
          { name: "Identification", bits: "16b", span: 16, color: "#c084fc", val: "0x1C46", desc: "Groups fragments belonging to the same original datagram." },
          { name: "Flags", bits: "3b", span: 3, color: "#fb7185", val: "010 (DF=1)", desc: "Bit 0: Reserved, Bit 1: Don't Fragment (DF), Bit 2: More Fragments (MF)." },
          { name: "Fragment Offset", bits: "13b", span: 13, color: "#f43f5e", val: "0", desc: "Position of fragment in 8-byte units relative to start of original IP payload." }
        ],
        [
          { name: "TTL", bits: "8b", span: 8, color: "#fbbf24", val: "64 (0x40)", desc: "Time To Live — decremented by 1 per router hop; drops at 0 and sends ICMP Time Exceeded." },
          { name: "Protocol", bits: "8b", span: 8, color: "#f59e0b", val: "6 (TCP)", desc: "Next header protocol: 1 ICMP, 6 TCP, 17 UDP, 47 GRE, 50 ESP, 89 OSPF." },
          { name: "Header Checksum", bits: "16b", span: 16, color: "#64748b", val: "0xB1E6", desc: "One's-complement checksum of IPv4 header only (recomputed per hop as TTL changes)." }
        ],
        [
          { name: "Source IP Address", bits: "32b", span: 32, color: "#34d399", val: "192.168.1.42", desc: "32-bit IPv4 address of the sender (may be rewritten by SNAT/PAT)." }
        ],
        [
          { name: "Destination IP Address", bits: "32b", span: 32, color: "#38bdf8", val: "93.184.216.34", desc: "32-bit IPv4 address of the intended recipient (longest-prefix matched by routers)." }
        ]
      ]
    },
    tcp: {
      title: "TCP Segment Header (RFC 9293 — 20 Bytes Fixed)",
      total: "20 bytes (up to 60B with Options: MSS, SACK, Window Scale, TS)",
      rows: [
        [
          { name: "Source Port", bits: "16b", span: 16, color: "#c084fc", val: "51420 (ephemeral)", desc: "Sending application socket port (0–65535)." },
          { name: "Destination Port", bits: "16b", span: 16, color: "#a855f7", val: "443 (HTTPS)", desc: "Target service port (22 SSH, 80 HTTP, 443 HTTPS, 179 BGP, etc.)." }
        ],
        [
          { name: "Sequence Number", bits: "32b", span: 32, color: "#38bdf8", val: "0x3A110F01", desc: "Byte stream index of first payload byte (or ISN during SYN handshake)." }
        ],
        [
          { name: "Acknowledgment Number", bits: "32b", span: 32, color: "#34d399", val: "0x9B224C10", desc: "Next sequence byte expected from peer (cumulative ACK; valid when ACK flag = 1)." }
        ],
        [
          { name: "Data Off", bits: "4b", span: 4, color: "#64748b", val: "5 (20 B)", desc: "TCP header length in 32-bit words (5 = 20B, 8 = 32B with options)." },
          { name: "Res", bits: "4b", span: 4, color: "#475569", val: "0000", desc: "Reserved bits (must be zero; includes Accurate ECN in RFC 8311)." },
          { name: "Flags: CWR ECE URG ACK PSH RST SYN FIN", bits: "8b", span: 8, color: "#fb7185", val: "0x18 (PSH,ACK)", desc: "Control bits: SYN opens, ACK confirms, PSH flushes, FIN closes, RST aborts, URG urgent, ECE/CWR congestion." },
          { name: "Window Size (rwnd)", bits: "16b", span: 16, color: "#fbbf24", val: "64240 (×scale)", desc: "Receiver advertised buffer space for flow control (multiplied by Window Scale option)." }
        ],
        [
          { name: "Checksum", bits: "16b", span: 16, color: "#818cf8", val: "0x8A21", desc: "Covers TCP header + payload + IP pseudo-header (protects against misrouting)." },
          { name: "Urgent Pointer", bits: "16b", span: 16, color: "#94a3b8", val: "0x0000", desc: "Offset from Seq indicating end of urgent data (only valid if URG=1; rarely used)." }
        ],
        [
          { name: "Options (MSS, SACK, WScale, Timestamps)", bits: "0–40 B", span: 32, color: "#2dd4bf", val: "MSS=1460, SACK, WS=7", desc: "Negotiated on SYN packets for performance, RTT estimation, and selective retransmission." }
        ]
      ]
    },
    udp: {
      title: "UDP Datagram Header (RFC 768 — 8 Bytes Fixed)",
      total: "8 bytes (minimal stateless overhead!)",
      rows: [
        [
          { name: "Source Port", bits: "16b", span: 16, color: "#fbbf24", val: "53218", desc: "Optional sending port used for replies (may be 0 if no reply expected)." },
          { name: "Destination Port", bits: "16b", span: 16, color: "#f59e0b", val: "53 (DNS) / 443 (QUIC)", desc: "Target service port (53 DNS, 67/68 DHCP, 123 NTP, 443 HTTP/3, 51820 WireGuard)." }
        ],
        [
          { name: "Length", bits: "16b", span: 16, color: "#38bdf8", val: "37 B", desc: "Total UDP datagram length including the 8-byte header (minimum 8)." },
          { name: "Checksum", bits: "16b", span: 16, color: "#34d399", val: "0x4F12", desc: "Covers UDP header + payload + IP pseudo-header. Optional in IPv4, mandatory in IPv6." }
        ],
        [
          { name: "Payload (DNS / QUIC / RTP / WireGuard)", bits: "Variable", span: 32, color: "#818cf8", val: "No ordering, no retransmit", desc: "Application handles any needed reliability, encryption (DTLS/QUIC), or congestion control." }
        ]
      ]
    },
    dns: {
      title: "DNS Message Header (RFC 1035 — 12 Bytes Fixed)",
      total: "12 bytes + Question/Answer/Authority/Additional sections",
      rows: [
        [
          { name: "Transaction ID", bits: "16b", span: 16, color: "#38bdf8", val: "0x1A2B", desc: "Random 16-bit ID matching replies to queries (helps defend against spoofing)." },
          { name: "QR", bits: "1b", span: 2, color: "#34d399", val: "0 (Query)", desc: "0 = Query, 1 = Response." },
          { name: "Opcode", bits: "4b", span: 4, color: "#10b981", val: "0 (Std)", desc: "0 = Standard query, 1 = Inverse (obs.), 2 = Status, 5 = Dynamic Update." },
          { name: "AA TC RD RA", bits: "4b", span: 5, color: "#fbbf24", val: "RD=1", desc: "Authoritative Answer, Truncated (>512B UDP → retry TCP), Recursion Desired, Recursion Available." },
          { name: "Z / RCODE", bits: "7b", span: 5, color: "#fb7185", val: "0 (NOERROR)", desc: "Response code: 0 NOERROR, 2 SERVFAIL, 3 NXDOMAIN (does not exist), 5 REFUSED." }
        ],
        [
          { name: "QDCOUNT (Questions)", bits: "16b", span: 16, color: "#c084fc", val: "1", desc: "Number of entries in Question section (usually 1 domain/type pair)." },
          { name: "ANCOUNT (Answers)", bits: "16b", span: 16, color: "#a855f7", val: "0 (Query) / 1+", desc: "Number of Resource Records in Answer section." }
        ],
        [
          { name: "NSCOUNT (Authority)", bits: "16b", span: 16, color: "#818cf8", val: "0", desc: "Number of NS referral records pointing toward authoritative servers." },
          { name: "ARCOUNT (Additional)", bits: "16b", span: 16, color: "#6366f1", val: "0 / 1 (EDNS0)", desc: "Glue A/AAAA records or EDNS0 OPT pseudo-record for DNSSEC & larger UDP buffers." }
        ]
      ]
    }
  };

  // =========================================================================
  // 4. ROUTING: OSPF (Dijkstra), BELLMAN-FORD & BGP PATH SELECTION
  // =========================================================================
  const DEFAULT_TOPO = {
    nodes: {
      A: { x: 60, y: 125 },
      B: { x: 175, y: 48 },
      C: { x: 175, y: 202 },
      D: { x: 295, y: 48 },
      E: { x: 295, y: 202 },
      F: { x: 405, y: 125 }
    },
    edges: [
      { id: "A-B", u: "A", v: "B", w: 4, up: true },
      { id: "A-C", u: "A", v: "C", w: 2, up: true },
      { id: "B-C", u: "B", v: "C", w: 1, up: true },
      { id: "B-D", u: "B", v: "D", w: 5, up: true },
      { id: "C-D", u: "C", v: "D", w: 3, up: true },
      { id: "C-E", u: "C", v: "E", w: 8, up: true },
      { id: "D-E", u: "D", v: "E", w: 2, up: true },
      { id: "D-F", u: "D", v: "F", w: 6, up: true },
      { id: "E-F", u: "E", v: "F", w: 3, up: true }
    ]
  };

  function runDijkstra(src, edges = DEFAULT_TOPO.edges) {
    const nodeIds = Object.keys(DEFAULT_TOPO.nodes);
    const dist = {};
    const prev = {};
    const unvisited = new Set(nodeIds);
    nodeIds.forEach((n) => { dist[n] = Infinity; prev[n] = null; });
    dist[src] = 0;

    const adj = {};
    nodeIds.forEach((n) => { adj[n] = []; });
    edges.forEach((e) => {
      if (!e.up) return;
      adj[e.u].push({ to: e.v, w: e.w });
      adj[e.v].push({ to: e.u, w: e.w });
    });

    while (unvisited.size) {
      let u = null, best = Infinity;
      unvisited.forEach((n) => { if (dist[n] < best) { best = dist[n]; u = n; } });
      if (u === null || best === Infinity) break;
      unvisited.delete(u);
      adj[u].forEach(({ to, w }) => {
        if (unvisited.has(to) && dist[u] + w < dist[to]) {
          dist[to] = dist[u] + w;
          prev[to] = u;
        }
      });
    }

    const getPath = (dst) => {
      if (dist[dst] === Infinity) return [];
      const path = [];
      let cur = dst;
      while (cur) { path.unshift(cur); cur = prev[cur]; }
      return path[0] === src ? path : [];
    };

    return { dist, prev, getPath };
  }

  function runBellmanFordRounds(edges = DEFAULT_TOPO.edges) {
    const nodes = Object.keys(DEFAULT_TOPO.nodes);
    // DV[x][y] = { cost, nextHop }
    const dv = {};
    nodes.forEach((x) => {
      dv[x] = {};
      nodes.forEach((y) => {
        dv[x][y] = { cost: x === y ? 0 : Infinity, nextHop: x === y ? x : null };
      });
    });

    const cloneDv = (obj) => {
      const out = {};
      Object.keys(obj).forEach((x) => {
        out[x] = {};
        Object.keys(obj[x]).forEach((y) => {
          out[x][y] = { cost: obj[x][y].cost, nextHop: obj[x][y].nextHop };
        });
      });
      return out;
    };
    const activeEdges = edges.filter((e) => e.up);
    const rounds = [{ round: 0, label: "Initial (direct cost = 0 to self)", tables: cloneDv(dv), changed: nodes.length }];

    for (let r = 1; r <= nodes.length; r++) {
      const nextDv = cloneDv(dv);
      let changed = 0;
      nodes.forEach((u) => {
        const neighbors = [];
        activeEdges.forEach((e) => {
          if (e.u === u) neighbors.push({ n: e.v, w: e.w });
          else if (e.v === u) neighbors.push({ n: e.u, w: e.w });
        });
        nodes.forEach((dst) => {
          neighbors.forEach(({ n, w }) => {
            const cand = w + dv[n][dst].cost;
            if (cand < nextDv[u][dst].cost) {
              nextDv[u][dst] = { cost: cand, nextHop: n };
              changed++;
            }
          });
        });
      });
      Object.assign(dv, nextDv);
      rounds.push({
        round: r,
        label: changed > 0 ? `Round ${r}: ${changed} route update(s) exchanged with neighbors` : `Round ${r}: Converged! (0 updates)`,
        tables: cloneDv(dv),
        changed
      });
      if (changed === 0) break;
    }
    return rounds;
  }

  const BGP_SCENARIOS = {
    localpref: [
      { id: "P1", neighbor: "ISP-A (203.0.113.1)", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 10, type: "eBGP", igpCost: 5, routerId: "1.1.1.1" },
      { id: "P2", neighbor: "ISP-B (198.51.100.1)", weight: 0, localPref: 200, asPath: "64513 64520 13335", origin: "i", med: 50, type: "eBGP", igpCost: 12, routerId: "2.2.2.2" },
      { id: "P3", neighbor: "iBGP-Peer (10.0.0.9)", weight: 0, localPref: 150, asPath: "64514 13335", origin: "e", med: 20, type: "iBGP", igpCost: 2, routerId: "3.3.3.3" }
    ],
    aspath: [
      { id: "P1", neighbor: "Transit-A", weight: 0, localPref: 100, asPath: "64512 3356 174 15169", origin: "i", med: 10, type: "eBGP", igpCost: 4, routerId: "1.1.1.1" },
      { id: "P2", neighbor: "Peer-Direct", weight: 0, localPref: 100, asPath: "15169", origin: "i", med: 100, type: "eBGP", igpCost: 8, routerId: "2.2.2.2" },
      { id: "P3", neighbor: "Transit-B", weight: 0, localPref: 100, asPath: "64513 15169", origin: "i", med: 5, type: "eBGP", igpCost: 2, routerId: "3.3.3.3" }
    ],
    ebgp: [
      { id: "P1", neighbor: "iBGP-Core1", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 10, type: "iBGP", igpCost: 1, routerId: "1.1.1.1" },
      { id: "P2", neighbor: "eBGP-Edge2", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 10, type: "eBGP", igpCost: 20, routerId: "9.9.9.9" },
      { id: "P3", neighbor: "iBGP-Core2", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 10, type: "iBGP", igpCost: 2, routerId: "0.5.5.5" }
    ],
    rid: [
      { id: "P1", neighbor: "Edge-1", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 20, type: "eBGP", igpCost: 5, routerId: "10.0.0.12" },
      { id: "P2", neighbor: "Edge-2", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 20, type: "eBGP", igpCost: 5, routerId: "10.0.0.3" },
      { id: "P3", neighbor: "Edge-3", weight: 0, localPref: 100, asPath: "64512 13335", origin: "i", med: 20, type: "eBGP", igpCost: 5, routerId: "10.0.0.7" }
    ]
  };

  function runBgpBestPath(routes) {
    const originRank = { i: 0, e: 1, "?": 2 };
    const asLen = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;
    const ridVal = (s) => { const v = ipToInt(s); return v === null ? 0xFFFFFFFF : v; };

    const steps = [
      { name: "1. Highest Weight (Cisco)", fn: (r) => r.weight, dir: "max", explain: (v) => `Weight = ${v}` },
      { name: "2. Highest LocalPref", fn: (r) => r.localPref, dir: "max", explain: (v) => `LocalPref = ${v}` },
      { name: "3. Shortest AS-Path", fn: (r) => asLen(r.asPath), dir: "min", explain: (v) => `AS-Path length = ${v}` },
      { name: "4. Lowest Origin (i < e < ?)", fn: (r) => originRank[r.origin] ?? 2, dir: "min", explain: (v) => `Origin rank = ${["IGP (i)", "EGP (e)", "Incomplete (?)"][v]}` },
      { name: "5. Lowest MED", fn: (r) => r.med, dir: "min", explain: (v) => `MED = ${v}` },
      { name: "6. Prefer eBGP over iBGP", fn: (r) => (r.type === "eBGP" ? 0 : 1), dir: "min", explain: (v) => (v === 0 ? "eBGP" : "iBGP") },
      { name: "7. Lowest IGP Cost to Next-Hop", fn: (r) => r.igpCost, dir: "min", explain: (v) => `IGP cost = ${v}` },
      { name: "8. Lowest Router ID (Tie-Breaker)", fn: (r) => ridVal(r.routerId), dir: "min", explain: (v) => `Router ID ${intToIp(v)}` }
    ];

    let alive = [...routes];
    const log = [];
    let decidingStep = "Only 1 route";

    for (const step of steps) {
      if (alive.length <= 1) break;
      const vals = alive.map(step.fn);
      const best = step.dir === "max" ? Math.max(...vals) : Math.min(...vals);
      const nextAlive = alive.filter((r) => step.fn(r) === best);
      const eliminated = alive.length - nextAlive.length;
      log.push({
        step: step.name,
        bestText: step.explain(best),
        remaining: nextAlive.map((r) => r.id),
        eliminated,
        decisive: eliminated > 0 && nextAlive.length === 1
      });
      if (eliminated > 0 && nextAlive.length === 1) decidingStep = step.name;
      alive = nextAlive;
    }

    return { winner: alive[0], log, decidingStep };
  }

  // =========================================================================
  // 5. TCP CONGESTION CONTROL (TAHOE vs RENO)
  // =========================================================================
  function stepTcpCc(cc, event) {
    // cc = { algo: 'tahoe'|'reno', rtt, cwnd, ssthresh, phase, history }
    let { cwnd, ssthresh, phase } = cc;
    const rtt = cc.rtt + 1;
    let note = "";

    if (event === "timeout") {
      ssthresh = Math.max(2, Math.floor(cwnd / 2));
      cwnd = 1;
      phase = "Slow Start";
      note = "Timeout → ssthresh=cwnd/2, cwnd=1";
    } else if (event === "dupack") {
      ssthresh = Math.max(2, Math.floor(cwnd / 2));
      if (cc.algo === "tahoe") {
        cwnd = 1;
        phase = "Slow Start";
        note = "3 Dup-ACK (Tahoe) → cwnd=1";
      } else {
        cwnd = ssthresh;
        phase = "Fast Recovery";
        note = "3 Dup-ACK (Reno) → Fast Recovery (cwnd=ssthresh)";
      }
    } else {
      if (cwnd < ssthresh) {
        cwnd = Math.min(ssthresh, cwnd * 2);
        phase = cwnd >= ssthresh ? "Congestion Avoidance" : "Slow Start";
        note = "Slow Start (×2)";
      } else {
        cwnd = cwnd + 1;
        phase = "Congestion Avoidance";
        note = "AIMD (+1 MSS)";
      }
    }

    return {
      ...cc,
      rtt, cwnd, ssthresh, phase,
      history: [...cc.history, { rtt, cwnd, ssthresh, event, note }]
    };
  }

  function generateCompareCurves(lossEvent = "dupack", lossRtt = 8, totalRtts = 22) {
    let tahoe = { algo: "tahoe", rtt: 0, cwnd: 1, ssthresh: 16, phase: "Slow Start", history: [{ rtt: 0, cwnd: 1, ssthresh: 16, event: "init", note: "Start" }] };
    let reno = { algo: "reno", rtt: 0, cwnd: 1, ssthresh: 16, phase: "Slow Start", history: [{ rtt: 0, cwnd: 1, ssthresh: 16, event: "init", note: "Start" }] };
    for (let r = 1; r <= totalRtts; r++) {
      const ev = r === lossRtt || r === lossRtt + 9 ? lossEvent : "rtt";
      tahoe = stepTcpCc(tahoe, ev);
      reno = stepTcpCc(reno, ev);
    }
    return { tahoe: tahoe.history, reno: reno.history };
  }

  // =========================================================================
  // 6. FIREWALL ACL DEFAULT RULES & MATCHER
  // =========================================================================
  const DEFAULT_FW_RULES = [
    { id: 1, action: "ALLOW", proto: "TCP", srcCidr: "ANY", dstCidr: "ANY", port: 443, note: "HTTPS secure web traffic" },
    { id: 2, action: "ALLOW", proto: "TCP", srcCidr: "ANY", dstCidr: "ANY", port: 80, note: "HTTP web traffic" },
    { id: 3, action: "ALLOW", proto: "UDP", srcCidr: "192.168.1.0/24", dstCidr: "ANY", port: 53, note: "LAN DNS queries" },
    { id: 4, action: "ALLOW", proto: "TCP", srcCidr: "10.0.0.0/8", dstCidr: "192.168.1.42", port: 22, note: "SSH from internal corp net" },
    { id: 5, action: "DENY", proto: "TCP", srcCidr: "ANY", dstCidr: "ANY", port: 23, note: "Block insecure Telnet" },
    { id: 6, action: "ALLOW", proto: "ICMP", srcCidr: "ANY", dstCidr: "ANY", port: 0, note: "Allow Ping (ICMP Echo)" },
    { id: 7, action: "DENY", proto: "ANY", srcCidr: "ANY", dstCidr: "ANY", port: -1, note: "Implicit deny all other" }
  ];

  function matchFirewallRule(rules, pkt) {
    // pkt = { srcIp, dstIp, proto, port }
    const pProto = String(pkt.proto || "TCP").toUpperCase();
    const pPort = Number(pkt.port) || 0;
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      const protoOk = r.proto === "ANY" || r.proto === pProto;
      const portOk = r.port === -1 || r.proto === "ICMP" || pProto === "ICMP" || r.port === pPort;
      const srcOk = ipInCidr(pkt.srcIp || "192.168.1.42", r.srcCidr || "ANY");
      const dstOk = ipInCidr(pkt.dstIp || "93.184.216.34", r.dstCidr || "ANY");
      if (protoOk && portOk && srcOk && dstOk) {
        return { rule: r, index: i };
      }
    }
    return { rule: { id: 0, action: "DENY", proto: "ANY", srcCidr: "ANY", dstCidr: "ANY", port: -1, note: "Default implicit deny" }, index: -1 };
  }

  const NAT_MODES = {
    pat: {
      title: "PAT / NAPT (Port Address Translation — Overload)",
      desc: "Maps thousands of private LAN IP:Port pairs onto ONE public IP using unique ephemeral ports. Used by virtually every home router & cloud NAT Gateway.",
      rows: [
        { inside: "192.168.1.42:51422", translated: "203.0.113.10:40101", remote: "93.184.216.34:443", proto: "TCP" },
        { inside: "192.168.1.18:53210", translated: "203.0.113.10:40102", remote: "8.8.8.8:53", proto: "UDP" },
        { inside: "192.168.1.77:60011", translated: "203.0.113.10:40103", remote: "142.250.190.4:443", proto: "TCP" },
        { inside: "192.168.1.42:55100", translated: "203.0.113.10:40104", remote: "198.51.100.2:22", proto: "TCP" }
      ]
    },
    static: {
      title: "Static NAT (1-to-1 Fixed Mapping)",
      desc: "Permanently binds one private server IP to one dedicated public IP. Ideal for inbound DMZ servers (web, mail, API ingress) needing a stable public address.",
      rows: [
        { inside: "10.0.1.10 (web-01)", translated: "203.0.113.21", remote: "ANY", proto: "ALL" },
        { inside: "10.0.1.11 (mail-01)", translated: "203.0.113.22", remote: "ANY", proto: "ALL" },
        { inside: "10.0.1.12 (vpn-gw)", translated: "203.0.113.23", remote: "ANY", proto: "ALL" }
      ]
    },
    dynamic: {
      title: "Dynamic NAT (Many-to-Many Pool)",
      desc: "Allocates a temporary public IP from a pool (e.g. 203.0.113.30–35) to outbound internal hosts on a first-come, first-served basis. Releases lease on idle timeout.",
      rows: [
        { inside: "192.168.1.42", translated: "203.0.113.30 (Pool #1)", remote: "93.184.216.34", proto: "TCP/UDP" },
        { inside: "192.168.1.55", translated: "203.0.113.31 (Pool #2)", remote: "1.1.1.1", proto: "TCP/UDP" },
        { inside: "UNALLOCATED", translated: "203.0.113.32–35 (Free)", remote: "–", proto: "–" }
      ]
    }
  };

  // =========================================================================
  // 7. HEX PACKET DISSECTOR (6 REAL FRAMES WITH BYTE-LEVEL LINKED RANGES)
  // =========================================================================
  const SAMPLE_PACKETS = {
    http: {
      label: "TCP + HTTP GET Request",
      bytes: (
        "A4 5E 60 C1 88 1F 00 1A 2B 3C 4D 5E 08 00 " +
        "45 00 00 38 1C 46 40 00 40 06 B1 E6 C0 A8 01 2A 5D B8 D8 22 " +
        "C8 DC 00 50 3A 11 0F 01 9B 22 4C 10 50 18 01 F5 8A 21 00 00 " +
        "47 45 54 20 2F 20 48 54 54 50 2F 31 2E 31 0D 0A"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Destination MAC", range: [0, 5], color: "#fbbf24", val: "A4:5E:60:C1:88:1F" },
        { layer: "L2 — Ethernet II", name: "Source MAC", range: [6, 11], color: "#f59e0b", val: "00:1A:2B:3C:4D:5E" },
        { layer: "L2 — Ethernet II", name: "EtherType", range: [12, 13], color: "#fde68a", val: "0x0800 (IPv4)" },
        { layer: "L3 — IPv4", name: "Version / IHL", range: [14, 14], color: "#34d399", val: "4 / 20 bytes (0x45)" },
        { layer: "L3 — IPv4", name: "Total Length", range: [16, 17], color: "#10b981", val: "56 bytes (0x0038)" },
        { layer: "L3 — IPv4", name: "TTL / Protocol", range: [22, 23], color: "#2dd4bf", val: "TTL=64 | Proto=6 (TCP)" },
        { layer: "L3 — IPv4", name: "Source IP", range: [26, 29], color: "#34d399", val: "192.168.1.42" },
        { layer: "L3 — IPv4", name: "Destination IP", range: [30, 33], color: "#38bdf8", val: "93.184.216.34" },
        { layer: "L4 — TCP", name: "Source Port", range: [34, 35], color: "#c084fc", val: "51420 (ephemeral)" },
        { layer: "L4 — TCP", name: "Destination Port", range: [36, 37], color: "#a855f7", val: "80 (HTTP)" },
        { layer: "L4 — TCP", name: "Seq / Ack Numbers", range: [38, 45], color: "#818cf8", val: "Seq=0x3A110F01 Ack=0x9B224C10" },
        { layer: "L4 — TCP", name: "DataOff / Flags", range: [46, 47], color: "#fb7185", val: "20B hdr | [PSH, ACK] (0x18)" },
        { layer: "L4 — TCP", name: "Window Size", range: [48, 49], color: "#f43f5e", val: "501 bytes" },
        { layer: "L7 — HTTP", name: "Request Line", range: [54, 69], color: "#38bdf8", val: "\"GET / HTTP/1.1\\r\\n\"" }
      ]
    },
    tcpsyn: {
      label: "TCP SYN (3-Way Handshake Step 1)",
      bytes: (
        "00 1A 2B 3C 4D 5E A4 5E 60 C1 88 1F 08 00 " +
        "45 00 00 34 4A 12 40 00 40 06 71 A4 C0 A8 01 2A 5D B8 D8 22 " +
        "D1 44 01 BB 6A 3F 90 12 00 00 00 00 80 02 FA F0 2D 19 00 00 " +
        "02 04 05 B4 04 02 03 03 07 01 01 01"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Dst / Src MAC", range: [0, 11], color: "#fbbf24", val: "00:1A:2B:3C:4D:5E ← A4:5E:60:C1:88:1F" },
        { layer: "L2 — Ethernet II", name: "EtherType", range: [12, 13], color: "#fde68a", val: "0x0800 (IPv4)" },
        { layer: "L3 — IPv4", name: "Header (DF, TTL=64, TCP)", range: [14, 25], color: "#34d399", val: "Len=52B | DF=1 | Proto=6 (TCP)" },
        { layer: "L3 — IPv4", name: "Src → Dst IP", range: [26, 33], color: "#10b981", val: "192.168.1.42 → 93.184.216.34" },
        { layer: "L4 — TCP", name: "Src Port → Dst Port", range: [34, 37], color: "#c084fc", val: "53572 → 443 (HTTPS)" },
        { layer: "L4 — TCP", name: "Initial Seq Num (ISN)", range: [38, 41], color: "#818cf8", val: "0x6A3F9012 (random)" },
        { layer: "L4 — TCP", name: "Ack Number", range: [42, 45], color: "#64748b", val: "0 (no ACK yet)" },
        { layer: "L4 — TCP", name: "DataOff=8 (32B) / SYN", range: [46, 47], color: "#fb7185", val: "Flags: [SYN] (0x02)" },
        { layer: "L4 — TCP", name: "Window Size", range: [48, 49], color: "#f43f5e", val: "64240 bytes" },
        { layer: "L4 — TCP Options", name: "MSS Option", range: [54, 57], color: "#2dd4bf", val: "Max Segment Size = 1460 bytes" },
        { layer: "L4 — TCP Options", name: "SACK Permitted", range: [58, 59], color: "#38bdf8", val: "Selective ACK enabled (RFC 2018)" },
        { layer: "L4 — TCP Options", name: "Window Scale + NOPs", range: [60, 65], color: "#a855f7", val: "Shift=7 (×128 multiplier)" }
      ]
    },
    tls: {
      label: "TLS 1.3 ClientHello (SNI: example.com)",
      bytes: (
        "00 1A 2B 3C 4D 5E A4 5E 60 C1 88 1F 08 00 " +
        "45 00 00 7B 4A 13 40 00 40 06 71 5C C0 A8 01 2A 5D B8 D8 22 " +
        "D1 44 01 BB 6A 3F 90 13 88 01 23 45 50 18 FA F0 91 2C 00 00 " +
        "16 03 01 00 4E 01 00 00 4A 03 03 " +
        "A1 B2 C3 D4 E5 F6 07 18 29 3A 4B 5C 6D 7E 8F 90 " +
        "11 22 33 44 55 66 77 88 99 AA BB CC DD EE FF 00 " +
        "00 00 06 13 01 13 02 13 03 01 00 00 1B " +
        "00 00 00 10 00 0E 00 00 0B 65 78 61 6D 70 6C 65 2E 63 6F 6D " +
        "00 2B 00 03 02 03 04"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Ethernet Header", range: [0, 13], color: "#fbbf24", val: "IPv4 (0x0800)" },
        { layer: "L3 — IPv4", name: "IPv4 Header", range: [14, 33], color: "#34d399", val: "192.168.1.42 → 93.184.216.34 | Len=123B" },
        { layer: "L4 — TCP", name: "TCP Header", range: [34, 53], color: "#c084fc", val: "53572 → 443 | [PSH, ACK]" },
        { layer: "L6 — TLS Record", name: "Content Type & Version", range: [54, 56], color: "#38bdf8", val: "0x16 Handshake | 0x0301 legacy TLS1.0" },
        { layer: "L6 — TLS Record", name: "Record Length", range: [57, 58], color: "#0ea5e9", val: "78 bytes (0x004E)" },
        { layer: "L6 — ClientHello", name: "Msg Type & Length", range: [59, 62], color: "#818cf8", val: "0x01 ClientHello | 74 bytes" },
        { layer: "L6 — ClientHello", name: "Legacy Version", range: [63, 64], color: "#6366f1", val: "0x0303 (TLS 1.2 compat)" },
        { layer: "L6 — ClientHello", name: "Client Random (32B)", range: [65, 96], color: "#a855f7", val: "32-byte CSPRNG nonce (freshness)" },
        { layer: "L6 — ClientHello", name: "Cipher Suites (TLS 1.3)", range: [98, 105], color: "#fb7185", val: "AES_128_GCM, AES_256_GCM, CHACHA20" },
        { layer: "L6 — Extensions", name: "SNI (server_name)", range: [110, 129], color: "#34d399", val: "Type 0x0000 → \"example.com\"" },
        { layer: "L6 — Extensions", name: "supported_versions", range: [130, 136], color: "#fbbf24", val: "Type 0x002B → TLS 1.3 (0x0304)" }
      ]
    },
    dns: {
      label: "UDP + DNS Query (example.com)",
      bytes: (
        "FF FF FF FF FF FF A4 5E 60 C1 88 1F 08 00 " +
        "45 00 00 39 00 01 00 00 40 11 7C C0 C0 A8 01 2A 08 08 08 08 " +
        "CF E2 00 35 00 25 4F 12 " +
        "1A 2B 01 00 00 01 00 00 00 00 00 00 " +
        "07 65 78 61 6D 70 6C 65 03 63 6F 6D 00 00 01 00 01"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Ethernet Header", range: [0, 13], color: "#fbbf24", val: "Src A4:5E:60:C1:88:1F | IPv4" },
        { layer: "L3 — IPv4", name: "Src → Dst IP (Proto 17)", range: [26, 33], color: "#34d399", val: "192.168.1.42 → 8.8.8.8 (UDP)" },
        { layer: "L4 — UDP", name: "Ports (Src → 53)", range: [34, 37], color: "#c084fc", val: "53218 → 53 (DNS)" },
        { layer: "L4 — UDP", name: "Length / Checksum", range: [38, 41], color: "#818cf8", val: "Len=37B | Csum=0x4F12" },
        { layer: "L7 — DNS", name: "TxID & Flags", range: [42, 45], color: "#38bdf8", val: "TxID=0x1A2B | RD=1 (Recursion Desired)" },
        { layer: "L7 — DNS", name: "Counts (QD/AN/NS/AR)", range: [46, 53], color: "#0ea5e9", val: "QD=1 AN=0 NS=0 AR=0" },
        { layer: "L7 — DNS", name: "Question Name", range: [54, 66], color: "#2dd4bf", val: "example.com (length-prefixed labels)" },
        { layer: "L7 — DNS", name: "QTYPE / QCLASS", range: [67, 70], color: "#fb7185", val: "Type A (1) | Class IN (1)" }
      ]
    },
    arp: {
      label: "ARP Who-Has Request",
      bytes: (
        "FF FF FF FF FF FF A4 5E 60 C1 88 1F 08 06 " +
        "00 01 08 00 06 04 00 01 " +
        "A4 5E 60 C1 88 1F C0 A8 01 2A " +
        "00 00 00 00 00 00 C0 A8 01 01"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Broadcast Dst MAC", range: [0, 5], color: "#fbbf24", val: "FF:FF:FF:FF:FF:FF (all LAN nodes)" },
        { layer: "L2 — Ethernet II", name: "Source MAC", range: [6, 11], color: "#f59e0b", val: "A4:5E:60:C1:88:1F" },
        { layer: "L2 — Ethernet II", name: "EtherType", range: [12, 13], color: "#fde68a", val: "0x0806 (ARP)" },
        { layer: "L2.5 — ARP", name: "HW/Proto/Len", range: [14, 19], color: "#34d399", val: "Ethernet (1), IPv4 (0x0800), 6/4" },
        { layer: "L2.5 — ARP", name: "Opcode", range: [20, 21], color: "#fb7185", val: "1 (Who-Has Request)" },
        { layer: "L2.5 — ARP", name: "Sender MAC / IP", range: [22, 31], color: "#38bdf8", val: "A4:5E:60:C1:88:1F / 192.168.1.42" },
        { layer: "L2.5 — ARP", name: "Target MAC (unknown)", range: [32, 37], color: "#64748b", val: "00:00:00:00:00:00" },
        { layer: "L2.5 — ARP", name: "Target IP", range: [38, 41], color: "#c084fc", val: "192.168.1.1 (Default Gateway)" }
      ]
    },
    icmp: {
      label: "ICMP Echo Request (Ping)",
      bytes: (
        "00 1A 2B 3C 4D 5E A4 5E 60 C1 88 1F 08 00 " +
        "45 00 00 22 04 D2 00 00 40 01 5A 21 C0 A8 01 2A 08 08 08 08 " +
        "08 00 4D 5B 00 01 00 01 61 62 63 64 65 66"
      ).split(" "),
      fields: [
        { layer: "L2 — Ethernet II", name: "Ethernet Header", range: [0, 13], color: "#fbbf24", val: "Dst 00:1A:2B:3C:4D:5E | IPv4" },
        { layer: "L3 — IPv4", name: "Protocol / TTL", range: [22, 23], color: "#34d399", val: "TTL=64 | Proto=1 (ICMP)" },
        { layer: "L3 — IPv4", name: "Src → Dst IP", range: [26, 33], color: "#10b981", val: "192.168.1.42 → 8.8.8.8" },
        { layer: "L3 — ICMP", name: "Type / Code", range: [34, 35], color: "#fb7185", val: "Type 8 (Echo Req), Code 0" },
        { layer: "L3 — ICMP", name: "Checksum", range: [36, 37], color: "#818cf8", val: "0x4D5B" },
        { layer: "L3 — ICMP", name: "Identifier / Seq", range: [38, 41], color: "#38bdf8", val: "ID=1 | Seq=1" },
        { layer: "L3 — ICMP", name: "Payload Data", range: [42, 47], color: "#2dd4bf", val: "\"abcdef\"" }
      ]
    }
  };

  global.NetEngines = {
    ipToInt, intToIp, intToBin, ipInCidr, calcCIDR, splitSubnets, allocateVLSM,
    analyzeIPv6,
    OSI_LAYERS, HEADER_SPECS,
    DEFAULT_TOPO, runDijkstra, runBellmanFordRounds, BGP_SCENARIOS, runBgpBestPath,
    stepTcpCc, generateCompareCurves,
    DEFAULT_FW_RULES, matchFirewallRule, NAT_MODES,
    SAMPLE_PACKETS
  };
})(window);
