/* ============================================================================
   Net Studio — Interactive UI Controller, Terminal Engine & Visualizations
   ============================================================================ */
(function () {
  "use strict";

  const {
    calcCIDR, splitSubnets, allocateVLSM, analyzeIPv6,
    OSI_LAYERS, HEADER_SPECS,
    DEFAULT_TOPO, runDijkstra, runBellmanFordRounds, BGP_SCENARIOS, runBgpBestPath,
    stepTcpCc, generateCompareCurves,
    DEFAULT_FW_RULES, matchFirewallRule, NAT_MODES,
    SAMPLE_PACKETS
  } = NetEngines;

  const cloneEdges = () => DEFAULT_TOPO.edges.map((e) => ({ ...e }));
  const cloneFw = () => DEFAULT_FW_RULES.map((r) => ({ ...r }));

  const makeInitCc = (algo = "reno") => ({
    algo, rtt: 0, cwnd: 1, ssthresh: 16, phase: "Slow Start",
    history: [{ rtt: 0, cwnd: 1, ssthresh: 16, event: "init", note: "Start" }]
  });

  const state = {
    view: "cli",
    cmdHistory: [],
    histIdx: -1,
    activeOsi: 7,
    activeHdr: "ipv4",
    selectedHdrField: null,

    // TCP Congestion Control & Sliding Window
    cc: makeInitCc("reno"),
    ccCompare: false,
    ccTimer: null,
    swMode: "gbn",
    swBase: 0,
    swNext: 0,
    swWin: 4,
    swTotal: 10,
    swStates: Array(10).fill("idle"), // idle | sent | lost | buffered | acked
    swLogs: ["Sliding window ready (N = 4). Click 'Send Next' to transmit frames 0–3."],

    // Routing
    edges: cloneEdges(),
    bfRounds: [],
    bfIdx: 0,
    bgpRoutes: BGP_SCENARIOS.localpref.map((r) => ({ ...r })),

    // Firewall & NAT
    fwRules: cloneFw(),
    fwLastHitIdx: -1,
    natMode: "pat",

    // Dissector
    pktKey: "http",
    pktPinnedField: -1,

    // Tutorial & Ref
    tutIndex: 0,
    refCat: "all",
    completedLessons: new Set(JSON.parse(localStorage.getItem("netStudioDone") || "[]"))
  };

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function toast(msg, kind = "info") {
    const wrap = document.getElementById("toastWrap");
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  // ---- Navigation ----
  const VIEWS = ["cli", "osi", "subnet", "tcp", "routing", "app", "firewall", "dissector"];
  function switchView(v) {
    state.view = v;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
    document.querySelectorAll(".view").forEach((el) => el.classList.toggle("active", el.id === `view-${v}`));
    if (v === "osi") { renderOsi(); renderHeaderSpec(); }
    if (v === "subnet") { renderCidr(); renderSplits(); renderVlsm(); renderIpv6(); }
    if (v === "tcp") { renderCc(); renderSlidingWindow(); }
    if (v === "routing") { renderEdgeEditor(); renderRouting(); recomputeBf(false); renderBgp(); }
    if (v === "app") { renderWaterfall(); }
    if (v === "firewall") { renderFirewall(); renderNat(); }
    if (v === "dissector") { renderDissector(); }
  }
  document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
  document.getElementById("btnToggleNav").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("is-collapsed"));

  // ===========================================================================
  // 1. REAL INLINE CLI TERMINAL (BLINKING CURSOR + TAB AUTOCOMPLETE)
  // ===========================================================================
  const termOutput = document.getElementById("termOutput");
  const termInput = document.getElementById("termInput");
  const realTerminal = document.getElementById("realTerminal");
  let activePromptEl = null;

  const CLI_CMDS = [
    "help", "clear", "ping", "traceroute", "mtr", "dig", "nslookup",
    "curl", "ss", "ip", "ifconfig", "arp", "route", "netstat",
    "iptables", "ipv6", "vlsm", "whois", "subnet", "history"
  ];

  function renderActivePrompt() {
    if (activePromptEl) activePromptEl.remove();
    const wrap = document.createElement("div");
    wrap.className = "term-line";
    wrap.innerHTML = `<span class="term-prompt">net@studio:~$</span><span class="term-active-line">${esc(termInput.value)}</span><span class="term-cursor"></span>`;
    activePromptEl = wrap;
    termOutput.appendChild(wrap);
    termOutput.scrollTop = termOutput.scrollHeight;
  }

  function printTerm(cls, text) {
    const div = document.createElement("div");
    div.className = `term-line ${cls || ""}`;
    div.textContent = text;
    if (activePromptEl && activePromptEl.parentElement === termOutput) termOutput.insertBefore(div, activePromptEl);
    else termOutput.appendChild(div);
    termOutput.scrollTop = termOutput.scrollHeight;
  }

  realTerminal.addEventListener("click", () => termInput.focus({ preventScroll: true }));
  termInput.addEventListener("input", () => {
    if (!activePromptEl) renderActivePrompt();
    activePromptEl.querySelector(".term-active-line").textContent = termInput.value;
    termOutput.scrollTop = termOutput.scrollHeight;
  });

  function execCmd(raw) {
    const line = raw.trim();
    if (line) { state.cmdHistory.push(line); state.histIdx = state.cmdHistory.length; }
    printTerm("cmd", `net@studio:~$ ${line}`);
    if (!line) return;
    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts[1] || "";
    const arg2 = parts[2] || "";

    switch (cmd) {
      case "help":
        printTerm("ok", "Network CLI Commands (Tab to autocomplete, ↑/↓ for history):");
        printTerm("dim", "  ping <host>                 ICMP Echo diagnostics");
        printTerm("dim", "  traceroute <host>           Trace router hops via TTL");
        printTerm("dim", "  mtr <host>                  Combined ping + traceroute loss report");
        printTerm("dim", "  dig / nslookup <domain>     DNS resolution (A, AAAA, TTL)");
        printTerm("dim", "  curl [-v] <url>             HTTP/3 GET (-v shows TLS 1.3 + headers)");
        printTerm("dim", "  ss -tulpn                   Listening & active sockets with PIDs");
        printTerm("dim", "  ip [addr|route|link]        Interface / routing table inspection");
        printTerm("dim", "  iptables -L                 Dump live Firewall ACL rules (Lab 7)");
        printTerm("dim", "  arp -a                      Inspect IP-to-MAC ARP cache");
        printTerm("dim", "  netstat / route             Legacy socket / route tables");
        printTerm("dim", "  subnet <ip/cidr>            Quick IPv4 CIDR calculator");
        printTerm("dim", "  vlsm <cidr> <h1,h2,...>     Optimal largest-first VLSM allocator");
        printTerm("dim", "  ipv6 <addr>                 Compress, expand & classify IPv6");
        printTerm("dim", "  whois <domain>              Simulated domain WHOIS & ASN info");
        printTerm("dim", "  history / clear             Command history / clear console");
        break;
      case "clear":
        termOutput.innerHTML = "";
        activePromptEl = null;
        break;
      case "ping": {
        const host = arg || "8.8.8.8";
        printTerm("", `PING ${host}: 56 data bytes`);
        [11.4, 10.9, 12.1, 11.2].forEach((ms, i) => printTerm("ok", `64 bytes from ${host}: icmp_seq=${i + 1} ttl=57 time=${ms} ms`));
        printTerm("dim", `--- ${host} ping statistics: 4 transmitted, 4 received, 0% packet loss, avg 11.4 ms ---`);
        break;
      }
      case "traceroute": {
        const host = arg || "example.com";
        printTerm("", `traceroute to ${host} (93.184.216.34), 30 hops max:`);
        [
          " 1  192.168.1.1      1.2 ms  (Local Gateway)",
          " 2  10.14.0.1        6.4 ms  (ISP Access — CGNAT)",
          " 3  172.20.44.9      11.8 ms (Core Backbone AS3356)",
          " 4  93.184.216.34    18.3 ms (Edgecast POP Anycast)"
        ].forEach((h) => printTerm("dim", h));
        break;
      }
      case "mtr": {
        const host = arg || "example.com";
        printTerm("ok", `HOST: net-studio               Loss%   Snt   Last   Avg  Best  Wrst StDev`);
        [
          `  1.|-- 192.168.1.1             0.0%    10    1.1   1.2   0.9   1.7   0.2`,
          `  2.|-- 10.14.0.1               0.0%    10    6.3   6.5   5.8   7.9   0.6`,
          `  3.|-- core-ixp.transit.net   10.0%    10   11.9  12.4  11.1  18.2   1.9  (ICMP rate-limit)`,
          `  4.|-- ${host.padEnd(23, " ")} 0.0%    10   18.1  18.4  17.6  20.1   0.7`
        ].forEach((l) => printTerm(l.includes("10.0%") ? "warn" : "dim", l));
        printTerm("dim", "Note: 0% loss at final hop means transient loss at hop 3 is control-plane rate-limiting, not congestion.");
        break;
      }
      case "dig":
      case "nslookup": {
        const dom = arg || "example.com";
        printTerm("ok", `;; ANSWER SECTION for ${dom}:`);
        printTerm("", `${dom}.   300   IN   A     93.184.216.34`);
        printTerm("", `${dom}.   300   IN   AAAA  2606:2800:220:1:248:1893:25c8:1946`);
        printTerm("dim", `;; Flags: qr rd ra ad (DNSSEC validated) ;; Query time: 14 msec ;; SERVER: 8.8.8.8#53`);
        break;
      }
      case "curl": {
        const verbose = arg === "-v" || arg === "--verbose";
        const url = (verbose ? arg2 : arg) || "https://example.com";
        if (verbose) {
          printTerm("dim", `* Connected to ${url.replace(/^https?:\/\//, "").split("/")[0]} (93.184.216.34) port 443`);
          printTerm("dim", `* ALPN: offers h3, h2, http/1.1`);
          printTerm("ok", `* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 (ECDHE X25519)`);
          printTerm("dim", `* Server certificate: subject=CN=example.com; verify ok`);
          printTerm("dim", `> GET / HTTP/3\n> host: ${url.replace(/^https?:\/\//, "").split("/")[0]}\n> user-agent: net-studio-curl/8.6`);
          printTerm("ok", `< HTTP/3 200 OK`);
          printTerm("dim", `< content-type: text/html; charset=UTF-8\n< alt-svc: h3=":443"; ma=86400\n< strict-transport-security: max-age=31536000\n< server: edge-cdn-anycast\n\n<!doctype html><html><body>Hello from Net Studio!</body></html>`);
        } else {
          printTerm("ok", `HTTP/3 200 OK (QUIC + TLS 1.3) — ${url}`);
          printTerm("dim", `<!doctype html><html><body>Hello from Net Studio! (tip: try curl -v ${url})</body></html>`);
        }
        break;
      }
      case "ss":
        printTerm("ok", "Netid State  Recv-Q Send-Q Local Address:Port   Peer Address:Port  Process");
        printTerm("", "tcp   LISTEN 0      128    0.0.0.0:22           0.0.0.0:*          users:((\"sshd\",pid=812))");
        printTerm("", "tcp   LISTEN 0      511    0.0.0.0:80           0.0.0.0:*          users:((\"nginx\",pid=1042))");
        printTerm("", "tcp   LISTEN 0      511    [::]:443             [::]:*             users:((\"nginx\",pid=1042))");
        printTerm("", "udp   UNCONN 0      0      0.0.0.0:51820        0.0.0.0:*          users:((\"wireguard\",pid=301))");
        printTerm("", "tcp   ESTAB  0      0      192.168.1.42:51422   93.184.216.34:443  users:((\"curl\",pid=2491))");
        break;
      case "ip":
      case "ifconfig":
        if (arg.toLowerCase() === "route" || arg.toLowerCase() === "r") {
          printTerm("ok", "default via 192.168.1.1 dev eth0 proto dhcp metric 100");
          printTerm("", "10.8.0.0/24 dev wg0 proto kernel scope link src 10.8.0.2");
          printTerm("", "192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.42 metric 100");
        } else if (arg.toLowerCase() === "link") {
          printTerm("", "1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN link/loopback 00:00:00:00:00:00");
          printTerm("", "2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP link/ether a4:5e:60:c1:88:1f");
          printTerm("", "3: wg0: <POINTOPOINT,NOARP,UP> mtu 1420 state UNKNOWN link/none");
        } else {
          printTerm("", "2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP");
          printTerm("", "    link/ether a4:5e:60:c1:88:1f brd ff:ff:ff:ff:ff:ff");
          printTerm("", "    inet 192.168.1.42/24 brd 192.168.1.255 scope global eth0");
          printTerm("", "    inet6 fe80::a65e:60ff:fec1:881f/64 scope link");
          printTerm("", "3: wg0: <POINTOPOINT,UP> mtu 1420 inet 10.8.0.2/24 (WireGuard)");
        }
        break;
      case "iptables":
        printTerm("ok", "Chain INPUT (policy DROP) — synced live with Firewall Lab:");
        printTerm("dim", "#   target   prot  source           destination      dpt / note");
        state.fwRules.forEach((r, i) => {
          const portTxt = r.port === -1 ? "any" : r.port === 0 ? "-" : `dpt:${r.port}`;
          const cls = r.action === "ALLOW" ? "" : "warn";
          printTerm(cls, `${String(i + 1).padEnd(3)} ${r.action.padEnd(8)} ${r.proto.padEnd(5)} ${(r.srcCidr || "ANY").padEnd(16)} ${(r.dstCidr || "ANY").padEnd(16)} ${portTxt}  /* ${r.note} */`);
        });
        break;
      case "arp":
        printTerm("", "IP Address       MAC Address         Interface");
        printTerm("", "192.168.1.1      00:1a:2b:3c:4d:5e   eth0 (dynamic)");
        printTerm("", "192.168.1.18     3c:52:82:99:12:aa   eth0 (dynamic)");
        printTerm("", "192.168.1.255    ff:ff:ff:ff:ff:ff   eth0 (static)");
        break;
      case "route":
        printTerm("", "Destination      Gateway         Genmask          Iface");
        printTerm("", "0.0.0.0          192.168.1.1     0.0.0.0          eth0");
        printTerm("", "10.8.0.0         0.0.0.0         255.255.255.0    wg0");
        printTerm("", "192.168.1.0      0.0.0.0         255.255.255.0    eth0");
        break;
      case "netstat":
        printTerm("", "Proto  Local Address        Foreign Address      State");
        printTerm("", "TCP    192.168.1.42:51422   93.184.216.34:443    ESTABLISHED");
        printTerm("", "TCP    192.168.1.42:55100   198.51.100.2:22      ESTABLISHED");
        printTerm("", "UDP    192.168.1.42:53210   8.8.8.8:53           OPEN");
        break;
      case "subnet": {
        const res = calcCIDR(arg || "192.168.10.45/26");
        if (!res.ok) printTerm("err", res.error);
        else printTerm("ok", `Net: ${res.network}/${res.prefix} | Mask: ${res.mask} | Bcast: ${res.broadcast} | Usable: ${res.firstHost} - ${res.lastHost} (${res.usableHosts} hosts) | ${res.scope}`);
        break;
      }
      case "vlsm": {
        const base = arg || "192.168.10.0/24";
        const reqs = parts.slice(2).join(" ") || "100,50,20,2";
        const res = allocateVLSM(base, reqs);
        if (!res.ok) { printTerm("err", res.error); break; }
        printTerm("ok", `VLSM for ${res.base.network}/${res.base.prefix} (${res.spaceUsedPct}% allocated, ${res.freeAddrs} free IPs):`);
        res.allocations.forEach((a) => {
          printTerm("", `  ${a.label.padEnd(10)} ${a.cidr.padEnd(18)} req=${String(a.needed).padEnd(4)} usable=${String(a.usable).padEnd(4)} waste=${String(a.waste).padEnd(4)} (${a.first}–${a.last})`);
        });
        if (res.overflow.length) printTerm("err", `  OVERFLOW: ${res.overflow.map((o) => `${o.label}(${o.needed})`).join(", ")} did not fit!`);
        break;
      }
      case "ipv6": {
        const res = analyzeIPv6(arg || "2001:0db8:0000:0000:0000:ff00:0042:8329");
        if (!res.ok) { printTerm("err", res.error); break; }
        printTerm("ok", `Compressed : ${res.compressed}`);
        printTerm("", `Expanded   : ${res.expanded}`);
        printTerm("", `Type / RFC : ${res.type} [${res.rfc}]`);
        printTerm("dim", `Scope      : ${res.scope}`);
        printTerm("dim", `Sol-Node MC: ${res.solicitedNode}`);
        break;
      }
      case "whois": {
        const dom = (arg || "example.com").replace(/^https?:\/\//, "").split("/")[0];
        printTerm("ok", `WHOIS Record for ${dom}:`);
        printTerm("dim", `  Domain Name     : ${dom.toUpperCase()}`);
        printTerm("dim", `  Registrar       : IANA / Simulated Registrar LLC`);
        printTerm("dim", `  Origin AS       : AS15133 (Edgecast Inc.)`);
        printTerm("dim", `  Name Servers    : A.IANA-SERVERS.NET, B.IANA-SERVERS.NET`);
        printTerm("dim", `  DNSSEC          : signedDelegation (RRSIG valid)`);
        printTerm("dim", `  Status          : clientTransferProhibited`);
        break;
      }
      case "history":
        state.cmdHistory.forEach((c, i) => printTerm("dim", `  ${i + 1}  ${c}`));
        break;
      default:
        printTerm("err", `net-cli: ${cmd}: command not found (try 'help')`);
    }
  }

  termInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const v = termInput.value; termInput.value = ""; execCmd(v); renderActivePrompt();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const matches = CLI_CMDS.filter((c) => c.startsWith(termInput.value.toLowerCase()));
      if (matches.length === 1) { termInput.value = matches[0] + " "; renderActivePrompt(); }
      else if (matches.length > 1) { printTerm("dim", matches.join("  ")); renderActivePrompt(); }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (state.histIdx > 0) { state.histIdx--; termInput.value = state.cmdHistory[state.histIdx]; renderActivePrompt(); }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (state.histIdx < state.cmdHistory.length - 1) { state.histIdx++; termInput.value = state.cmdHistory[state.histIdx]; }
      else { state.histIdx = state.cmdHistory.length; termInput.value = ""; }
      renderActivePrompt();
    }
  });
  document.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => { execCmd(b.dataset.cmd); renderActivePrompt(); termInput.focus({ preventScroll: true }); }));
  document.getElementById("btnClearTerm").addEventListener("click", () => { termOutput.innerHTML = ""; activePromptEl = null; renderActivePrompt(); termInput.focus({ preventScroll: true }); });

  // ===========================================================================
  // 2. OSI & REAL BYTE-HEADER FIELD BREAKDOWNS
  // ===========================================================================
  function renderOsi() {
    document.getElementById("osiStackBody").innerHTML = OSI_LAYERS.map((l) => `
      <div class="osi-layer${l.num === state.activeOsi ? " active" : ""}" data-l="${l.num}">
        <span class="osi-num" style="background:${l.color}">L${l.num}</span>
        <span class="osi-name">${esc(l.name)}</span>
        <span class="osi-tcp">${esc(l.tcpip)}</span>
      </div>
    `).join("");
    document.querySelectorAll(".osi-layer").forEach((el) => el.addEventListener("click", () => {
      state.activeOsi = parseInt(el.dataset.l, 10);
      renderOsi();
    }));

    const cur = OSI_LAYERS.find((l) => l.num === state.activeOsi) || OSI_LAYERS[0];
    document.getElementById("osiPduTag").textContent = `PDU: ${cur.pdu}`;
    document.getElementById("osiDetailBox").innerHTML = `
      <strong>Layer ${cur.num} — ${esc(cur.name)}</strong> (TCP/IP: ${esc(cur.tcpip)})<br>
      <span style="color:#cbd5e1">${esc(cur.desc)}</span><br>
      <strong>Protocols:</strong> ${esc(cur.protocols)}<br>
      <strong>Devices:</strong> ${esc(cur.devices)}
    `;
    const activeLayers = OSI_LAYERS.filter((l) => l.num >= state.activeOsi).reverse();
    document.getElementById("encapStrip").innerHTML =
      activeLayers.map((l) => `<div class="encap-box" style="background:${l.color}">${esc(l.header)}</div>`).join("") +
      `<div class="encap-box" style="background:#e2e8f0">Payload</div>`;
  }

  function renderHeaderSpec() {
    const spec = HEADER_SPECS[state.activeHdr] || HEADER_SPECS.ipv4;
    document.getElementById("hdrTotalTag").textContent = spec.total;
    document.querySelectorAll("#hdrTabs .sub-tab").forEach((t) => t.classList.toggle("active", t.dataset.hdr === state.activeHdr));

    const showRuler = state.activeHdr !== "eth";
    let html = showRuler ? `<div class="bit-ruler">${Array.from({ length: 32 }, (_, i) => `<span>${i}</span>`).join("")}</div>` : "";
    const flatFields = [];
    spec.rows.forEach((row) => {
      html += `<div class="hdr-row">`;
      row.forEach((f) => {
        const idx = flatFields.length;
        flatFields.push(f);
        const sel = state.selectedHdrField === idx ? " selected" : "";
        html += `<button type="button" class="hdr-field${sel}" data-hf="${idx}" style="grid-column:span ${f.span};background:${f.color}" title="${esc(f.name)} (${esc(f.bits)})">${esc(f.name)}<small>${esc(f.bits)}</small></button>`;
      });
      html += `</div>`;
    });
    document.getElementById("hdrBitGrid").innerHTML = html;

    const chosen = flatFields[state.selectedHdrField ?? 0] || flatFields[0];
    document.getElementById("hdrFieldDetail").innerHTML = `
      <strong style="color:${chosen.color}">${esc(chosen.name)}</strong> (${esc(chosen.bits)}) &nbsp;|&nbsp; Sample: <code style="color:#fde68a">${esc(chosen.val)}</code><br>
      <span style="color:#cbd5e1">${esc(chosen.desc)}</span>
    `;
    document.querySelectorAll("#hdrBitGrid .hdr-field").forEach((b) => b.addEventListener("click", () => {
      state.selectedHdrField = parseInt(b.dataset.hf, 10);
      renderHeaderSpec();
    }));
  }

  document.getElementById("hdrTabs").addEventListener("click", (e) => {
    const b = e.target.closest(".sub-tab");
    if (!b) return;
    state.activeHdr = b.dataset.hdr;
    state.selectedHdrField = 0;
    renderHeaderSpec();
  });
  document.getElementById("btnEncapPlay").addEventListener("click", () => {
    let n = 7;
    const t = setInterval(() => {
      state.activeOsi = n; renderOsi(); n--;
      if (n < 1) { clearInterval(t); toast("Frame encapsulated to physical bits (L7 → L1)!", "ok"); }
    }, 320);
  });

  // ===========================================================================
  // 3. IPv4 CIDR, VLSM DESIGNER & IPv6 LAB
  // ===========================================================================
  function renderCidr() {
    const res = calcCIDR(document.getElementById("cidrInput").value);
    const out = document.getElementById("cidrOutput");
    if (!res.ok) { out.innerHTML = `<div class="tag err">${esc(res.error)}</div>`; return; }
    out.innerHTML = [
      ["Network ID", `${res.network}/${res.prefix}`],
      ["Subnet Mask", res.mask],
      ["Wildcard Mask", res.wildcard],
      ["Broadcast", res.broadcast],
      ["First Host", res.firstHost],
      ["Last Host", res.lastHost],
      ["Usable Hosts", res.usableHosts.toLocaleString()],
      ["Class / Scope", `Class ${res.ipClass} · ${res.scope}`]
    ].map(([k, v]) => `<div class="cidr-stat"><span>${k}</span><strong>${esc(v)}</strong></div>`).join("");
    document.getElementById("cidrBinary").innerHTML = `
      IP Binary   : <span style="color:#38bdf8">${res.ipBin}</span><br>
      Mask Binary : <span style="color:#34d399">${res.maskBin}</span>
    `;
  }

  function renderSplits() {
    const base = calcCIDR(document.getElementById("cidrInput").value);
    const tp = parseInt(document.getElementById("splitPrefix").value, 10) || 28;
    const wrap = document.getElementById("subnetSplitBody");
    if (!base.ok || tp <= base.prefix || tp > 32) {
      wrap.innerHTML = `<div class="tag err">Target prefix must be between /${(base.prefix || 0) + 1} and /32</div>`;
      return;
    }
    const { totalCount, subnets } = splitSubnets(base, tp, 16);
    let html = `<table class="mono-table"><thead><tr><th>#</th><th>SUBNET</th><th>HOST RANGE</th><th>BROADCAST</th><th>USABLE</th></tr></thead><tbody>`;
    subnets.forEach((s) => { html += `<tr><td>${s.index}</td><td style="color:#38bdf8">${s.cidr}</td><td>${s.first} – ${s.last}</td><td>${s.broadcast}</td><td>${s.usable}</td></tr>`; });
    html += `</tbody></table>`;
    if (totalCount > 16) html += `<div class="term-line dim" style="margin-top:6px">Showing first 16 of ${totalCount.toLocaleString()} subnets.</div>`;
    wrap.innerHTML = html;
  }

  const VLSM_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#c084fc", "#fb7185", "#2dd4bf", "#818cf8", "#f97316"];
  function renderVlsm() {
    const res = allocateVLSM(document.getElementById("vlsmBase").value, document.getElementById("vlsmReqs").value);
    const tag = document.getElementById("vlsmSummaryTag");
    const bar = document.getElementById("vlsmBar");
    const body = document.getElementById("vlsmBody");
    if (!res.ok) {
      tag.className = "tag err"; tag.textContent = "Error";
      bar.innerHTML = "";
      body.innerHTML = `<div class="tag err">${esc(res.error)}</div>`;
      return;
    }
    tag.className = res.overflow.length ? "tag err" : "tag ok";
    tag.textContent = `${res.spaceUsedPct}% allocated · ${res.hostEfficiencyPct}% efficiency · ${res.freeAddrs} free`;

    bar.innerHTML = res.allocations.map((a, i) => `
      <div class="vlsm-seg" style="width:${Math.max(a.widthPct, 1.5)}%;background:${VLSM_COLORS[i % VLSM_COLORS.length]}" title="${esc(a.label)}: ${a.cidr} (${a.needed}/${a.usable} usable)">
        ${a.widthPct >= 7 ? esc(a.label) : ""}
      </div>
    `).join("") + (res.freeAddrs > 0 ? `<div class="vlsm-seg" style="flex:1;background:#1e293b;color:#94a3b8" title="Unallocated free space">${res.freeAddrs} free</div>` : "");

    let html = `<table class="mono-table"><thead><tr><th>NAME</th><th>CIDR</th><th>MASK</th><th>USABLE RANGE</th><th>BROADCAST</th><th>REQ / USABLE</th><th>WASTE</th><th>UTILIZATION</th></tr></thead><tbody>`;
    res.allocations.forEach((a, i) => {
      const col = VLSM_COLORS[i % VLSM_COLORS.length];
      html += `<tr>
        <td style="color:${col};font-weight:700">${esc(a.label)}</td>
        <td style="color:#f8fafc">${a.cidr}</td>
        <td>${a.mask}</td>
        <td>${a.first} – ${a.last}</td>
        <td>${a.broadcast}</td>
        <td>${a.needed} / ${a.usable}</td>
        <td style="color:${a.waste > a.needed ? "#fbbf24" : "#94a3b8"}">${a.waste}</td>
        <td><span class="util-track"><span class="util-fill" style="width:${Math.min(100, a.utilPct)}%;background:${col}"></span></span>${a.utilPct}%</td>
      </tr>`;
    });
    html += `</tbody></table>`;
    if (res.overflow.length) {
      html += `<div class="tag err" style="margin-top:8px">Insufficient space for: ${res.overflow.map((o) => `${esc(o.label)} (${o.needed} hosts)`).join(", ")}</div>`;
    }
    body.innerHTML = html;
  }

  function renderIpv6() {
    const res = analyzeIPv6(document.getElementById("v6Input").value);
    const tag = document.getElementById("v6TypeTag");
    const out = document.getElementById("v6Output");
    const bin = document.getElementById("v6Binary");
    if (!res.ok) {
      tag.className = "tag err"; tag.textContent = "Invalid";
      out.innerHTML = `<div class="tag err">${esc(res.error)}</div>`;
      bin.textContent = "";
      return;
    }
    tag.className = "tag ok"; tag.textContent = res.rfc;
    out.innerHTML = [
      ["Compressed (RFC 5952)", res.compressed],
      ["Full Expanded", res.expanded],
      ["Prefix / Type", res.type],
      ["Scope", res.scope],
      ["/64 Network Prefix", res.networkPrefix],
      ["Solicited-Node MC", res.solicitedNode]
    ].map(([k, v]) => `<div class="cidr-stat"><span>${k}</span><strong>${esc(v)}</strong></div>`).join("");
    bin.innerHTML = `First 32 bits : <span style="color:#38bdf8">${res.binaryFirst32}</span><br>Interface ID  : <span style="color:#34d399">${res.interfaceId}</span>${res.isEui64 ? ' <span class="tag">EUI-64 MAC-derived</span>' : ""}`;
  }

  document.getElementById("btnCalcCidr").addEventListener("click", () => { renderCidr(); renderSplits(); });
  document.getElementById("btnSplitNet").addEventListener("click", renderSplits);
  document.getElementById("btnCalcVlsm").addEventListener("click", renderVlsm);
  document.getElementById("btnAnalyzeV6").addEventListener("click", renderIpv6);
  document.querySelectorAll(".cidr-pre").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("cidrInput").value = b.dataset.cidr;
    const p = parseInt(b.dataset.cidr.split("/")[1], 10);
    document.getElementById("splitPrefix").value = Math.min(32, p + 2);
    renderCidr(); renderSplits();
  }));
  document.querySelectorAll(".v6-pre").forEach((b) => b.addEventListener("click", () => {
    document.getElementById("v6Input").value = b.dataset.v6;
    renderIpv6();
  }));

  // ===========================================================================
  // 4. TCP HANDSHAKE, CONGESTION CONTROL (TAHOE/RENO) & SLIDING WINDOW
  // ===========================================================================
  function showTcpTrace(label, lines) {
    document.getElementById("tcpStateTag").textContent = label;
    document.getElementById("tcpTraceBox").innerHTML = lines.map((l) => `<div>${esc(l)}</div>`).join("");
  }
  document.getElementById("btnTcpHandshake").addEventListener("click", () => showTcpTrace("ESTABLISHED", [
    "1. Client [SYN_SENT]    --- SYN (seq=100, MSS=1460, SACK, WS=7) --> Server [LISTEN]",
    "2. Server [SYN_RCVD]    <-- SYN-ACK (seq=300, ack=101, MSS=1460) --- Client",
    "3. Client [ESTABLISHED] --- ACK (seq=101, ack=301) ----------------> Server [ESTABLISHED]",
    "✔ Full-duplex TCP connection open and ready for stream transfer!"
  ]));
  document.getElementById("btnTcpClose").addEventListener("click", () => showTcpTrace("TIME_WAIT → CLOSED", [
    "1. Client [FIN_WAIT_1]  --- FIN (seq=500) -------------------------> Server",
    "2. Server [CLOSE_WAIT]  <-- ACK (ack=501) -------------------------- Client [FIN_WAIT_2]",
    "3. Server [LAST_ACK]    <-- FIN (seq=900) -------------------------- Client [TIME_WAIT (2×MSL)]",
    "4. Client [TIME_WAIT]   --- ACK (ack=901) -------------------------> Server [CLOSED]",
    "✔ Graceful 4-way teardown complete (TIME_WAIT catches stray duplicate segments)."
  ]));

  function renderCc() {
    const svg = document.getElementById("cwndSvg");
    const w = 695, h = 170, ox = 44, oy = 18;
    const tag = document.getElementById("cwndTag");
    const kpis = document.getElementById("ccKpis");

    if (state.ccCompare) {
      const { tahoe, reno } = generateCompareCurves("dupack", 8, 22);
      const maxC = Math.max(20, ...tahoe.map((p) => p.cwnd), ...reno.map((p) => p.cwnd));
      const xp = (r) => ox + (r / 22) * w;
      const yp = (c) => oy + h - (c / maxC) * h;
      const rPts = reno.map((p) => `${xp(p.rtt)},${yp(p.cwnd)}`).join(" ");
      const tPts = tahoe.map((p) => `${xp(p.rtt)},${yp(p.cwnd)}`).join(" ");
      const ssPts = reno.map((p) => `${xp(p.rtt)},${yp(p.ssthresh)}`).join(" ");
      tag.textContent = "Compare Mode (3 Dup-ACKs @ RTT 8 & 17)";
      kpis.innerHTML = `<div class="kpi-chip">Reno<strong style="color:#38bdf8">Fast Recovery (cwnd=ssthresh)</strong></div><div class="kpi-chip">Tahoe<strong style="color:#fbbf24">Drops to cwnd=1</strong></div>`;
      svg.innerHTML = `
        <line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + h}" stroke="#334155"/>
        <line x1="${ox}" y1="${oy + h}" x2="${ox + w}" y2="${oy + h}" stroke="#334155"/>
        <polyline points="${ssPts}" fill="none" stroke="#fb7185" stroke-width="1.4" stroke-dasharray="5 4"/>
        <polyline points="${tPts}" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="6 3"/>
        <polyline points="${rPts}" fill="none" stroke="#38bdf8" stroke-width="2.6"/>
        <text x="${ox + 10}" y="${oy + 12}" fill="#38bdf8" font-family="monospace" font-size="11">Reno (blue)</text>
        <text x="${ox + 105}" y="${oy + 12}" fill="#fbbf24" font-family="monospace" font-size="11">Tahoe (amber dashed)</text>
        <text x="${ox + 270}" y="${oy + 12}" fill="#fb7185" font-family="monospace" font-size="11">ssthresh (red)</text>
        <text x="${ox + w / 2}" y="${oy + h + 20}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">RTT (Time)</text>
      `;
      return;
    }

    const pts = state.cc.history;
    const maxRtt = Math.max(12, state.cc.rtt);
    const maxC = Math.max(20, ...pts.map((p) => p.cwnd), state.cc.ssthresh + 2);
    const xp = (r) => ox + (r / maxRtt) * w;
    const yp = (c) => oy + h - (c / maxC) * h;

    tag.textContent = `${state.cc.algo.toUpperCase()} · ${state.cc.phase}`;
    const last = pts[pts.length - 1];
    kpis.innerHTML = [
      ["RTT", state.cc.rtt],
      ["cwnd (MSS)", state.cc.cwnd],
      ["ssthresh", state.cc.ssthresh],
      ["Phase", state.cc.phase],
      ["Last Event", last.note]
    ].map(([k, v]) => `<div class="kpi-chip">${k}:<strong>${esc(v)}</strong></div>`).join("");

    const linePts = pts.map((p) => `${xp(p.rtt)},${yp(p.cwnd)}`).join(" ");
    const ssPts = pts.map((p) => `${xp(p.rtt)},${yp(p.ssthresh)}`).join(" ");
    const dots = pts.map((p) => {
      const col = p.event === "timeout" ? "#fb7185" : p.event === "dupack" ? "#fbbf24" : "#38bdf8";
      return `<circle cx="${xp(p.rtt)}" cy="${yp(p.cwnd)}" r="${p.event === "rtt" || p.event === "init" ? 3 : 5}" fill="${col}"/>`;
    }).join("");

    svg.innerHTML = `
      <line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + h}" stroke="#334155"/>
      <line x1="${ox}" y1="${oy + h}" x2="${ox + w}" y2="${oy + h}" stroke="#334155"/>
      <text x="${ox - 6}" y="${oy + 8}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9">${maxC}</text>
      <text x="${ox - 6}" y="${oy + h}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9">0</text>
      <polyline points="${ssPts}" fill="none" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="5 4"/>
      <polyline points="${linePts}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
      ${dots}
      <text x="${ox + w / 2}" y="${oy + h + 20}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">RTT (0 → ${maxRtt})</text>
    `;
  }

  function stopCcAuto() {
    if (state.ccTimer) { clearInterval(state.ccTimer); state.ccTimer = null; }
    document.getElementById("btnCcAuto").textContent = "▶ Auto Run";
  }

  document.getElementById("ccAlgo").addEventListener("change", (e) => {
    stopCcAuto(); state.ccCompare = false;
    state.cc = makeInitCc(e.target.value);
    renderCc();
  });
  document.getElementById("btnCcStep").addEventListener("click", () => { state.ccCompare = false; state.cc = stepTcpCc(state.cc, "rtt"); renderCc(); });
  document.getElementById("btnCcDupAck").addEventListener("click", () => {
    state.ccCompare = false; state.cc = stepTcpCc(state.cc, "dupack"); renderCc();
    toast(state.cc.algo === "reno" ? "3 Dup-ACKs: Fast Recovery (cwnd=ssthresh)!" : "3 Dup-ACKs (Tahoe): cwnd reset to 1!", "info");
  });
  document.getElementById("btnCcTimeout").addEventListener("click", () => {
    state.ccCompare = false; state.cc = stepTcpCc(state.cc, "timeout"); renderCc();
    toast("Timeout! ssthresh halved, cwnd reset to 1.", "err");
  });
  document.getElementById("btnCcCompare").addEventListener("click", () => {
    stopCcAuto(); state.ccCompare = !state.ccCompare;
    document.getElementById("btnCcCompare").classList.toggle("is-active", state.ccCompare);
    renderCc();
  });
  document.getElementById("btnCcReset").addEventListener("click", () => {
    stopCcAuto(); state.ccCompare = false;
    document.getElementById("btnCcCompare").classList.remove("is-active");
    state.cc = makeInitCc(document.getElementById("ccAlgo").value);
    renderCc();
  });
  document.getElementById("btnCcAuto").addEventListener("click", () => {
    if (state.ccTimer) { stopCcAuto(); return; }
    state.ccCompare = false;
    document.getElementById("btnCcAuto").textContent = "⏸ Pause";
    state.ccTimer = setInterval(() => {
      if (state.cc.rtt >= 26) { stopCcAuto(); return; }
      const ev = state.cc.cwnd >= 18 ? "dupack" : "rtt";
      state.cc = stepTcpCc(state.cc, ev);
      renderCc();
    }, 450);
  });

  // ---- Sliding Window (GBN vs SR) ----
  function renderSlidingWindow() {
    const row = document.getElementById("swSenderRow");
    row.innerHTML = Array.from({ length: state.swTotal }, (_, i) => {
      const inWin = i >= state.swBase && i < state.swBase + state.swWin;
      const st = state.swStates[i];
      const lbl = st === "acked" ? "ACK" : st === "lost" ? "LOST" : st === "buffered" ? "BUF" : st === "sent" ? "SENT" : "IDLE";
      return `<div class="win-cell ${st}${inWin ? " in-win" : ""}"><span>F${i}</span><small>${lbl}</small></div>`;
    }).join("");
    document.getElementById("swStatusTag").textContent = state.swBase >= state.swTotal ? "All ACKed!" : `Win [${state.swBase}..${Math.min(state.swTotal - 1, state.swBase + state.swWin - 1)}]`;
    document.getElementById("swLogBox").innerHTML = state.swLogs.slice(-5).map((l) => `<div>${esc(l)}</div>`).join("");
  }
  function resetSw() {
    state.swBase = 0; state.swNext = 0;
    state.swStates = Array(state.swTotal).fill("idle");
    state.swLogs = [`Mode: ${state.swMode === "gbn" ? "Go-Back-N" : "Selective Repeat"} · Window N=4 reset.`];
    renderSlidingWindow();
  }
  document.getElementById("swMode").addEventListener("change", (e) => { state.swMode = e.target.value; resetSw(); });
  document.getElementById("btnSwReset").addEventListener("click", resetSw);
  document.getElementById("btnSwSend").addEventListener("click", () => {
    if (state.swNext < state.swTotal && state.swNext < state.swBase + state.swWin) {
      state.swStates[state.swNext] = "sent";
      state.swLogs.push(`Sent frame F${state.swNext}.`);
      state.swNext++;
    } else {
      state.swLogs.push("Window full (or all frames sent) — ACK or recover first.");
    }
    renderSlidingWindow();
  });
  document.getElementById("btnSwDrop").addEventListener("click", () => {
    const target = state.swStates.findIndex((s, i) => i >= state.swBase && s === "sent");
    if (target === -1) { state.swLogs.push("No in-flight frame to drop."); renderSlidingWindow(); return; }
    state.swStates[target] = "lost";
    if (state.swMode === "sr") {
      for (let i = target + 1; i < state.swNext; i++) if (state.swStates[i] === "sent") state.swStates[i] = "buffered";
      state.swLogs.push(`F${target} LOST! SR receiver buffers later frames (${Math.min(target + 1, state.swNext - 1)}..${state.swNext - 1}).`);
    } else {
      state.swLogs.push(`F${target} LOST! GBN receiver discards out-of-order frames after F${target}.`);
    }
    renderSlidingWindow();
  });
  document.getElementById("btnSwAck").addEventListener("click", () => {
    const lostIdx = state.swStates.findIndex((s, i) => i >= state.swBase && s === "lost");
    if (lostIdx !== -1) {
      if (state.swMode === "gbn") {
        let count = 0;
        for (let i = lostIdx; i < state.swNext; i++) { state.swStates[i] = "sent"; count++; }
        state.swLogs.push(`GBN Timeout: Retransmitting ALL ${count} frame(s) from F${lostIdx}..F${state.swNext - 1}!`);
      } else {
        state.swStates[lostIdx] = "acked";
        state.swLogs.push(`SR: Retransmitted ONLY F${lostIdx} — buffered frames advance window!`);
        while (state.swBase < state.swTotal && (state.swStates[state.swBase] === "acked" || state.swStates[state.swBase] === "buffered")) {
          state.swStates[state.swBase] = "acked";
          state.swBase++;
        }
      }
    } else if (state.swBase < state.swNext) {
      state.swStates[state.swBase] = "acked";
      state.swLogs.push(`ACK received for F${state.swBase} — sliding window forward.`);
      state.swBase++;
    } else {
      state.swLogs.push("Nothing to ACK. Click 'Send Next'.");
    }
    renderSlidingWindow();
  });

  // ===========================================================================
  // 5. ROUTING (OSPF DIJKSTRA + BELLMAN-FORD + BGP TIE-BREAKER)
  // ===========================================================================
  function renderEdgeEditor() {
    document.getElementById("edgeEditor").innerHTML = state.edges.map((e, i) => `
      <div class="edge-chip${e.up ? "" : " is-down"}">
        <strong style="color:${e.up ? "#f8fafc" : "#fb7185"}">${e.id}</strong>
        <input type="number" min="1" max="99" value="${e.w}" data-ei="${i}" class="edge-w-input" title="Link cost" />
        <button class="btn btn-xs ${e.up ? "btn-run" : "btn-danger"} edge-tog-btn" data-ei="${i}">${e.up ? "UP" : "DOWN"}</button>
      </div>
    `).join("");
    document.querySelectorAll(".edge-w-input").forEach((inp) => inp.addEventListener("change", () => {
      const idx = +inp.dataset.ei;
      state.edges[idx].w = Math.max(1, Math.min(99, parseInt(inp.value, 10) || 1));
      renderRouting(); recomputeBf(false);
    }));
    document.querySelectorAll(".edge-tog-btn").forEach((b) => b.addEventListener("click", () => {
      const idx = +b.dataset.ei;
      state.edges[idx].up = !state.edges[idx].up;
      renderEdgeEditor(); renderRouting(); recomputeBf(false);
      toast(`Link ${state.edges[idx].id} is now ${state.edges[idx].up ? "UP" : "DOWN"} — routes reconverged!`, state.edges[idx].up ? "ok" : "err");
    }));
  }

  function renderRouting() {
    const src = document.getElementById("rtSrc").value;
    const dst = document.getElementById("rtDst").value;
    const { dist, getPath } = runDijkstra(src, state.edges);
    const path = getPath(dst);
    const inPath = (u, v) => {
      for (let i = 0; i < path.length - 1; i++) {
        if ((path[i] === u && path[i + 1] === v) || (path[i] === v && path[i + 1] === u)) return true;
      }
      return false;
    };

    const tag = document.getElementById("rtResultTag");
    if (path.length) {
      tag.className = "tag ok";
      tag.textContent = `${path.join(" → ")} (cost ${dist[dst]})`;
    } else {
      tag.className = "tag err";
      tag.textContent = `Unreachable (${src} ✕ ${dst})`;
    }
    document.getElementById("rtTableTag").textContent = `Router ${src}`;

    let s = "";
    state.edges.forEach((e, idx) => {
      const a = DEFAULT_TOPO.nodes[e.u], b = DEFAULT_TOPO.nodes[e.v];
      const hi = e.up && inPath(e.u, e.v);
      const col = !e.up ? "#fb7185" : hi ? "#34d399" : "#334155";
      const dash = !e.up ? ` stroke-dasharray="5 5"` : "";
      s += `<line data-ei="${idx}" class="svg-edge" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${hi ? 4 : 2.5}"${dash} style="cursor:pointer"/>`;
      s += `<text data-ei="${idx}" class="svg-edge" x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 6}" text-anchor="middle" fill="${!e.up ? "#fb7185" : hi ? "#fde68a" : "#94a3b8"}" font-family="monospace" font-size="11" font-weight="700" style="cursor:pointer">${e.up ? e.w : "✕"}</text>`;
    });
    Object.entries(DEFAULT_TOPO.nodes).forEach(([id, p]) => {
      const on = path.includes(id);
      s += `<circle cx="${p.x}" cy="${p.y}" r="20" fill="#0f141d" stroke="${on ? "#34d399" : "#38bdf8"}" stroke-width="${on ? 3 : 2}"/>`;
      s += `<text x="${p.x}" y="${p.y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="700">${id}</text>`;
    });
    const svg = document.getElementById("routeSvg");
    svg.innerHTML = s;
    svg.querySelectorAll(".svg-edge").forEach((el) => el.addEventListener("click", () => {
      const idx = +el.dataset.ei;
      state.edges[idx].up = !state.edges[idx].up;
      renderEdgeEditor(); renderRouting(); recomputeBf(false);
    }));

    let html = `<table class="mono-table"><thead><tr><th>DEST</th><th>COST</th><th>NEXT HOP</th><th>SHORTEST PATH</th></tr></thead><tbody>`;
    Object.keys(DEFAULT_TOPO.nodes).forEach((d) => {
      const pt = getPath(d);
      const costStr = dist[d] === Infinity ? "∞" : dist[d];
      html += `<tr><td style="color:#fde68a;font-weight:700">${d}</td><td style="color:${dist[d] === Infinity ? "#fb7185" : "#34d399"}">${costStr}</td><td>${d === src ? "Local" : pt[1] || "–"}</td><td>${pt.length ? pt.join(" → ") : "Unreachable"}</td></tr>`;
    });
    html += `</tbody></table>`;
    document.getElementById("routeTableWrap").innerHTML = html;
  }

  function recomputeBf(resetIdx = true) {
    state.bfRounds = runBellmanFordRounds(state.edges);
    if (resetIdx || state.bfIdx >= state.bfRounds.length) state.bfIdx = state.bfRounds.length - 1;
    renderBf();
  }
  function renderBf() {
    if (!state.bfRounds.length) return;
    const r = state.bfRounds[state.bfIdx];
    const nodes = Object.keys(DEFAULT_TOPO.nodes);
    document.getElementById("bfRoundTag").textContent = `Round ${r.round} / ${state.bfRounds.length - 1} (${r.changed === 0 ? "Converged" : `${r.changed} upd`})`;
    let html = `<table class="mono-table"><thead><tr><th>FROM \\ TO</th>${nodes.map((n) => `<th>${n}</th>`).join("")}</tr></thead><tbody>`;
    nodes.forEach((u) => {
      html += `<tr><td style="color:#38bdf8;font-weight:700">${u}</td>` + nodes.map((v) => {
        const cell = r.tables[u][v];
        if (cell.cost === Infinity) return `<td style="color:#fb7185">∞</td>`;
        return `<td>${cell.cost}${u !== v ? ` <span style="color:#64748b">(${cell.nextHop})</span>` : ""}</td>`;
      }).join("") + `</tr>`;
    });
    html += `</tbody></table>`;
    document.getElementById("bfTableWrap").innerHTML = html;
  }
  document.getElementById("btnBfPrev").addEventListener("click", () => { state.bfIdx = Math.max(0, state.bfIdx - 1); renderBf(); });
  document.getElementById("btnBfNext").addEventListener("click", () => { state.bfIdx = Math.min(state.bfRounds.length - 1, state.bfIdx + 1); renderBf(); });

  function renderBgp() {
    const res = runBgpBestPath(state.bgpRoutes);
    document.getElementById("bgpWinnerTag").textContent = `Winner: ${res.winner.id} (${res.decidingStep})`;
    document.getElementById("bgpTableBody").innerHTML = state.bgpRoutes.map((r) => {
      const win = r.id === res.winner.id;
      return `<tr class="${win ? "fw-row-hit" : ""}">
        <td style="font-weight:700;color:${win ? "#34d399" : "#f8fafc"}">${r.id}${win ? " ★" : ""}</td>
        <td>${esc(r.neighbor)}</td>
        <td>${r.weight}</td><td>${r.localPref}</td><td><code>${esc(r.asPath)}</code></td>
        <td>${r.origin}</td><td>${r.med}</td><td>${r.type}</td><td>${r.igpCost}</td><td>${r.routerId}</td>
      </tr>`;
    }).join("");
    document.getElementById("bgpDecisionLog").innerHTML = res.log.map((s) =>
      `<div>${s.decisive ? '<span style="color:#34d399">✔ ' : '<span style="color:#94a3b8">· '}${esc(s.step)}</span> &rarr; best <code>${esc(s.bestText)}</code> | alive: [${s.remaining.join(", ")}]${s.eliminated ? ` <span style="color:#fbbf24">(eliminated ${s.eliminated})</span>` : " (tied)"}</div>`
    ).join("");
  }
  document.getElementById("bgpScenario").addEventListener("change", (e) => {
    state.bgpRoutes = (BGP_SCENARIOS[e.target.value] || BGP_SCENARIOS.localpref).map((r) => ({ ...r }));
    renderBgp();
  });
  document.getElementById("btnRunRoute").addEventListener("click", renderRouting);
  document.getElementById("rtSrc").addEventListener("change", renderRouting);
  document.getElementById("rtDst").addEventListener("change", renderRouting);
  document.getElementById("btnResetTopo").addEventListener("click", () => {
    state.edges = cloneEdges(); renderEdgeEditor(); renderRouting(); recomputeBf(true);
    toast("Topology reset to default weights.", "info");
  });

  // ===========================================================================
  // 6. DNS, TLS 1.3 & HTTP/1.1 vs HTTP/2 vs HTTP/3 WATERFALL
  // ===========================================================================
  const APP_TRACES = {
    dns: ["1. Stub checks OS cache & /etc/hosts (MISS)", "2. Queries Recursive Resolver (8.8.8.8:53 UDP or DoH :443)", "3. Resolver asks Root Server (.) → referred to .com TLD", "4. Resolver asks .com TLD → referred to ns1.example.com", "5. Authoritative Server returns A: 93.184.216.34 + RRSIG (TTL 300s)", "✔ Cached & returned to browser!"],
    tls: ["1. ClientHello (TLS 1.3 ciphers + ECDHE X25519 key share + SNI)", "2. ServerHello (key share + encrypted Certificate + Finished)", "3. Both derive identical AES-256-GCM keys (Perfect Forward Secrecy!)", "4. Client Finished → Encrypted HTTP application data flows immediately!", "✔ Total fresh handshake: 1 RTT (0-RTT on PSK resumption)!"],
    http: ["1. Browser opens QUIC connection over UDP port 443", "2. TLS 1.3 handshake bundled inside QUIC Initial (1 RTT)", "3. Opens independent streams: HTML, CSS, JS, hero.png", "4. Packet loss on style.css ONLY stalls style.css stream!", "✔ Zero TCP head-of-line blocking + seamless Wi-Fi → 5G migration."]
  };
  const showAppTrace = (k, lbl) => {
    document.getElementById("appTraceTag").textContent = lbl;
    document.getElementById("appTraceBox").innerHTML = APP_TRACES[k].map((l) => `<div>${esc(l)}</div>`).join("");
  };
  document.getElementById("btnTraceDns").addEventListener("click", () => showAppTrace("dns", "DNS Recursive"));
  document.getElementById("btnTraceTls").addEventListener("click", () => showAppTrace("tls", "TLS 1.3 (1-RTT)"));
  document.getElementById("btnTraceHttp").addEventListener("click", () => showAppTrace("http", "HTTP/3 QUIC"));

  function renderWaterfall() {
    const loss = document.getElementById("wfLossToggle").checked;
    const badge = document.getElementById("wfBadge");
    badge.className = loss ? "tag warn" : "tag ok";
    badge.textContent = loss ? "HOL Blocking Active" : "Clean Network (0% Loss)";

    const scale = 2.0; // px per ms (max ~310ms)
    const ox = 115;
    const bar = (y, start, dur, col, lbl) =>
      `<rect x="${ox + start * scale}" y="${y}" width="${Math.max(4, dur * scale)}" height="12" rx="3" fill="${col}"/><text x="${ox + start * scale + dur * scale + 5}" y="${y + 10}" fill="#94a3b8" font-family="monospace" font-size="9">${lbl}</text>`;

    let svg = `<text x="14" y="20" fill="#cbd5e1" font-family="monospace" font-size="11" font-weight="700">HTTP/1.1 (2 TCP+TLS sockets, sequential)</text>`;
    svg += bar(28, 0, 50, "#64748b", "TCP+TLS (50ms)");
    svg += bar(44, 50, 40, "#38bdf8", "index.html");
    svg += bar(60, 90, loss ? 110 : 45, loss ? "#fb7185" : "#fbbf24", loss ? "style.css (loss + retransmit)" : "style.css");
    svg += bar(76, loss ? 200 : 135, 55, "#c084fc", `app.js (${loss ? 255 : 190}ms done)`);
    svg += bar(92, 50, 65, "#34d399", "hero.png (socket 2)");

    svg += `<line x1="14" y1="112" x2="746" y2="112" stroke="#1e293b"/>`;
    svg += `<text x="14" y="130" fill="#cbd5e1" font-family="monospace" font-size="11" font-weight="700">HTTP/2 (1 TCP+TLS socket, multiplexed — TCP HOL Blocking)</text>`;
    svg += bar(138, 0, 50, "#64748b", "TCP+TLS (50ms)");
    svg += bar(154, 50, 40, "#38bdf8", "index.html");
    if (loss) {
      svg += bar(170, 50, 30, "#fbbf24", "") + bar(170, 80, 65, "#fb7185", "RETRANSMIT") + bar(170, 145, 20, "#fbbf24", "style.css");
      svg += bar(186, 50, 30, "#c084fc", "") + bar(186, 80, 65, "#475569", "BLOCKED (TCP)") + bar(186, 145, 30, "#c084fc", "app.js (175ms)");
      svg += bar(202, 50, 30, "#34d399", "") + bar(202, 80, 65, "#475569", "BLOCKED (TCP)") + bar(202, 145, 35, "#34d399", "hero.png (180ms)");
    } else {
      svg += bar(170, 50, 45, "#fbbf24", "style.css (95ms)");
      svg += bar(186, 50, 55, "#c084fc", "app.js (105ms)");
      svg += bar(202, 50, 65, "#34d399", "hero.png (115ms)");
    }

    svg += `<line x1="14" y1="220" x2="746" y2="220" stroke="#1e293b"/>`;
    svg += `<text x="14" y="236" fill="#34d399" font-family="monospace" font-size="11" font-weight="700">HTTP/3 QUIC (UDP + TLS 1.3 — Independent Streams)</text>`;
    svg += bar(244, 0, 25, "#10b981", "QUIC 1-RTT (25ms)");
    if (loss) {
      svg += bar(260, 25, 25, "#fbbf24", "") + bar(260, 50, 65, "#fb7185", "style.css only (135ms)");
      svg += `<rect x="${ox + 25 * scale}" y="274" width="${55 * scale}" height="8" rx="2" fill="#c084fc"/><text x="${ox + 82 * scale}" y="281" fill="#34d399" font-family="monospace" font-size="8.5">app.js (80ms) &amp; hero.png (90ms) UNBLOCKED!</text>`;
    } else {
      svg += bar(260, 25, 45, "#fbbf24", "style.css (70ms)");
      svg += `<rect x="${ox + 25 * scale}" y="274" width="${65 * scale}" height="8" rx="2" fill="#34d399"/><text x="${ox + 92 * scale}" y="281" fill="#34d399" font-family="monospace" font-size="8.5">app.js (80ms) &amp; hero.png (90ms)</text>`;
    }
    document.getElementById("waterfallSvg").innerHTML = svg;
  }
  document.getElementById("wfLossToggle").addEventListener("change", renderWaterfall);

  // ===========================================================================
  // 7. FIREWALL ACL BUILDER & NAT MODES
  // ===========================================================================
  function renderFirewall() {
    document.getElementById("fwRulesBody").innerHTML = state.fwRules.map((r, i) => {
      const hitCls = i === state.fwLastHitIdx ? (r.action === "ALLOW" ? "fw-row-hit" : "fw-row-deny") : "";
      return `<tr class="${hitCls}">
        <td>${i + 1}</td>
        <td style="color:${r.action === "ALLOW" ? "#34d399" : "#fb7185"};font-weight:700">${r.action}</td>
        <td>${r.proto}</td>
        <td><code>${esc(r.srcCidr || "ANY")}</code></td>
        <td><code>${esc(r.dstCidr || "ANY")}</code></td>
        <td>${r.port === -1 ? "ANY" : r.port === 0 ? "–" : r.port}</td>
        <td>${esc(r.note)}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-ghost btn-xs fw-up" data-i="${i}" ${i === 0 ? "disabled" : ""} title="Move Up">&uarr;</button>
          <button class="btn btn-ghost btn-xs fw-dn" data-i="${i}" ${i === state.fwRules.length - 1 ? "disabled" : ""} title="Move Down">&darr;</button>
          <button class="btn btn-danger btn-xs fw-del" data-i="${i}" title="Delete Rule">&times;</button>
        </td>
      </tr>`;
    }).join("");

    document.querySelectorAll(".fw-up").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.i;
      if (i > 0) { [state.fwRules[i - 1], state.fwRules[i]] = [state.fwRules[i], state.fwRules[i - 1]]; state.fwLastHitIdx = -1; renderFirewall(); }
    }));
    document.querySelectorAll(".fw-dn").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.i;
      if (i < state.fwRules.length - 1) { [state.fwRules[i], state.fwRules[i + 1]] = [state.fwRules[i + 1], state.fwRules[i]]; state.fwLastHitIdx = -1; renderFirewall(); }
    }));
    document.querySelectorAll(".fw-del").forEach((b) => b.addEventListener("click", () => {
      state.fwRules.splice(+b.dataset.i, 1); state.fwLastHitIdx = -1; renderFirewall();
    }));
  }

  document.getElementById("btnAddFwRule").addEventListener("click", () => {
    const rule = {
      id: Date.now(),
      action: document.getElementById("fwNewAction").value,
      proto: document.getElementById("fwNewProto").value,
      srcCidr: document.getElementById("fwNewSrc").value.trim() || "ANY",
      dstCidr: document.getElementById("fwNewDst").value.trim() || "ANY",
      port: parseInt(document.getElementById("fwNewPort").value, 10),
      note: document.getElementById("fwNewNote").value.trim() || "Custom rule"
    };
    if (Number.isNaN(rule.port)) rule.port = -1;
    state.fwRules.unshift(rule);
    state.fwLastHitIdx = -1;
    renderFirewall();
    toast("Added rule at top of ACL (evaluated first).", "ok");
  });

  document.getElementById("btnTestFw").addEventListener("click", () => {
    const pkt = {
      srcIp: document.getElementById("fwTestSrc").value.trim(),
      dstIp: document.getElementById("fwTestDst").value.trim(),
      proto: document.getElementById("fwProto").value,
      port: parseInt(document.getElementById("fwPort").value, 10) || 0
    };
    const { rule, index } = matchFirewallRule(state.fwRules, pkt);
    state.fwLastHitIdx = index;
    renderFirewall();
    const tag = document.getElementById("fwResultTag");
    tag.textContent = index >= 0 ? `Rule #${index + 1}: ${rule.action}` : "Implicit DENY";
    tag.className = `tag ${rule.action === "ALLOW" ? "ok" : "err"}`;
    toast(`${pkt.srcIp} → ${pkt.dstIp} (${pkt.proto}:${pkt.port}) = ${rule.action}`, rule.action === "ALLOW" ? "ok" : "err");
  });

  document.getElementById("btnResetFwRules").addEventListener("click", () => {
    state.fwRules = cloneFw(); state.fwLastHitIdx = -1; renderFirewall();
    toast("Firewall rules reset to default.", "info");
  });

  function renderNat() {
    const mode = NAT_MODES[state.natMode] || NAT_MODES.pat;
    document.querySelectorAll("#natModeTabs .sub-tab").forEach((t) => t.classList.toggle("active", t.dataset.nat === state.natMode));
    document.getElementById("natModeTitle").textContent = mode.title;
    document.getElementById("natModeDesc").textContent = mode.desc;
    document.getElementById("natTableBody").innerHTML = mode.rows.map((r) => `
      <tr><td>${esc(r.inside)}</td><td style="color:#38bdf8">${esc(r.translated)}</td><td>${esc(r.remote)}</td><td>${esc(r.proto)}</td></tr>
    `).join("");
  }
  document.getElementById("natModeTabs").addEventListener("click", (e) => {
    const b = e.target.closest(".sub-tab");
    if (!b) return;
    state.natMode = b.dataset.nat; renderNat();
  });

  // ===========================================================================
  // 8. INTERACTIVE HEX PACKET DISSECTOR (BIDIRECTIONAL HIGHLIGHTING)
  // ===========================================================================
  function findFieldForByte(pkt, byteIdx) {
    // Prefer the most specific (narrowest) field containing byteIdx
    let best = -1, bestWidth = Infinity;
    pkt.fields.forEach((f, i) => {
      if (byteIdx >= f.range[0] && byteIdx <= f.range[1]) {
        const w = f.range[1] - f.range[0];
        if (w < bestWidth) { bestWidth = w; best = i; }
      }
    });
    return best;
  }

  function applyHighlight(fieldIdx) {
    const pkt = SAMPLE_PACKETS[state.pktKey] || SAMPLE_PACKETS.http;
    document.querySelectorAll("#pktTreeBody .pkt-layer").forEach((el) => {
      el.classList.toggle("hl", +el.dataset.fi === fieldIdx);
    });
    const f = fieldIdx >= 0 ? pkt.fields[fieldIdx] : null;
    document.querySelectorAll("#pktHexBody .hex-byte, #pktHexBody .hex-ascii span").forEach((el) => {
      const bi = +el.dataset.bi;
      const inRange = f && bi >= f.range[0] && bi <= f.range[1];
      el.classList.toggle("hl", !!inRange);
      if (el.classList.contains("hex-byte")) {
        el.style.background = inRange ? f.color : "";
      }
    });
    const bar = document.getElementById("pktInspectBar");
    if (f) {
      bar.innerHTML = `<strong style="color:${f.color}">${esc(f.layer)} — ${esc(f.name)}</strong> &nbsp;|&nbsp; Bytes <code>0x${f.range[0].toString(16).padStart(2, "0")}–0x${f.range[1].toString(16).padStart(2, "0")}</code> (${f.range[1] - f.range[0] + 1} B) &rarr; <code style="color:#fde68a">${esc(f.val)}</code>`;
    }
  }

  function renderDissector() {
    state.pktKey = document.getElementById("pktSelect").value;
    state.pktPinnedField = -1;
    const pkt = SAMPLE_PACKETS[state.pktKey] || SAMPLE_PACKETS.http;
    document.getElementById("pktByteCountTag").textContent = `${pkt.bytes.length} bytes`;

    document.getElementById("pktTreeBody").innerHTML = pkt.fields.map((f, i) => `
      <div class="pkt-layer" data-fi="${i}" style="border-left-color:${f.color}">
        <strong>${esc(f.layer)} — ${esc(f.name)}</strong>
        <div>${esc(f.val)}</div>
        <div class="pkt-meta">Offset ${f.range[0]}..${f.range[1]} (${f.range[1] - f.range[0] + 1} B)</div>
      </div>
    `).join("");

    let hexHtml = "";
    for (let off = 0; off < pkt.bytes.length; off += 16) {
      const chunk = pkt.bytes.slice(off, off + 16);
      const offStr = off.toString(16).padStart(4, "0");
      const bytesHtml = chunk.map((b, k) => `<span class="hex-byte" data-bi="${off + k}">${b}</span>`).join("");
      const asciiHtml = chunk.map((b, k) => {
        const code = parseInt(b, 16);
        const ch = code >= 32 && code <= 126 ? esc(String.fromCharCode(code)) : ".";
        return `<span data-bi="${off + k}">${ch}</span>`;
      }).join("");
      hexHtml += `<div class="hex-row"><span class="hex-off">${offStr}</span><span class="hex-bytes">${bytesHtml}</span><span class="hex-ascii">${asciiHtml}</span></div>`;
    }
    document.getElementById("pktHexBody").innerHTML = hexHtml;

    document.querySelectorAll("#pktTreeBody .pkt-layer").forEach((el) => {
      const fi = +el.dataset.fi;
      el.addEventListener("mouseenter", () => applyHighlight(fi));
      el.addEventListener("mouseleave", () => applyHighlight(state.pktPinnedField));
      el.addEventListener("click", () => { state.pktPinnedField = fi; applyHighlight(fi); });
    });
    document.querySelectorAll("#pktHexBody .hex-byte").forEach((el) => {
      const bi = +el.dataset.bi;
      el.addEventListener("mouseenter", () => applyHighlight(findFieldForByte(pkt, bi)));
      el.addEventListener("mouseleave", () => applyHighlight(state.pktPinnedField));
      el.addEventListener("click", () => { const fi = findFieldForByte(pkt, bi); state.pktPinnedField = fi; applyHighlight(fi); });
    });

    if (pkt.fields.length) applyHighlight(0);
  }
  document.getElementById("pktSelect").addEventListener("change", renderDissector);

  // ===========================================================================
  // TUTORIAL MODAL (22 LESSONS + INTERACTIVE GRADED QUIZZES)
  // ===========================================================================
  function renderTutorial(idx = state.tutIndex) {
    const list = NET_TUTORIAL;
    state.tutIndex = Math.max(0, Math.min(list.length - 1, idx));
    const l = list[state.tutIndex];
    const pct = Math.round((state.completedLessons.size / list.length) * 100);
    document.getElementById("tutProgFill").style.width = `${pct}%`;
    document.getElementById("tutProgPct").textContent = `${pct}% (${state.completedLessons.size}/${list.length})`;
    document.getElementById("tutProgress").textContent = `Lesson ${state.tutIndex + 1} / ${list.length}`;
    document.getElementById("btnTutPrev").disabled = state.tutIndex === 0;
    document.getElementById("btnTutNext").disabled = state.tutIndex === list.length - 1;

    document.getElementById("tutSidebar").innerHTML = list.map((it, i) => `
      <button class="tut-nav-item${i === state.tutIndex ? " active" : ""}" data-idx="${i}">
        <span class="tut-nav-title">${esc(it.title)}${state.completedLessons.has(it.id) ? '<span class="tut-done-dot">&#10003;</span>' : ""}</span>
        <span class="tut-nav-badge">${esc(it.badge)}</span>
      </button>
    `).join("");

    const quizzesHtml = (l.quizzes || []).map((qz, qi) => `
      <div class="tut-quiz" data-qi="${qi}">
        <div class="tut-quiz-q">Quiz ${qi + 1}: ${esc(qz.q)}</div>
        <div class="tut-quiz-opts">
          ${qz.opts.map((opt, oi) => `<button type="button" class="tut-opt-btn" data-qi="${qi}" data-oi="${oi}" data-ans="${qz.ans}">${esc(opt)}</button>`).join("")}
        </div>
      </div>
    `).join("");

    const done = state.completedLessons.has(l.id);
    document.getElementById("tutContent").innerHTML = `
      <span class="tag">${esc(l.badge)}</span>
      <h3 class="tut-lesson-title">${esc(l.title)}</h3>
      <p class="tut-lesson-summary">${esc(l.summary)}</p>
      ${l.body}
      ${quizzesHtml}
      <div class="tut-quiz" style="display:flex;align-items:center;justify-content:space-between;gap:10px;border-color:rgba(56,189,248,0.35);background:rgba(56,189,248,0.06)">
        <span class="tab-meta">${done ? "Lesson completed!" : "Finished reading &amp; quizzes?"}</span>
        <button id="btnMarkDone" class="btn ${done ? "btn-run" : "btn-accent"} btn-xs">
          ${done ? "&#10003; Completed" : "Mark Complete"}
        </button>
      </div>
    `;

    document.querySelectorAll("#tutContent .tut-opt-btn").forEach((btn) => btn.addEventListener("click", () => {
      const box = btn.closest(".tut-quiz");
      const oi = +btn.dataset.oi, ans = +btn.dataset.ans;
      box.querySelectorAll(".tut-opt-btn").forEach((b) => { b.classList.remove("correct", "wrong"); });
      if (oi === ans) {
        btn.classList.add("correct");
        toast("Correct answer!", "ok");
      } else {
        btn.classList.add("wrong");
        const right = box.querySelector(`.tut-opt-btn[data-oi="${ans}"]`);
        if (right) right.classList.add("correct");
        toast("Not quite — highlighted the correct option.", "err");
      }
    }));

    document.getElementById("btnMarkDone").addEventListener("click", () => {
      state.completedLessons.add(l.id);
      localStorage.setItem("netStudioDone", JSON.stringify([...state.completedLessons]));
      toast(`Completed: ${l.title}`, "ok");
      renderTutorial(state.tutIndex);
    });
  }

  document.getElementById("btnTutorial").addEventListener("click", () => { document.getElementById("tutModal").classList.remove("hidden"); renderTutorial(state.tutIndex); });
  document.getElementById("btnCloseTut").addEventListener("click", () => document.getElementById("tutModal").classList.add("hidden"));
  document.getElementById("tutModal").addEventListener("click", (e) => { if (e.target.id === "tutModal") e.target.classList.add("hidden"); });
  document.getElementById("tutSidebar").addEventListener("click", (e) => { const b = e.target.closest(".tut-nav-item"); if (b) renderTutorial(parseInt(b.dataset.idx, 10)); });
  document.getElementById("btnTutPrev").addEventListener("click", () => renderTutorial(state.tutIndex - 1));
  document.getElementById("btnTutNext").addEventListener("click", () => renderTutorial(state.tutIndex + 1));
  document.getElementById("btnResetTutProg").addEventListener("click", () => { state.completedLessons.clear(); localStorage.removeItem("netStudioDone"); renderTutorial(state.tutIndex); toast("Progress reset.", "info"); });
  document.getElementById("btnTutTry").addEventListener("click", () => { const l = NET_TUTORIAL[state.tutIndex]; document.getElementById("tutModal").classList.add("hidden"); if (l && l.lab) switchView(l.lab); });

  // ===========================================================================
  // REFERENCE MODAL & CTRL+K PALETTE
  // ===========================================================================
  function renderRef() {
    const q = document.getElementById("refSearch").value.trim().toLowerCase();
    const list = NET_REFERENCE.filter((it) =>
      (state.refCat === "all" || it.cat === state.refCat) &&
      (!q || it.syntax.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q) || it.tag.toLowerCase().includes(q))
    );
    const groups = {};
    list.forEach((it) => { (groups[it.group] ||= []).push(it); });
    document.getElementById("refContent").innerHTML = Object.keys(groups).map((g) => `
      <div><div class="ref-group-title">${esc(g)}</div>${groups[g].map((it) => `<div class="ref-row"><code>${esc(it.syntax)}</code><span>${esc(it.desc)}</span><span class="ref-flags">${esc(it.tag)}</span></div>`).join("")}</div>
    `).join("") || `<div class="term-line dim">No matches found.</div>`;
  }
  document.getElementById("btnReference").addEventListener("click", () => { document.getElementById("refModal").classList.remove("hidden"); renderRef(); });
  document.getElementById("btnCloseRef").addEventListener("click", () => document.getElementById("refModal").classList.add("hidden"));
  document.getElementById("refModal").addEventListener("click", (e) => { if (e.target.id === "refModal") e.target.classList.add("hidden"); });
  document.getElementById("refSearch").addEventListener("input", renderRef);
  document.getElementById("refFilterTabs").addEventListener("click", (e) => {
    const b = e.target.closest(".ref-tab");
    if (!b) return;
    state.refCat = b.dataset.cat;
    document.querySelectorAll(".ref-tab").forEach((t) => t.classList.toggle("active", t === b));
    renderRef();
  });

  const PALETTE = [
    ...VIEWS.map((v, i) => ({ label: `Open Lab: ${v.toUpperCase()}`, tag: String(i + 1), run: () => switchView(v) })),
    { label: "Open Academy Tutorial (22 Lessons)", tag: "Learn", run: () => { document.getElementById("tutModal").classList.remove("hidden"); renderTutorial(state.tutIndex); } },
    { label: "Open Networking Reference", tag: "Ref", run: () => { document.getElementById("refModal").classList.remove("hidden"); renderRef(); } },
    { label: "CLI: Run MTR Diagnostics", tag: "Cmd", run: () => { switchView("cli"); execCmd("mtr example.com"); renderActivePrompt(); } },
    { label: "CLI: Run VLSM Allocator", tag: "Cmd", run: () => { switchView("cli"); execCmd("vlsm 192.168.10.0/24 100,50,20,2"); renderActivePrompt(); } }
  ];
  function openPalette() {
    document.getElementById("paletteModal").classList.remove("hidden");
    const i = document.getElementById("paletteInput");
    i.value = ""; renderPalette(""); i.focus();
  }
  function renderPalette(q) {
    const query = q.trim().toLowerCase();
    const list = PALETTE.filter((it) => !query || it.label.toLowerCase().includes(query));
    const el = document.getElementById("paletteList");
    el.innerHTML = list.map((it, i) => `<button class="palette-item" data-pi="${i}"><span>${esc(it.label)}</span><code>${it.tag}</code></button>`).join("");
    el.querySelectorAll(".palette-item").forEach((b) => b.addEventListener("click", () => { document.getElementById("paletteModal").classList.add("hidden"); list[+b.dataset.pi].run(); }));
  }
  document.getElementById("btnPalette").addEventListener("click", openPalette);
  document.getElementById("paletteModal").addEventListener("click", (e) => { if (e.target.id === "paletteModal") e.target.classList.add("hidden"); });
  document.getElementById("paletteInput").addEventListener("input", (e) => renderPalette(e.target.value));

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); return; }
    if (e.key === "Escape") { ["tutModal", "refModal", "paletteModal"].forEach((id) => document.getElementById(id).classList.add("hidden")); }
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < VIEWS.length) switchView(VIEWS[idx]);
    }
  });

  // ---- Boot ----
  printTerm("ok", "Net Studio v2.0 — Computer Networks Emulator, Analyzer & Academy Ready.");
  printTerm("dim", "Click anywhere and type commands (Tab to autocomplete), or try 'help', 'mtr', 'vlsm', 'ipv6', 'iptables -L'!");
  renderActivePrompt();
  termInput.focus({ preventScroll: true });
})();
