# Concurrency & Distributed Theory Studio

A zero-dependency, 100% offline (`file://`) interactive studio for exploring shared-memory concurrency and distributed systems theory — from beginner race conditions to CPU memory reordering, vector clocks, 2PC blocking ambiguity, and CRDT join-semilattices.

## Open
Double-click `index.html` or navigate to **Concurrency & Distributed Studio** from the main ComputerConcepts hub (`../index.html`).

## 8 Interactive Labs
1. **Race & Interleaving Explorer** — Manually step `T1` / `T2` or run exact DFS enumeration across **Lost Update (`counter++`)**, **Check-Then-Act (bank withdrawal)**, **Mutex-Protected**, and **Atomic FAA/CAS** programs.
2. **Lock-Free Atomics, CAS & ABA Problem Lab** — Interleave competing threads on **CAS retry loops**, **Wait-Free Atomic FAA**, and **Spinlocks (TAS)**; step through the 6-step **ABA Treiber stack corruption** and toggle **Versioned / Tagged Pointers (128-bit CAS)** to prevent it.
3. **CPU Memory Models & Store-Buffer Reordering** — Exact operational DFS for **Store Buffering (SB)** and **Message Passing (MP)** litmus tests across **SC**, **x86 TSO (FIFO store buffer)**, and **ARM Weak** ordering with toggleable `MFENCE` / `SeqCst` barriers and witness execution traces.
4. **Concurrency Models Comparator & Timeline** — Interactive SVG timeline comparing **Single-Threaded Sync**, **OS Threads**, **Async/Await Event Loop**, **Green Threads / Goroutines (M:N)**, and **Actors** across I/O-bound, mixed, and CPU-bound workloads.
5. **Classic Sync Primitives & Deadlock Avoidance** — Hands-on **Cyclic Barrier**, **Read-Write Lock** (reader-pref vs writer-pref starvation demo), **Counting Semaphore Pool**, and **Lock Ordering Deadlock (`A→B` vs `B→A`)** with canonical ordering fix.
6. **Lamport & Vector Clocks Simulator** — Interactive 3-node space-time diagram SVG computing exact Lamport timestamps and Vector Clocks; click any two events to test `e1 → e2` vs `e1 ∥ e2` and spot Lamport false causality.
7. **Two-Phase Commit (2PC) vs Saga Pattern** — Step through 2PC happy path, participant Vote NO abort, **coordinator crash after PREPARE (blocking ambiguity)** + WAL recovery, and **Saga compensating rollbacks**.
8. **CRDTs Merge Lab** — Partitioned 2/3-replica state-based CvRDTs (**G-Counter**, **PN-Counter**, **G-Set**, **OR-Set** Add-Wins, **LWW-Register**) with live **Commutativity, Associativity, and Idempotency** proofs.

## Curriculum & Reference
- **18-lesson beginner-to-expert tutorial** (`localStorage` progress, completion checkboxes, and "Open Live Lab" buttons).
- **Searchable `? Ref` modal**: sync primitives matrix, C++/Rust memory ordering levels, consistency hierarchy, 8 Fallacies of Distributed Computing, classic theorems (FLP, CAP, Amdahl, Gustafson, Little's Law, USL), and glossary.
- **Shortcuts**: `1`–`8` switch labs, `Ctrl+K` quick jump palette, `Esc` close modals.

## Files
- `favicon.svg` — Custom parallel-threads/clock icon.
- `index.html` — 8-lab workspace + modals (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Exact concurrency & distributed simulation engines (`window.ConcEngines`).
- `js/reference.js` — Searchable reference database (`window.CONC_REFERENCE`).
- `js/tutorial.js` — 18-lesson curriculum (`window.CONC_TUTORIAL`).
- `js/app.js` — UI, interactive SVG renderers, modals, and shortcuts.
