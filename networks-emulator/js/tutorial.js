/* ============================================================================
   Net Studio — Complete 22-Lesson Computer Networks Academy (Beginner → Expert)
   With Interactive Graded Quizzes & Live Lab Links
   ============================================================================ */
(function (global) {
  "use strict";

  global.NET_TUTORIAL = [
    {
      id: "intro", title: "1. What is a Computer Network?", badge: "Beginner · Foundations", lab: "cli",
      summary: "How nodes, links, topologies, LAN/WAN, bandwidth, latency, jitter, and throughput connect the world.",
      body: `<ul>
        <li><strong>Scope:</strong> <code>PAN</code> (Bluetooth) &rarr; <code>LAN</code> (office/home) &rarr; <code>MAN</code> (city fiber) &rarr; <code>WAN</code> (global Internet).</li>
        <li><strong>Bandwidth vs Throughput:</strong> Bandwidth is theoretical capacity (e.g. 1 Gbps); throughput is actual goodput delivered after headers, loss, and congestion.</li>
        <li><strong>Latency, RTT &amp; Jitter:</strong> Latency = one-way delay (propagation + transmission + queuing + processing); RTT = round-trip; jitter = latency variance (critical for VoIP/gaming).</li>
      </ul>
      <div class="tut-formula">Bandwidth-Delay Product (BDP) = Bandwidth &times; RTT &nbsp; (bytes in flight needed to fill a pipe)</div>`,
      quiz: { q: "Which metric measures the round-trip delay of a packet?", opts: ["Bandwidth", "Latency / RTT", "MTU"], ans: 1 }
    },
    {
      id: "osi", title: "2. OSI (7-Layer) vs TCP/IP Model", badge: "Beginner · Architecture", lab: "osi",
      summary: "Master every layer, its Protocol Data Unit (PDU), encapsulation headers, and real-world devices.",
      body: `<div class="tut-formula">Data (L7–5) &rarr; Segment (L4) &rarr; Packet (L3) &rarr; Frame (L2) &rarr; Bits (L1)</div>
      <p>As data descends the sender's stack, each layer wraps a header (<strong>encapsulation</strong>); at the receiver, each layer validates and strips its header (<strong>decapsulation</strong>). Use the OSI lab to inspect exact bit-level fields for Ethernet II, IPv4, TCP, UDP, and DNS.</p>`,
      quiz: { q: "What is the Layer 2 Protocol Data Unit (PDU) called?", opts: ["Packet", "Segment", "Frame"], ans: 2 }
    },
    {
      id: "physical", title: "3. Physical Layer: Copper, Fiber & Wi-Fi", badge: "Beginner · Layer 1", lab: "osi",
      summary: "Twisted-pair cabling (Cat6/6A), single/multi-mode fiber optics, RF spectrum, OFDMA, and attenuation.",
      body: `<ul>
        <li><strong>Copper (Cat6 / Cat6A):</strong> 1–10 Gbps up to 100 m; twisted pairs cancel crosstalk but still susceptible to strong EMI.</li>
        <li><strong>Single-Mode Fiber (SMF):</strong> Narrow core, laser light, 10–400 Gbps over tens of km with near-zero attenuation.</li>
        <li><strong>Wi-Fi 6/7 (802.11ax/be):</strong> Shared RF using <code>OFDMA</code>, <code>MU-MIMO</code>, <code>CSMA/CA</code> collision avoidance, and Multi-Link Operation (MLO).</li>
      </ul>`,
      quiz: { q: "Which medium transmits light pulses and is immune to electromagnetic interference?", opts: ["Cat6 copper", "Coaxial cable", "Fiber optics"], ans: 2 }
    },
    {
      id: "datalink", title: "4. Ethernet, MAC, VLANs & STP", badge: "Beginner · Layer 2", lab: "dissector",
      summary: "48-bit MAC addressing, switch CAM tables, 802.1Q VLAN isolation, and Spanning Tree loop prevention.",
      body: `<ul>
        <li><strong>MAC Address:</strong> 48-bit L2 address (24-bit OUI vendor + 24-bit NIC ID). Rewritten at every L3 router hop!</li>
        <li><strong>Switch CAM Table:</strong> Learns <code>source MAC &rarr; ingress port</code>; forwards unicasts directly and floods unknowns.</li>
        <li><strong>VLAN (802.1Q) &amp; STP:</strong> VLANs partition broadcast domains using a 4-byte trunk tag; STP blocks redundant links to eliminate broadcast storms.</li>
      </ul>`,
      quiz: { q: "How many bits are in an Ethernet MAC address?", opts: ["32 bits", "48 bits", "128 bits"], ans: 1 }
    },
    {
      id: "arp", title: "5. ARP: Resolving IP to MAC", badge: "Beginner · Layer 2.5", lab: "dissector",
      summary: "How hosts discover the next-hop MAC address on a LAN using ARP broadcasts and caches.",
      body: `<p>Before transmitting an Ethernet frame, a host checks its <strong>ARP cache</strong> (<code>arp -a</code>). If absent, it broadcasts an ARP Request (<code>FF:FF:FF:FF:FF:FF</code>, EtherType <code>0x0806</code>) asking "Who has 192.168.1.1?" The owner answers via unicast ARP Reply.</p><p><strong>Security note:</strong> ARP is stateless and unauthenticated — vulnerable to <em>ARP spoofing / MITM</em>, mitigated by Dynamic ARP Inspection (DAI).</p>`,
      quiz: { q: "What destination MAC does an ARP Request use?", opts: ["00:00:00:00:00:00", "FF:FF:FF:FF:FF:FF", "192.168.1.1"], ans: 1 }
    },
    {
      id: "ipv4", title: "6. IPv4 Header & Special Ranges", badge: "Beginner · Layer 3", lab: "subnet",
      summary: "32-bit addressing, RFC 1918 private blocks, CGNAT (RFC 6598), TTL, DSCP/ECN, and fragmentation.",
      body: `<ul>
        <li><strong>RFC 1918 Private:</strong> <code>10.0.0.0/8</code>, <code>172.16.0.0/12</code>, <code>192.168.0.0/16</code>.</li>
        <li><strong>Other Key Blocks:</strong> <code>100.64.0.0/10</code> (CGNAT), <code>127.0.0.0/8</code> (Loopback), <code>169.254.0.0/16</code> (Link-Local/APIPA).</li>
        <li><strong>TTL &amp; DF Bit:</strong> TTL decrements each hop to stop loops; <code>DF=1</code> drives Path MTU Discovery via ICMP Fragmentation Needed.</li>
      </ul>`,
      quiz: { q: "Which IPv4 field stops packets from looping forever?", opts: ["Port", "TTL", "Window Size"], ans: 1 }
    },
    {
      id: "subnetting", title: "7. CIDR Subnetting & Optimal VLSM", badge: "Intermediate · Layer 3", lab: "subnet",
      summary: "Master prefix masks, binary boundaries, and Variable-Length Subnet Masking (VLSM) to minimize wasted IPs.",
      body: `<div class="tut-formula">Usable Hosts = 2^(32 &minus; prefix) &minus; 2 &nbsp;(exception: /31 = 2 usable for P2P, /32 = 1 host route)</div>
      <p><strong>VLSM Rule:</strong> Always sort subnet requirements from <strong>largest to smallest</strong> and align each block to a power-of-2 boundary so subnets never overlap and address waste is minimized. Try it live in the <strong>IPv4, VLSM &amp; IPv6</strong> lab!</p>`,
      quiz: { q: "How many usable host IPs are in a /26 subnet?", opts: ["30", "62", "126"], ans: 1 }
    },
    {
      id: "ipv6", title: "8. IPv6: Addressing, Compression & NDP", badge: "Intermediate · Layer 3", lab: "subnet",
      summary: "128-bit hex addresses, RFC 5952 zero compression, SLAAC, Link-Local, ULA, and Solicited-Node Multicast.",
      body: `<ul>
        <li><strong>RFC 5952 Compression:</strong> Strip leading zeros per hextet, lowercase hex, replace the <strong>single longest run</strong> of zero hextets with <code>::</code>.</li>
        <li><strong>Key Prefixes:</strong> <code>fe80::/10</code> (Link-Local), <code>fc00::/7</code> (ULA private), <code>2000::/3</code> (Global Unicast), <code>ff00::/8</code> (Multicast).</li>
        <li><strong>No ARP or Broadcast:</strong> Neighbor Discovery Protocol (ICMPv6) uses <strong>Solicited-Node Multicast</strong> (<code>ff02::1:ffXX:XXXX</code>) derived from the last 24 bits of the IP!</li>
      </ul>`,
      quiz: { q: "What is the IPv6 loopback address?", opts: ["127.0.0.1", "::1", "fe80::1"], ans: 1 }
    },
    {
      id: "routing", title: "9. Interior Routing: OSPF vs Bellman-Ford", badge: "Intermediate · Routing", lab: "routing",
      summary: "Compare Link-State (OSPF/Dijkstra) with Distance-Vector (RIP/Bellman-Ford) and link-failure reconvergence.",
      body: `<ul>
        <li><strong>OSPF (Link-State):</strong> Every router floods LSAs into a shared topology graph (LSDB) and computes loop-free SPF trees via <strong>Dijkstra</strong>. Fast convergence, scales with areas.</li>
        <li><strong>Distance-Vector (Bellman-Ford):</strong> Routers exchange only distance vectors with immediate neighbors. Slower convergence and prone to <em>count-to-infinity</em> (RIP caps at 15 hops).</li>
      </ul>`,
      quiz: { q: "Which shortest-path algorithm does OSPF use?", opts: ["Dijkstra", "LRU", "RSA"], ans: 0 }
    },
    {
      id: "bgp", title: "10. BGP: Global Routing & Best-Path Order", badge: "Advanced · WAN", lab: "routing",
      summary: "Autonomous Systems (AS), eBGP vs iBGP, policy attributes, tie-breaker order, and RPKI origin validation.",
      body: `<p><strong>BGP-4</strong> (TCP <code>179</code>) routes between Autonomous Systems using <strong>policy</strong>, not shortest hops. Tie-break order:</p>
      <div class="tut-formula">Weight &rarr; LocalPref &rarr; AS-Path &rarr; Origin (i&lt;e&lt;?) &rarr; MED &rarr; eBGP&gt;iBGP &rarr; IGP Cost &rarr; Router ID</div>
      <p><strong>Security:</strong> <code>RPKI / ROA</code> cryptographically binds IP prefixes to authorized origin AS numbers to stop BGP hijacks. Test live scenarios in the Routing lab!</p>`,
      quiz: { q: "Which TCP port does BGP use?", opts: ["53", "179", "443"], ans: 1 }
    },
    {
      id: "icmp", title: "11. ICMP, Ping, Traceroute & MTR", badge: "Beginner · Diagnostics", lab: "cli",
      summary: "Diagnose reachability, path MTU, hop latency, and packet loss using TTL expiration and echo probes.",
      body: `<p><strong>Ping</strong> sends ICMP Echo Request (Type 8) and times Echo Reply (Type 0). <strong>Traceroute</strong> increments <code>TTL = 1, 2, 3...</code> so every router replies with <em>Time Exceeded</em>. <strong>MTR</strong> combines both continuously to expose per-hop packet loss vs transient control-plane rate-limiting.</p>`,
      quiz: { q: "How does traceroute discover each router hop?", opts: ["ARP broadcast", "Incrementing IP TTL", "TLS certificates"], ans: 1 }
    },
    {
      id: "udp", title: "12. UDP: Stateless Low-Latency Transport", badge: "Intermediate · Layer 4", lab: "dissector",
      summary: "Minimal 8-byte header, zero handshake — powering DNS, VoIP, gaming, NTP, WireGuard, and QUIC.",
      body: `<p>UDP adds only source/destination ports, length, and checksum (8 bytes total). No ordering, retries, or connection setup. Modern <strong>QUIC (HTTP/3)</strong> runs on UDP so it can implement encrypted, multiplexed, zero-HOL-blocking transport directly in user space.</p>`,
      quiz: { q: "How big is a standard UDP header?", opts: ["8 bytes", "20 bytes", "40 bytes"], ans: 0 }
    },
    {
      id: "tcp", title: "13. TCP: Handshake, FSM & Sliding Windows", badge: "Intermediate · Layer 4", lab: "tcp",
      summary: "SYN/SYN-ACK/ACK, sequence/ACK bytes, TIME_WAIT, and Go-Back-N vs Selective Repeat retransmission.",
      body: `<div class="tut-formula">Client &rarr; SYN &rarr; Server &rarr; SYN-ACK &rarr; Client &rarr; ACK (ESTABLISHED)</div>
      <ul>
        <li><strong>Flow Control:</strong> Receiver advertises buffer space (<code>rwnd</code>), scaled via TCP Window Scale option.</li>
        <li><strong>Error Recovery:</strong> <em>Go-Back-N</em> resends the entire window after loss; <em>Selective Repeat / SACK</em> buffers out-of-order segments and retransmits only missing data.</li>
      </ul>`,
      quiz: { q: "Which sequence establishes a TCP connection?", opts: ["ACK -> FIN -> RST", "SYN -> SYN-ACK -> ACK", "GET -> 200 OK"], ans: 1 }
    },
    {
      id: "congestion", title: "14. TCP Congestion Control: Tahoe, Reno, CUBIC & BBR", badge: "Advanced · Layer 4", lab: "tcp",
      summary: "Compare loss-based (Tahoe/Reno/CUBIC) and model-based (Google BBR) congestion control algorithms.",
      body: `<ul>
        <li><strong>Tahoe:</strong> Any loss (timeout or 3 dup-ACKs) halves <code>ssthresh</code> and drops <code>cwnd = 1</code>.</li>
        <li><strong>Reno:</strong> On 3 dup-ACKs enters <strong>Fast Recovery</strong> (<code>cwnd = ssthresh</code>) instead of crashing to 1!</li>
        <li><strong>CUBIC (Linux default):</strong> Uses a cubic curve to quickly reclaim high-BDP pipes.</li>
        <li><strong>BBR (Google):</strong> Measures bottleneck bandwidth &amp; min RTT directly rather than filling queues until packets drop.</li>
      </ul>`,
      quiz: { q: "How does TCP Reno react to 3 duplicate ACKs?", opts: ["Resets cwnd to 1", "Enters Fast Recovery (cwnd = ssthresh)", "Closes the socket"], ans: 1 }
    },
    {
      id: "nat", title: "15. NAT, PAT & DHCP (DORA)", badge: "Intermediate · Services", lab: "firewall",
      summary: "Static NAT, Dynamic NAT pools, PAT/NAPT port overloading, and automatic DHCP lease assignment.",
      body: `<ul>
        <li><strong>DHCP (UDP 67/68):</strong> <strong>DORA</strong> — Discover, Offer, Request, Acknowledge — assigns IP, mask, gateway, and DNS.</li>
        <li><strong>Static NAT:</strong> Fixed 1:1 public↔private mapping for servers.</li>
        <li><strong>Dynamic NAT:</strong> Temporary pool lease.</li>
        <li><strong>PAT / NAPT:</strong> Many private hosts share 1 public IP via unique ephemeral source ports.</li>
      </ul>`,
      quiz: { q: "What are the 4 steps of DHCP lease assignment?", opts: ["SYN-ACK-FIN-RST", "Discover-Offer-Request-Ack", "GET-POST-PUT-DELETE"], ans: 1 }
    },
    {
      id: "dns", title: "16. DNS: Resolution, Records & Security", badge: "Intermediate · Layer 7", lab: "app",
      summary: "Recursive vs authoritative lookup, A/AAAA/CNAME/MX/TXT/SRV records, TTL caching, DNSSEC, DoH & DoT.",
      body: `<div class="tut-formula">Stub &rarr; Recursive Resolver &rarr; Root (.) &rarr; TLD (.com) &rarr; Authoritative Server</div>
      <p><strong>Security:</strong> <code>DNSSEC</code> cryptographically signs records against spoofing; <code>DoH</code> (HTTPS 443) and <code>DoT</code> (TLS 853) encrypt queries from ISP eavesdropping.</p>`,
      quiz: { q: "Which DNS record maps a domain name to an IPv4 address?", opts: ["MX", "A", "PTR"], ans: 1 }
    },
    {
      id: "http", title: "17. HTTP/1.1, HTTP/2 & HTTP/3 (QUIC)", badge: "Advanced · Layer 7", lab: "app",
      summary: "Eliminating Head-of-Line (HOL) blocking with QUIC independent streams, QPACK, and 0-RTT connection setup.",
      body: `<ul>
        <li><strong>HTTP/1.1:</strong> Sequential per TCP socket; browsers open ~6 parallel sockets.</li>
        <li><strong>HTTP/2:</strong> Multiplexes frames over 1 TCP connection with HPACK, but one lost TCP packet stalls <strong>every</strong> stream (TCP HOL blocking!).</li>
        <li><strong>HTTP/3 (QUIC/UDP):</strong> Encrypts transport with TLS 1.3, uses QPACK, supports connection migration (Wi-Fi &rarr; 5G!), and isolates packet loss to the affected stream only.</li>
      </ul>`,
      quiz: { q: "Which transport protocol does HTTP/3 (QUIC) run over?", opts: ["ICMP", "UDP", "ARP"], ans: 1 }
    },
    {
      id: "apis", title: "18. REST, WebSocket, gRPC & SSE", badge: "Advanced · APIs", lab: "app",
      summary: "Choosing the right real-time or RPC communication pattern for modern web and microservice architectures.",
      body: `<ul>
        <li><strong>REST (HTTP):</strong> Stateless, cacheable request/response — ideal for public APIs.</li>
        <li><strong>WebSocket (WS/WSS):</strong> Full-duplex persistent TCP channel — chat, collaborative editing, trading feeds.</li>
        <li><strong>gRPC (HTTP/2 + Protobuf):</strong> Strictly typed, fast binary bidirectional RPC for internal microservices.</li>
        <li><strong>SSE (Server-Sent Events):</strong> Lightweight unidirectional server&rarr;client stream over standard HTTP (LLM token streaming, live alerts).</li>
      </ul>`,
      quiz: { q: "Which protocol is best for lightweight unidirectional server-to-browser token streaming?", opts: ["SSE", "FTP", "ARP"], ans: 0 }
    },
    {
      id: "tls", title: "19. TLS 1.3, PKI & Perfect Forward Secrecy", badge: "Advanced · Security", lab: "app",
      summary: "1-RTT ECDHE key exchange, X.509 certificate chain verification, SNI, ALPN, and 0-RTT replay trade-offs.",
      body: `<p><strong>TLS 1.3 (RFC 8446)</strong> purged weak ciphers (RC4, SHA-1, static RSA) and mandates <strong>ECDHE</strong> so compromising a server's long-term private key never decrypts past recorded traffic. Handshake completes in <strong>1 RTT</strong> (or 0-RTT with PSK resumption for idempotent requests).</p>`,
      quiz: { q: "How many RTTs does a standard fresh TLS 1.3 handshake take?", opts: ["1 RTT", "5 RTT", "0 RTT always"], ans: 0 }
    },
    {
      id: "cloud_sdn", title: "20. Cloud Networking, CDNs, Load Balancers & SDN", badge: "Expert · Cloud", lab: "routing",
      summary: "Anycast edge routing, L4 vs L7 load balancers, VPC peering/Transit GW, Kubernetes CNI, and SDN planes.",
      body: `<ul>
        <li><strong>Anycast CDN:</strong> Announces identical IP prefixes via BGP from hundreds of global POPs so users route to the nearest edge.</li>
        <li><strong>L4 vs L7 LB:</strong> L4 routes packets fast by IP/port (e.g. Maglev, NLB); L7 terminates TLS/HTTP to route by path, headers, or canary weights (Envoy, ALB).</li>
        <li><strong>SDN &amp; CNI:</strong> Separates programmable control plane from fast data plane (eBPF/Cilium, OVS).</li>
      </ul>`,
      quiz: { q: "Which load balancer layer inspects HTTP URL paths and headers?", opts: ["Layer 1", "Layer 4", "Layer 7"], ans: 2 }
    },
    {
      id: "zerotrust", title: "21. Firewalls, WireGuard, mTLS & Zero Trust", badge: "Expert · Security", lab: "firewall",
      summary: "Stateful ACLs, WireGuard tunnel encapsulation, SPIFFE/mTLS workload identity, and microsegmentation.",
      body: `<ul>
        <li><strong>WireGuard Tunnel:</strong> Wraps inner encrypted IP packets inside outer <code>UDP:51820</code> using ChaCha20-Poly1305 &amp; Curve25519 keys in ~4,000 lines of code.</li>
        <li><strong>mTLS (Mutual TLS):</strong> Both client and server present short-lived X.509 certificates (e.g. SPIFFE/Istio) — replaces fragile static IP allowlists.</li>
        <li><strong>Zero Trust:</strong> <em>Never trust, always verify</em> — authenticate, authorize, and encrypt every hop regardless of LAN location.</li>
      </ul>`,
      quiz: { q: "What core principle defines Zero Trust security?", opts: ["Trust all LAN IPs", "Never trust, always verify", "Disable TLS internally"], ans: 1 }
    },
    {
      id: "observability", title: "22. Observability, tcpdump & Troubleshooting", badge: "Expert · Operations", lab: "cli",
      summary: "Systematic L1→L7 debugging with tcpdump/BPF filters, ss, mtr, curl -v, and reading packet captures.",
      body: `<ul>
        <li><strong>Structured Method:</strong> Physical/Link (<code>ip link</code>) &rarr; Addressing/ARP (<code>ip addr</code>, <code>arp</code>) &rarr; Routing (<code>ip route</code>, <code>mtr</code>) &rarr; Transport/Firewall (<code>ss -tulpn</code>, <code>iptables -L</code>) &rarr; DNS/TLS/App (<code>dig</code>, <code>curl -v</code>).</li>
        <li><strong>BPF Filters:</strong> <code>tcpdump -ni eth0 'port 443 and host 93.184.216.34' -w cap.pcap</code> captures surgical evidence without overwhelming disk or CPU.</li>
        <li><strong>Classic Red Flags:</strong> Repeated TCP <code>[RST]</code> (refused/firewall), retransmits (loss/congestion), <code>NXDOMAIN</code> (DNS), TLS cert expired/mismatch.</li>
      </ul>`,
      quiz: { q: "Which command shows active listening TCP/UDP sockets with owning processes on Linux?", opts: ["ss -tulpn", "arp -a", "mkdir"], ans: 0 }
    }
  ];

  const EXTRA_NET_QUIZZES = {
    intro: [
      { q: "Which network spans a single office or home?", opts: ["LAN", "WAN", "PAN only"], ans: 0 },
      { q: "Latency variance across packets is called?", opts: ["Jitter", "TTL", "Subnetting"], ans: 0 }
    ],
    osi: [
      { q: "Which layer is responsible for end-to-end ports (TCP/UDP)?", opts: ["Layer 4 (Transport)", "Layer 2 (Data Link)", "Layer 1 (Physical)"], ans: 0 },
      { q: "What is the Layer 3 PDU called?", opts: ["Packet", "Bit", "Frame"], ans: 0 }
    ],
    physical: [
      { q: "What is the typical max run length of Cat6A copper Ethernet?", opts: ["100 meters", "10 kilometers", "2 meters"], ans: 0 },
      { q: "Which collision-handling scheme does Wi-Fi use?", opts: ["CSMA/CA", "BGP", "OSPF"], ans: 0 }
    ],
    datalink: [
      { q: "Which standard creates logical VLANs on Ethernet switches?", opts: ["802.1Q", "RFC 1918", "HTTP/3"], ans: 0 },
      { q: "What prevents Layer 2 switching loops?", opts: ["STP (Spanning Tree Protocol)", "DNS", "TLS"], ans: 0 }
    ],
    arp: [
      { q: "Which command shows your host's IP-to-MAC ARP cache?", opts: ["arp -a", "dig", "mkdir"], ans: 0 },
      { q: "What kind of frame is an ARP Reply?", opts: ["Unicast", "Multicast", "Physical noise"], ans: 0 }
    ],
    ipv4: [
      { q: "Which block is reserved for Carrier-Grade NAT (RFC 6598)?", opts: ["100.64.0.0/10", "8.8.8.0/24", "192.168.0.0/16"], ans: 0 },
      { q: "What is the IPv4 loopback address?", opts: ["127.0.0.1", "192.168.1.1", "255.255.255.255"], ans: 0 }
    ],
    subnetting: [
      { q: "In VLSM, in what order should host requirements be allocated?", opts: ["Largest to smallest", "Smallest to largest", "Alphabetical"], ans: 0 },
      { q: "How many usable hosts are in a /30 point-to-point link?", opts: ["2", "6", "14"], ans: 0 }
    ],
    ipv6: [
      { q: "Which prefix is used for IPv6 Unique Local (private) addresses?", opts: ["fc00::/7", "2000::/3", "ff00::/8"], ans: 0 },
      { q: "How many bits long is an IPv6 address?", opts: ["128 bits", "32 bits", "48 bits"], ans: 0 }
    ],
    routing: [
      { q: "What is the maximum hop count allowed in RIP?", opts: ["15 hops", "255 hops", "1 hop"], ans: 0 },
      { q: "OSPF belongs to which routing protocol family?", opts: ["Link-State", "Distance-Vector", "Physical Layer"], ans: 0 }
    ],
    bgp: [
      { q: "Which security framework helps prevent BGP route hijacking?", opts: ["RPKI", "ARP", "VLAN"], ans: 0 },
      { q: "Which BGP attribute is checked first after Cisco Weight?", opts: ["LocalPref", "Router ID", "MED"], ans: 0 }
    ],
    icmp: [
      { q: "Which ICMP type is an Echo Request (ping)?", opts: ["Type 8", "Type 0", "Type 99"], ans: 0 },
      { q: "What message does a router send back when TTL hits 0?", opts: ["Time Exceeded", "SYN-ACK", "HTTP 200"], ans: 0 }
    ],
    udp: [
      { q: "Why do DNS and VoIP prefer UDP?", opts: ["Low latency & no handshake overhead", "Guaranteed retransmission", "Larger header"], ans: 0 },
      { q: "Does UDP establish a 3-way handshake?", opts: ["No, it is connectionless", "Yes, with SYN/ACK", "Only on port 80"], ans: 0 }
    ],
    tcp: [
      { q: "Which retransmission mode resends ONLY the missing packet?", opts: ["Selective Repeat (SACK)", "Go-Back-N", "ARP"], ans: 0 },
      { q: "Which TCP field provides receiver flow control?", opts: ["Window size (rwnd)", "TTL", "MAC address"], ans: 0 }
    ],
    congestion: [
      { q: "In Congestion Avoidance (AIMD), how does cwnd grow per RTT?", opts: ["Linearly (+1 MSS)", "Exponentially (×4)", "Shrinks to 0"], ans: 0 },
      { q: "Which modern Google congestion algorithm models bandwidth & RTT?", opts: ["BBR", "RIP", "ARP"], ans: 0 }
    ],
    nat: [
      { q: "Which ports does DHCP use?", opts: ["UDP 67 / 68", "TCP 22", "TCP 443"], ans: 0 },
      { q: "What allows many LAN devices to share one public IPv4 address?", opts: ["PAT / NAPT (port translation)", "Hubs", "ICMP"], ans: 0 }
    ],
    dns: [
      { q: "Which record specifies mail servers for a domain?", opts: ["MX", "A", "AAAA"], ans: 0 },
      { q: "Which protocol encrypts DNS queries over HTTPS?", opts: ["DoH (DNS over HTTPS)", "Telnet", "FTP"], ans: 0 }
    ],
    http: [
      { q: "Which header compression algorithm does HTTP/3 use?", opts: ["QPACK", "HPACK", "BMP"], ans: 0 },
      { q: "HTTP/2 suffers from HOL blocking at which layer?", opts: ["TCP (Layer 4)", "Ethernet (Layer 2)", "DNS (Layer 7)"], ans: 0 }
    ],
    apis: [
      { q: "Which protocol uses Protobuf binary framing over HTTP/2?", opts: ["gRPC", "SMTP", "Telnet"], ans: 0 },
      { q: "Which gives full-duplex persistent browser messaging?", opts: ["WebSocket", "REST GET", "ICMP"], ans: 0 }
    ],
    tls: [
      { q: "What property keeps past traffic safe if a server key leaks later?", opts: ["Perfect Forward Secrecy (ECDHE)", "Plaintext HTTP", "Static IP"], ans: 0 },
      { q: "Which default TCP port is used for HTTPS?", opts: ["443", "23", "53"], ans: 0 }
    ],
    cloud_sdn: [
      { q: "What BGP technique routes users to the nearest CDN edge POP?", opts: ["Anycast", "Broadcast", "Token Ring"], ans: 0 },
      { q: "What does SDN separate?", opts: ["Control plane from data plane", "HTML from CSS", "CPU from RAM"], ans: 0 }
    ],
    zerotrust: [
      { q: "Which modern VPN protocol uses UDP port 51820?", opts: ["WireGuard", "Telnet", "RIP"], ans: 0 },
      { q: "What does mTLS verify?", opts: ["Both client and server certificates", "Only the MAC address", "Only DNS records"], ans: 0 }
    ],
    observability: [
      { q: "Which tool captures raw packets using BPF filters?", opts: ["tcpdump", "ipcalc", "echo"], ans: 0 },
      { q: "What does a TCP [RST] packet usually indicate?", opts: ["Connection refused or reset", "Successful TLS close", "DNS cached"], ans: 0 }
    ]
  };

  global.NET_TUTORIAL.forEach((l) => {
    const bank = [];
    if (l.quiz) bank.push(l.quiz);
    if (EXTRA_NET_QUIZZES[l.id]) bank.push(...EXTRA_NET_QUIZZES[l.id]);
    l.quizzes = bank;
  });
})(window);
