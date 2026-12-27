/* ============================================================================
   Crypto & Security Studio — 18-Lesson Beginner-to-Expert Academy
   No quizzes; focused on deep mental models, code examples, and live labs.
   ============================================================================ */
window.SEC_TUTORIAL = [
  {
    id: 1,
    level: "Beginner",
    title: "1. CIA Triad & Threat Modeling",
    lab: "threat",
    summary: "Confidentiality, Integrity, Availability, defense-in-depth, and thinking in STRIDE.",
    html: `
      <h3>CIA Triad &amp; Threat Modeling</h3>
      <p>Every security control maps back to protecting three core properties — the <strong>CIA Triad</strong>:</p>
      <ul>
        <li><strong>Confidentiality:</strong> Only authorized parties can read data (encryption, ACLs, private buckets).</li>
        <li><strong>Integrity:</strong> Data cannot be silently modified or forged (HMAC, digital signatures, AEAD, audit logs).</li>
        <li><strong>Availability:</strong> Systems stay reachable under failures or attacks (DDoS protection, rate limits, backups, redundancy).</li>
      </ul>
      <div class="callout"><strong>Key Principle — Defense in Depth:</strong> Never rely on a single wall. Pair WAF/rate-limiting + server-side authz + parameterized SQL + least-privilege DB roles + SIEM alerts so one bug doesn't become a total breach.</div>
      <h4>STRIDE Threat Modeling</h4>
      <p>Microsoft's <strong>STRIDE</strong> framework systematically asks six questions about every component in your architecture diagram:</p>
      <pre>S - Spoofing               (Can someone pretend to be another user/service?)
T - Tampering              (Can someone alter data in transit or at rest?)
R - Repudiation            (Can someone deny performing an action?)
I - Information Disclosure (Can unauthorized eyes read secrets or PII?)
D - Denial of Service      (Can someone exhaust CPU, memory, or bandwidth?)
E - Elevation of Privilege (Can a low-priv user gain admin powers?)</pre>
      <p>Open the <strong>STRIDE &amp; Defense</strong> lab to generate a full threat matrix for Auth APIs, Databases, File Uploads, Microservices, SPAs, and CI/CD pipelines.</p>`
  },
  {
    id: 2,
    level: "Beginner",
    title: "2. Encoding vs Hashing vs Encryption",
    lab: "ciphers",
    summary: "The single most common beginner confusion — Base64 is NOT security.",
    html: `
      <h3>Encoding vs Hashing vs Encryption</h3>
      <p>Mixing up these three transformations causes catastrophic bugs in real production apps:</p>
      <table class="mono-table">
        <thead><tr><th>Mechanism</th><th>Reversible?</th><th>Needs Key?</th><th>Purpose</th><th>Examples</th></tr></thead>
        <tbody>
          <tr><td><strong>Encoding</strong></td><td>YES (anyone)</td><td>NO</td><td>Safe transport / formatting</td><td>Base64, Base64URL, Hex, URL</td></tr>
          <tr><td><strong>Hashing</strong></td><td>NO (one-way)</td><td>NO</td><td>Fixed digest / integrity / lookup</td><td>SHA-256, SHA-3, BLAKE3</td></tr>
          <tr><td><strong>MAC</strong></td><td>NO (one-way)</td><td>YES (secret)</td><td>Authenticated integrity</td><td>HMAC-SHA256, Poly1305</td></tr>
          <tr><td><strong>Encryption</strong></td><td>YES (with key)</td><td>YES</td><td>Confidentiality</td><td>AES-256-GCM, ChaCha20</td></tr>
        </tbody>
      </table>
      <div class="callout warn"><strong>Classic Bug:</strong> "We encoded the API token / JWT payload in Base64 so nobody can read it!" Anyone can run <code>atob()</code> in one millisecond.</div>
      <p>Try the <strong>Ciphers &amp; Encoding</strong> lab to compare Base64/Hex side by side with real authenticated AES-256-GCM encryption.</p>`
  },
  {
    id: 3,
    level: "Beginner",
    title: "3. Cryptographic Hash Functions & Merkle Trees",
    lab: "hash",
    summary: "One-wayness, collision resistance, avalanche effect, and Git/blockchain Merkle trees.",
    html: `
      <h3>Cryptographic Hash Functions &amp; Merkle Trees</h3>
      <p>A cryptographic hash function maps arbitrary-length input to a fixed-size digest (e.g., 256 bits for <strong>SHA-256</strong>). To be secure it must satisfy three properties:</p>
      <ol>
        <li><strong>Pre-image resistance:</strong> Given <code>h</code>, infeasible to find any <code>m</code> with <code>H(m) = h</code>.</li>
        <li><strong>Second pre-image resistance:</strong> Given <code>m₁</code>, infeasible to find <code>m₂ ≠ m₁</code> with <code>H(m₁) = H(m₂)</code>.</li>
        <li><strong>Collision resistance:</strong> Infeasible to find <em>any</em> pair <code>m₁ ≠ m₂</code> hashing to the same digest (Birthday bound: ~2¹²⁸ work for SHA-256).</li>
      </ol>
      <h4>Avalanche Effect</h4>
      <p>Changing a single bit of input flips ~<strong>50% of all output bits</strong> independently. This destroys any statistical correlation between similar inputs.</p>
      <h4>Merkle Trees</h4>
      <pre>          Root = H(H_AB || H_CD)
           /                  \\
     H_AB = H(H_A || H_B)   H_CD = H(H_C || H_D)
        /        \\             /        \\
      H(A)      H(B)         H(C)      H(D)</pre>
      <p>Merkle trees power <strong>Git commits</strong>, <strong>BitTorrent</strong>, <strong>Certificate Transparency logs</strong>, and blockchains: you can prove block <code>C</code> belongs to a billion-item dataset using only <code>log₂(N)</code> sibling hashes!</p>`
  },
  {
    id: 4,
    level: "Beginner",
    title: "4. HMAC & Password Hashing (Argon2id/bcrypt)",
    lab: "hash",
    summary: "Why plain SHA-256 fails for both MACs (length extension) and passwords (GPU speed).",
    html: `
      <h3>HMAC &amp; Password Hashing</h3>
      <h4>Why HMAC instead of SHA-256(secret + msg)?</h4>
      <p>Merkle–Damgård hashes (MD5, SHA-1, SHA-256) suffer from the <strong>length-extension attack</strong>: given <code>H(secret || m)</code>, an attacker can compute <code>H(secret || m || pad || extra)</code> without knowing <code>secret</code>. <strong>HMAC</strong> wraps the hash twice with inner/outer pads:</p>
      <pre>HMAC(K, m) = H((K' ⊕ opad) || H((K' ⊕ ipad) || m))</pre>
      <h4>Always Use Constant-Time Verification</h4>
      <p>Comparing two HMAC hex strings with <code>===</code> stops at the first mismatched byte, leaking timing info. Use <code>crypto.timingSafeEqual()</code>.</p>
      <h4>Password Hashing ≠ Fast Hashing</h4>
      <p>Modern GPUs compute <strong>100+ billion SHA-256 hashes/sec</strong>! Passwords need <em>slow, memory-hard</em> KDFs plus a unique per-user random salt (at least 16 bytes):</p>
      <ul>
        <li><strong>Argon2id (Recommended):</strong> Resistant to both GPU farms (memory-hard) and cache-timing attacks.</li>
        <li><strong>scrypt:</strong> Strong memory-hard alternative.</li>
        <li><strong>bcrypt:</strong> Solid &amp; widely deployed (beware its 72-byte password truncation!).</li>
        <li><strong>PBKDF2-SHA256:</strong> Use ≥ 600,000 iterations only if FIPS-140 compliance forces it.</li>
      </ul>`
  },
  {
    id: 5,
    level: "Beginner",
    title: "5. Classical Ciphers & Frequency Analysis",
    lab: "ciphers",
    summary: "Caesar, Vigenère, ROT13, XOR one-time pad, and how statistical attacks break them.",
    html: `
      <h3>Classical Ciphers &amp; Frequency Analysis</h3>
      <p>Understanding classical ciphers teaches <em>why</em> modern crypto demands diffusion, confusion, and large key spaces:</p>
      <ul>
        <li><strong>Caesar Cipher:</strong> Shifts every letter by <code>k ∈ [0..25]</code>. Only 25 non-trivial keys — brute-forced instantly!</li>
        <li><strong>Frequency Analysis:</strong> In English, <code>E (12.7%)</code>, <code>T (9.1%)</code>, <code>A (8.2%)</code> dominate. Measuring χ² distance against English frequencies cracks substitution ciphers automatically.</li>
        <li><strong>Vigenère:</strong> Polyalphabetic shift with repeating keyword — defeated by Kasiski examination / Index of Coincidence finding the key length.</li>
        <li><strong>XOR &amp; One-Time Pad (OTP):</strong> <code>C = P ⊕ K</code> is mathematically unbreakable <em>only</em> if <code>K</code> is truly random, ≥ plaintext length, and <strong>never reused</strong>. Reusing a key leaks <code>C₁ ⊕ C₂ = P₁ ⊕ P₂</code>!</li>
      </ul>
      <div class="callout ok"><strong>Try It Live:</strong> Open the <strong>Ciphers &amp; Encoding</strong> lab and watch the Caesar Brute-Force Cracker rank all 26 shifts automatically using χ² English frequency scoring.</div>`
  },
  {
    id: 6,
    level: "Intermediate",
    title: "6. Symmetric Crypto: AES-GCM, ChaCha20 & Nonces",
    lab: "ciphers",
    summary: "Block vs stream ciphers, why ECB fails, authenticated encryption (AEAD), and catastrophic nonce reuse.",
    html: `
      <h3>Symmetric Crypto: AES-GCM, ChaCha20 &amp; Nonces</h3>
      <p>Symmetric encryption uses the same secret key for encrypt and decrypt, running at gigabytes/second in hardware (AES-NI).</p>
      <h4>Why Mode Matters More Than Key Size</h4>
      <ul>
        <li><strong>AES-ECB (BROKEN):</strong> Encrypts each 16-byte block identically. Equal inputs produce equal outputs — images remain visibly recognizable ("ECB penguin").</li>
        <li><strong>AES-CBC (Legacy):</strong> Needs random IV + separate Encrypt-then-MAC (vulnerable to padding oracle attacks if misused).</li>
        <li><strong>AES-256-GCM (Modern AEAD):</strong> Combines CTR stream encryption with GHASH authentication tag. Detects ANY single-bit tampering automatically!</li>
        <li><strong>ChaCha20-Poly1305 (Modern AEAD):</strong> Runs fast and constant-time on CPUs without AES hardware instructions (mobile/IoT).</li>
      </ul>
      <div class="callout err"><strong>Catastrophic Rule:</strong> NEVER reuse a <code>(Key, Nonce/IV)</code> pair in AES-GCM or ChaCha20! Reusing a nonce lets attackers XOR plaintexts AND recover the GHASH authentication key (forgery!).</div>`
  },
  {
    id: 7,
    level: "Intermediate",
    title: "7. Modular Arithmetic & Finite Fields",
    lab: "math",
    summary: "Clock arithmetic, GCD, Extended Euclidean Algorithm, modular inverses, and fast exponentiation.",
    html: `
      <h3>Modular Arithmetic &amp; Finite Fields</h3>
      <p>Public-key cryptography runs inside finite cyclic groups and prime fields <code>ℤₚ = {0, 1, ..., p-1}</code> where arithmetic wraps around modulo <code>p</code>.</p>
      <ul>
        <li><strong>Fast Modular Exponentiation (Square-and-Multiply):</strong> Computes <code>aᵇ mod m</code> in <code>O(log b)</code> steps even when <code>b</code> has 600 digits!</li>
        <li><strong>Extended Euclidean Algorithm:</strong> Finds integers <code>x, y</code> such that <code>a·x + m·y = gcd(a, m)</code>. When <code>gcd(a, m) = 1</code>, <code>x mod m</code> is the modular inverse <code>a⁻¹</code> — essential for computing RSA's private exponent <code>d</code>!</li>
        <li><strong>Miller-Rabin Primality Test:</strong> Probabilistic witness test verifying 2048-bit prime candidates in milliseconds with error probability &lt; 2⁻¹²⁸.</li>
      </ul>
      <p>Open the <strong>Crypto Math &amp; Entropy</strong> lab to step through square-and-multiply bit traces, Extended Euclid tables, and Miller-Rabin witnesses.</p>`
  },
  {
    id: 8,
    level: "Intermediate",
    title: "8. Diffie-Hellman & ECDH Key Exchange",
    lab: "pubkey",
    summary: "Agreeing on a secret key over a wiretapped channel — and why unauthenticated DH falls to MITM.",
    html: `
      <h3>Diffie-Hellman &amp; ECDH Key Exchange</h3>
      <p>Diffie-Hellman lets Alice and Bob compute the <em>same</em> shared secret over a completely public network where Eve reads every packet:</p>
      <pre>Public params: large prime p, generator g
Alice picks secret a   → sends A = gᵃ mod p
Bob   picks secret b   → sends B = gᵇ mod p
Alice computes: Bᵃ mod p = gᵃᵇ mod p
Bob   computes: Aᵇ mod p = gᵃᵇ mod p  ✓ (Identical!)</pre>
      <p>Eve sees <code>p, g, A, B</code>, but recovering <code>a</code> from <code>gᵃ mod p</code> is the intractable <strong>Discrete Logarithm Problem</strong>.</p>
      <div class="callout warn"><strong>Crucial Limitation — No Authentication!</strong> Plain DH cannot prove <em>who</em> sent <code>A</code> or <code>B</code>. An active attacker (<strong>Eve</strong>) can mount a Man-in-the-Middle attack by establishing one secret with Alice and another with Bob! Toggle <strong>MITM Attack Mode</strong> in the lab to watch it happen. In TLS 1.3, X.509 certificate signatures authenticate the DH shares.</div>`
  },
  {
    id: 9,
    level: "Intermediate",
    title: "9. RSA Encryption & Digital Signatures",
    lab: "pubkey",
    summary: "Key generation, trapdoor permutation, RSA-OAEP/PSS padding, and why raw textbook RSA is dangerous.",
    html: `
      <h3>RSA Encryption &amp; Digital Signatures</h3>
      <p>RSA relies on the asymmetry between multiplying two huge primes (easy) and factoring their product <code>n = p · q</code> (hard):</p>
      <pre>1. Choose distinct large primes p, q   →   n = p · q
2. Euler's totient: φ(n) = (p - 1)(q - 1)
3. Choose public exponent e (usually 65537) coprime to φ(n)
4. Compute private d = e⁻¹ mod φ(n)    →   e·d ≡ 1 (mod φ(n))
Encrypt: c = mᵉ mod n     |   Decrypt: m = cᵈ mod n
Sign:    s = H(m)ᵈ mod n  |   Verify:  sᵉ mod n == H(m)</pre>
      <h4>Textbook RSA vs Real Production RSA</h4>
      <p>Never use raw textbook RSA in production! It is deterministic (same message → same ciphertext) and malleable (<code>c₁·c₂</code> decrypts to <code>m₁·m₂</code>). Real systems always use:</p>
      <ul>
        <li><strong>RSA-OAEP</strong> (randomized padding) for encryption — or better, hybrid key encapsulation.</li>
        <li><strong>RSA-PSS</strong> (probabilistic signature scheme) for digital signatures.</li>
        <li>Minimum modulus size: <strong>3072 bits</strong> for long-term 128-bit security (2048 is legacy/transition).</li>
      </ul>`
  },
  {
    id: 10,
    level: "Intermediate",
    title: "10. Elliptic Curve Cryptography (ECC)",
    lab: "pubkey",
    summary: "Same security as 3072-bit RSA in a 256-bit key — X25519, Ed25519, and P-256.",
    html: `
      <h3>Elliptic Curve Cryptography (ECC)</h3>
      <p>ECC defines a group operation (point addition) over a curve such as <code>y² = x³ + ax + b (mod p)</code>. Computing <code>Q = k · G</code> (adding generator point <code>G</code> to itself <code>k</code> times) is fast; recovering scalar <code>k</code> from <code>Q</code> and <code>G</code> is the <strong>Elliptic Curve Discrete Logarithm Problem (ECDLP)</strong>.</p>
      <table class="mono-table">
        <thead><tr><th>Curve</th><th>Use</th><th>Equivalent RSA</th><th>Key Size</th></tr></thead>
        <tbody>
          <tr><td>X25519</td><td>Key Exchange (TLS 1.3, WireGuard, Signal)</td><td>3072-bit</td><td>32 bytes</td></tr>
          <tr><td>Ed25519</td><td>Signatures (SSH, JWT EdDSA, Git)</td><td>3072-bit</td><td>32 bytes</td></tr>
          <tr><td>secp256r1 (P-256)</td><td>NIST / WebAuthn / FIPS TLS</td><td>3072-bit</td><td>32 bytes</td></tr>
          <tr><td>secp256k1</td><td>Bitcoin / Ethereum transactions</td><td>3072-bit</td><td>32 bytes</td></tr>
        </tbody>
      </table>
      <div class="callout warn"><strong>ECDSA Nonce Danger:</strong> Reusing the ephemeral nonce <code>k</code> in <em>two</em> ECDSA signatures immediately leaks the private key (famously broke PlayStation 3!). <strong>Ed25519</strong> eliminates this footgun by deriving <code>k</code> deterministically from the private key and message.</div>`
  },
  {
    id: 11,
    level: "Intermediate",
    title: "11. PKI, X.509 & Certificate Transparency",
    lab: "pki",
    summary: "Root CAs, intermediates, trust stores, SAN matching, OCSP stapling, and CT logs.",
    html: `
      <h3>PKI, X.509 &amp; Certificate Transparency</h3>
      <p>Public Key Infrastructure solves the <em>"how do I know this public key actually belongs to bank.com?"</em> problem using a hierarchical <strong>Chain of Trust</strong>:</p>
      <pre>[Browser Trust Store] → Root CA (offline, signed itself)
                              ↓ signs
                        Intermediate CA (online issuer)
                              ↓ signs
                        Leaf Cert (SAN: api.example.com)</pre>
      <h4>What Your Browser Checks on Every HTTPS Connection</h4>
      <ul>
        <li>Chain walks back to a Root CA trusted by the OS/browser store.</li>
        <li>Every signature along the chain verifies mathematically.</li>
        <li>Current time falls within <code>notBefore .. notAfter</code>.</li>
        <li>Requested hostname matches a <strong>SAN</strong> (Subject Alternative Name — CN is ignored!).</li>
        <li>Cert is not revoked (checked via <strong>OCSP Stapling</strong> / CRLite).</li>
        <li><strong>Certificate Transparency (CT):</strong> Signed Certificate Timestamps prove the cert was logged publicly so misissued certs are caught quickly.</li>
      </ul>`
  },
  {
    id: 12,
    level: "Intermediate",
    title: "12. TLS 1.3 Handshake & Forward Secrecy",
    lab: "pki",
    summary: "Why TLS 1.3 dropped RSA key exchange, cut latency to 1-RTT, and encrypted certificates.",
    html: `
      <h3>TLS 1.3 Handshake &amp; Forward Secrecy</h3>
      <p>TLS 1.3 (RFC 8446) stripped decades of weak legacy ciphers (RC4, 3DES, CBC, static RSA, SHA-1) and redesigned the handshake for speed <em>and</em> privacy:</p>
      <ul>
        <li><strong>1-RTT Handshake:</strong> Client sends its ephemeral ECDHE <code>key_share</code> right inside <code>ClientHello</code>.</li>
        <li><strong>Mandatory Forward Secrecy (PFS):</strong> Every session generates fresh ephemeral ECDHE keys and deletes them afterward — stealing the server's TLS private key later <em>cannot</em> decrypt recorded traffic.</li>
        <li><strong>Encrypted Handshake:</strong> The server's certificate, extensions, and Finished MAC are already encrypted before leaving the server!</li>
        <li><strong>Only 5 AEAD Suites:</strong> AES-GCM and ChaCha20-Poly1305 only.</li>
      </ul>
      <div class="callout warn"><strong>Note on 0-RTT Early Data:</strong> TLS 1.3 offers 0-RTT resumption, but early data is <em>replayable</em> — only allow idempotent GET requests in 0-RTT, never POST/payments.</div>`
  },
  {
    id: 13,
    level: "Advanced",
    title: "13. AuthN/AuthZ: Sessions, JWT, OAuth2/PKCE & Passkeys",
    lab: "jwt",
    summary: "Choosing server sessions vs JWTs, securing OAuth 2.0 public clients with PKCE, and phishing-proof Passkeys.",
    html: `
      <h3>AuthN / AuthZ: Sessions, JWT, OAuth2/PKCE &amp; Passkeys</h3>
      <h4>Opaque Sessions vs Stateless JWTs</h4>
      <ul>
        <li><strong>Opaque Session Cookies:</strong> 256-bit random ID stored in Redis/DB + <code>HttpOnly; Secure; SameSite=Lax</code>. Trivial to revoke instantly! Best default for web apps.</li>
        <li><strong>JWTs (Access Tokens):</strong> Self-contained signed assertions verified without DB lookups. Hard to revoke early — keep TTL short (5–15 min) + pair with rotating refresh tokens.</li>
      </ul>
      <h4>OAuth 2.0 Authorization Code + PKCE (RFC 7636)</h4>
      <p>Modern SPAs and mobile apps <em>never</em> use the deprecated Implicit flow. They generate a random <code>code_verifier</code>, send <code>SHA256(code_verifier)</code> as <code>code_challenge</code> during <code>/authorize</code>, and prove possession of the original verifier at <code>/token</code> — stopping intercepted auth codes cold!</p>
      <h4>Passkeys (WebAuthn / FIDO2)</h4>
      <p>Device holds a hardware-backed private key scoped strictly to the site's exact RP origin (e.g., <code>app.example.com</code>). Even a perfect look-alike phishing domain gets zero valid signatures — ending credential theft.</p>`
  },
  {
    id: 14,
    level: "Advanced",
    title: "14. OWASP Top 10: SQLi, XSS, CSRF, SSRF & IDOR",
    lab: "owasp",
    summary: "Root causes and rock-solid engineering fixes for the web's most exploited bugs.",
    html: `
      <h3>OWASP Top 10: Core Web Exploits &amp; Fixes</h3>
      <ul>
        <li><strong>SQL Injection (SQLi):</strong> Code/data mixing. Fix: <em>Parameterized queries</em> so DB parses grammar strictly before binding user values.</li>
        <li><strong>XSS (Cross-Site Scripting):</strong> Untrusted HTML/JS executes in victim's origin. Fix: framework auto-escaping (<code>textContent</code>, never raw <code>innerHTML</code>) + nonce-based <code>CSP</code>.</li>
        <li><strong>CSRF:</strong> Attacker site tricks victim's browser into sending authenticated cookies. Fix: <code>SameSite=Lax/Strict</code> + unpredictable anti-CSRF tokens.</li>
        <li><strong>SSRF:</strong> Server fetches attacker URL (e.g., <code>http://169.254.169.254</code> cloud metadata!). Fix: strict allowlist + block private IP ranges + IMDSv2.</li>
        <li><strong>IDOR (A01):</strong> Changing <code>/orders/101</code> to <code>/orders/102</code> reveals someone else's order. Fix: always enforce <code>WHERE id = $1 AND owner_id = $2</code> server-side!</li>
      </ul>
      <p>Practice safely in the <strong>OWASP Top 10 &amp; AppSec</strong> lab with live SQLi, XSS, and HTTP Security Header graders.</p>`
  },
  {
    id: 15,
    level: "Advanced",
    title: "15. Memory Safety & Secure Coding",
    lab: "threat",
    summary: "Buffer overflows, use-after-free, integer wraps, constant-time code, and supply-chain defense.",
    html: `
      <h3>Memory Safety &amp; Secure Coding</h3>
      <p>Roughly ~70% of critical CVEs in browsers, OS kernels, and network daemons trace back to memory-safety bugs in C/C++:</p>
      <ul>
        <li><strong>Stack/Heap Buffer Overflow:</strong> Writing past allocated bounds corrupts adjacent pointers or return addresses.</li>
        <li><strong>Use-After-Free (UAF):</strong> Dereferencing freed memory that an attacker reallocates with fake objects.</li>
        <li><strong>Integer Overflow:</strong> <code>malloc(count * size)</code> wraps around to a tiny buffer before copying huge input!</li>
      </ul>
      <h4>Modern Mitigations</h4>
      <pre>Memory-safe languages:  Rust, Go, Swift, Kotlin, C#, Java
Compiler/OS hardening:  ASLR, NX/DEP, Stack Canaries, CFI, MTE
Testing:                Fuzzing (libFuzzer/AFL++), ASan, UBSan, MSan
Timing safety:          Avoid branching/indexing on secret bytes!</pre>`
  },
  {
    id: 16,
    level: "Advanced",
    title: "16. Network Security: Firewalls, mTLS, Zero Trust & WireGuard",
    lab: "threat",
    summary: "Moving past castle-and-moat VPNs to identity-driven mTLS, micro-segmentation, and WireGuard.",
    html: `
      <h3>Network Security: mTLS, Zero Trust &amp; WireGuard</h3>
      <p>Legacy "castle-and-moat" networks trusted anything inside the corporate VPN — once one laptop was phished, attackers moved laterally freely. <strong>Zero Trust</strong> treats the internal network as hostile:</p>
      <ul>
        <li><strong>mTLS (Mutual TLS):</strong> Both services present short-lived X.509 certs (e.g., SPIFFE/SPIRE, Envoy/Istio) on every RPC.</li>
        <li><strong>Micro-segmentation:</strong> Kubernetes NetworkPolicies / Security Groups restrict pod-to-pod egress to explicit ports/services.</li>
        <li><strong>WireGuard VPN:</strong> Modern kernel VPN built in ~4,000 lines using Noise protocol (Curve25519 + ChaCha20-Poly1305 + BLAKE2s) — far smaller attack surface than IPsec/OpenVPN.</li>
        <li><strong>Egress Filtering:</strong> Default-deny outbound traffic blocks C2 callbacks and data exfiltration from compromised containers.</li>
      </ul>`
  },
  {
    id: 17,
    level: "Expert",
    title: "17. Post-Quantum Cryptography (ML-KEM & ML-DSA)",
    lab: "math",
    summary: "Shor's vs Grover's algorithms, Harvest Now Decrypt Later, and NIST's 2024 PQC standards.",
    html: `
      <h3>Post-Quantum Cryptography (PQC)</h3>
      <p>A sufficiently large fault-tolerant quantum computer poses two very different threats:</p>
      <ul>
        <li><strong>Shor's Algorithm (CATASTROPHIC to asymmetric):</strong> Completely breaks RSA, Diffie-Hellman, ECDH, and ECDSA in polynomial time.</li>
        <li><strong>Grover's Algorithm (Halves symmetric bits):</strong> Weakens AES-128 to ~64-bit effective strength — easily fixed by moving to <strong>AES-256</strong> and <strong>SHA-384/512</strong>!</li>
      </ul>
      <h4>NIST Finalized PQC Standards (FIPS 203 / 204 / 205)</h4>
      <pre>ML-KEM (Kyber)      — Lattice-based Key Encapsulation (replaces ECDH/RSA-enc)
ML-DSA (Dilithium)  — Lattice-based Digital Signatures (replaces ECDSA/RSA-sig)
SLH-DSA (SPHINCS+)  — Stateless Hash-based Signatures (conservative backup)</pre>
      <div class="callout ok"><strong>Real-World Deployment Today:</strong> Chrome, Cloudflare, Signal, and Apple iMessage already deploy <strong>hybrid</strong> key exchange (<code>X25519 + ML-KEM-768</code>) so traffic captured today ("Harvest Now, Decrypt Later") remains safe even decades from now — and still stays secure even if a flaw were found in the new lattice scheme.</div>`
  },
  {
    id: 18,
    level: "Expert",
    title: "18. Security Operations & Incident Response",
    lab: "auth",
    summary: "Detection engineering, least-privilege IAM, NIST IR lifecycle, and blameless postmortems.",
    html: `
      <h3>Security Operations &amp; Incident Response</h3>
      <p>Prevention eventually fails; mature engineering teams assume breach and optimize <strong>Mean Time to Detect (MTTD)</strong> and <strong>Mean Time to Contain (MTTC)</strong>.</p>
      <h4>NIST SP 800-61 Incident Response Lifecycle</h4>
      <ol>
        <li><strong>Preparation:</strong> Runbooks, on-call rotation, backups tested offline, centralized immutable SIEM logs, break-glass IAM accounts.</li>
        <li><strong>Detection &amp; Analysis:</strong> Correlate alerts (impossible travel, sudden IAM role escalation, anomalous egress spikes, secret-scanner hits).</li>
        <li><strong>Containment, Eradication &amp; Recovery:</strong> Isolate compromised hosts (don't destroy forensic memory!), revoke leaked tokens/keys, patch root cause, restore from verified clean snapshots.</li>
        <li><strong>Post-Incident Activity:</strong> Blameless postmortem — document timeline, add regression tests, update detection rules &amp; playbooks.</li>
      </ol>
      <div class="callout"><strong>Key Habit:</strong> Never store raw passwords, session IDs, API keys, or PII in application logs, and practice rotating secrets <em>before</em> an incident forces you to do it at 3 AM.</div>`
  }
];
