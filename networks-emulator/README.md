# Net Studio — Computer Networks Emulator, Analyzer & Academy

A standalone, zero-dependency, dark-themed **Computer Networks Emulator, Protocol Analyzer, Interactive Lab Suite & 22-Lesson Academy** covering beginner-to-expert networking — from Physical Layer media and Ethernet frames to IPv4/CIDR/VLSM, IPv6, TCP Tahoe/Reno/CUBIC/BBR, Go-Back-N vs Selective Repeat, OSPF/Bellman-Ford/BGP, DNS, HTTP/1.1–HTTP/3 (QUIC), TLS 1.3, Firewalls/NAT/WireGuard, Zero Trust/mTLS, and Cloud/SDN observability.

Open [`index.html`](index.html) directly in any modern browser (`file://` compatible) — zero build step, server, or external dependencies required. Use the topbar **`← Hub`** link to return to the ComputerConcepts Suite.

---

## Interactive Labs (8 Subsystems)

1. **Network CLI & Diagnostics** — Real inline terminal with blinking block cursor, `Tab` autocomplete, `↑`/`↓` history, and commands:
   - Diagnostics: `ping`, `traceroute`, `mtr`, `dig`, `nslookup`, `curl`, `curl -v`, `whois`
   - System/Net: `ip [addr|route|link]`, `ifconfig`, `ss -tulpn`, `arp -a`, `route`, `netstat`, `iptables -L` (live-synced with Firewall Lab!)
   - Calculators: `subnet <ip/cidr>`, `vlsm <cidr> <h1,h2,...>`, `ipv6 <addr>`, plus `history`, `help`, `clear`
2. **OSI (7-Layer), TCP/IP & Real Byte-Header Breakdowns** — Interactive stack with animated `L7 → L1` encapsulation plus clickable 32-bit RFC field grids for **Ethernet II**, **IPv4**, **TCP**, **UDP**, and **DNS** headers.
3. **IPv4 CIDR, Optimal VLSM Designer & IPv6 Lab** — Exact 32-bit bitwise CIDR calculator & binary view, FLSM equal splitter, **interactive largest-first VLSM allocator** (named subnets, visual proportional bar, waste & utilization %), and **RFC 5952 IPv6 Compressor / Expander / Prefix Analyzer** (detects Loopback, Link-Local `fe80::`, ULA `fc00::/7`, Global Unicast `2000::/3`, Multicast `ff00::/8`, Documentation, IPv4-Mapped, and computes Solicited-Node Multicast!).
4. **TCP Handshake, Congestion Control & Sliding Windows** — Replay `SYN → SYN-ACK → ACK` and 4-way `FIN` close; interactive **TCP Tahoe vs Reno** congestion simulator (`+RTT`, `3 Dup ACKs`, `Timeout`, `Auto Run`, `Compare`, `Reset`) + **CUBIC & BBR** overview; plus interactive **Go-Back-N vs Selective Repeat** sliding window ARQ visualizer (`N = 4`).
5. **Routing Lab: OSPF (Dijkstra), Bellman-Ford & BGP** — Interactive AS topology graph (`A–F`) with **editable link costs & click-to-toggle UP/DOWN link failures** that reconverge live; **Bellman-Ford (Distance-Vector)** round-by-round convergence stepper; and **BGP Best-Path Selection Order** interactive tie-breaker simulator (`Weight → LocalPref → AS-Path → Origin → MED → eBGP > iBGP → IGP Cost → Router ID`).
6. **DNS, HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC) & TLS 1.3** — Recursive DNS, TLS 1.3 (1-RTT), and HTTP/3 step traces; interactive **Waterfall Visualizer SVG** with simulated packet-loss toggle showing **TCP Head-of-Line Blocking** vs QUIC independent streams; plus a **REST / WebSocket / gRPC / SSE** guide.
7. **Firewall ACL Builder, NAT Modes & WireGuard / Zero Trust** — Live editable first-match-wins ACL rule table (**add, delete, reorder ↑/↓**, src/dst IP/CIDR, protocol & port tester synced with CLI `iptables -L`), **NAT Modes** switcher (`PAT/NAPT`, `Static`, `Dynamic`), and **WireGuard VPN Tunnel Encapsulation** SVG diagram (`UDP 51820` + ChaCha20-Poly1305).
8. **Wireshark-Style Interactive Hex Packet Dissector** — 6 realistic captured frames (**HTTP GET**, **TCP SYN + Options**, **TLS 1.3 ClientHello + SNI**, **DNS Query**, **ARP Request**, **ICMP Echo**) with bidirectional hover/click highlighting linking decoded protocol fields, exact raw hex byte offsets, and ASCII decode.

---

## 22-Lesson Networking Academy (Beginner → Expert)
Click **📖 Tutorial (22)** in the top bar for a complete structured course with **`localStorage` progress bar**, completion checkmarks, reset button, **interactive graded multi-question quizzes** inside every lesson, and **Open Live Lab** buttons — covering physical media, Ethernet/VLAN/STP, ARP, IPv4/CIDR/VLSM, IPv6/NDP, OSPF/Bellman-Ford, BGP/RPKI, ICMP/MTR, UDP, TCP/GBN/SR, Tahoe/Reno/CUBIC/BBR, NAT/DHCP, DNS/DoH/DNSSEC, HTTP/1.1–3/QUIC, REST/WebSocket/gRPC/SSE, TLS 1.3/PFS, Cloud/CDN/Anycast/SDN, WireGuard/mTLS/Zero Trust, and `tcpdump`/Observability troubleshooting.

---

## Searchable Reference (`? Ref`)
8 filterable categories: **Ports**, **Protocols**, **TCP Flags & 11-State FSM**, **IPv4 Special Ranges (RFC 1918/6598/3927/5737)**, **IPv6 Prefixes**, **HTTP Status Codes (1xx–5xx)**, **Ethernet & Wi-Fi 4–7 Standards**, and a **full `/8`–`/32` Subnetting Quick Table**.

---

## Keyboard Shortcuts
- **`Ctrl+K` / `⌘K`**: Quick Command Palette
- **`1`–`8`**: Switch between the 8 labs
- **`Tab`** (in CLI): Autocomplete commands
- **`↑` / `↓`** (in CLI): Browse command history
- **`Esc`**: Close active modal

---

## Project Structure
```text
networks-emulator/
├── index.html          # Main IDE shell, 8 labs, Tutorial (22), Ref & Palette modals
├── favicon.svg         # Custom network topology SVG favicon
├── README.md           # Project documentation
├── css/
│   └── styles.css      # Dark engineering theme, bit-grids, VLSM bars & hex UI
└── js/
    ├── engines.js      # CIDR/FLSM/VLSM, IPv6, Headers, Dijkstra, Bellman-Ford, BGP, TCP, FW, Dissector
    ├── tutorial.js     # 22-lesson Networking Academy with interactive graded quizzes
    ├── reference.js    # Searchable 8-category Networking Reference (incl. /8–/32 table)
    └── app.js          # UI controller, inline CLI terminal, SVGs & event wiring
```

## License
MIT — free to learn, modify, and share.
