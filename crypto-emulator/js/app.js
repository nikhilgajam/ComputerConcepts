/* ============================================================================
   Crypto & Security Studio — UI Controller, SVG Visualizers & Modals
   ============================================================================ */
(function () {
  "use strict";

  const E = window.CryptoEngines;
  const REF = window.SEC_REFERENCE || [];
  const TUT = window.SEC_TUTORIAL || [];
  const $ = (id) => document.getElementById(id);
  const esc = E.escapeHtml;

  const STORAGE_TUT = "sec_studio_tut_done_v1";
  const STORAGE_PIT = "sec_studio_pitfalls_v1";

  const VIEWS = [
    { id: "hash", label: "Hash, HMAC & PBKDF2", key: "1" },
    { id: "ciphers", label: "Ciphers & Encoding", key: "2" },
    { id: "pubkey", label: "DH & RSA Lab", key: "3" },
    { id: "math", label: "Crypto Math & Entropy", key: "4" },
    { id: "jwt", label: "JWT & OAuth2 / PKCE", key: "5" },
    { id: "pki", label: "PKI, X.509 & TLS 1.3", key: "6" },
    { id: "owasp", label: "OWASP Top 10 & AppSec", key: "7" },
    { id: "auth", label: "Auth, Hashes & RBAC", key: "8" },
    { id: "threat", label: "STRIDE & Zero Trust", key: "9" }
  ];

  let state = {
    view: "hash",
    tutIdx: 0,
    tutDone: loadSet(STORAGE_TUT),
    pitfallsDone: loadSet(STORAGE_PIT),
    tlsStep: 0,
    pkiMode: "valid",
    owaspId: "A01:2021",
    strideComp: "Auth API",
    lastRsaKeys: null,
    lastRsaSig: null,
    palIdx: 0,
    palItems: []
  };

  function loadSet(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (_) {}
  }

  function toast(msg, cls = "") {
    const el = document.createElement("div");
    el.className = "toast" + (cls ? " " + cls : "");
    el.textContent = msg;
    $("toastWrap").appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  /* ── Navigation & Shortcuts ─────────────────────────────────────────────── */
  function switchView(id) {
    if (!VIEWS.some((v) => v.id === id)) return;
    state.view = id;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === id));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + id));
    $("stage").scrollTop = 0;
  }

  /* ── Engine Badge ───────────────────────────────────────────────────────── */
  function initBadge() {
    const badge = $("cryptoEngineBadge");
    if (E.hasSubtle()) {
      badge.textContent = "WEBCRYPTO + FALLBACK";
      badge.className = "tag ok";
    } else {
      badge.textContent = "PURE-JS SHA-256 FALLBACK";
      badge.className = "tag warn";
    }
  }

  /* ── LAB 1: Hashing, Avalanche, HMAC & PBKDF2 ───────────────────────────── */
  async function runHashLab() {
    const algo = $("hashAlgo").value;
    const msgA = $("hashA").value;
    const msgB = $("hashB").value;
    const [resA, resB] = await Promise.all([E.shaHex(msgA, algo), E.shaHex(msgB, algo)]);
    const diff = E.avalancheDiff(resA.hex, resB.hex);

    $("hashKpiEngine").textContent = resA.engine;
    $("hashKpiAlgo").textContent = resA.algo;
    $("hashKpiBits").textContent = String(diff.total);
    $("hashKpiFlipped").textContent = `${diff.flipped} / ${diff.total}`;
    const pctEl = $("hashKpiPct");
    pctEl.textContent = `${diff.pct.toFixed(1)}%`;
    pctEl.className = "kpi-value " + (msgA === msgB ? "warn" : diff.pct >= 40 && diff.pct <= 60 ? "ok" : "accent");

    const noteLine = resA.note ? `\nNote: ${resA.note}` : "";
    $("hashOut").textContent =
      `A (${resA.algo}): ${resA.hex}\n` +
      `B (${resB.algo}): ${resB.hex}\n` +
      `Diff: ${diff.flipped} of ${diff.total} bits flipped (${diff.pct.toFixed(2)}%)${noteLine}`;

    const strip = $("avalancheStrip");
    const limit = Math.min(256, diff.total);
    let html = "";
    for (let i = 0; i < limit; i++) {
      const cls = diff.flags[i] ? "av-bit flip" : diff.bitsA[i] === "1" ? "av-bit same1" : "av-bit";
      html += `<span class="${cls}" title="Bit ${i}: A=${diff.bitsA[i]} B=${diff.bitsB[i]}"></span>`;
    }
    strip.innerHTML = html;
  }

  async function runHmacGen() {
    const key = $("hmacKey").value;
    const msg = $("hmacMsg").value;
    const res = await E.hmacSha256Hex(key, msg);
    $("hmacTag").value = res.hex;
    $("hmacOut").innerHTML = `<span class="text-ok">HMAC-SHA256 generated (${esc(res.engine)}):</span>\nHex: ${esc(res.hex)}\nB64URL: ${esc(res.b64url)}`;
  }

  async function runHmacVerify() {
    const key = $("hmacKey").value;
    const msg = $("hmacMsg").value;
    const supplied = $("hmacTag").value.trim().toLowerCase();
    const res = await E.hmacSha256Hex(key, msg);
    const ok = E.constantTimeEqual(res.hex, supplied);
    $("hmacOut").innerHTML = ok
      ? `<span class="text-ok">✔ SIGNATURE VALID (constant-time match via ${esc(res.engine)})</span>\nExpected: ${esc(res.hex)}\nSupplied: ${esc(supplied)}`
      : `<span class="text-err">✘ INVALID TAG — payload or secret was tampered!</span>\nExpected: ${esc(res.hex)}\nSupplied: ${esc(supplied || "(empty)")}`;
  }

  async function runPbkdf2() {
    const pw = $("pbkdfPw").value;
    const salt = $("pbkdfSalt").value.trim();
    const iter = parseInt($("pbkdfIter").value, 10);
    $("pbkdfOut").textContent = `Running ${iter.toLocaleString()} iterations of PBKDF2-HMAC-SHA256...`;
    try {
      const res = await E.pbkdf2Derive(pw, salt, iter, 32);
      const perSec = Math.round(1000 / Math.max(0.1, res.elapsedMs));
      $("pbkdfOut").textContent =
        `Engine: ${res.engine}\n` +
        `Derived Key (256-bit): ${res.hex}\n` +
        `Time: ${res.elapsedMs.toFixed(1)} ms  (~${perSec.toLocaleString()} guesses/sec on 1 JS thread)\n` +
        `Notice: higher iterations slow brute-force proportionally!${res.note ? "\n" + res.note : ""}`;
    } catch (err) {
      $("pbkdfOut").textContent = "Error: " + err.message;
    }
  }

  /* ── LAB 2: Ciphers, Encoding & AES-256-GCM ─────────────────────────────── */
  function runCiphers() {
    const text = $("cipText").value;
    const shift = parseInt($("cipShift").value, 10) || 0;
    const vigKey = $("cipVigKey").value;
    const xorKey = $("cipXorKey").value;
    const caesar = E.caesarShift(text, shift);
    const rot = E.rot13(text);
    const vig = E.vigenere(text, vigKey, false);
    const vigDec = E.vigenere(vig, vigKey, true);
    const xor = E.xorCipher(text, xorKey);
    const encoded = E.encodeAll(text);

    $("cipOut").textContent =
      `Caesar (shift ${shift}):  ${caesar}\n` +
      `ROT13:               ${rot}\n` +
      `Vigenère (${vigKey || "—"}):    ${vig}\n` +
      `Vigenère round-trip: ${vigDec}\n` +
      `XOR (hex):           ${xor.hex}\n` +
      `XOR (first 12B bin): ${xor.bin}`;

    $("encOut").textContent =
      `UTF-8 bytes: ${encoded.byteLen}\n` +
      `Base64:      ${encoded.b64}\n` +
      `Base64URL:   ${encoded.b64url}\n` +
      `Hex:         ${encoded.hex}\n` +
      `URL-encoded: ${encoded.url}`;

    renderCaesarCrack(caesar);
  }

  function renderCaesarCrack(ciphertext) {
    const ranked = E.caesarCrack(ciphertext);
    const tbody = $("caesarCrackBody");
    tbody.innerHTML = ranked.slice(0, 8).map((r, idx) =>
      `<tr class="${idx === 0 ? "owasp-row selected" : ""}">` +
      `<td>${r.shift}${idx === 0 ? ' <span class="tag ok">BEST</span>' : ""}</td>` +
      `<td>${Number.isFinite(r.chi) ? r.chi.toFixed(1) : "—"}</td>` +
      `<td>${esc(r.text)}</td></tr>`
    ).join("");
  }

  async function runAesEncrypt() {
    try {
      const res = await E.aesGcmEncrypt($("aesPlain").value, $("aesKey").value.trim());
      $("aesIv").value = res.ivHex;
      $("aesFullCt").value = res.fullHex;
      $("aesOut").innerHTML =
        `<span class="text-ok">✔ Encrypted with AES-256-GCM (WebCrypto)</span>\n` +
        `IV (96-bit):         ${esc(res.ivHex)}\n` +
        `Ciphertext:          ${esc(res.cipherHex)}\n` +
        `Auth Tag (128-bit):  ${esc(res.tagHex)}\n` +
        `Packet (Base64):     ${esc(res.packetB64)}`;
    } catch (err) {
      $("aesOut").innerHTML = `<span class="text-err">✘ ${esc(err.message)}</span>`;
    }
  }

  async function runAesDecrypt() {
    try {
      const pt = await E.aesGcmDecrypt($("aesKey").value.trim(), $("aesIv").value.trim(), $("aesFullCt").value.trim());
      $("aesOut").innerHTML = `<span class="text-ok">✔ Auth tag verified! Decrypted plaintext:</span>\n${esc(pt)}`;
    } catch (err) {
      $("aesOut").innerHTML = `<span class="text-err">✘ DECRYPTION FAILED — Auth tag mismatch (tampered ciphertext, wrong IV, or wrong key)!</span>\nDetail: ${esc(err.message || "OperationError")}`;
    }
  }

  function tamperAesCiphertext() {
    const ct = $("aesFullCt").value.trim();
    if (ct.length < 4) return toast("Encrypt a message first.", "warn");
    const flipped = (parseInt(ct.slice(0, 2), 16) ^ 0x01).toString(16).padStart(2, "0");
    $("aesFullCt").value = flipped + ct.slice(2);
    toast("Flipped 1 bit in ciphertext — now click Decrypt!", "warn");
    runAesDecrypt();
  }

  /* ── LAB 3: Diffie-Hellman (+ MITM SVG) & RSA ───────────────────────────── */
  function renderDhSvg(d) {
    const svg = $("dhSvg");
    if (!d.mitm) {
      svg.innerHTML = `
        <defs><marker id="arrB" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8"/></marker>
        <marker id="arrG" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#34d399"/></marker></defs>
        <rect x="28" y="34" width="210" height="150" rx="10" fill="#101827" stroke="#38bdf8" stroke-width="1.5"/>
        <text x="133" y="60" text-anchor="middle" fill="#7dd3fc" font-size="14" font-weight="700">ALICE</text>
        <text x="133" y="88" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="12">secret a = ${d.a}</text>
        <text x="133" y="112" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11.5">A = g^a mod p = ${d.A}</text>
        <rect x="52" y="130" width="162" height="34" rx="6" fill="rgba(52,211,153,0.14)" stroke="#34d399"/>
        <text x="133" y="151" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="12" font-weight="700">Shared S = ${d.sAlice}</text>

        <rect x="622" y="34" width="210" height="150" rx="10" fill="#101827" stroke="#818cf8" stroke-width="1.5"/>
        <text x="727" y="60" text-anchor="middle" fill="#a5b4fc" font-size="14" font-weight="700">BOB</text>
        <text x="727" y="88" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="12">secret b = ${d.b}</text>
        <text x="727" y="112" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11.5">B = g^b mod p = ${d.B}</text>
        <rect x="646" y="130" width="162" height="34" rx="6" fill="rgba(52,211,153,0.14)" stroke="#34d399"/>
        <text x="727" y="151" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="12" font-weight="700">Shared S = ${d.sBob}</text>

        <text x="430" y="32" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11.5">Public Channel: p = ${d.p}, g = ${d.g}</text>
        <line x1="244" y1="86" x2="614" y2="86" stroke="#38bdf8" stroke-width="2" marker-end="url(#arrB)"/>
        <text x="430" y="78" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="12">sends A = ${d.A} &rarr;</text>
        <line x1="614" y1="126" x2="244" y2="126" stroke="#34d399" stroke-width="2" marker-end="url(#arrG)"/>
        <text x="430" y="146" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="12">&larr; sends B = ${d.B}</text>
        <rect x="330" y="168" width="200" height="32" rx="6" fill="#0d1320" stroke="#2d3d57"/>
        <text x="430" y="188" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11">Passive Eve only sees p,g,A,B</text>
      `;
    } else {
      svg.innerHTML = `
        <defs><marker id="arrR" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#fb7185"/></marker></defs>
        <rect x="20" y="34" width="190" height="150" rx="10" fill="#101827" stroke="#38bdf8" stroke-width="1.5"/>
        <text x="115" y="60" text-anchor="middle" fill="#7dd3fc" font-size="14" font-weight="700">ALICE</text>
        <text x="115" y="88" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11.5">a=${d.a}, A=${d.A}</text>
        <rect x="36" y="122" width="158" height="40" rx="6" fill="rgba(251,113,133,0.14)" stroke="#fb7185"/>
        <text x="115" y="146" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="11.5" font-weight="700">S_AE = ${d.sAliceEve}</text>

        <rect x="325" y="20" width="210" height="178" rx="10" fill="#1a1017" stroke="#fb7185" stroke-width="2"/>
        <text x="430" y="48" text-anchor="middle" fill="#fda4af" font-size="14" font-weight="800">EVE (MITM!)</text>
        <text x="430" y="72" text-anchor="middle" fill="#fecdd3" font-family="monospace" font-size="11.5">e=${d.evePriv}, E=${d.E}</text>
        <text x="430" y="96" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="11">Intercepts &amp; replaces A, B</text>
        <rect x="342" y="112" width="176" height="32" rx="5" fill="rgba(251,113,133,0.18)" stroke="#fb7185"/>
        <text x="430" y="132" text-anchor="middle" fill="#fecdd3" font-family="monospace" font-size="11.5">w/ Alice: ${d.sEveAlice}</text>
        <rect x="342" y="152" width="176" height="32" rx="5" fill="rgba(251,191,36,0.18)" stroke="#fbbf24"/>
        <text x="430" y="172" text-anchor="middle" fill="#fef3c7" font-family="monospace" font-size="11.5">w/ Bob:   ${d.sEveBob}</text>

        <rect x="650" y="34" width="190" height="150" rx="10" fill="#101827" stroke="#818cf8" stroke-width="1.5"/>
        <text x="745" y="60" text-anchor="middle" fill="#a5b4fc" font-size="14" font-weight="700">BOB</text>
        <text x="745" y="88" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="11.5">b=${d.b}, B=${d.B}</text>
        <rect x="666" y="122" width="158" height="40" rx="6" fill="rgba(251,191,36,0.14)" stroke="#fbbf24"/>
        <text x="745" y="146" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="11.5" font-weight="700">S_BE = ${d.sBobEve}</text>

        <line x1="212" y1="88" x2="320" y2="88" stroke="#fb7185" stroke-width="2" marker-end="url(#arrR)"/>
        <text x="266" y="80" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="10.5">A=${d.A}</text>
        <line x1="320" y1="126" x2="212" y2="126" stroke="#fb7185" stroke-width="2" marker-end="url(#arrR)"/>
        <text x="266" y="142" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="10.5">fake E=${d.E}</text>

        <line x1="648" y1="88" x2="540" y2="88" stroke="#fb7185" stroke-width="2" marker-end="url(#arrR)"/>
        <text x="594" y="80" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="10.5">B=${d.B}</text>
        <line x1="540" y1="126" x2="648" y2="126" stroke="#fb7185" stroke-width="2" marker-end="url(#arrR)"/>
        <text x="594" y="142" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="10.5">fake E=${d.E}</text>
      `;
    }
  }

  function runDh() {
    try {
      const p = BigInt($("dhP").value);
      const g = BigInt($("dhG").value);
      const a = BigInt($("dhA").value);
      const b = BigInt($("dhB").value);
      const e = BigInt($("dhE").value);
      const mitm = $("dhMitmToggle").checked;
      const d = E.dhCompute(p, g, a, b, e, mitm);
      renderDhSvg(d);
      if (!mitm) {
        $("dhOut").textContent =
          `Alice: A = ${g}^${a} mod ${p} = ${d.A}  →  S_A = B^a mod p = ${d.B}^${a} mod ${p} = ${d.sAlice}\n` +
          `Bob:   B = ${g}^${b} mod ${p} = ${d.B}  →  S_B = A^b mod p = ${d.A}^${b} mod ${p} = ${d.sBob}\n` +
          `Match: ${d.match ? "YES — identical shared secret!" : "NO"}`;
      } else {
        $("dhOut").innerHTML =
          `<span class="text-err">⚠ MITM SUCCEEDED because Diffie-Hellman is unauthenticated!</span>\n` +
          `Alice thinks she shares secret with Bob, but actually shares <strong>${d.sAliceEve}</strong> with Eve.\n` +
          `Bob thinks he shares secret with Alice, but actually shares <strong>${d.sBobEve}</strong> with Eve.\n` +
          `Eve decrypts Alice's traffic, reads/modifies it, and re-encrypts it for Bob. Fix: sign DH shares with X.509/TLS certs!`;
      }
    } catch (err) {
      $("dhOut").textContent = "Error: " + err.message;
    }
  }

  function runRsa() {
    try {
      const p = BigInt($("rsaP").value);
      const q = BigInt($("rsaQ").value);
      const reqE = BigInt($("rsaE").value);
      const keys = E.rsaKeygen(p, q, reqE);
      state.lastRsaKeys = keys;

      $("rsaN").textContent = keys.n.toString();
      $("rsaPhi").textContent = keys.phi.toString();
      $("rsaEOut").textContent = keys.e.toString();
      $("rsaDOut").textContent = keys.d.toString();

      let m = BigInt($("rsaMsg").value);
      if (m < 0n || m >= keys.n) {
        m = m % keys.n;
        $("rsaMsg").value = m.toString();
      }
      const c = E.modPow(m, keys.e, keys.n);
      const decM = E.modPow(c, keys.d, keys.n);
      const sig = E.modPow(m, keys.d, keys.n);
      state.lastRsaSig = sig;
      $("rsaVerifyMsg").value = m.toString();

      $("rsaEncOut").textContent =
        `Key Verify: e·d mod φ(n) = (${keys.e} × ${keys.d}) mod ${keys.phi} = ${keys.check}\n` +
        `Encrypt:    c = m^e mod n = ${m}^${keys.e} mod ${keys.n} = ${c}\n` +
        `Decrypt:    m' = c^d mod n = ${c}^${keys.d} mod ${keys.n} = ${decM} (${decM === m ? "MATCH ✓" : "ERR"})`;

      verifyRsaSig();
    } catch (err) {
      $("rsaEncOut").innerHTML = `<span class="text-err">✘ ${esc(err.message)}</span>`;
      $("rsaSigOut").textContent = "";
    }
  }

  function verifyRsaSig() {
    const keys = state.lastRsaKeys;
    const sig = state.lastRsaSig;
    if (!keys || sig === null) return;
    const presented = BigInt($("rsaVerifyMsg").value || "0");
    const recovered = E.modPow(sig, keys.e, keys.n);
    const ok = recovered === E.mod(presented, keys.n);
    $("rsaSigOut").innerHTML = ok
      ? `<span class="text-ok">✔ SIGNATURE VALID — signer owns private key d!</span>\nSign:   s = m^d mod n = ${sig}\nVerify: s^e mod n = ${recovered} === presented m (${presented})`
      : `<span class="text-err">✘ SIGNATURE INVALID — message was tampered!</span>\nRecovered s^e mod n = ${recovered}\nPresented message   = ${presented}`;
  }

  /* ── LAB 4: Crypto Math & Password Entropy ──────────────────────────────── */
  function runPasswordLab() {
    const res = E.analyzePassword($("pwInput").value);
    $("pwLen").textContent = String(res.length);
    $("pwPool").textContent = String(res.pool);
    $("pwPoolBits").textContent = res.poolBits.toFixed(1);
    const effEl = $("pwEffBits");
    effEl.textContent = res.effectiveBits.toFixed(1);
    effEl.className = "kpi-value " + res.cls;

    const tag = $("pwRatingTag");
    tag.textContent = res.rating.toUpperCase();
    tag.className = "tag " + res.cls;

    const bar = $("pwBar");
    bar.style.width = `${Math.min(100, (res.effectiveBits / 110) * 100)}%`;
    bar.className = "bar-fill " + res.cls;
    $("pwBarVal").textContent = `${res.effectiveBits.toFixed(0)} bits`;

    const c = res.classes;
    $("pwClasses").innerHTML = [
      ["a-z (26)", c.hasLower], ["A-Z (26)", c.hasUpper], ["0-9 (10)", c.hasDigit],
      ["symbols (32)", c.hasSym], ["space (1)", c.hasSpace]
    ].map(([lbl, on]) => `<span class="chip ${on ? "ok" : "muted"}">${on ? "✓" : "·"} ${lbl}</span>`).join("") +
    `<span class="chip">Shannon: ${res.shannonBits.toFixed(1)} bits</span>`;

    $("pwWarnings").innerHTML = res.warnings.length
      ? res.warnings.map((w) => `<div class="callout warn mb-8">${esc(w)}</div>`).join("")
      : (res.length > 0 ? `<div class="callout ok">No common dictionary words, repeats, or keyboard sequences detected.</div>` : "");

    $("pwCrackBody").innerHTML = res.profiles.map((p) =>
      `<tr><td><strong>${esc(p.name)}</strong></td><td class="muted">${esc(p.desc)}</td><td class="num"><strong>${esc(p.time)}</strong></td></tr>`
    ).join("");
  }

  function runExtGcd() {
    try {
      const a = BigInt($("egA").value);
      const m = BigInt($("egM").value);
      if (m <= 0n) throw new Error("m must be > 0.");
      const res = E.extendedGcd(a, m);
      const inv = res.g === 1n ? E.mod(res.x, m) : null;
      $("egOut").innerHTML =
        `gcd(${a}, ${m}) = <strong>${res.g}</strong>  |  Bézout: ${a}·(${res.x}) + ${m}·(${res.y}) = ${res.g}\n` +
        (inv !== null
          ? `<span class="text-ok">✔ Modular inverse: ${a}⁻¹ mod ${m} = ${inv}  (check: (${a}×${inv}) mod ${m} = ${E.mod(a * inv, m)})</span>`
          : `<span class="text-err">✘ No modular inverse exists because gcd(${a}, ${m}) = ${res.g} ≠ 1.</span>`);
      $("egBody").innerHTML = res.steps.map((s) =>
        `<tr><td>${s.step}</td><td>${s.oldR}</td><td>${s.r}</td><td>${s.q}</td><td>${s.rem}</td><td>${s.s}</td><td>${s.t}</td></tr>`
      ).join("");
    } catch (err) {
      $("egOut").textContent = "Error: " + err.message;
    }
  }

  function runModPow() {
    try {
      const b = BigInt($("mpBase").value);
      const e = BigInt($("mpExp").value);
      const m = BigInt($("mpMod").value);
      const tr = E.modPowTrace(b, e, m);
      $("mpOut").textContent = `${b}^${e} mod ${m} = ${tr.result}  (binary exponent: ${e.toString(2)}, ${tr.steps.length} steps vs ${e} naive multiplies!)`;
      $("mpBody").innerHTML = tr.steps.map((s) =>
        `<tr><td>${s.step}</td><td><strong>${s.bit}</strong></td><td>${s.baseSq}</td><td>${esc(s.action)}</td><td><strong>${s.after}</strong></td></tr>`
      ).join("");
    } catch (err) {
      $("mpOut").textContent = "Error: " + err.message;
    }
  }

  function runPrimeCheck() {
    try {
      const raw = $("primeIn").value.trim().replace(/[^0-9]/g, "");
      if (!raw) throw new Error("Enter a positive integer.");
      const n = BigInt(raw);
      const res = E.isPrimeMillerRabin(n);
      const factor = !res.prime ? (res.factor ? BigInt(res.factor) : E.smallFactor(n)) : null;
      let lines = res.prime
        ? `<span class="text-ok">✔ ${n} IS PRIME</span>\n${esc(res.note)}`
        : `<span class="text-err">✘ ${n} IS COMPOSITE</span>\n${esc(res.note)}${factor ? `\nTrial factor found: ${factor} × ${n / factor} = ${n}` : ""}`;
      if (res.witnesses && res.witnesses.length && typeof res.witnesses[0] === "object") {
        lines += "\nWitness checks: " + res.witnesses.map((w) => `a=${w.a}:${w.result}`).join(" | ");
      }
      $("primeOut").innerHTML = lines;
    } catch (err) {
      $("primeOut").textContent = "Error: " + err.message;
    }
  }

  /* ── LAB 5: JWT & OAuth2 / PKCE ─────────────────────────────────────────── */
  async function loadJwtPreset(mode) {
    const now = Math.floor(Date.now() / 1000);
    if (mode === "valid") {
      const secret = "super-strong-256bit-demo-secret-key-2026";
      $("jwtSecret").value = secret;
      const res = await E.signJwtHS256(
        { alg: "HS256", typ: "JWT" },
        { sub: "usr_9f2a", name: "Ada Lovelace", role: "engineer", iss: "https://auth.example.com", aud: "api.example.com", iat: now, exp: now + 900 },
        secret
      );
      $("jwtInput").value = res.token;
    } else if (mode === "expired") {
      const secret = "super-strong-256bit-demo-secret-key-2026";
      $("jwtSecret").value = secret;
      const res = await E.signJwtHS256(
        { alg: "HS256", typ: "JWT" },
        { sub: "usr_9f2a", role: "user", iat: now - 7200, exp: now - 3600 },
        secret
      );
      $("jwtInput").value = res.token;
    } else if (mode === "none") {
      const h = E.b64urlEncodeText(JSON.stringify({ alg: "none", typ: "JWT" }));
      const p = E.b64urlEncodeText(JSON.stringify({ sub: "attacker", role: "admin", iat: now }));
      $("jwtInput").value = `${h}.${p}.`;
    } else if (mode === "weak") {
      $("jwtSecret").value = "secret123";
      const res = await E.signJwtHS256(
        { alg: "HS256", typ: "JWT" },
        { sub: "usr_admin", role: "admin", passwordHint: "summer!", iat: now, exp: now + 864000 },
        "secret123"
      );
      $("jwtInput").value = res.token;
    }
    await runJwtInspect();
  }

  async function runJwtInspect() {
    const token = $("jwtInput").value.trim();
    const secret = $("jwtSecret").value;
    try {
      const dec = E.decodeJwt(token);
      const ver = await E.verifyJwtHS256(token, secret);
      const findings = E.analyzeJwtClaims(dec.header, dec.payload, secret);

      $("jwtSigStatus").innerHTML = ver.valid
        ? `<span class="text-ok">✔ ${esc(ver.reason)}</span> (${esc(ver.engine)})`
        : `<span class="text-err">✘ ${esc(ver.reason)}</span>`;

      $("jwtDecoded").textContent =
        `HEADER:\n${JSON.stringify(dec.header, null, 2)}\n\n` +
        `PAYLOAD:\n${JSON.stringify(dec.payload, null, 2)}`;

      $("jwtFindings").innerHTML = findings.map((f) =>
        `<div><span class="tag ${f.sev}">${f.sev.toUpperCase()}</span><span style="text-align:right;color:var(--text-secondary)">${esc(f.msg)}</span></div>`
      ).join("");
    } catch (err) {
      $("jwtSigStatus").innerHTML = `<span class="text-err">✘ ${esc(err.message)}</span>`;
      $("jwtDecoded").textContent = "";
      $("jwtFindings").innerHTML = "";
    }
  }

  async function runJwtSign() {
    const secret = $("jwtSecret").value;
    try {
      const cur = E.decodeJwt($("jwtInput").value);
      const res = await E.signJwtHS256(cur.header, cur.payload, secret);
      $("jwtInput").value = res.token;
      toast("Signed JWT with HS256 (" + res.engine + ")", "ok");
      await runJwtInspect();
    } catch (_) {
      const now = Math.floor(Date.now() / 1000);
      const res = await E.signJwtHS256(
        { alg: "HS256", typ: "JWT" },
        { sub: "usr_demo", iss: "https://auth.example.com", aud: "api", iat: now, exp: now + 900 },
        secret
      );
      $("jwtInput").value = res.token;
      await runJwtInspect();
    }
  }

  function renderPkceSvg() {
    $("pkceSvg").innerHTML = `
      <defs><marker id="pa" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8"/></marker>
      <marker id="pg" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#34d399"/></marker></defs>
      <rect x="40" y="18" width="170" height="32" rx="6" fill="#101827" stroke="#38bdf8"/><text x="125" y="38" text-anchor="middle" fill="#7dd3fc" font-size="12" font-weight="700">SPA / Mobile Client</text>
      <rect x="345" y="18" width="170" height="32" rx="6" fill="#101827" stroke="#818cf8"/><text x="430" y="38" text-anchor="middle" fill="#a5b4fc" font-size="12" font-weight="700">Auth Server (IdP)</text>
      <rect x="650" y="18" width="170" height="32" rx="6" fill="#101827" stroke="#34d399"/><text x="735" y="38" text-anchor="middle" fill="#6ee7b7" font-size="12" font-weight="700">Resource API</text>
      <line x1="125" y1="50" x2="125" y2="205" stroke="#2d3d57" stroke-dasharray="4 4"/>
      <line x1="430" y1="50" x2="430" y2="205" stroke="#2d3d57" stroke-dasharray="4 4"/>
      <line x1="735" y1="50" x2="735" y2="205" stroke="#2d3d57" stroke-dasharray="4 4"/>

      <line x1="125" y1="78" x2="424" y2="78" stroke="#38bdf8" stroke-width="2" marker-end="url(#pa)"/>
      <text x="275" y="71" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10.5">1. /authorize + code_challenge=S256(verifier)</text>
      <line x1="430" y1="112" x2="131" y2="112" stroke="#38bdf8" stroke-width="2" marker-end="url(#pa)"/>
      <text x="275" y="105" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">2. 302 redirect ?code=AUTH_CODE&amp;state=...</text>
      <line x1="125" y1="146" x2="424" y2="146" stroke="#34d399" stroke-width="2" marker-end="url(#pg)"/>
      <text x="275" y="139" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10.5">3. POST /token + code + raw code_verifier</text>
      <line x1="430" y1="172" x2="131" y2="172" stroke="#34d399" stroke-width="2" marker-end="url(#pg)"/>
      <text x="275" y="165" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="10.5">4. Verify S256(verifier)==challenge → access_token</text>
      <line x1="125" y1="196" x2="729" y2="196" stroke="#34d399" stroke-width="2" marker-end="url(#pg)"/>
      <text x="580" y="189" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10.5">5. Authorization: Bearer &lt;JWT&gt;</text>
    `;
  }

  async function runPkceGen() {
    const verifier = E.b64urlEncodeBytes(E.randomBytes(32));
    const res = await E.shaHex(verifier, "SHA-256");
    const challenge = E.b64urlEncodeBytes(E.hexToBytes(res.hex));
    $("pkceOut").textContent =
      `code_verifier  (keep secret in memory): ${verifier}\n` +
      `code_challenge (SHA-256 Base64URL):     ${challenge}\n` +
      `code_challenge_method:                  S256\n` +
      `Why it works: even if malware steals AUTH_CODE, it cannot exchange it at /token without code_verifier!`;
  }

  /* ── LAB 6: PKI, X.509 & TLS 1.3 ────────────────────────────────────────── */
  function renderPki(mode) {
    state.pkiMode = mode;
    document.querySelectorAll(".pki-mode").forEach((b) => {
      const on = b.dataset.mode === mode;
      b.className = `btn btn-xs pki-mode ${on ? (mode === "valid" ? "btn-run" : "btn-danger") : "btn-ghost"}`;
    });
    const info = E.evalCertChain(mode);
    const c = info.chain;
    const col = (s) => s === "ok" ? "#34d399" : s === "warn" ? "#fbbf24" : "#fb7185";
    const bg = (s) => s === "ok" ? "#0f1c1a" : s === "warn" ? "#1c180f" : "#1c1015";

    $("pkiSvg").innerHTML = `
      <defs><marker id="pkA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#94a3b8"/></marker></defs>
      <rect x="24" y="28" width="245" height="154" rx="9" fill="${bg(c.root.status)}" stroke="${col(c.root.status)}" stroke-width="2"/>
      <text x="146" y="52" text-anchor="middle" fill="${col(c.root.status)}" font-size="11" font-weight="800">ROOT CA (Trust Anchor)</text>
      <text x="146" y="76" text-anchor="middle" fill="#f1f5f9" font-family="monospace" font-size="11.5" font-weight="700">${esc(c.root.cn)}</text>
      <text x="146" y="98" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">Exp: ${esc(c.root.expiry)}</text>
      <text x="146" y="116" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">${esc(c.root.sig)}</text>
      <text x="146" y="152" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${esc(c.root.note.slice(0, 38))}</text>

      <line x1="270" y1="105" x2="302" y2="105" stroke="#94a3b8" stroke-width="2" marker-end="url(#pkA)"/>
      <text x="286" y="95" text-anchor="middle" fill="#94a3b8" font-size="9">signs</text>

      <rect x="307" y="28" width="245" height="154" rx="9" fill="${bg(c.inter.status)}" stroke="${col(c.inter.status)}" stroke-width="2"/>
      <text x="429" y="52" text-anchor="middle" fill="${col(c.inter.status)}" font-size="11" font-weight="800">INTERMEDIATE CA</text>
      <text x="429" y="76" text-anchor="middle" fill="#f1f5f9" font-family="monospace" font-size="11.5" font-weight="700">${esc(c.inter.cn)}</text>
      <text x="429" y="98" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">Exp: ${esc(c.inter.expiry)}</text>
      <text x="429" y="116" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">${esc(c.inter.sig)}</text>
      <text x="429" y="152" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${esc(c.inter.note.slice(0, 38))}</text>

      <line x1="553" y1="105" x2="585" y2="105" stroke="#94a3b8" stroke-width="2" marker-end="url(#pkA)"/>
      <text x="569" y="95" text-anchor="middle" fill="#94a3b8" font-size="9">signs</text>

      <rect x="590" y="28" width="245" height="154" rx="9" fill="${bg(c.leaf.status)}" stroke="${col(c.leaf.status)}" stroke-width="2"/>
      <text x="712" y="52" text-anchor="middle" fill="${col(c.leaf.status)}" font-size="11" font-weight="800">LEAF CERT (Server)</text>
      <text x="712" y="76" text-anchor="middle" fill="#f1f5f9" font-family="monospace" font-size="11.5" font-weight="700">${esc(c.leaf.cn)}</text>
      <text x="712" y="96" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="10">SAN: ${esc(c.leaf.san)}</text>
      <text x="712" y="116" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">Exp: ${esc(c.leaf.expiry)}</text>
      <text x="712" y="134" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">${esc(c.leaf.sig)}</text>
      <text x="712" y="162" text-anchor="middle" fill="#cbd5e1" font-size="10">${esc(c.leaf.note.slice(0, 42))}</text>
    `;

    const tag = $("pkiVerdictTag");
    tag.textContent = info.verdict.ok ? "TRUSTED" : "REJECTED";
    tag.className = "tag " + (info.verdict.ok ? "ok" : "err");
    const box = $("pkiVerdictBox");
    box.className = "callout " + (info.verdict.ok ? "ok" : "err");
    box.innerHTML = `<strong>${esc(info.verdict.title)}</strong> — ${esc(info.verdict.reason)}`;
  }

  function renderTls() {
    const steps = E.TLS13_STEPS;
    const active = state.tlsStep;
    $("tlsStepList").innerHTML = steps.map((s, i) =>
      `<button class="tls-step-btn ${i === active ? "active" : ""}" data-step="${i}">` +
      `<span><strong>${s.id}.</strong> ${esc(s.title.slice(0, 34))}</span>` +
      `<span class="tag ${s.enc ? "ok" : "warn"}">${s.enc ? "ENC" : "PLAIN"}</span></button>`
    ).join("");
    $("tlsStepList").querySelectorAll(".tls-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => { state.tlsStep = parseInt(btn.dataset.step, 10); renderTls(); });
    });

    let rows = "";
    steps.forEach((s, i) => {
      const y = 78 + i * 44;
      const isAct = i === active;
      const stroke = isAct ? (s.enc ? "#34d399" : "#fbbf24") : "#334155";
      const op = i <= active ? "1" : "0.35";
      const x1 = s.dir === "s2c" ? 545 : 155;
      const x2 = s.dir === "s2c" ? 155 : 545;
      rows += `<g opacity="${op}">
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${stroke}" stroke-width="${isAct ? 3 : 2}" marker-end="url(#tlsA${isAct ? "H" : ""})"/>
        ${s.dir === "both" ? `<line x1="545" y1="${y + 8}" x2="155" y2="${y + 8}" stroke="${stroke}" stroke-width="${isAct ? 3 : 2}" marker-end="url(#tlsA${isAct ? "H" : ""})"/>` : ""}
        <rect x="210" y="${y - 20}" width="280" height="17" rx="3" fill="#070a0f"/>
        <text x="350" y="${y - 8}" text-anchor="middle" fill="${isAct ? "#f8fafc" : "#94a3b8"}" font-family="monospace" font-size="10.2">${esc(s.id + ". " + s.title.slice(0, 42))}</text>
      </g>`;
    });

    $("tlsSvg").innerHTML = `
      <defs>
        <marker id="tlsA" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="#64748b"/></marker>
        <marker id="tlsAH" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="#34d399"/></marker>
      </defs>
      <rect x="70" y="14" width="170" height="32" rx="6" fill="#101827" stroke="#38bdf8"/><text x="155" y="34" text-anchor="middle" fill="#7dd3fc" font-size="12" font-weight="700">Client (Browser)</text>
      <rect x="460" y="14" width="170" height="32" rx="6" fill="#101827" stroke="#818cf8"/><text x="545" y="34" text-anchor="middle" fill="#a5b4fc" font-size="12" font-weight="700">Server (TLS 1.3)</text>
      <line x1="155" y1="46" x2="155" y2="270" stroke="#2d3d57" stroke-dasharray="4 4"/>
      <line x1="545" y1="46" x2="545" y2="270" stroke="#2d3d57" stroke-dasharray="4 4"/>
      ${rows}
    `;

    const cur = steps[active];
    $("tlsDetail").className = "callout " + (cur.enc ? "ok" : "warn");
    $("tlsDetail").innerHTML = `<strong>Step ${cur.id}: ${esc(cur.title)}</strong> (${cur.enc ? "Encrypted" : "Plaintext Metadata"})<br/>${esc(cur.detail)}`;
  }

  /* ── LAB 7: OWASP Top 10, SQLi, XSS & Security Headers ──────────────────── */
  function renderOwasp() {
    const q = ($("owaspSearch").value || "").trim().toLowerCase();
    const list = E.OWASP_TOP10.filter((o) =>
      !q || `${o.id} ${o.name} ${o.cwe} ${o.risk} ${o.defense}`.toLowerCase().includes(q)
    );
    if (list.length && !list.some((o) => o.id === state.owaspId)) state.owaspId = list[0].id;
    $("owaspBody").innerHTML = list.map((o) =>
      `<tr class="owasp-row ${o.id === state.owaspId ? "selected" : ""}" data-id="${o.id}">` +
      `<td><strong>${esc(o.id)}</strong></td><td>${esc(o.name)}</td>` +
      `<td><span class="tag ${o.sev === "Critical" ? "err" : o.sev === "High" ? "warn" : "indigo"}">${o.sev}</span></td>` +
      `<td class="muted">${esc(o.cwe)}</td><td>${esc(o.defense.slice(0, 56))}...</td></tr>`
    ).join("");
    $("owaspBody").querySelectorAll(".owasp-row").forEach((tr) => {
      tr.addEventListener("click", () => { state.owaspId = tr.dataset.id; renderOwasp(); });
    });
    const sel = E.OWASP_TOP10.find((o) => o.id === state.owaspId) || E.OWASP_TOP10[0];
    $("owaspDetailHead").innerHTML = `<strong>${esc(sel.id)} — ${esc(sel.name)}</strong> <span class="tag">${esc(sel.cwe)}</span><div class="small muted mt-8">${esc(sel.risk)}</div>`;
    $("owaspVuln").textContent = sel.vuln;
    $("owaspSafe").textContent = sel.safe;
  }

  function runSqli() {
    const r = E.evalSqli($("sqliInput").value);
    $("sqliOut").innerHTML =
      `<strong class="${r.injected ? "text-err" : "text-ok"}">${r.injected ? "⚠ ATTACK: " + esc(r.attack) : "No injection pattern detected"}</strong>\n\n` +
      `[VULNERABLE Concatenation]\n${esc(r.vulnSql)}\n→ ${esc(r.vulnOutcome)}\n\n` +
      `[SAFE Parameterized Query]\n${esc(r.safeSql)}\n→ ${esc(r.safeOutcome)}`;
  }

  function runXss() {
    const r = E.evalXss($("xssInput").value);
    $("xssAnalysis").innerHTML = r.dangerous
      ? `<span class="text-err">⚠ XSS PAYLOAD DETECTED:</span> ${esc(r.triggers.join(", "))}\n` +
        `Escaped HTML source: ${esc(r.escaped)}\n` +
        `CSP Defense: ${esc(r.cspMitigation)}`
      : `<span class="text-ok">✔ Benign text input.</span>\nEscaped HTML source: ${esc(r.escaped)}`;
    // SAFE: textContent strictly avoids executing any injected markup or scripts!
    $("xssSafeRender").textContent = r.raw;
  }

  function renderHdrBuilder() {
    const wrap = $("hdrChecks");
    if (!wrap.children.length) {
      wrap.innerHTML = E.SEC_HEADERS_DEF.map((h) =>
        `<label class="hdr-opt"><input type="checkbox" class="hdr-cb" data-key="${h.key}" checked />` +
        `<div><div class="mono small" style="color:#f8fafc"><strong>${esc(h.header.split(":")[0])}</strong> <span class="tag">+${h.weight}</span></div>` +
        `<div class="small muted">${esc(h.desc)}</div></div></label>`
      ).join("");
      wrap.querySelectorAll(".hdr-cb").forEach((cb) => cb.addEventListener("change", updateHdrGrade));
    }
    updateHdrGrade();
  }

  function updateHdrGrade() {
    const keys = Array.from(document.querySelectorAll(".hdr-cb:checked")).map((cb) => cb.dataset.key);
    const res = E.gradeSecurityHeaders(keys);
    const g = $("hdrGrade");
    g.textContent = res.grade;
    g.className = "grade-big " + res.cls;
    $("hdrScoreLbl").textContent = `Score: ${res.score} / 100`;
    $("hdrOutput").textContent = res.headerBlock;
  }

  /* ── LAB 8: Auth, RBAC, Password Hashes & Cookie/CORS ───────────────────── */
  function runRbac() {
    const res = E.evalRbac($("rbacRole").value, $("rbacRes").value, $("rbacAct").value, $("rbacOwner").checked);
    const el = $("rbacOut");
    el.className = "callout " + (res.allow ? "ok" : "err");
    el.innerHTML = `<strong>${esc(res.rule)}</strong><br/>${esc(res.note)}`;
  }

  function renderHashComparator() {
    $("hashCompBars").innerHTML = E.HASH_ALGOS.map((a) =>
      `<div class="bar-row"><span class="bar-label">${esc(a.name)}</span>` +
      `<div class="bar-track"><div class="bar-fill ${a.cls}" style="width:${a.logSpeed}%"></div></div>` +
      `<span class="bar-val">${esc(a.speed)}</span></div>`
    ).join("");
    $("hashCompBody").innerHTML = E.HASH_ALGOS.map((a) =>
      `<tr><td><strong>${esc(a.name)}</strong></td><td>${esc(a.speed)}</td><td>${esc(a.mem)}</td>` +
      `<td><span class="tag ${a.cls}">${esc(a.verdict)}</span></td><td>${esc(a.use)}</td></tr>`
    ).join("");
  }

  function runCookieCors() {
    const res = E.evalCookieCors({
      httpOnly: $("ckHttpOnly").checked,
      secure: $("ckSecure").checked,
      sameSite: $("ckSameSite").value,
      corsOrigin: $("ckCorsOrigin").value,
      corsCreds: $("ckCorsCreds").checked,
      ttlHours: Math.max(1, parseInt($("ckTtl").value, 10) || 24)
    });
    const tag = $("cookieScoreTag");
    tag.textContent = `${res.score}/100`;
    tag.className = "tag " + res.cls;
    $("ckHeaderOut").textContent = res.headerStr;
    $("ckIssues").innerHTML = res.issues.map((i) =>
      `<div><span class="tag ${i.sev}">${i.sev.toUpperCase()}</span><span style="text-align:right">${esc(i.msg)}</span></div>`
    ).join("");
  }

  /* ── LAB 9: STRIDE, Zero Trust & Crypto Pitfalls ────────────────────────── */
  function renderStride() {
    const names = Object.keys(E.STRIDE_COMPONENTS);
    $("strideTabs").innerHTML = names.map((n) =>
      `<button class="btn btn-xs ${n === state.strideComp ? "btn-accent" : "btn-ghost"} stride-tab" data-comp="${esc(n)}">${esc(n)}</button>`
    ).join("");
    $("strideTabs").querySelectorAll(".stride-tab").forEach((b) => {
      b.addEventListener("click", () => { state.strideComp = b.dataset.comp; renderStride(); });
    });
    const rows = E.STRIDE_COMPONENTS[state.strideComp] || [];
    $("strideBody").innerHTML = rows.map((r) =>
      `<tr><td><span class="stride-badge">${r.cat}</span></td><td><strong>${esc(r.name)}</strong></td>` +
      `<td><span class="tag ${r.sev === "Critical" ? "err" : r.sev === "High" ? "warn" : r.sev === "Medium" ? "indigo" : "ok"}">${r.sev}</span></td>` +
      `<td>${esc(r.threat)}</td><td>${esc(r.mit)}</td></tr>`
    ).join("");
  }

  function renderZeroTrust() {
    const pillars = E.ZERO_TRUST_PILLARS;
    const cols = ["#38bdf8", "#818cf8", "#34d399", "#fbbf24", "#c084fc", "#fb923c"];
    $("ztSvg").innerHTML =
      `<rect x="20" y="14" width="660" height="28" rx="5" fill="#101827" stroke="#38bdf8"/>` +
      `<text x="350" y="32" text-anchor="middle" fill="#7dd3fc" font-size="11.5" font-weight="800">POLICY ENGINE &amp; CONTINUOUS VERIFICATION (NO IMPLICIT TRUST)</text>` +
      pillars.map((p, i) => {
        const x = 20 + i * 112;
        return `<rect x="${x}" y="52" width="100" height="88" rx="6" fill="#0d1422" stroke="${cols[i]}" stroke-width="1.5"/>` +
          `<text x="${x + 50}" y="92" text-anchor="middle" fill="${cols[i]}" font-size="11" font-weight="700">${esc(p.name)}</text>` +
          `<text x="${x + 50}" y="112" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">PILLAR ${i + 1}</text>`;
      }).join("") +
      `<rect x="20" y="150" width="660" height="24" rx="5" fill="#0f172a" stroke="#2d3d57"/>` +
      `<text x="350" y="166" text-anchor="middle" fill="#94a3b8" font-size="10.5">Telemetry &middot; SIEM &middot; Automated Response &middot; Audit Logs</text>`;

    $("ztGrid").innerHTML = pillars.map((p) =>
      `<div class="kpi-card"><span class="kpi-label" style="color:var(--accent)">${esc(p.name)}</span><span class="small" style="color:var(--text-secondary)">${esc(p.desc)}</span></div>`
    ).join("");
  }

  function renderPitfalls() {
    const items = E.CRYPTO_PITFALLS;
    const done = state.pitfallsDone;
    $("pitfallPct").textContent = `${done.size} / ${items.length}`;
    $("pitfallList").innerHTML = items.map((p) => {
      const checked = done.has(p.id);
      return `<label class="check-item ${checked ? "done" : ""}">` +
        `<input type="checkbox" data-pid="${p.id}" ${checked ? "checked" : ""} />` +
        `<span>${esc(p.text)}</span></label>`;
    }).join("");
    $("pitfallList").querySelectorAll("input[type='checkbox']").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (cb.checked) state.pitfallsDone.add(cb.dataset.pid);
        else state.pitfallsDone.delete(cb.dataset.pid);
        saveSet(STORAGE_PIT, state.pitfallsDone);
        renderPitfalls();
      });
    });
  }

  /* ── Tutorial Modal (18 lessons, localStorage progress) ─────────────────── */
  function openTutorial(idx = state.tutIdx) {
    state.tutIdx = Math.max(0, Math.min(TUT.length - 1, idx));
    $("tutModal").classList.remove("hidden");
    renderTutorial();
  }

  function renderTutorial() {
    const total = TUT.length;
    const pct = total ? Math.round((state.tutDone.size / total) * 100) : 0;
    $("tutProgFill").style.width = `${pct}%`;
    $("tutProgPct").textContent = `${pct}% (${state.tutDone.size}/${total})`;
    $("tutProgress").textContent = `${state.tutIdx + 1} / ${total}`;

    $("tutSidebar").innerHTML = TUT.map((t, i) => {
      const isDone = state.tutDone.has(t.id);
      return `<button class="tut-nav-item ${i === state.tutIdx ? "active" : ""}" data-idx="${i}">` +
        `<div class="tut-nav-title">${esc(t.title)}${isDone ? '<span class="tut-done-dot">✓</span>' : ""}</div>` +
        `<div class="tut-nav-badge">${esc(t.level)} &middot; ${esc(t.lab)}</div></button>`;
    }).join("");
    $("tutSidebar").querySelectorAll(".tut-nav-item").forEach((b) => {
      b.addEventListener("click", () => { state.tutIdx = parseInt(b.dataset.idx, 10); renderTutorial(); });
    });

    const cur = TUT[state.tutIdx];
    const done = state.tutDone.has(cur.id);
    $("tutContent").innerHTML =
      `<span class="tag ${cur.level === "Beginner" ? "ok" : cur.level === "Intermediate" ? "indigo" : cur.level === "Advanced" ? "warn" : "err"}">${esc(cur.level)}</span>` +
      cur.html +
      `<div class="tut-done-bar">` +
      `<label class="inline-lbl" style="cursor:pointer"><input type="checkbox" id="tutDoneChk" ${done ? "checked" : ""} style="accent-color:var(--green)" /> <strong>Mark Lesson Complete</strong></label>` +
      `<button class="btn btn-run btn-xs" id="tutInlineOpenLab">Open Live Lab (${esc(cur.lab)}) &rarr;</button>` +
      `</div>`;

    $("tutDoneChk").addEventListener("change", (ev) => {
      if (ev.target.checked) state.tutDone.add(cur.id);
      else state.tutDone.delete(cur.id);
      saveSet(STORAGE_TUT, state.tutDone);
      renderTutorial();
    });
    $("tutInlineOpenLab").addEventListener("click", () => {
      $("tutModal").classList.add("hidden");
      switchView(cur.lab);
    });
    $("btnTutOpenLab").textContent = `Open Live Lab (${cur.lab})`;
    $("btnTutPrev").disabled = state.tutIdx === 0;
    $("btnTutNext").disabled = state.tutIdx === total - 1;
    $("tutContent").scrollTop = 0;
  }

  /* ── Reference Modal ────────────────────────────────────────────────────── */
  function openReference() {
    $("refModal").classList.remove("hidden");
    renderReference();
    $("refSearch").focus();
  }

  function renderReference() {
    const q = ($("refSearch").value || "").trim().toLowerCase();
    let matchedRows = 0;
    const html = REF.map((sec) => {
      const rows = sec.rows.filter((r) => !q || `${sec.title} ${r.join(" ")}`.toLowerCase().includes(q));
      if (!rows.length) return "";
      matchedRows += rows.length;
      return `<div><h3 class="ref-section-title">${esc(sec.title)}</h3><div class="table-wrap"><table class="mono-table">` +
        `<thead><tr>${sec.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>` +
        `<tbody>${rows.map((r) => `<tr>${r.map((cell, ci) => `<td>${ci === 0 ? `<strong>${esc(cell)}</strong>` : esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody>` +
        `</table></div></div>`;
    }).join("");
    $("refBody").innerHTML = html || `<div class="muted">No matching reference entries for "${esc(q)}".</div>`;
    $("refCount").textContent = `${matchedRows} entries`;
  }

  /* ── Command Palette (Ctrl+K) ───────────────────────────────────────────── */
  function buildPaletteItems() {
    const items = [];
    VIEWS.forEach((v) => items.push({ cat: "LAB", title: `${v.key}. ${v.label}`, action: () => switchView(v.id) }));
    TUT.forEach((t, i) => items.push({ cat: "LESSON", title: t.title, action: () => openTutorial(i) }));
    items.push({ cat: "MODAL", title: "Open Quick Reference (? Ref)", action: openReference });
    items.push({ cat: "ACTION", title: "Generate Fresh PKCE Pair", action: () => { switchView("jwt"); runPkceGen(); } });
    items.push({ cat: "ACTION", title: "Generate New AES-256-GCM Key", action: async () => { switchView("ciphers"); $("aesKey").value = await E.generateAesKeyHex(); toast("Generated 256-bit AES key", "ok"); } });
    return items;
  }

  function openPalette() {
    $("palModal").classList.remove("hidden");
    $("palInput").value = "";
    state.palIdx = 0;
    renderPalette();
    $("palInput").focus();
  }

  function renderPalette() {
    const q = ($("palInput").value || "").trim().toLowerCase();
    state.palItems = buildPaletteItems().filter((it) => !q || `${it.cat} ${it.title}`.toLowerCase().includes(q));
    state.palIdx = Math.min(state.palIdx, Math.max(0, state.palItems.length - 1));
    $("palList").innerHTML = state.palItems.map((it, i) =>
      `<button class="pal-item ${i === state.palIdx ? "active" : ""}" data-pi="${i}">` +
      `<span>${esc(it.title)}</span><span class="pal-cat">${it.cat}</span></button>`
    ).join("") || `<div class="muted small" style="padding:12px">No matches.</div>`;
    $("palList").querySelectorAll(".pal-item").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = parseInt(b.dataset.pi, 10);
        $("palModal").classList.add("hidden");
        state.palItems[idx]?.action();
      });
    });
  }

  /* ── Wire Everything on Boot ────────────────────────────────────────────── */
  async function boot() {
    initBadge();

    // Sidebar nav
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => switchView(b.dataset.view));
    });
    $("btnToggleNav").addEventListener("click", () => $("sidebar").classList.toggle("is-collapsed"));

    // Modals
    $("btnTutorial").addEventListener("click", () => openTutorial());
    $("btnCloseTut").addEventListener("click", () => $("tutModal").classList.add("hidden"));
    $("btnTutPrev").addEventListener("click", () => { if (state.tutIdx > 0) { state.tutIdx--; renderTutorial(); } });
    $("btnTutNext").addEventListener("click", () => { if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTutorial(); } });
    $("btnTutOpenLab").addEventListener("click", () => { $("tutModal").classList.add("hidden"); switchView(TUT[state.tutIdx].lab); });
    $("btnResetTut").addEventListener("click", () => { state.tutDone.clear(); saveSet(STORAGE_TUT, state.tutDone); renderTutorial(); toast("Tutorial progress reset."); });

    $("btnRef").addEventListener("click", openReference);
    $("btnCloseRef").addEventListener("click", () => $("refModal").classList.add("hidden"));
    $("refSearch").addEventListener("input", renderReference);

    $("btnPalette").addEventListener("click", openPalette);
    $("palInput").addEventListener("input", () => { state.palIdx = 0; renderPalette(); });
    $("palInput").addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") { ev.preventDefault(); state.palIdx = Math.min(state.palItems.length - 1, state.palIdx + 1); renderPalette(); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); state.palIdx = Math.max(0, state.palIdx - 1); renderPalette(); }
      else if (ev.key === "Enter" && state.palItems[state.palIdx]) {
        ev.preventDefault();
        $("palModal").classList.add("hidden");
        state.palItems[state.palIdx].action();
      }
    });

    // Backdrop click closes modal
    ["tutModal", "refModal", "palModal"].forEach((id) => {
      $(id).addEventListener("click", (ev) => { if (ev.target.id === id) $(id).classList.add("hidden"); });
    });

    // Global keyboard shortcuts (1-9, Ctrl+K, Esc)
    document.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        openPalette();
        return;
      }
      if (ev.key === "Escape") {
        ["tutModal", "refModal", "palModal"].forEach((id) => $(id).classList.add("hidden"));
        return;
      }
      const tag = (ev.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (ev.key >= "1" && ev.key <= "9") {
        const v = VIEWS[parseInt(ev.key, 10) - 1];
        if (v) switchView(v.id);
      }
    });

    // Lab 1 wiring
    $("hashA").addEventListener("input", runHashLab);
    $("hashB").addEventListener("input", runHashLab);
    $("hashAlgo").addEventListener("change", runHashLab);
    $("btnHashPreset").addEventListener("click", () => {
      $("hashA").value = "Security";
      $("hashB").value = "security";
      runHashLab();
    });
    $("btnHmacGen").addEventListener("click", runHmacGen);
    $("btnHmacVerify").addEventListener("click", runHmacVerify);
    $("btnHmacTamper").addEventListener("click", () => {
      $("hmacMsg").value = $("hmacMsg").value + " ";
      toast("Appended 1 space byte to payload — click Verify!", "warn");
      runHmacVerify();
    });
    $("pbkdfSalt").value = E.randomBytesHex(16);
    $("btnPbkdfSalt").addEventListener("click", () => { $("pbkdfSalt").value = E.randomBytesHex(16); });
    $("pbkdfIter").addEventListener("input", () => { $("pbkdfIterLbl").textContent = parseInt($("pbkdfIter").value, 10).toLocaleString(); });
    $("btnPbkdfRun").addEventListener("click", runPbkdf2);

    // Lab 2 wiring
    $("btnCipRun").addEventListener("click", runCiphers);
    $("btnCipCrack").addEventListener("click", () => {
      renderCaesarCrack($("cipText").value);
      $("caesarCrackCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
      toast("Ranked all 26 Caesar shifts by χ² English frequency.", "ok");
    });
    $("cipText").addEventListener("input", runCiphers);
    $("cipShift").addEventListener("input", runCiphers);
    $("cipVigKey").addEventListener("input", runCiphers);
    $("cipXorKey").addEventListener("input", runCiphers);
    $("btnB64Decode").addEventListener("click", () => {
      try { $("b64DecodeOut").textContent = E.b64urlDecodeText($("b64DecodeIn").value); }
      catch (err) { $("b64DecodeOut").textContent = "Decode error: " + err.message; }
    });
    $("aesKey").value = await E.generateAesKeyHex();
    $("btnAesGenKey").addEventListener("click", async () => { $("aesKey").value = await E.generateAesKeyHex(); toast("Generated fresh 256-bit AES key.", "ok"); });
    $("btnAesEnc").addEventListener("click", runAesEncrypt);
    $("btnAesDec").addEventListener("click", runAesDecrypt);
    $("btnAesTamper").addEventListener("click", tamperAesCiphertext);

    // Lab 3 wiring
    $("btnDhCalc").addEventListener("click", runDh);
    $("dhMitmToggle").addEventListener("change", runDh);
    $("btnDhBig").addEventListener("click", () => {
      $("dhP").value = "10007"; $("dhG").value = "5"; $("dhA").value = "4123"; $("dhB").value = "8291"; $("dhE").value = "3317";
      runDh();
    });
    $("btnRsaKeygen").addEventListener("click", runRsa);
    $("rsaVerifyMsg").addEventListener("input", verifyRsaSig);
    $("btnRsaTamper").addEventListener("click", () => {
      $("rsaVerifyMsg").value = String(parseInt($("rsaVerifyMsg").value || "0", 10) + 1);
      verifyRsaSig();
    });
    document.querySelectorAll(".rsa-preset").forEach((b) => {
      b.addEventListener("click", () => {
        $("rsaP").value = b.dataset.p; $("rsaQ").value = b.dataset.q; $("rsaE").value = b.dataset.e;
        runRsa();
      });
    });

    // Lab 4 wiring
    $("pwInput").addEventListener("input", runPasswordLab);
    document.querySelectorAll(".pw-preset").forEach((b) => {
      b.addEventListener("click", () => { $("pwInput").value = b.dataset.pw; runPasswordLab(); });
    });
    $("btnEgRun").addEventListener("click", runExtGcd);
    $("btnMpRun").addEventListener("click", runModPow);
    $("btnPrimeCheck").addEventListener("click", runPrimeCheck);
    document.querySelectorAll(".prime-preset").forEach((b) => {
      b.addEventListener("click", () => { $("primeIn").value = b.dataset.n; runPrimeCheck(); });
    });

    // Lab 5 wiring
    $("btnJwtDecode").addEventListener("click", runJwtInspect);
    $("btnJwtSign").addEventListener("click", runJwtSign);
    document.querySelectorAll(".jwt-preset").forEach((b) => {
      b.addEventListener("click", () => loadJwtPreset(b.dataset.mode));
    });
    $("btnPkceGen").addEventListener("click", runPkceGen);

    // Lab 6 wiring
    document.querySelectorAll(".pki-mode").forEach((b) => {
      b.addEventListener("click", () => renderPki(b.dataset.mode));
    });
    $("btnTlsPrev").addEventListener("click", () => { state.tlsStep = Math.max(0, state.tlsStep - 1); renderTls(); });
    $("btnTlsNext").addEventListener("click", () => { state.tlsStep = Math.min(E.TLS13_STEPS.length - 1, state.tlsStep + 1); renderTls(); });

    // Lab 7 wiring
    $("owaspSearch").addEventListener("input", renderOwasp);
    $("btnSqliTest").addEventListener("click", runSqli);
    $("sqliInput").addEventListener("input", runSqli);
    document.querySelectorAll(".sqli-preset").forEach((b) => {
      b.addEventListener("click", () => { $("sqliInput").value = b.dataset.p; runSqli(); });
    });
    $("xssInput").addEventListener("input", runXss);
    document.querySelectorAll(".xss-preset").forEach((b) => {
      b.addEventListener("click", () => { $("xssInput").value = b.dataset.p; runXss(); });
    });
    $("btnHdrAll").addEventListener("click", () => { document.querySelectorAll(".hdr-cb").forEach((cb) => { cb.checked = true; }); updateHdrGrade(); });
    $("btnHdrNone").addEventListener("click", () => { document.querySelectorAll(".hdr-cb").forEach((cb) => { cb.checked = false; }); updateHdrGrade(); });
    $("btnHdrCopy").addEventListener("click", () => {
      const txt = $("hdrOutput").textContent;
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => toast("Copied security headers!", "ok")).catch(() => toast("Select text to copy.", "warn"));
      else toast("Select text to copy.", "warn");
    });

    // Lab 8 wiring
    ["rbacRole", "rbacRes", "rbacAct", "rbacOwner"].forEach((id) => $(id).addEventListener("change", runRbac));
    ["ckHttpOnly", "ckSecure", "ckSameSite", "ckCorsOrigin", "ckCorsCreds", "ckTtl"].forEach((id) => {
      $(id).addEventListener("change", runCookieCors);
      $(id).addEventListener("input", runCookieCors);
    });

    // Initial renders
    await runHashLab();
    await runHmacGen();
    runCiphers();
    $("b64DecodeOut").textContent = E.b64urlDecodeText($("b64DecodeIn").value);
    runDh();
    runRsa();
    runPasswordLab();
    runExtGcd();
    runModPow();
    runPrimeCheck();
    await loadJwtPreset("valid");
    renderPkceSvg();
    await runPkceGen();
    renderPki("valid");
    renderTls();
    renderOwasp();
    runSqli();
    runXss();
    renderHdrBuilder();
    runRbac();
    renderHashComparator();
    runCookieCors();
    renderStride();
    renderZeroTrust();
    renderPitfalls();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
