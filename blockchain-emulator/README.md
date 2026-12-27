# Blockchain & Web3 Internals Studio

Interactive, zero-dependency, **100% offline** studio exploring the computer science, cryptography, distributed consensus, and security internals behind blockchains — zero hype, zero external URLs, GitHub Pages and `file://` ready.

## Labs Included

1. **Hash-Linked Blockchain & Tamper Lab** — Pure-JS FIPS 180-4 `SHA-256` chained blocks with configurable Proof-of-Work difficulty (`1`–`4` leading zeros). Edit any block to trigger a live invalidation cascade across all downstream blocks until re-mined.
2. **Merkle Tree & SPV Inclusion Proof Verifier** — Binary SHA-256 Merkle tree SVG (4–8 transactions with Bitcoin-style odd-leaf duplication). Click any transaction to generate and step-verify its minimal `O(log n)` inclusion proof, or tamper 1 character to make verification fail.
3. **UTXO vs Account State Model** — Side-by-side Bitcoin UTXO ledger (coin selection, change outputs, double-spend rejection, `Σinputs == Σoutputs + fee`) vs Ethereum Account ledger (balances + strict monotonic `nonce` replay protection).
4. **P2P Gossip & Longest-Chain Fork Resolution** — 6-node gossip network SVG. Partition the graph, mine competing branches, propagate gossip hops, and heal to observe fork convergence, orphan detection, and tx return to mempool.
5. **Mempool, Fees & Block Builder** — Compare **Greedy Highest-Fee-Rate (`sat/vB`)** vs **FIFO** block selection under a variable virtual-byte limit with utilization %, fee delta, and confirmation ETA estimates.
6. **Smart Contract Gas & Reentrancy Bug Sandbox** — Safe educational EVM execution trace comparing vulnerable external-call-before-effect (DAO-style drain) against Checks-Effects-Interactions (CEI) + `ReentrancyGuard`, plus an EIP-1559 base fee / priority tip / burn calculator.
7. **Consensus Mechanisms Comparator (PoW / PoS / BFT)** — Trade-off matrix, exact Nakamoto Poisson confirmation risk curve (`q`, `z`), and PoS 2/3 finality & slashing simulator.
8. **ECDSA Keys, Addresses & Signature Flow** — Genuine `BigInt` secp256k1 keypair derivation, deterministic nonce signing, and verification pipeline *(educational demo only — JS `BigInt` is not constant-time; do NOT use for real funds)*.

## Features

- **18-Lesson Academy** (`Tutorial (18)`): Beginner → Expert lessons with `localStorage` progress checkboxes and **Open Live Lab** buttons.
- **Searchable Reference** (`? Ref`): Consensus matrix, cryptographic primitives, state model comparison, EVM gas table, contract security checklist, and glossary.
- **Quick Jump Palette** (`Ctrl+K`) and keyboard shortcuts (`1`–`8` switch labs, `Esc` closes modals).

## Files

- `favicon.svg` — Custom chain icon
- `index.html` — App shell & 8 labs (reuses `../dbms-emulator/css/styles.css`)
- `js/engines.js` — `window.ChainEngines` (pure-JS SHA-256, PoW, Merkle, UTXO/Account, P2P, Mempool, Reentrancy, EIP-1559, Consensus, secp256k1 ECDSA)
- `js/reference.js` — `window.CHAIN_REFERENCE`
- `js/tutorial.js` — `window.CHAIN_TUTORIAL` (18 lessons)
- `js/app.js` — UI controller & SVG renderers

## Disclaimer

This studio is strictly for **computer science education**. Its elliptic-curve routines run in JavaScript `BigInt` without constant-time protections or hardware entropy and must never be used to generate or store keys holding real value.
