/* ============================================================================
   Net Studio — Comprehensive Searchable Reference
   Ports, Protocols, TCP Flags/FSM, IPv4 Special Ranges, IPv6 Prefixes,
   HTTP Status Codes, Ethernet/Wi-Fi Standards & Full /8–/32 CIDR Table
   ============================================================================ */
(function (global) {
  "use strict";

  const cidrRows = [];
  for (let p = 8; p <= 32; p++) {
    const maskInt = p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0;
    const mask = [(maskInt >>> 24) & 255, (maskInt >>> 16) & 255, (maskInt >>> 8) & 255, maskInt & 255].join(".");
    const total = Math.pow(2, 32 - p);
    const usable = p === 32 ? 1 : p === 31 ? 2 : total - 2;
    const useMap = {
      8: "Class A / Mega ISP", 12: "RFC 1918 172.16/12", 16: "Class B / Cloud VPC",
      20: "Large Campus / Org", 22: "1K-Host Office Block", 23: "510-Host Subnet",
      24: "Standard LAN /24", 25: "Half /24 (2 subnets)", 26: "Quarter /24 (4 subnets)",
      27: "Small Office / Dept", 28: "DMZ / Tiny Subnet", 29: "ISP Static Block",
      30: "Router P2P Link", 31: "RFC 3021 P2P Link", 32: "Single Host / Loopback"
    };
    cidrRows.push({
      cat: "cidr",
      group: "IPv4 Subnetting Quick Table (/8 – /32)",
      syntax: `/${p}  ${mask}`,
      desc: `${total.toLocaleString()} total · ${usable.toLocaleString()} usable hosts` + (useMap[p] ? ` — ${useMap[p]}` : ""),
      tag: p >= 30 ? "P2P/Host" : p >= 24 ? "LAN" : "WAN/VPC"
    });
  }

  global.NET_REFERENCE = [
    // ---------------- PORTS ----------------
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "20 / 21 (TCP)", desc: "FTP data & control channels (legacy plaintext file transfer).", tag: "File" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "22 (TCP)", desc: "SSH / SFTP / SCP encrypted remote shell & tunneling.", tag: "Secure" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "23 (TCP)", desc: "Telnet (plaintext — insecure, always disable/block).", tag: "Legacy" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "25 / 587 (TCP)", desc: "SMTP mail relay (25) / authenticated submission (587).", tag: "Mail" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "53 (UDP/TCP)", desc: "DNS domain resolution (TCP for >512B/AXFR/DNSSEC).", tag: "Core" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "67 / 68 (UDP)", desc: "DHCP server (67) & client (68) dynamic IP lease (DORA).", tag: "LAN" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "80 (TCP)", desc: "HTTP plaintext web traffic (redirect to 443 in production).", tag: "Web" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "123 (UDP)", desc: "NTP Network Time Protocol (critical for logs, TLS, Kerberos).", tag: "Time" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "143 / 993 (TCP)", desc: "IMAP mail access (143) / IMAPS over TLS (993).", tag: "Mail" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "161 / 162 (UDP)", desc: "SNMP polling (161) & asynchronous traps (162).", tag: "Ops" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "179 (TCP)", desc: "BGP Border Gateway Protocol (inter-AS Internet routing).", tag: "WAN" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "389 / 636 (TCP)", desc: "LDAP directory service (389) / LDAPS over TLS (636).", tag: "Auth" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "443 (TCP/UDP)", desc: "HTTPS (TLS over TCP) & HTTP/3 (QUIC over UDP).", tag: "Web" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "445 (TCP)", desc: "SMB/CIFS Windows file sharing (never expose to Internet).", tag: "File" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "514 (UDP/TCP)", desc: "Syslog centralized log shipping (6514 for TLS).", tag: "Ops" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "853 (TCP/UDP)", desc: "DoT (DNS over TLS) & DoQ (DNS over QUIC).", tag: "Privacy" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "3306 (TCP)", desc: "MySQL / MariaDB database server.", tag: "DB" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "3389 (TCP/UDP)", desc: "RDP Windows Remote Desktop Protocol.", tag: "Remote" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "5432 (TCP)", desc: "PostgreSQL relational database server.", tag: "DB" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "6379 (TCP)", desc: "Redis in-memory cache & pub/sub store.", tag: "Cache" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "8080 / 8443 (TCP)", desc: "Alternate HTTP / HTTPS (proxies, dev servers, ingress).", tag: "Web" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "27017 (TCP)", desc: "MongoDB document database server.", tag: "DB" },
    { cat: "ports", group: "Well-Known & Service Ports", syntax: "51820 (UDP)", desc: "WireGuard modern kernel-grade VPN tunnel.", tag: "VPN" },

    // ---------------- PROTOCOLS ----------------
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "Ethernet II (802.3)", desc: "48-bit MAC framing, EtherType demux, CRC-32 FCS.", tag: "L2" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "802.1Q / STP", desc: "VLAN 4-byte tagging & Spanning Tree loop prevention.", tag: "L2" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "ARP", desc: "Resolves IPv4 → local 48-bit MAC via LAN broadcast.", tag: "L2.5" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "NDP (ICMPv6)", desc: "IPv6 replacement for ARP, SLAAC & router discovery.", tag: "L3" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "ICMP", desc: "Error reporting & diagnostics (ping, traceroute, PMTUD).", tag: "L3" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "OSPF (Proto 89)", desc: "Link-state IGP using LSAs & Dijkstra SPF trees.", tag: "L3" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "RIPv2 / EIGRP", desc: "Distance-vector / hybrid IGPs (RIP max 15 hops).", tag: "L3" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "BGP-4 (TCP 179)", desc: "Path-vector policy routing between Autonomous Systems.", tag: "L4/AS" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "QUIC (RFC 9000)", desc: "Encrypted multiplexed UDP transport powering HTTP/3.", tag: "L4" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "TLS 1.3 (RFC 8446)", desc: "1-RTT/0-RTT AEAD encryption with mandatory ECDHE PFS.", tag: "L6" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "mTLS", desc: "Mutual TLS: both client & server verify X.509 certs.", tag: "ZeroTrust" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "DoH / DoT", desc: "DNS encrypted over HTTPS (443) or TLS (853).", tag: "L7" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "gRPC / Protobuf", desc: "Typed bidirectional RPC streaming over HTTP/2.", tag: "L7" },
    { cat: "protocols", group: "Core L2–L7 Protocols", syntax: "WireGuard", desc: "ChaCha20-Poly1305 + Curve25519 minimal VPN protocol.", tag: "VPN" },

    // ---------------- TCP FLAGS & FSM ----------------
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "SYN (0x02)", desc: "Synchronize initial sequence numbers to open connection.", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "ACK (0x10)", desc: "Acknowledgment number field is valid (cumulative).", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "FIN (0x01)", desc: "Sender has finished transmitting data (graceful half-close).", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "RST (0x04)", desc: "Immediately abort/reset connection (no graceful close).", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "PSH (0x08)", desc: "Push buffered data immediately up to the application.", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "URG (0x20)", desc: "Urgent pointer field is valid (legacy OOB data).", tag: "Flag" },
    { cat: "tcp", group: "TCP Control Flags (8-Bit Field)", syntax: "ECE / CWR (0x40/0x80)", desc: "ECN-Echo & Congestion Window Reduced signaling.", tag: "Flag" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "CLOSED → LISTEN", desc: "Socket idle (CLOSED) or passively awaiting SYN (LISTEN).", tag: "Setup" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "SYN_SENT / SYN_RCVD", desc: "Client sent SYN / Server received SYN & sent SYN-ACK.", tag: "Handshake" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "ESTABLISHED", desc: "3-way handshake complete; full-duplex data transfer.", tag: "Active" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "FIN_WAIT_1 / FIN_WAIT_2", desc: "Active closer sent FIN, then waits for peer's FIN.", tag: "Teardown" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "CLOSE_WAIT / LAST_ACK", desc: "Passive closer received FIN; sends own FIN & waits ACK.", tag: "Teardown" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "CLOSING", desc: "Simultaneous close — both sides sent FIN concurrently.", tag: "Teardown" },
    { cat: "tcp", group: "TCP Connection State Machine (11 States)", syntax: "TIME_WAIT (2×MSL)", desc: "Holds socket 60–120s to catch delayed packets & lost ACK.", tag: "Teardown" },

    // ---------------- IPv4 SPECIAL RANGES ----------------
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "0.0.0.0/8", desc: "This host on this network / default route (0.0.0.0/0).", tag: "RFC 1122" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "10.0.0.0/8", desc: "Private Class A (16.7M IPs — cloud VPCs & enterprise).", tag: "RFC 1918" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "100.64.0.0/10", desc: "Carrier-Grade NAT (CGNAT) shared ISP address space.", tag: "RFC 6598" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "127.0.0.0/8", desc: "Loopback interface (localhost — 127.0.0.1).", tag: "RFC 1122" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "169.254.0.0/16", desc: "Link-Local / APIPA (auto-IP when DHCP fails; cloud IMDS).", tag: "RFC 3927" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "172.16.0.0/12", desc: "Private 172.16.0.0 – 172.31.255.255 (Docker defaults).", tag: "RFC 1918" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "192.0.2.0/24", desc: "TEST-NET-1 documentation & example IP range.", tag: "RFC 5737" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "192.168.0.0/16", desc: "Private Class C (65.5K IPs — home & small office LANs).", tag: "RFC 1918" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "198.51.100.0/24", desc: "TEST-NET-2 documentation & example IP range.", tag: "RFC 5737" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "203.0.113.0/24", desc: "TEST-NET-3 documentation & example IP range.", tag: "RFC 5737" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "224.0.0.0/4", desc: "Multicast (224.0.0.5/6 OSPF, 224.0.0.251 mDNS).", tag: "RFC 5771" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "240.0.0.0/4", desc: "Reserved for future use / experimental.", tag: "RFC 1112" },
    { cat: "ipv4", group: "IPv4 Private & Special Ranges", syntax: "255.255.255.255/32", desc: "Limited broadcast (local LAN only, never routed).", tag: "RFC 919" },

    // ---------------- IPv6 PREFIXES ----------------
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "::/128", desc: "Unspecified address (no IP yet, or default route ::/0).", tag: "RFC 4291" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "::1/128", desc: "Loopback address (equivalent to IPv4 127.0.0.1).", tag: "RFC 4291" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "fe80::/10", desc: "Link-Local Unicast (auto-assigned on every NIC, non-routed).", tag: "RFC 4291" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "fc00::/7 (fd00::/8)", desc: "Unique Local Address (ULA — private IPv6 equivalent).", tag: "RFC 4193" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "2000::/3", desc: "Global Unicast Addresses (globally routable Internet).", tag: "RFC 4291" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "2001:db8::/32", desc: "Documentation prefix (examples & labs only).", tag: "RFC 3849" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "ff00::/8", desc: "Multicast range (replaces IPv4 broadcast entirely).", tag: "RFC 4291" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "ff02::1 / ff02::2", desc: "All-nodes (::1) & All-routers (::2) link-local multicast.", tag: "NDP" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "ff02::1:ff00:0/104", desc: "Solicited-Node Multicast (uses last 24 bits of unicast IP).", tag: "NDP" },
    { cat: "ipv6", group: "IPv6 Address Prefixes & Special Ranges", syntax: "::ffff:0:0/96", desc: "IPv4-mapped IPv6 address (dual-stack OS sockets).", tag: "Transition" },

    // ---------------- HTTP STATUS CODES ----------------
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "100 / 101", desc: "Continue / Switching Protocols (e.g., HTTP → WebSocket).", tag: "1xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "200 / 201 / 204", desc: "OK / Created (POST) / No Content (DELETE/PUT).", tag: "2xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "206 Partial Content", desc: "Byte-range response (video streaming, resumable downloads).", tag: "2xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "301 / 302 / 304", desc: "Moved Permanently / Found / Not Modified (cache valid).", tag: "3xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "307 / 308", desc: "Temp / Permanent Redirect preserving HTTP method & body.", tag: "3xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "400 / 401 / 403 / 404", desc: "Bad Request / Unauthorized / Forbidden / Not Found.", tag: "4xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "405 / 409 / 413 / 422", desc: "Method Not Allowed / Conflict / Too Large / Unprocessable.", tag: "4xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "429 Too Many Requests", desc: "Client exceeded rate limit (check Retry-After header).", tag: "4xx" },
    { cat: "http", group: "HTTP Status Codes (1xx – 5xx)", syntax: "500 / 502 / 503 / 504", desc: "Internal Error / Bad Gateway / Unavailable / Gateway Timeout.", tag: "5xx" },

    // ---------------- ETHERNET & WI-FI STANDARDS ----------------
    { cat: "standards", group: "Ethernet & Fiber Standards (IEEE 802.3)", syntax: "100BASE-TX", desc: "100 Mbps Fast Ethernet over Cat5 copper (100 m).", tag: "Copper" },
    { cat: "standards", group: "Ethernet & Fiber Standards (IEEE 802.3)", syntax: "1000BASE-T", desc: "1 Gbps Gigabit Ethernet over Cat5e/6 (100 m).", tag: "Copper" },
    { cat: "standards", group: "Ethernet & Fiber Standards (IEEE 802.3)", syntax: "10GBASE-T", desc: "10 Gbps over Cat6 (55 m) / Cat6A (100 m).", tag: "Copper" },
    { cat: "standards", group: "Ethernet & Fiber Standards (IEEE 802.3)", syntax: "10GBASE-SR / LR", desc: "10 Gbps MMF (300 m) / SMF single-mode fiber (10 km).", tag: "Fiber" },
    { cat: "standards", group: "Ethernet & Fiber Standards (IEEE 802.3)", syntax: "100GBASE-LR4", desc: "100 Gbps carrier/datacenter SMF fiber (up to 10 km).", tag: "Fiber" },
    { cat: "standards", group: "Wi-Fi Standards (IEEE 802.11)", syntax: "Wi-Fi 4 (802.11n)", desc: "2.4/5 GHz · MIMO · up to 600 Mbps theoretical.", tag: "2009" },
    { cat: "standards", group: "Wi-Fi Standards (IEEE 802.11)", syntax: "Wi-Fi 5 (802.11ac)", desc: "5 GHz · MU-MIMO · 160 MHz channels · ~3.5 Gbps max.", tag: "2014" },
    { cat: "standards", group: "Wi-Fi Standards (IEEE 802.11)", syntax: "Wi-Fi 6 / 6E (802.11ax)", desc: "2.4/5/6 GHz · OFDMA + TWT · 9.6 Gbps, dense venues.", tag: "2019" },
    { cat: "standards", group: "Wi-Fi Standards (IEEE 802.11)", syntax: "Wi-Fi 7 (802.11be)", desc: "320 MHz · 4K-QAM · Multi-Link (MLO) · up to 46 Gbps.", tag: "2024" },

    // ---------------- FULL CIDR /8 - /32 TABLE ----------------
    ...cidrRows
  ];
})(window);
