/* ============================================================================
   Crypto & Security Studio — Pure-JS & WebCrypto Security Engines
   Zero dependencies, offline-ready (file:// safe with pure-JS SHA-256/HMAC/PBKDF2 fallback)
   ============================================================================ */
(function () {
  "use strict";

  const hasSubtle = () =>
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.subtle === "object" &&
    typeof globalThis.crypto.subtle.digest === "function";

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /* ── Byte / Hex / Base64 Helpers ────────────────────────────────────────── */
  function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function hexToBytes(hex) {
    const clean = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
    if (clean.length % 2 !== 0) throw new Error("Hex string must have an even number of characters.");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function hexToBits(hex) {
    let bits = "";
    for (let i = 0; i < hex.length; i++) {
      bits += parseInt(hex[i], 16).toString(2).padStart(4, "0");
    }
    return bits;
  }

  function bytesToBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const norm = String(b64 || "").trim().replace(/-/g, "+").replace(/_/g, "/");
    const padded = norm + "=".repeat((4 - (norm.length % 4)) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function b64urlEncodeBytes(bytes) {
    return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function b64urlEncodeText(str) {
    return b64urlEncodeBytes(enc.encode(str));
  }

  function b64urlDecodeText(b64url) {
    return dec.decode(base64ToBytes(b64url));
  }

  function randomBytes(len) {
    const buf = new Uint8Array(len);
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
      globalThis.crypto.getRandomValues(buf);
    } else {
      for (let i = 0; i < len; i++) buf[i] = Math.floor(Math.random() * 256);
    }
    return buf;
  }

  function randomBytesHex(len) {
    return bytesToHex(randomBytes(len));
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  /* ── Pure-JS FIPS 180-4 SHA-256 Fallback ────────────────────────────────── */
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256BytesSync(inputBytes) {
    const len = inputBytes.length;
    const bitLen = len * 8;
    const padLen = ((len + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(inputBytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    const high = Math.floor(bitLen / 0x100000000);
    const low = bitLen >>> 0;
    view.setUint32(padLen - 8, high, false);
    view.setUint32(padLen - 4, low, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let i = 0; i < padLen; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    ov.setUint32(0, h0, false); ov.setUint32(4, h1, false);
    ov.setUint32(8, h2, false); ov.setUint32(12, h3, false);
    ov.setUint32(16, h4, false); ov.setUint32(20, h5, false);
    ov.setUint32(24, h6, false); ov.setUint32(28, h7, false);
    return out;
  }

  function hmacSha256BytesSync(keyBytes, msgBytes) {
    const blockSize = 64;
    let k = keyBytes.length > blockSize ? sha256BytesSync(keyBytes) : keyBytes;
    const kPad = new Uint8Array(blockSize);
    kPad.set(k);
    const ipad = new Uint8Array(blockSize + msgBytes.length);
    const opad = new Uint8Array(blockSize + 32);
    for (let i = 0; i < blockSize; i++) {
      ipad[i] = kPad[i] ^ 0x36;
      opad[i] = kPad[i] ^ 0x5c;
    }
    ipad.set(msgBytes, blockSize);
    const inner = sha256BytesSync(ipad);
    opad.set(inner, blockSize);
    return sha256BytesSync(opad);
  }

  function pbkdf2Sha256Sync(pwBytes, saltBytes, iterations, dkLen) {
    const hLen = 32;
    const blocks = Math.ceil(dkLen / hLen);
    const out = new Uint8Array(blocks * hLen);
    for (let b = 1; b <= blocks; b++) {
      const saltBlock = new Uint8Array(saltBytes.length + 4);
      saltBlock.set(saltBytes);
      const sv = new DataView(saltBlock.buffer);
      sv.setUint32(saltBytes.length, b, false);
      let u = hmacSha256BytesSync(pwBytes, saltBlock);
      const t = new Uint8Array(u);
      for (let i = 1; i < iterations; i++) {
        u = hmacSha256BytesSync(pwBytes, u);
        for (let j = 0; j < hLen; j++) t[j] ^= u[j];
      }
      out.set(t, (b - 1) * hLen);
    }
    return out.slice(0, dkLen);
  }

  /* ── 1. Hashing, HMAC, PBKDF2 & Avalanche ───────────────────────────────── */
  async function shaHex(text, algo = "SHA-256") {
    const data = enc.encode(text);
    if (hasSubtle()) {
      try {
        const digest = await globalThis.crypto.subtle.digest(algo, data);
        return { hex: bytesToHex(new Uint8Array(digest)), engine: "WebCrypto", algo };
      } catch (_) {
        // Fallback below for SHA-256
      }
    }
    if (algo !== "SHA-256") {
      return {
        hex: bytesToHex(sha256BytesSync(data)),
        engine: "PureJS Fallback (SHA-256)",
        algo: "SHA-256",
        note: `${algo} requires WebCrypto; fell back to pure-JS SHA-256.`
      };
    }
    return { hex: bytesToHex(sha256BytesSync(data)), engine: "PureJS Fallback", algo: "SHA-256" };
  }

  function avalancheDiff(hexA, hexB) {
    const bitsA = hexToBits(hexA);
    const bitsB = hexToBits(hexB);
    const len = Math.min(bitsA.length, bitsB.length);
    let flipped = 0;
    const flags = [];
    for (let i = 0; i < len; i++) {
      const diff = bitsA[i] !== bitsB[i];
      if (diff) flipped++;
      flags.push(diff ? 1 : 0);
    }
    return { total: len, flipped, pct: len ? (flipped / len) * 100 : 0, bitsA, bitsB, flags };
  }

  async function hmacSha256Bytes(keyText, msgText) {
    const kb = enc.encode(keyText);
    const mb = enc.encode(msgText);
    if (hasSubtle() && typeof globalThis.crypto.subtle.importKey === "function") {
      try {
        const key = await globalThis.crypto.subtle.importKey(
          "raw", kb.length ? kb : new Uint8Array([0]), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
        );
        const sig = await globalThis.crypto.subtle.sign("HMAC", key, mb);
        return { bytes: new Uint8Array(sig), engine: "WebCrypto" };
      } catch (_) {
        // Fall through to pure JS
      }
    }
    return { bytes: hmacSha256BytesSync(kb, mb), engine: "PureJS Fallback" };
  }

  async function hmacSha256Hex(keyText, msgText) {
    const res = await hmacSha256Bytes(keyText, msgText);
    return { hex: bytesToHex(res.bytes), b64url: b64urlEncodeBytes(res.bytes), engine: res.engine };
  }

  async function pbkdf2Derive(password, saltHex, iterations, dkBytes = 32) {
    const pw = enc.encode(password);
    const salt = hexToBytes(saltHex);
    const t0 = performance.now();
    if (hasSubtle() && typeof globalThis.crypto.subtle.deriveBits === "function") {
      try {
        const baseKey = await globalThis.crypto.subtle.importKey("raw", pw, "PBKDF2", false, ["deriveBits"]);
        const bits = await globalThis.crypto.subtle.deriveBits(
          { name: "PBKDF2", hash: "SHA-256", salt, iterations },
          baseKey,
          dkBytes * 8
        );
        const elapsedMs = performance.now() - t0;
        return { hex: bytesToHex(new Uint8Array(bits)), elapsedMs, engine: "WebCrypto" };
      } catch (_) {
        // Fall through
      }
    }
    const capped = Math.min(iterations, 20000);
    const derived = pbkdf2Sha256Sync(pw, salt, capped, dkBytes);
    const elapsedMs = performance.now() - t0;
    return {
      hex: bytesToHex(derived),
      elapsedMs,
      engine: "PureJS Fallback",
      note: capped < iterations ? `Capped at ${capped.toLocaleString()} iterations in pure-JS fallback mode.` : ""
    };
  }

  /* ── 2. Classical Ciphers, Encoding & AES-256-GCM ───────────────────────── */
  const ENG_FREQ = [
    8.17, 1.49, 2.78, 4.25, 12.70, 2.23, 2.02, 6.09, 6.97, 0.15, 0.77, 4.03, 2.41,
    6.75, 7.51, 1.93, 0.10, 5.99, 6.33, 9.06, 2.76, 0.98, 2.36, 0.15, 1.97, 0.07
  ];

  function caesarShift(text, shift) {
    const s = ((shift % 26) + 26) % 26;
    return String(text || "").replace(/[a-zA-Z]/g, (ch) => {
      const base = ch <= "Z" ? 65 : 97;
      return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
    });
  }

  function rot13(text) {
    return caesarShift(text, 13);
  }

  function chiSquaredEnglish(text) {
    const counts = new Array(26).fill(0);
    let total = 0;
    for (const ch of text.toUpperCase()) {
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        counts[code - 65]++;
        total++;
      }
    }
    if (total === 0) return Infinity;
    let chi = 0;
    for (let i = 0; i < 26; i++) {
      const expected = (ENG_FREQ[i] / 100) * total;
      chi += ((counts[i] - expected) ** 2) / expected;
    }
    return chi;
  }

  function caesarCrack(ciphertext) {
    const results = [];
    for (let k = 0; k < 26; k++) {
      const plain = caesarShift(ciphertext, -k);
      results.push({ shift: k, text: plain, chi: chiSquaredEnglish(plain) });
    }
    results.sort((a, b) => a.chi - b.chi);
    return results;
  }

  function vigenere(text, key, decrypt = false) {
    const cleanKey = String(key || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (!cleanKey) return String(text || "");
    let ki = 0;
    return String(text || "").replace(/[a-zA-Z]/g, (ch) => {
      const base = ch <= "Z" ? 65 : 97;
      const shift = cleanKey.charCodeAt(ki % cleanKey.length) - 65;
      ki++;
      const delta = decrypt ? 26 - shift : shift;
      return String.fromCharCode(((ch.charCodeAt(0) - base + delta) % 26) + base);
    });
  }

  function xorCipher(text, key) {
    const kb = enc.encode(key || "K");
    const tb = enc.encode(text || "");
    const out = new Uint8Array(tb.length);
    for (let i = 0; i < tb.length; i++) out[i] = tb[i] ^ kb[i % kb.length];
    const hex = bytesToHex(out);
    const bin = Array.from(out.slice(0, 12)).map((b) => b.toString(2).padStart(8, "0")).join(" ");
    const ascii = Array.from(out).map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : ".")).join("");
    return { bytes: out, hex, bin: out.length > 12 ? bin + " ..." : bin, ascii };
  }

  function encodeAll(text) {
    const bytes = enc.encode(text || "");
    const b64 = bytesToBase64(bytes);
    const b64url = b64urlEncodeBytes(bytes);
    const hex = bytesToHex(bytes);
    const url = encodeURIComponent(text || "");
    return { b64, b64url, hex, url, byteLen: bytes.length };
  }

  async function generateAesKeyHex() {
    return randomBytesHex(32); // 256-bit key
  }

  async function aesGcmEncrypt(plaintext, keyHex) {
    if (!hasSubtle()) {
      throw new Error("WebCrypto AES-256-GCM is unavailable in this browser context.");
    }
    const kb = hexToBytes(keyHex);
    if (kb.length !== 32) throw new Error("AES-256 key must be exactly 64 hex chars (32 bytes / 256 bits).");
    const iv = randomBytes(12); // Recommended 96-bit nonce
    const key = await globalThis.crypto.subtle.importKey("raw", kb, { name: "AES-GCM" }, false, ["encrypt"]);
    const ctBuf = await globalThis.crypto.subtle.encrypt(
      { name: "AES-GCM", iv, tagLength: 128 },
      key,
      enc.encode(plaintext)
    );
    const full = new Uint8Array(ctBuf);
    const cipherOnly = full.slice(0, full.length - 16);
    const tag = full.slice(full.length - 16);
    const combined = new Uint8Array(iv.length + full.length);
    combined.set(iv, 0);
    combined.set(full, iv.length);
    return {
      ivHex: bytesToHex(iv),
      cipherHex: bytesToHex(cipherOnly),
      tagHex: bytesToHex(tag),
      fullHex: bytesToHex(full),
      packetB64: bytesToBase64(combined)
    };
  }

  async function aesGcmDecrypt(keyHex, ivHex, fullHex) {
    if (!hasSubtle()) {
      throw new Error("WebCrypto AES-256-GCM is unavailable in this browser context.");
    }
    const kb = hexToBytes(keyHex);
    const iv = hexToBytes(ivHex);
    const full = hexToBytes(fullHex);
    if (kb.length !== 32) throw new Error("AES-256 key must be 32 bytes (64 hex chars).");
    if (iv.length !== 12) throw new Error("GCM IV must be 12 bytes (24 hex chars).");
    const key = await globalThis.crypto.subtle.importKey("raw", kb, { name: "AES-GCM" }, false, ["decrypt"]);
    const ptBuf = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, full);
    return dec.decode(ptBuf);
  }

  /* ── 3 & 4. BigInt Number Theory, DH, RSA & Primality ───────────────────── */
  function mod(n, m) {
    const r = n % m;
    return r >= 0n ? r : r + m;
  }

  function modPow(base, exp, modulus) {
    if (modulus <= 0n) throw new Error("Modulus must be positive.");
    if (exp < 0n) throw new Error("Exponent must be non-negative.");
    if (modulus === 1n) return 0n;
    let res = 1n;
    let b = mod(base, modulus);
    let e = exp;
    while (e > 0n) {
      if (e & 1n) res = (res * b) % modulus;
      e >>= 1n;
      b = (b * b) % modulus;
    }
    return res;
  }

  function modPowTrace(base, exp, modulus) {
    if (modulus <= 0n) throw new Error("Modulus must be positive.");
    if (exp < 0n) throw new Error("Exponent must be non-negative.");
    const steps = [];
    let res = 1n;
    let b = mod(base, modulus);
    let e = exp;
    let bitIdx = 0;
    while (e > 0n) {
      const bit = e & 1n;
      const before = res;
      if (bit === 1n) res = (res * b) % modulus;
      steps.push({
        step: bitIdx,
        bit: bit.toString(),
        baseSq: b.toString(),
        before: before.toString(),
        action: bit === 1n ? `res = (${before} * ${b}) mod ${modulus} = ${res}` : `bit=0 (skip multiply)`,
        after: res.toString()
      });
      b = (b * b) % modulus;
      e >>= 1n;
      bitIdx++;
    }
    if (steps.length === 0) {
      steps.push({ step: 0, bit: "0", baseSq: mod(base, modulus).toString(), before: "1", action: "exp=0 → 1", after: "1" });
    }
    return { result: modPow(base, exp, modulus), steps };
  }

  function gcd(a, b) {
    let x = a < 0n ? -a : a;
    let y = b < 0n ? -b : b;
    while (y !== 0n) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function extendedGcd(a, b) {
    let oldR = a, r = b;
    let oldS = 1n, s = 0n;
    let oldT = 0n, t = 1n;
    const steps = [];
    let iter = 0;
    while (r !== 0n) {
      const q = oldR / r;
      const nextR = oldR - q * r;
      const nextS = oldS - q * s;
      const nextT = oldT - q * t;
      steps.push({
        step: iter++,
        q: q.toString(),
        oldR: oldR.toString(),
        r: r.toString(),
        rem: nextR.toString(),
        s: nextS.toString(),
        t: nextT.toString()
      });
      oldR = r; r = nextR;
      oldS = s; s = nextS;
      oldT = t; t = nextT;
    }
    const normG = oldR < 0n ? -oldR : oldR;
    const normX = oldR < 0n ? -oldS : oldS;
    const normY = oldR < 0n ? -oldT : oldT;
    return { g: normG, x: normX, y: normY, steps };
  }

  function modInverse(a, m) {
    const res = extendedGcd(mod(a, m), m);
    if (res.g !== 1n) return null;
    return mod(res.x, m);
  }

  function isPrimeMillerRabin(n) {
    if (n < 2n) return { prime: false, witnesses: [], note: "Integers < 2 are not prime." };
    const smallPrimes = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
    for (const p of smallPrimes) {
      if (n === p) return { prime: true, witnesses: [], note: `Exact small prime (${p}).` };
      if (n % p === 0n) return { prime: false, witnesses: [p.toString()], factor: p.toString(), note: `Divisible by ${p}.` };
    }
    let d = n - 1n;
    let r = 0;
    while ((d & 1n) === 0n) {
      d >>= 1n;
      r++;
    }
    const tested = [];
    for (const a of smallPrimes) {
      if (a >= n - 1n) break;
      let x = modPow(a, d, n);
      if (x === 1n || x === n - 1n) {
        tested.push({ a: a.toString(), result: "probably prime (pass)" });
        continue;
      }
      let composite = true;
      for (let i = 0; i < r - 1; i++) {
        x = modPow(x, 2n, n);
        if (x === n - 1n) {
          composite = false;
          break;
        }
      }
      if (composite) {
        tested.push({ a: a.toString(), result: "WITNESS (composite!)" });
        return { prime: false, witnesses: tested, note: `Witness a = ${a} proves ${n} is composite.` };
      }
      tested.push({ a: a.toString(), result: "pass (hit n-1)" });
    }
    return {
      prime: true,
      witnesses: tested,
      note: n < 3317044064679887385961981n
        ? "Deterministic prime (all witnesses for < 3.3×10²⁴ passed)."
        : "Probable prime (passed all 12 Miller-Rabin rounds; error < 4⁻¹²)."
    };
  }

  function smallFactor(n) {
    if (n <= 1n || n > 1000000000000n) return null;
    if (n % 2n === 0n) return 2n;
    let d = 3n;
    while (d * d <= n && d <= 1000000n) {
      if (n % d === 0n) return d;
      d += 2n;
    }
    return null;
  }

  function dhCompute(p, g, a, b, evePriv = 0n, mitm = false) {
    const A = modPow(g, a, p);
    const B = modPow(g, b, p);
    if (!mitm) {
      const sAlice = modPow(B, a, p);
      const sBob = modPow(A, b, p);
      return {
        mitm: false,
        p, g, a, b, A, B,
        sAlice, sBob,
        match: sAlice === sBob
      };
    }
    const E = modPow(g, evePriv, p);
    const sAliceEve = modPow(E, a, p);
    const sEveAlice = modPow(A, evePriv, p);
    const sBobEve = modPow(E, b, p);
    const sEveBob = modPow(B, evePriv, p);
    return {
      mitm: true,
      p, g, a, b, evePriv, A, B, E,
      sAliceEve, sEveAlice, sBobEve, sEveBob
    };
  }

  function rsaKeygen(p, q, requestedE = 65537n) {
    if (!isPrimeMillerRabin(p).prime) throw new Error(`p = ${p} is not prime.`);
    if (!isPrimeMillerRabin(q).prime) throw new Error(`q = ${q} is not prime.`);
    if (p === q) throw new Error("p and q must be distinct primes.");
    const n = p * q;
    const phi = (p - 1n) * (q - 1n);
    let e = requestedE;
    if (e <= 1n || e >= phi || gcd(e, phi) !== 1n) {
      for (const cand of [65537n, 257n, 17n, 5n, 3n, 7n, 11n, 13n, 19n, 23n]) {
        if (cand < phi && gcd(cand, phi) === 1n) {
          e = cand;
          break;
        }
      }
      if (gcd(e, phi) !== 1n) {
        e = 3n;
        while (e < phi && gcd(e, phi) !== 1n) e += 2n;
      }
    }
    const d = modInverse(e, phi);
    if (d === null) throw new Error("Could not compute modular inverse d.");
    return { p, q, n, phi, e, d, check: (e * d) % phi };
  }

  /* ── 4. Password Entropy Calculator ─────────────────────────────────────── */
  function formatDuration(seconds) {
    if (!isFinite(seconds) || seconds > 1e30) return "> 10²² years (heat death)";
    if (seconds < 0.001) return "< 1 millisecond";
    if (seconds < 1) return `${(seconds * 1000).toFixed(0)} ms`;
    if (seconds < 60) return `${seconds.toFixed(1)} sec`;
    const mins = seconds / 60;
    if (mins < 60) return `${mins.toFixed(1)} min`;
    const hrs = mins / 60;
    if (hrs < 24) return `${hrs.toFixed(1)} hrs`;
    const days = hrs / 24;
    if (days < 365.25) return `${days.toFixed(1)} days`;
    const yrs = days / 365.25;
    if (yrs < 1e3) return `${yrs.toFixed(1)} years`;
    if (yrs < 1e6) return `${(yrs / 1e3).toFixed(1)}k years`;
    if (yrs < 1e9) return `${(yrs / 1e6).toFixed(1)}M years`;
    if (yrs < 1e12) return `${(yrs / 1e9).toFixed(1)}B years`;
    return `${yrs.toExponential(1)} years`;
  }

  function analyzePassword(pw) {
    const s = String(pw || "");
    const hasLower = /[a-z]/.test(s);
    const hasUpper = /[A-Z]/.test(s);
    const hasDigit = /[0-9]/.test(s);
    const hasSym = /[^a-zA-Z0-9\s]/.test(s);
    const hasSpace = /\s/.test(s);
    const pool = (hasLower ? 26 : 0) + (hasUpper ? 26 : 0) + (hasDigit ? 10 : 0) + (hasSym ? 32 : 0) + (hasSpace ? 1 : 0);
    const poolBits = s.length && pool ? s.length * Math.log2(pool) : 0;

    // Shannon entropy
    const freq = {};
    for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
    let shannonPerChar = 0;
    for (const ch in freq) {
      const p = freq[ch] / s.length;
      shannonPerChar -= p * Math.log2(p);
    }
    const shannonBits = shannonPerChar * s.length;

    const warnings = [];
    let penalty = 0;
    const lower = s.toLowerCase();
    const common = ["password", "123456", "qwerty", "admin", "letmein", "welcome", "iloveyou", "monkey"];
    if (common.some((w) => lower.includes(w))) {
      warnings.push("Contains a top-100 dictionary word/pattern — severely reduces real entropy.");
      penalty += 28;
    }
    if (/(.)\1{2,}/.test(s)) {
      warnings.push("Repeated consecutive characters detected (e.g., aaa, 111).");
      penalty += 10;
    }
    if (/(0123|1234|2345|3456|4567|abcd|bcde|qwer|asdf)/i.test(s)) {
      warnings.push("Sequential keyboard/alphabet run detected.");
      penalty += 12;
    }
    if (s.length > 0 && s.length < 12) {
      warnings.push("Length < 12 chars (NIST SP 800-63B & OWASP recommend ≥ 12–16 chars).");
    }

    const effectiveBits = Math.max(0, poolBits - penalty);
    // Average crack time is half the search space (2^(bits - 1) / rate)
    const guessesAvg = effectiveBits > 0 ? Math.pow(2, Math.max(0, effectiveBits - 1)) : 0;
    const profiles = [
      { name: "Online Rate-Limited API", rate: 10, desc: "10 guesses/sec (lockout/MFA)" },
      { name: "Offline Argon2id (64 MiB)", rate: 1000, desc: "1,000 guesses/sec (GPU cluster)" },
      { name: "Offline bcrypt (cost 12)", rate: 10000, desc: "10k guesses/sec (8× RTX 4090)" },
      { name: "Offline Fast SHA-256", rate: 1e11, desc: "100B guesses/sec (GPU rig)" },
      { name: "Offline MD5 / NTLM", rate: 1e12, desc: "1T guesses/sec (GPU cluster)" }
    ].map((p) => ({ ...p, time: formatDuration(guessesAvg / p.rate) }));

    let rating = "Critical", cls = "err";
    if (effectiveBits >= 80) { rating = "Very Strong"; cls = "ok"; }
    else if (effectiveBits >= 60) { rating = "Strong"; cls = "ok"; }
    else if (effectiveBits >= 45) { rating = "Moderate"; cls = "warn"; }
    else if (effectiveBits >= 28) { rating = "Weak"; cls = "err"; }

    return {
      length: s.length,
      pool,
      classes: { hasLower, hasUpper, hasDigit, hasSym, hasSpace },
      poolBits,
      shannonBits,
      penalty,
      effectiveBits,
      rating,
      cls,
      warnings,
      profiles
    };
  }

  /* ── 5. JWT Decode / Sign / Verify / Claim Analysis ─────────────────────── */
  function decodeJwt(token) {
    const parts = String(token || "").trim().split(".");
    if (parts.length < 2 || parts.length > 3) {
      throw new Error("Invalid JWT format: expected 3 dot-separated Base64URL parts (header.payload.signature).");
    }
    let header, payload;
    try { header = JSON.parse(b64urlDecodeText(parts[0])); }
    catch (_) { throw new Error("Invalid Base64URL JSON in JWT header."); }
    try { payload = JSON.parse(b64urlDecodeText(parts[1])); }
    catch (_) { throw new Error("Invalid Base64URL JSON in JWT payload."); }
    return {
      headerB64: parts[0],
      payloadB64: parts[1],
      sigB64: parts[2] || "",
      header,
      payload
    };
  }

  async function signJwtHS256(headerObj, payloadObj, secret) {
    const header = { ...headerObj, alg: "HS256", typ: headerObj.typ || "JWT" };
    const hB64 = b64urlEncodeText(JSON.stringify(header));
    const pB64 = b64urlEncodeText(JSON.stringify(payloadObj));
    const signingInput = `${hB64}.${pB64}`;
    const res = await hmacSha256Hex(secret, signingInput);
    return { token: `${signingInput}.${res.b64url}`, signature: res.b64url, engine: res.engine };
  }

  async function verifyJwtHS256(token, secret) {
    const decoded = decodeJwt(token);
    if (!decoded.header || decoded.header.alg !== "HS256") {
      return { valid: false, reason: `Algorithm is "${decoded.header?.alg || "missing"}", not HS256.`, decoded };
    }
    const signingInput = `${decoded.headerB64}.${decoded.payloadB64}`;
    const expected = await hmacSha256Hex(secret, signingInput);
    const valid = constantTimeEqual(expected.b64url, decoded.sigB64);
    return {
      valid,
      expectedSig: expected.b64url,
      actualSig: decoded.sigB64,
      engine: expected.engine,
      reason: valid ? "HS256 HMAC signature matches!" : "Signature mismatch — token was tampered or secret is wrong.",
      decoded
    };
  }

  function analyzeJwtClaims(header, payload, secret = "") {
    const findings = [];
    const now = Math.floor(Date.now() / 1000);
    const alg = header?.alg;

    if (!alg || String(alg).toLowerCase() === "none") {
      findings.push({ sev: "err", msg: "CRITICAL: alg='none' allows unsigned forged tokens! Always enforce an explicit algorithm allowlist." });
    } else if (alg === "HS256") {
      findings.push({ sev: "ok", msg: "Symmetric HMAC-SHA256 (HS256). Keep secret ≥ 256 bits of CSPRNG entropy." });
      if (secret && secret.length < 16) {
        findings.push({ sev: "warn", msg: `Weak HS256 secret (${secret.length} chars). Vulnerable to offline dictionary brute-force (e.g., hashcat).` });
      }
    } else if (/^(RS|PS|ES|Ed)/.test(alg)) {
      findings.push({ sev: "ok", msg: `Asymmetric algorithm (${alg}). Ideal for microservices: only issuer holds private key.` });
    }

    if (payload && typeof payload === "object") {
      if (typeof payload.exp === "number") {
        const dt = new Date(payload.exp * 1000).toISOString();
        if (payload.exp < now) {
          findings.push({ sev: "err", msg: `EXPIRED: exp (${dt}) is in the past.` });
        } else {
          const ttlMin = Math.round((payload.exp - now) / 60);
          if (ttlMin > 1440) {
            findings.push({ sev: "warn", msg: `Long-lived token: expires ${dt} (${Math.round(ttlMin / 60)} hrs). Prefer short access TTL (5–15 min).` });
          } else {
            findings.push({ sev: "ok", msg: `exp valid: ${dt} (~${ttlMin} min remaining).` });
          }
        }
      } else {
        findings.push({ sev: "warn", msg: "Missing 'exp' claim — token never expires unless revoked server-side." });
      }
      if (typeof payload.nbf === "number" && payload.nbf > now) {
        findings.push({ sev: "err", msg: `NOT YET VALID: nbf (${new Date(payload.nbf * 1000).toISOString()}) is in the future.` });
      }
      if (typeof payload.iat === "number") {
        if (payload.iat > now + 60) findings.push({ sev: "warn", msg: "iat is in the future (check clock skew)." });
        else findings.push({ sev: "ok", msg: `Issued at (iat): ${new Date(payload.iat * 1000).toISOString()}` });
      }
      if (!payload.iss) findings.push({ sev: "warn", msg: "Missing 'iss' (issuer) claim — verify token origin." });
      if (!payload.aud) findings.push({ sev: "warn", msg: "Missing 'aud' (audience) claim — risk of cross-service token replay." });
      if (!payload.sub) findings.push({ sev: "warn", msg: "Missing 'sub' (subject) identifier." });
      if (/password|secret|ssn|credit/i.test(JSON.stringify(payload))) {
        findings.push({ sev: "err", msg: "Sensitive data detected in JWT payload! JWTs are Base64URL-encoded, NOT encrypted (use JWE if confidential)." });
      }
    }
    return findings;
  }

  /* ── 6. PKI, X.509 & TLS 1.3 ────────────────────────────────────────────── */
  function evalCertChain(mode) {
    const base = {
      root: { cn: "ISRG Root X1 (Trusted Store)", issuer: "Self-signed Root CA", valid: true, status: "ok", expiry: "2035-06-04", sig: "RSA-4096 / SHA-256", note: "Pre-installed in OS/Browser trust store." },
      inter: { cn: "Let's Encrypt R11", issuer: "ISRG Root X1", valid: true, status: "ok", expiry: "2027-03-12", sig: "RSA-2048 / SHA-256", note: "Cross-signed intermediate CA; limits Root key exposure." },
      leaf: { cn: "api.example.com", san: "api.example.com, *.api.example.com", issuer: "Let's Encrypt R11", valid: true, status: "ok", expiry: "2027-02-15", sig: "ECDSA P-256 / SHA-256", note: "Bound to requested hostname; OCSP stapled Good." }
    };
    let verdict = { ok: true, title: "TLS TRUSTED — Chain Valid", reason: "Signature chain verified to trusted Root CA, dates valid, SAN matches api.example.com, not revoked." };

    if (mode === "expired") {
      base.leaf.valid = false; base.leaf.status = "err"; base.leaf.expiry = "2024-01-10 (EXPIRED)";
      base.leaf.note = "notAfter timestamp is in the past. Browser aborts handshake (ERR_CERT_DATE_INVALID).";
      verdict = { ok: false, title: "VALIDATION FAILED — Expired Leaf Certificate", reason: "Current date is after leaf certificate's notAfter field. Automate renewals with ACME/Certbot." };
    } else if (mode === "revoked") {
      base.leaf.valid = false; base.leaf.status = "err"; base.leaf.note = "Serial #04:A1:FF listed in CRL / OCSP status: REVOKED (keyCompromise).";
      verdict = { ok: false, title: "VALIDATION FAILED — Certificate Revoked", reason: "Private key was compromised; CA published revocation via OCSP Stapling / CRLite." };
    } else if (mode === "mismatch") {
      base.leaf.valid = false; base.leaf.status = "err"; base.leaf.san = "other-site.org";
      base.leaf.note = "Requested host 'api.example.com' does not match any SAN entry.";
      verdict = { ok: false, title: "VALIDATION FAILED — Hostname Mismatch", reason: "SSL_ERROR_BAD_CERT_DOMAIN: Certificate is valid, but NOT for api.example.com (possible MITM)." };
    } else if (mode === "untrusted") {
      base.root.valid = false; base.root.status = "err"; base.root.cn = "Unknown Corp Root CA";
      base.root.note = "NOT present in system/browser trust store.";
      verdict = { ok: false, title: "VALIDATION FAILED — Untrusted Root CA", reason: "Chain ends at a root certificate the client does not trust (common with corporate TLS proxies)." };
    } else if (mode === "selfsigned") {
      base.root.valid = false; base.root.status = "warn"; base.root.cn = "(None — omitted)";
      base.inter.valid = false; base.inter.status = "warn"; base.inter.cn = "(None — omitted)";
      base.leaf.valid = false; base.leaf.status = "err"; base.leaf.issuer = "api.example.com (Self-signed)";
      base.leaf.note = "Certificate signed by its own private key; zero third-party identity proof.";
      verdict = { ok: false, title: "VALIDATION FAILED — Self-Signed Certificate", reason: "Anyone can generate a self-signed cert claiming to be api.example.com. Acceptable only in local dev." };
    }
    return { chain: base, verdict, mode };
  }

  const TLS13_STEPS = [
    { id: 1, dir: "c2s", title: "ClientHello + key_share (x25519)", enc: false, detail: "Client sends TLS 1.3 version, supported cipher suites (TLS_AES_128_GCM_SHA256, TLS_CHACHA20_POLY1305_SHA256), random nonce, SNI, AND its ephemeral ECDHE public key share in the very first packet." },
    { id: 2, dir: "s2c", title: "ServerHello + key_share (x25519)", enc: false, detail: "Server picks cipher suite and replies with its own ephemeral x25519 key share. Both sides now derive the shared handshake secret via ECDHE — achieving Perfect Forward Secrecy (PFS)!" },
    { id: 3, dir: "s2c", title: "{EncryptedExtensions, Certificate, CertificateVerify, Finished}", enc: true, detail: "Already ENCRYPTED under handshake traffic keys! Server sends its X.509 cert chain, signs the handshake transcript (proving it owns the private key), and sends an HMAC Finished MAC." },
    { id: 4, dir: "c2s", title: "{Finished} + First HTTP Request", enc: true, detail: "Client verifies cert chain & signature, sends its encrypted Finished MAC, and immediately sends encrypted HTTP application data — total latency is just 1-RTT!" },
    { id: 5, dir: "both", title: "{Application Data} (AEAD: AES-GCM / ChaCha20-Poly1305)", enc: true, detail: "Bidirectional encrypted stream with strict sequence numbers preventing replay/reordering. KeyUpdate messages can rotate traffic keys dynamically." }
  ];

  /* ── 7. OWASP Top 10 (2021) & AppSec Sandboxes ──────────────────────────── */
  const OWASP_TOP10 = [
    {
      id: "A01:2021", name: "Broken Access Control", sev: "Critical", cwe: "CWE-200 / CWE-639 / CWE-862",
      risk: "Users act outside intended permissions (IDOR, privilege escalation, CORS misconfig, bypassing checks via URL tampering).",
      defense: "Deny by default, enforce server-side RBAC/ABAC on every endpoint, verify resource ownership, disable directory listing.",
      vuln: `// VULNERABLE: IDOR — trusts URL param blindly\napp.get('/api/invoices/:id', (req, res) => {\n  const inv = db.query('SELECT * FROM invoices WHERE id = ' + req.params.id);\n  res.json(inv);\n});`,
      safe: `// SECURE: parameterized + ownership check\napp.get('/api/invoices/:id', requireAuth, async (req, res) => {\n  const inv = await db.query(\n    'SELECT * FROM invoices WHERE id = $1 AND user_id = $2',\n    [req.params.id, req.user.id]\n  );\n  if (!inv) return res.sendStatus(404);\n  res.json(inv);\n});`
    },
    {
      id: "A02:2021", name: "Cryptographic Failures", sev: "Critical", cwe: "CWE-259 / CWE-327 / CWE-331",
      risk: "Exposing sensitive data via plaintext HTTP, MD5/SHA-1 password hashing, hardcoded keys, ECB mode, or weak PRNG.",
      defense: "Enforce TLS 1.3 + HSTS, use AES-256-GCM/ChaCha20-Poly1305, hash passwords with Argon2id/bcrypt, store keys in KMS/Vault.",
      vuln: `// VULNERABLE: unsalted MD5 for passwords\nconst hash = crypto.createHash('md5').update(password).digest('hex');`,
      safe: `// SECURE: Argon2id with random per-user salt\nconst hash = await argon2.hash(password, {\n  type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1\n});`
    },
    {
      id: "A03:2021", name: "Injection (SQLi, Command, XSS)", sev: "Critical", cwe: "CWE-79 / CWE-89 / CWE-78",
      risk: "Untrusted input is interpreted as code/commands (SQLi dumping databases, OS command injection, stored/reflected XSS).",
      defense: "Use parameterized queries/ORMs, avoid shell interpolation (`execFile` array args), context-aware output escaping + CSP.",
      vuln: `// VULNERABLE: string concatenation SQLi\nconst sql = "SELECT * FROM users WHERE name = '" + req.body.user + "'";\nawait db.raw(sql);`,
      safe: `// SECURE: prepared statement binds data separately\nconst rows = await db.execute(\n  'SELECT id, name, role FROM users WHERE name = ?',\n  [req.body.user]\n);`
    },
    {
      id: "A04:2021", name: "Insecure Design", sev: "High", cwe: "CWE-209 / CWE-256 / CWE-501",
      risk: "Missing architectural controls (no rate limiting on password reset, predictable security questions, missing threat modeling).",
      defense: "Threat-model early (STRIDE), add abuse-case tests, enforce rate limits, fail securely, apply defense-in-depth.",
      vuln: `// VULNERABLE: unlimited OTP retries (4-digit = 10,000 guesses)\napp.post('/verify-otp', (req, res) => checkOtp(req.body.code));`,
      safe: `// SECURE: rate limit + short expiry + attempt cap\napp.post('/verify-otp', rateLimit({ max: 5, windowMs: 15 * 60e3 }), verifyWithLockout);`
    },
    {
      id: "A05:2021", name: "Security Misconfiguration", sev: "High", cwe: "CWE-16 / CWE-611",
      risk: "Default admin creds, stack traces in prod, overly permissive S3 buckets, missing security headers, open debug ports.",
      defense: "Minimal hardened images, automated IaC scanning, disable verbose errors, enforce CSP/HSTS/X-Content-Type-Options.",
      vuln: `// VULNERABLE: wildcard CORS with credentials + stack traces\napp.use(cors({ origin: true, credentials: true }));\napp.use((err, req, res, next) => res.status(500).send(err.stack));`,
      safe: `// SECURE: strict allowlist + generic error response\napp.use(cors({ origin: ['https://app.example.com'], credentials: true }));\napp.use((err, req, res, next) => { log(err); res.status(500).json({ error: 'Internal error' }); });`
    },
    {
      id: "A06:2021", name: "Vulnerable & Outdated Components", sev: "High", cwe: "CWE-1104",
      risk: "Unpatched CVEs in npm/pip/Maven dependencies, abandoned libraries, unverified container base images.",
      defense: "Generate SBOMs, run SCA audits (`npm audit`, Dependabot, Trivy), pin lockfiles, remove unused packages.",
      vuln: `// VULNERABLE: unpinned wildcard dependency\n"dependencies": { "lodash": "*", "jsonwebtoken": "8.0.0" }`,
      safe: `// SECURE: pinned lockfile + CI SCA audit\nnpm ci && npm audit --audit-level=high\n# Automated Dependabot / Renovate PRs`
    },
    {
      id: "A07:2021", name: "Identification & Auth Failures", sev: "High", cwe: "CWE-287 / CWE-384 / CWE-798",
      risk: "Credential stuffing, weak passwords, session fixation, missing MFA, insecure JWT handling.",
      defense: "Support WebAuthn/Passkeys & MFA, check passwords against breached lists (HIBP k-anonymity), rotate session IDs on login.",
      vuln: `// VULNERABLE: trusts client-supplied JWT without verifying alg/sig\nconst user = jwt.decode(req.headers.authorization.split(' ')[1]);`,
      safe: `// SECURE: verify signature + pinned algorithm + issuer/audience\nconst user = jwt.verify(token, publicKey, {\n  algorithms: ['RS256'], issuer: 'https://auth.example.com', audience: 'api'\n});`
    },
    {
      id: "A08:2021", name: "Software & Data Integrity Failures", sev: "High", cwe: "CWE-494 / CWE-502 / CWE-829",
      risk: "Insecure deserialization, unsigned CI/CD artifacts, CDN scripts loaded without Subresource Integrity (SRI).",
      defense: "Verify artifact signatures (Sigstore/Cosign), use SRI hashes on external scripts, avoid `pickle`/`eval` on untrusted data.",
      vuln: `<!-- VULNERABLE: external script without SRI -->\n<script src="https://cdn.example.com/lib.js"></script>`,
      safe: `<!-- SECURE: pinned version + SHA-384 integrity check -->\n<script src="https://cdn.example.com/lib-2.1.0.min.js"\n  integrity="sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/ux..." crossorigin="anonymous"></script>`
    },
    {
      id: "A09:2021", name: "Security Logging & Monitoring Failures", sev: "Medium", cwe: "CWE-778 / CWE-223 / CWE-532",
      risk: "Attacks go undetected for months; missing audit trails for logins/privilege changes, OR logging secrets/tokens.",
      defense: "Emit structured JSON logs (no PII/secrets), alert on anomalous bursts, forward immutably to SIEM, practice IR drills.",
      vuln: `// VULNERABLE: logs plaintext password & bearer token\nlogger.info('Login attempt', req.body, req.headers.authorization);`,
      safe: `// SECURE: structured audit event without secrets\nlogger.info({ event: 'auth.login_failed', userHash, ip: req.ip, reqId });`
    },
    {
      id: "A10:2021", name: "Server-Side Request Forgery (SSRF)", sev: "High", cwe: "CWE-918",
      risk: "Attacker tricks server into fetching internal URLs like AWS metadata `http://169.254.169.254/latest/meta-data/`.",
      defense: "Strict domain allowlist, block RFC1918/link-local/loopback IPs post-DNS-resolution, enforce IMDSv2 hop-limit.",
      vuln: `// VULNERABLE: fetches arbitrary user-supplied URL\nconst resp = await fetch(req.query.webhookUrl);`,
      safe: `// SECURE: allowlist HTTPS hosts + block private CIDRs + IMDSv2\nconst u = new URL(req.query.webhookUrl);\nif (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname)) throw Error('Blocked');`
    }
  ];

  function evalSqli(input) {
    const raw = String(input || "");
    const vulnSql = `SELECT id, username, role FROM users WHERE username = '${raw}' AND active = 1;`;
    const safeSql = `SELECT id, username, role FROM users WHERE username = ? AND active = 1;\n-- Bound parameter $1 = ${JSON.stringify(raw)}`;

    const lower = raw.toLowerCase();
    let attack = null;
    let vulnOutcome = "0 rows returned (normal lookup for non-existent user).";
    if (/['"]?\s*or\s+['"]?1['"]?\s*=\s*['"]?1|['"]\s*or\s+true/i.test(raw)) {
      attack = "Tautology Auth Bypass";
      vulnOutcome = "BREACH! Condition evaluates to TRUE for EVERY row → returns ALL users (including admin)!";
    } else if (/--\s*$|#|\/\*|;/.test(raw) && /admin|root|drop|delete|insert/i.test(lower)) {
      if (/drop\s+table|delete\s+from|truncate/i.test(lower)) {
        attack = "Stacked Query / Destructive DDL";
        vulnOutcome = "CRITICAL BREACH! Second statement executes destructive DDL (if driver allows multi-statement queries).";
      } else {
        attack = "Comment Truncation Auth Bypass";
        vulnOutcome = "BREACH! Comment operator strips remaining WHERE/password clause → logs in as admin!";
      }
    } else if (/union\s+(all\s+)?select/i.test(lower)) {
      attack = "UNION-Based Data Exfiltration";
      vulnOutcome = "BREACH! UNION appends rows from another table (e.g., password_hashes, secrets, credit_cards)!";
    } else if (/sleep\s*\(|waitfor\s+delay|pg_sleep/i.test(lower)) {
      attack = "Blind Time-Based SQLi";
      vulnOutcome = "BREACH! Attacker infers database contents 1 bit at a time via response latency.";
    } else if (/^admin$/i.test(raw.trim())) {
      vulnOutcome = "1 row returned: { id: 1, username: 'admin', role: 'admin' } (legitimate exact match).";
    }

    return {
      vulnSql,
      safeSql,
      injected: Boolean(attack),
      attack,
      vulnOutcome,
      safeOutcome: raw.trim().toLowerCase() === "admin"
        ? "1 row returned: exact match for literal username 'admin'."
        : "0 rows returned. Engine searches literally for a username matching the entire string — SQL grammar cannot change!"
    };
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function evalXss(input) {
    const raw = String(input || "");
    const escaped = escapeHtml(raw);
    const triggers = [];
    if (/<\s*script\b/i.test(raw)) triggers.push("<script> tag execution");
    if (/\bon\w+\s*=/i.test(raw)) triggers.push("inline event handler (onerror/onload/onclick/etc.)");
    if (/javascript\s*:/i.test(raw)) triggers.push("javascript: URI scheme");
    if (/<\s*(iframe|object|embed|svg|img)\b/i.test(raw)) triggers.push("active HTML element injection");
    if (/document\.cookie|localstorage|fetch\s*\(/i.test(raw)) triggers.push("possible session/token exfiltration");

    return {
      raw,
      escaped,
      dangerous: triggers.length > 0,
      triggers,
      cspMitigation: "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-<rand>'; object-src 'none';"
    };
  }

  const SEC_HEADERS_DEF = [
    { key: "hsts", header: "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload", weight: 20, desc: "Forces HTTPS and stops SSL-stripping downgrade attacks." },
    { key: "csp", header: "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{rand}'; object-src 'none'; base-uri 'self'", weight: 30, desc: "Primary browser defense-in-depth against XSS and data injection." },
    { key: "nosniff", header: "X-Content-Type-Options: nosniff", weight: 15, desc: "Prevents MIME-type sniffing attacks on uploaded files/scripts." },
    { key: "frame", header: "X-Frame-Options: DENY (or CSP frame-ancestors 'none')", weight: 15, desc: "Stops clickjacking by blocking iframe embedding." },
    { key: "ref", header: "Referrer-Policy: strict-origin-when-cross-origin", weight: 10, desc: "Avoids leaking sensitive URL paths/tokens in Referer header." },
    { key: "perm", header: "Permissions-Policy: camera=(), microphone=(), geolocation=()", weight: 10, desc: "Disables unused browser hardware/sensor APIs." }
  ];

  function gradeSecurityHeaders(enabledKeys) {
    const set = new Set(enabledKeys);
    let score = 0;
    const lines = [];
    for (const h of SEC_HEADERS_DEF) {
      if (set.has(h.key)) {
        score += h.weight;
        lines.push(h.header);
      }
    }
    let grade = "F", cls = "err";
    if (score >= 95) { grade = "A+"; cls = "ok"; }
    else if (score >= 85) { grade = "A"; cls = "ok"; }
    else if (score >= 70) { grade = "B"; cls = "ok"; }
    else if (score >= 50) { grade = "C"; cls = "warn"; }
    else if (score >= 30) { grade = "D"; cls = "warn"; }
    return { score, grade, cls, headerBlock: lines.join("\n") || "# (No security headers enabled!)" };
  }

  /* ── 8. Auth, Password Hashing Comparator, RBAC & Cookies/CORS ──────────── */
  const RBAC_RULES = [
    { role: "guest", allow: { "docs:read": true } },
    { role: "user", allow: { "docs:read": true, "orders:read": "own", "orders:write": "own", "profile:write": "own" } },
    { role: "support", allow: { "docs:read": true, "orders:read": true, "audit:read": true } },
    { role: "admin", allow: { "docs:read": true, "orders:read": true, "orders:write": true, "profile:write": true, "users:delete": true, "audit:read": true, "keys:rotate": true } }
  ];

  function evalRbac(role, resource, action, isOwner) {
    const entry = RBAC_RULES.find((r) => r.role === role);
    const permKey = `${resource}:${action}`;
    if (!entry) return { allow: false, rule: "Default Deny (unknown role)", note: "Fail closed on unrecognized roles." };
    const rule = entry.allow[permKey];
    if (rule === true) {
      return { allow: true, rule: `ALLOW: ${role} holds global '${permKey}'`, note: role === "admin" ? "Audit-log privileged admin actions and require MFA step-up for sensitive ops." : "Matches least-privilege policy." };
    }
    if (rule === "own") {
      if (isOwner) return { allow: true, rule: `ALLOW (ABAC): ${role} holds '${permKey}' AND resource.ownerId === user.id`, note: "Prevents IDOR by verifying object-level ownership server-side." };
      return { allow: false, rule: `DENY (IDOR blocked): ${role} has '${permKey}' only for OWN resources`, note: "Request attempted to access another user's resource!" };
    }
    return { allow: false, rule: `DENY (Default Deny): role '${role}' lacks permission '${permKey}'`, note: "Return HTTP 403 Forbidden (or 404 to prevent existence probing)." };
  }

  const HASH_ALGOS = [
    { name: "MD5", speed: "1T / sec", logSpeed: 100, mem: "0 KB (CPU-only)", verdict: "BROKEN", cls: "err", use: "Never for security. Collisions trivial since 2004." },
    { name: "SHA-1", speed: "400B / sec", logSpeed: 93, mem: "0 KB (CPU-only)", verdict: "DEPRECATED", cls: "err", use: "Legacy only; SHAttered collision proven." },
    { name: "SHA-256 (salted)", speed: "100B / sec", logSpeed: 84, mem: "0 KB (CPU-only)", verdict: "WRONG FOR PASSWORDS", cls: "warn", use: "Great for integrity/HMAC/TLS — WAY too fast for passwords!" },
    { name: "PBKDF2-SHA256 (600k)", speed: "300k / sec", logSpeed: 48, mem: "0 KB (CPU-only)", verdict: "ACCEPTABLE (FIPS)", cls: "warn", use: "OWASP FIPS-compliant fallback; weak against ASIC/GPU parallelism." },
    { name: "bcrypt (cost 12)", speed: "10k / sec", logSpeed: 34, mem: "4 KB", verdict: "GOOD", cls: "ok", use: "Battle-tested; 72-byte password truncation caveat." },
    { name: "scrypt (N=2¹⁷, r=8, p=1)", speed: "2k / sec", logSpeed: 24, mem: "128 MiB", verdict: "STRONG", cls: "ok", use: "Memory-hard; resists GPU/ASIC farms." },
    { name: "Argon2id (m=64MiB, t=3)", speed: "1k / sec", logSpeed: 18, mem: "64 MiB+", verdict: "RECOMMENDED", cls: "ok", use: "PHC winner & OWASP #1 choice: hybrid side-channel + GPU resistance." }
  ];

  function evalCookieCors(cfg) {
    const issues = [];
    let score = 100;
    if (!cfg.httpOnly) { score -= 25; issues.push({ sev: "err", msg: "Missing HttpOnly — XSS scripts can steal session cookies via document.cookie." }); }
    if (!cfg.secure) { score -= 25; issues.push({ sev: "err", msg: "Missing Secure — cookie may leak in plaintext over HTTP." }); }
    if (cfg.sameSite === "None") {
      if (!cfg.secure) { score -= 15; issues.push({ sev: "err", msg: "SameSite=None requires Secure flag (browsers reject it otherwise)." }); }
      issues.push({ sev: "warn", msg: "SameSite=None sends cookie on cross-site requests — you MUST use CSRF tokens." });
      score -= 10;
    } else if (cfg.sameSite === "Lax") {
      issues.push({ sev: "ok", msg: "SameSite=Lax blocks cross-site POST CSRF while keeping normal link navigation working." });
    } else {
      issues.push({ sev: "ok", msg: "SameSite=Strict gives strongest CSRF protection (cookie withheld on all cross-site requests)." });
    }
    if (cfg.corsOrigin === "*" && cfg.corsCreds) {
      score -= 30; issues.push({ sev: "err", msg: "CRITICAL: Access-Control-Allow-Origin: * with Allow-Credentials: true is invalid/dangerous if reflected!" });
    } else if (cfg.corsOrigin === "reflect") {
      score -= 30; issues.push({ sev: "err", msg: "CRITICAL: Blindly reflecting request Origin header + credentials lets ANY site read private API responses." });
    } else if (cfg.corsOrigin === "allowlist") {
      issues.push({ sev: "ok", msg: "CORS uses explicit HTTPS origin allowlist." });
    }
    if (cfg.ttlHours > 168) {
      score -= 10; issues.push({ sev: "warn", msg: `Long session TTL (${cfg.ttlHours}h). Prefer idle timeout + rotation on privilege change.` });
    }
    score = Math.max(0, score);
    const cls = score >= 85 ? "ok" : score >= 60 ? "warn" : "err";
    const headerStr = `Set-Cookie: sid=<256-bit-random>; Path=/; Max-Age=${cfg.ttlHours * 3600}${cfg.httpOnly ? "; HttpOnly" : ""}${cfg.secure ? "; Secure" : ""}; SameSite=${cfg.sameSite}\nAccess-Control-Allow-Origin: ${cfg.corsOrigin === "*" ? "*" : cfg.corsOrigin === "reflect" ? "<req.headers.origin>" : "https://app.example.com"}\nAccess-Control-Allow-Credentials: ${cfg.corsCreds}`;
    return { score, cls, issues, headerStr };
  }

  /* ── 9. Threat Modeling (STRIDE), Zero Trust & Crypto Pitfalls ──────────── */
  const STRIDE_COMPONENTS = {
    "Auth API": [
      { cat: "S", name: "Spoofing", sev: "Critical", threat: "Credential stuffing, forged JWT (alg:none), phishing.", mit: "MFA/Passkeys, strict JWT verify, rate limiting, breached-pw check." },
      { cat: "T", name: "Tampering", sev: "High", threat: "Modifying session cookie or OAuth redirect_uri parameter.", mit: "HttpOnly/Secure signed cookies, exact redirect_uri allowlist, PKCE." },
      { cat: "R", name: "Repudiation", sev: "Medium", threat: "Attacker clears failed logins or denies password reset.", mit: "Immutable audit logs forwarded to SIEM with request ID & timestamp." },
      { cat: "I", name: "Info Disclosure", sev: "High", threat: "User enumeration via login error messages or timing side-channel.", mit: "Generic 'Invalid credentials', constant-time verify, dummy hash on miss." },
      { cat: "D", name: "Denial of Service", sev: "High", threat: "Argon2id/bcrypt CPU exhaustion via login flooding.", mit: "Edge IP rate limit + CAPTCHA/PoW + bounded worker pool." },
      { cat: "E", name: "Elevation of Privilege", sev: "Critical", threat: "Mass-assignment sets role='admin' during signup.", mit: "Explicit DTO allowlist; never bind raw JSON body to DB model." }
    ],
    "Database": [
      { cat: "S", name: "Spoofing", sev: "High", threat: "Stolen static DB password or rogue replica.", mit: "mTLS client certs, IAM short-lived tokens, secret rotation." },
      { cat: "T", name: "Tampering", sev: "Critical", threat: "SQL Injection altering balances or audit tables.", mit: "Parameterized queries, least-privilege DB role (no DROP/SUPER)." },
      { cat: "R", name: "Repudiation", sev: "Medium", threat: "No trace of who ran DELETE/UPDATE on production rows.", mit: "Append-only audit triggers / CDC stream + DB proxy query logging." },
      { cat: "I", name: "Info Disclosure", sev: "Critical", threat: "Unencrypted backups or public snapshot leaking PII.", mit: "Encryption at rest (KMS), column-level AEAD for secrets, TLS in transit." },
      { cat: "D", name: "Denial of Service", sev: "High", threat: "Expensive unindexed query or connection pool exhaustion.", mit: "Statement timeout, connection pooling, read replicas, query limits." },
      { cat: "E", name: "Elevation of Privilege", sev: "High", threat: "App runs as DB superuser allowing xp_cmdshell / file read.", mit: "Separate migration role from restricted runtime app role." }
    ],
    "File Upload": [
      { cat: "S", name: "Spoofing", sev: "Medium", threat: "Spoofed MIME Content-Type header (shell.php sent as image/png).", mit: "Validate magic bytes server-side, never trust file extension alone." },
      { cat: "T", name: "Tampering", sev: "Critical", threat: "Path traversal filename (`../../etc/cron.d/pwn`).", mit: "Generate random UUID filename; store outside webroot in object storage." },
      { cat: "R", name: "Repudiation", sev: "Low", threat: "Anonymous upload of malicious payload.", mit: "Log uploader userId, SHA-256 hash, timestamp, IP." },
      { cat: "I", name: "Info Disclosure", sev: "High", threat: "Public bucket exposing private user invoices/IDs.", mit: "Private buckets + short-lived presigned URLs + ownership check." },
      { cat: "D", name: "Denial of Service", sev: "High", threat: "Zip bomb / decompression bomb or 10 GB upload fills disk.", mit: "Strict byte limits, streaming antivirus scan, sandboxed transcode." },
      { cat: "E", name: "Elevation of Privilege", sev: "Critical", threat: "Uploaded SVG containing `<script>` triggers stored XSS.", mit: "Serve from separate sandboxed domain with Content-Disposition: attachment + nosniff." }
    ],
    "Microservice Bus": [
      { cat: "S", name: "Spoofing", sev: "Critical", threat: "Lateral attacker publishes fake 'payment.succeeded' event.", mit: "mTLS (SPIFFE/SPIRE) + signed event envelopes." },
      { cat: "T", name: "Tampering", sev: "High", threat: "Modified message payload inside Kafka/RabbitMQ broker.", mit: "Per-message HMAC/Ed25519 signature + schema validation." },
      { cat: "R", name: "Repudiation", sev: "Medium", threat: "Disputed origin of automated refund command.", mit: "Trace context + producer identity stamped inside immutable log." },
      { cat: "I", name: "Info Disclosure", sev: "High", threat: "Over-broad topic consumer reads PII/credit cards.", mit: "Per-topic ACLs, TLS encryption, tokenize sensitive fields." },
      { cat: "D", name: "Denial of Service", sev: "High", threat: "Poison-pill message causes infinite consumer crash loop.", mit: "Dead-letter queue (DLQ), retry backoff, idempotency keys." },
      { cat: "E", name: "Elevation of Privilege", sev: "High", threat: "Internal service trusts unverified `X-User-Role: admin` header.", mit: "Zero Trust: strip external headers at gateway & verify signed JWT at service." }
    ],
    "Client SPA": [
      { cat: "S", name: "Spoofing", sev: "High", threat: "Open redirect phishing or typosquatted domain.", mit: "Strict redirect allowlist, WebAuthn origin-bound passkeys." },
      { cat: "T", name: "Tampering", sev: "Critical", threat: "Supply-chain compromise of CDN script or npm package.", mit: "SRI hashes, CSP script-src nonces, lockfile + npm audit." },
      { cat: "R", name: "Repudiation", sev: "Low", threat: "Client disables telemetry/errors locally.", mit: "Never trust client-only state; record critical actions server-side." },
      { cat: "I", name: "Info Disclosure", sev: "Critical", threat: "JWT/API keys stored in localStorage stolen by XSS; secrets in JS bundle.", mit: "HttpOnly cookies or memory-only tokens + BFF pattern; zero private keys in frontend." },
      { cat: "D", name: "Denial of Service", sev: "Medium", threat: "ReDoS regex freezes UI thread or unpaginated API response.", mit: "Linear-time regex, pagination, request timeouts." },
      { cat: "E", name: "Elevation of Privilege", sev: "High", threat: "Admin route hidden only in React UI without backend authz.", mit: "Client UI is UX only — enforce every permission check on server API." }
    ],
    "CI/CD Pipeline": [
      { cat: "S", name: "Spoofing", sev: "Critical", threat: "Compromised PR fork exfiltrates deploy secrets.", mit: "Signed commits, branch protection, OIDC short-lived cloud auth." },
      { cat: "T", name: "Tampering", sev: "Critical", threat: "Malicious build step injects backdoor into release binary.", mit: "SLSA provenance, reproducible builds, Sigstore artifact signing." },
      { cat: "R", name: "Repudiation", sev: "Medium", threat: "Who pushed directly to main and triggered prod deploy?", mit: "Protected branches, mandatory code review, immutable CI logs." },
      { cat: "I", name: "Info Disclosure", sev: "High", threat: "Secrets echoed in CI build logs or committed `.env` files.", mit: "Pre-commit secret scanning (gitleaks), log masking, Vault injection." },
      { cat: "D", name: "Denial of Service", sev: "Medium", threat: "Cryptomining abuse on public CI runners.", mit: "Fork approval gates, concurrency caps, runner network egress filter." },
      { cat: "E", name: "Elevation of Privilege", sev: "Critical", threat: "CI runner holds cluster-admin credentials across all envs.", mit: "Scope runners per env (dev/stage/prod) with least-privilege OIDC roles." }
    ]
  };

  const ZERO_TRUST_PILLARS = [
    { name: "Identity", desc: "Strong phishing-resistant auth (Passkeys/FIDO2), continuous verification, short-lived tokens." },
    { name: "Devices", desc: "Device posture checks (disk encryption, OS patch level, EDR health) before granting access." },
    { name: "Network", desc: "Micro-segmentation, mTLS everywhere, no implicit trust based on VPN or internal subnet." },
    { name: "Applications", desc: "Per-request RBAC/ABAC, API gateways, WAF, input validation, least-privilege workloads." },
    { name: "Data", desc: "Classify, encrypt in transit & at rest, DLP, KMS key rotation, column-level protection." },
    { name: "Visibility", desc: "Structured telemetry, SIEM anomaly detection, automated incident response & audit logs." }
  ];

  const CRYPTO_PITFALLS = [
    { id: "p1", text: "Never roll your own cryptography — use vetted libraries (libsodium, OpenSSL, WebCrypto)." },
    { id: "p2", text: "Never reuse a nonce/IV with AES-GCM or ChaCha20-Poly1305 (completely breaks confidentiality & auth!)." },
    { id: "p3", text: "Never use AES-ECB mode — identical plaintext blocks leak visible patterns (ECB penguin)." },
    { id: "p4", text: "Never hash passwords with fast hashes (MD5, SHA-1, SHA-256) — use Argon2id, scrypt, or bcrypt." },
    { id: "p5", text: "Never confuse Encoding (Base64/Hex) with Encryption — encoding has zero secrecy." },
    { id: "p6", text: "Never compare HMACs/tokens with `==` — use constant-time comparison to avoid timing leaks." },
    { id: "p7", text: "Never use `Math.random()` for tokens, salts, IVs, or keys — use a CSPRNG (`crypto.getRandomValues`)." },
    { id: "p8", text: "Never hardcode API keys, JWT secrets, or private keys in Git or frontend JS bundles." },
    { id: "p9", text: "Always authenticate ciphertext (AEAD like AES-GCM/ChaCha20-Poly1305, or Encrypt-then-MAC)." },
    { id: "p10", text: "Always pin accepted JWT algorithms and validate `iss`, `aud`, `exp`, and `nbf` claims." }
  ];

  window.CryptoEngines = {
    hasSubtle,
    bytesToHex,
    hexToBytes,
    hexToBits,
    bytesToBase64,
    base64ToBytes,
    b64urlEncodeBytes,
    b64urlEncodeText,
    b64urlDecodeText,
    randomBytes,
    randomBytesHex,
    constantTimeEqual,
    sha256BytesSync,
    shaHex,
    avalancheDiff,
    hmacSha256Hex,
    pbkdf2Derive,
    caesarShift,
    rot13,
    caesarCrack,
    vigenere,
    xorCipher,
    encodeAll,
    generateAesKeyHex,
    aesGcmEncrypt,
    aesGcmDecrypt,
    mod,
    modPow,
    modPowTrace,
    gcd,
    extendedGcd,
    modInverse,
    isPrimeMillerRabin,
    smallFactor,
    dhCompute,
    rsaKeygen,
    analyzePassword,
    decodeJwt,
    signJwtHS256,
    verifyJwtHS256,
    analyzeJwtClaims,
    evalCertChain,
    TLS13_STEPS,
    OWASP_TOP10,
    evalSqli,
    escapeHtml,
    evalXss,
    SEC_HEADERS_DEF,
    gradeSecurityHeaders,
    RBAC_RULES,
    evalRbac,
    HASH_ALGOS,
    evalCookieCors,
    STRIDE_COMPONENTS,
    ZERO_TRUST_PILLARS,
    CRYPTO_PITFALLS
  };
})();
