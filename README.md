# ComputerConcepts

**An open-source interactive playground for mastering Computer Science, Software Engineering, Hardware, Math, Quantum Computing & Applied AI — right inside your browser.**

**42 Interactive Studios · 338 Labs · 764 Beginner-to-Expert Lessons · 42 Searchable References · Zero Dependencies**

---

## Live Portal

- **GitHub Pages:** [`https://nikhilgajam.github.io/ComputerConcepts/`](https://nikhilgajam.github.io/ComputerConcepts/)
- **Repository:** [`https://github.com/nikhilgajam/ComputerConcepts`](https://github.com/nikhilgajam/ComputerConcepts)
- **Root Portal (`index.html`):** [`./index.html`](index.html)

### Quick Index

- [About This Project](#about-this-project) · [How This Helps You Learn](#how-this-helps-you-learn) · [Who Is This For?](#who-is-this-for)
- [Portal Highlights (`index.html`)](#portal-highlights-indexhtml) · [Studios Directory (42 Total)](#studios-directory-42-total)
- [Recommended Learning Paths](#recommended-learning-paths) · [Keyboard Shortcuts](#keyboard-shortcuts)
- [Architecture](#architecture) · [Deploy on GitHub Pages](#deploy-on-github-pages) · [Run Locally](#run-locally)

---

## About This Project

Computer Science is often taught through static slides, dense textbooks, and disconnected formulas — leaving learners to *imagine* how a CPU pipeline stalls, how a B+ tree splits, why `counter++` drops updates, how backpropagation trains a network, or how a Raft cluster handles a split-brain partition.

**ComputerConcepts** turns those concepts into **live, hands-on laboratories**. Instead of memorizing definitions, you can step through real computations, break things safely, tweak parameters, inspect exact numbers, and build lasting intuition from the ground up — all in one unified, dark-themed suite with **no installs, no servers, no accounts, and no internet connection required**.

## How This Helps You Learn

- **See concepts move instead of guessing** — visualize data structures, pipelines, packet headers, memory layouts, attention matrices, quantum states, physics integrators, and Git DAGs update in real time.
- **Experiment safely and instantly** — toggle forwarding, inject cache misses, trigger deadlocks, break SSL/CORS/SQLi defenses, corrupt bits in Hamming ECC, or cause a network partition without setting up complex local environments.
- **Learn from Beginner → Expert at your own pace** — every studio pairs approachable interactive labs with a structured tutorial academy (with `localStorage` progress tracking) and a searchable quick-reference cheat sheet (`? Ref`).
- **Build real engineering intuition** — behind the visuals are genuine client-side engines computing exact results (8086 machine code, FIPS SHA-256, RFC UTF-8, radix-2 FFT, rational RREF, BM25/RRF, Algorithm W, and more).
- **Use it anywhere, anytime** — pure HTML, CSS, and vanilla JS means fast loading on GitHub Pages and 100% offline use directly from `file://`.

## Who Is This For?

| Audience | How ComputerConcepts Helps |
| --- | --- |
| **CS & Engineering Students** | Turn dry lectures (OS, DBMS, COA, Networks, Compilers, Discrete Math, Digital Logic) into interactive exam-prep labs with clear mental models. |
| **Self-Taught Learners & Career Switchers** | Follow the 12 curated Learning Paths to go from absolute fundamentals to modern backend, cloud, security, and AI topics without setup friction. |
| **Technical Interview Candidates** | Practice DSA patterns, SQL query plans, system design trade-offs (caching, sharding, Raft, rate limiters), concurrency bugs, and software design principles in one place. |
| **Working Software, Cloud & AI Engineers** | Keep fast offline cheat sheets and sandboxes handy for regex/ReDoS, JWT/CORS/IAM policies, PromQL, Cron/`chmod`, `git bisect`/`rebase -i`, embeddings/PCA, `SKILL.md`/MCP, and evals. |
| **Educators, Tutors & Mentors** | Demo tricky ideas live during classes, workshops, or code reviews right in a browser tab — no slides or VMs needed. |
| **Curious Builders & Hobbyists** | Play with a Web Audio synth, CPU raytracer, 2D physics cloth, robotics arm IK, quantum Bloch sphere, or computer vision kernels just for the joy of understanding how they work. |

---

## Portal Highlights (`index.html`)

The root gateway ([`index.html`](index.html)) serves as a unified, searchable entry point to all 42 laboratories:

- **Searchable Studio Grid & Category Filters (`#studios`)** — Instant `/` keyword search across all 42 studios, 5 category filter pills (*Systems & Hardware*, *Core CS & Data*, *Web, API & Cloud*, *AI, Math & Science*, *Security, RE & Craft*), and live visible counts.
- **Recommended Learning Paths (`#paths`)** — 12 curated tracks linking studios from foundational math & data structures through interviews, cloud/SRE, AI/ML, hardware, and quantum computing.
- **The Interconnected Computing Stack (`#synthesis`)** — Cross-disciplinary synthesis cards connecting Silicon ↔ OS, Algorithms ↔ Storage/Search, Math ↔ AI/Quantum, Formal Languages ↔ Compilers/FP, Networking ↔ Cloud/Security, and Signals ↔ Vision/Audio/Physics.
- **CS Principles Spotlight (`#spotlight`)** — Randomized law & theorem cycler across 20 foundational principles (*Amdahl's Law*, *Gustafson's Law*, *Little's Law*, *CAP/PACELC*, *FLP*, *Rice's Theorem*, *Shannon–Nyquist*, *Scaled Dot-Product Attention*, *Curry–Howard*, *No-Cloning*, and more) with direct links to the matching labs.

---

## Highlights

- **Learn by running it live** — real client-side engines (16-bit 8086 CPU, Unix shell + pipes, SQL + `EXPLAIN`, B+/LSM-Trees, RISC pipeline, compiler + Algorithm W, FFT, Web Audio synth, CPU raytracer, quantum statevector, backprop MLP, self-attention, IAM/VPC/PromQL, Git SHA-1 CLI, and more).
- **Zero dependencies & no build step** — pure HTML, CSS, and vanilla JS; opens directly from `file://` or static hosting.
- **Unified dark IDE experience** — instant search (`/`), 5 category filters, and 12 curated learning paths on the hub portal; `← Hub`, `Ctrl+K` Quick Jump, searchable `? Ref`, `1`–`9` lab hotkeys, and `localStorage` tutorial progress inside every studio.
- **Verified math & specs** — client-side engines tested against standard vectors and theorems (FIPS SHA-256, RFC HMAC/PBKDF2/UTF-8, naive DFT parity, Bell/Grover/Teleportation fidelity, exact rational RREF, Booth/CRC/SECDED matrices, Functor/Monad laws, and more).

---

## Studios Directory (42 Total)

### Systems & Hardware (9)

| Studio | Launch | Docs | Labs | Lessons | Highlights |
| --- | --- | --- | --- | --- | --- |
| **8086 Studio** | [`8086-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/8086-emulator/) | [`README`](8086-emulator/README.md) | IDE | 14 | 16-bit Intel 8086 CPU emulator, 2-pass assembler, disassembler, VGA text & Mode 13h, LEDs/switches/7-seg/LCD/traffic/stepper, **50 examples** |
| **OS Studio** | [`os-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/os-emulator/) | [`README`](os-emulator/README.md) | 7 | 19 | Unix shell w/ pipes & inode calc, CPU scheduling (MLFQ, CS overhead & CFS), paging/multi-level PT/thrashing, Banker's & Coffman deadlocks, sync/IPC, RAID 6/`io_uring`, IDT/signals & security, **57 quizzes** |
| **COA Studio** | [`coa-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/coa-emulator/) | [`README`](coa-emulator/README.md) | 9 | 18 | 5-stage RISC pipeline (hazards, forwarding, 2-bit predictor), cache (3C's, AMAT), gates/4-bit ALU/K-maps, IEEE 754 FP32/64, bases/2's comp, virtual memory/TLB, Amdahl vs Gustafson, RV32I decoder & MESI |
| **Compiler Studio** | [`compiler-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/compiler-emulator/) | [`README`](compiler-emulator/README.md) | 8 | 18 | Lexer & regex, recursive-descent parser + AST + LL(1) FIRST/FOLLOW, TAC w/ 5 optimization passes, CFG + liveness + graph-coloring regalloc, DFA/NFA subset, PDA, 4 Turing machines, codegen/Stack VM/Chomsky |
| **Digital Electronics & HDL Studio** | [`digital-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/digital-emulator/) | [`README`](digital-emulator/README.md) | 8 | 18 | Flip-flops (`SR/JK/D/T`) w/ timing waveforms, ripple/sync/ring/Johnson counters & shift regs, Mealy vs Moore FSMs, 4-var Quine–McCluskey + Petrick K-map, MUX/decoder/encoder/comp, 7-seg & CLA, `f_max`/hold/CDC, Verilog RTL linter |
| **Signals, DSP & Embedded Studio** | [`dsp-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/dsp-emulator/) | [`README`](dsp-emulator/README.md) | 8 | 18 | Fourier series & Gibbs, sampling/Nyquist aliasing & SNR, Cooley–Tukey radix-2 FFT + windows, FIR/IIR biquad filters, UART timing, SPI modes 0–3 & I²C, PWM/ADC scaling, 2nd-order PID tuner |
| **Arithmetic, ECC & OoO Studio** | [`arith-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/arith-emulator/) | [`README`](arith-emulator/README.md) | 8 | 18 | Booth's signed mult, restoring/non-restoring div, CSA/Wallace tree, GF(2) CRC-4/8/16/32, Hamming (7,4) & SECDED (8,4), Tomasulo OoO (RS/ROB/RAT/CDB), `Q8.8`/`BF16`/`FP8` & tournament branch predictor |
| **Robotics & Planning Studio** | [`robotics-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/robotics-emulator/) | [`README`](robotics-emulator/README.md) | 8 | 18 | 24×14 `A*`/Dijkstra/Greedy grid, continuous RRT w/ smoothing, potential fields & U-trap, draggable 2-DOF arm FK/IK, 1D Kalman filter, 2D covariance fusion, Lidar occupancy grid & diff-drive odometry |
| **Game Engines & 2D Physics Studio** | [`physics-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/physics-emulator/) | [`README`](physics-emulator/README.md) | 8 | 18 | Euler/Symplectic/Verlet/RK4 stability, rigid-body impulse collisions, draggable SAT polygon/MTV SVG, QuadTree vs Spatial Hash vs brute force, Verlet cloth, ECS AoS/SoA cache lines, fixed-timestep accumulator & rollback netcode |

### Core CS & Data (11)

| Studio | Launch | Docs | Labs | Lessons | Highlights |
| --- | --- | --- | --- | --- | --- |
| **DS Studio** | [`ds-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/ds-emulator/) | [`README`](ds-emulator/README.md) | 12 | 20 | Arrays & sliding window, SLL/DLL/CLL + Floyd's cycle, stack/Shunting-Yard, BST + AVL, min/max heapify, chaining/probing hash, BFS/DFS/Dijkstra/Prim/Kruskal/topo, 8 sorts, Trie/DSU, DP lab, SegTree & Bloom filter, **12 patterns** |
| **DBMS Studio** | [`dbms-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/dbms-emulator/) | [`README`](dbms-emulator/README.md) | 9 | 18 | 5-table SQL playground (`LEFT JOIN`, `HAVING`, `EXPLAIN`, `CREATE/DROP`), B+ tree range scans, LSM-tree/RUM, normalization + FD closure/candidate keys, 2PL/MVCC/deadlock, ER/DDL, join costs, sharding/advisor, ARIES WAL |
| **Net Studio** | [`networks-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/networks-emulator/) | [`README`](networks-emulator/README.md) | 8 | 22 | Inline CLI (`ping`, `mtr`, `curl -v`, `ss`, `iptables`, `ipv6`, `vlsm`), 32-bit byte headers, CIDR/VLSM/IPv6, TCP Tahoe/Reno/GBN/SR, OSPF/Bellman-Ford/BGP, HTTP/1.1–3 QUIC, ACL/NAT/WireGuard, 6-frame hex dissector |
| **System Design Studio** | [`sysdesign-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/sysdesign-emulator/) | [`README`](sysdesign-emulator/README.md) | 9 | 18 | Capacity estimator, consistent hashing w/ vnodes, 5 rate limiters, LB + health failover, LRU/LFU & 4 cache patterns, multi-partition Kafka + DLQ, CAP/PACELC & 5-node Raft, circuit breaker/jitter, **6 blueprints** |
| **Concurrency & Distributed Theory Studio** | [`concurrency-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/concurrency-emulator/) | [`README`](concurrency-emulator/README.md) | 8 | 18 | Exact DFS race/interleaving, lock-free CAS & ABA problem, memory models (SC/TSO/ARM), threads/async/goroutines/actors timeline, sync primitives & deadlock order, Lamport & vector clocks, 2PC `IN-DOUBT` vs Saga, 5 CRDTs |
| **Distributed Data & Big Data Studio** | [`bigdata-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/bigdata-emulator/) | [`README`](bigdata-emulator/README.md) | 8 | 18 | MapReduce w/ combiner, Spark narrow/wide DAG & skew salting, row vs columnar Parquet zone-map pruning, HyperLogLog, Count-Min Sketch, MinHash/LSH Jaccard, streaming windows/watermarks, lakehouse/small-files calc |
| **Programming Languages & Type Theory Studio** | [`pl-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/pl-emulator/) | [`README`](pl-emulator/README.md) | 8 | 18 | 4 GC heaps (Mark-Sweep, RefCount cycle leak, Cheney Copying, Generational), lexical vs dynamic closures, CBV/CBN/CBNeed/CBR, Hindley–Milner Algorithm W, variance soundness, ADTs/exhaustiveness, `α/β/η` lambda calculus, 10-language matrix |
| **Search Engines & IR Studio** | [`search-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/search-emulator/) | [`README`](search-emulator/README.md) | 8 | 18 | Analyzer & inverted index (`Δ`-gaps, Varint), Boolean/phrase w/ skip pointers, TF-IDF vs Okapi BM25, hybrid BM25+dense RRF, PageRank (spider traps/dead ends), Levenshtein/Damerau DP, NDCG/MRR/MAP, Trie autocomplete |
| **Distributed Storage & FS Studio** | [`storage-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/storage-emulator/) | [`README`](storage-emulator/README.md) | 8 | 18 | GF(2⁸) erasure coding `(k+m)` vs replication, ZFS/Btrfs CoW snapshots & Merkle scrub, SSD FTL/TRIM/GC/WAF, S3 multipart & lifecycle, Dynamo sloppy quorum/hinted handoff, Ext4 extents/journaling, 3-2-1-1-0 GFS |
| **Functional Programming & Monads Studio** | [`fp-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/fp-emulator/) | [`README`](fp-emulator/README.md) | 8 | 18 | Currying/partial/pipe, Functor boxes & laws, Monad Railway-Oriented Programming & 3 laws, Applicative validation, persistent structural sharing (`===`), transducers, trampoline `sum(10000)` & pure/`IO`/`State` |
| **Spatial Databases & Geo Studio** | [`geo-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/geo-emulator/) | [`README`](geo-emulator/README.md) | 8 | 18 | Haversine great-circle world map, Geohash Base32 & 8 neighbors, QuadTree radius search, Guttman quadratic-split R-Tree MBRs, ray-casting/winding PIP, Tissot/Mercator projections, nearby driver dispatch & PostGIS/GeoJSON↔WKT |

### Web, API & Cloud (5)

| Studio | Launch | Docs | Labs | Lessons | Highlights |
| --- | --- | --- | --- | --- | --- |
| **Web & Browser Studio** | [`web-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/web-emulator/) | [`README`](web-emulator/README.md) | 8 | 18 | JS Event Loop visualizer, critical rendering path/reflow, Flexbox & Grid playground, DOM capture/bubble & Selectors L4 specificity, CORS/Cache-Control/cookies, storage matrix, Core Web Vitals, WCAG 2.2 contrast |
| **API & Backend Studio** | [`api-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/api-emulator/) | [`README`](api-emulator/README.md) | 8 | 18 | REST/GraphQL/gRPC/WS/SSE comparator, JSON Schema validator, offset vs cursor pagination drift, idempotency keys, HMAC-SHA256 webhooks & DLQ, RFC 9457 problem details, rate-limit headers, breaking-change diff checker |
| **Linux & DevOps Studio** | [`devops-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/devops-emulator/) | [`README`](devops-emulator/README.md) | 8 | 18 | Docker/`kubectl`/`systemctl` CLI, Dockerfile layer cache & linter, K8s cluster SVG & YAML validator, CI/CD DAG & Blue-Green/Canary, `chmod`/`umask`/SUID, cron parser (next 8 runs), Nginx router, SRE SLO/burn rate |
| **Cloud & Observability Studio** | [`cloud-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/cloud-emulator/) | [`README`](cloud-emulator/README.md) | 8 | 18 | AWS-accurate IAM policy evaluator, VPC/subnet/LPM/SG/NACL, OTel trace waterfall & `traceparent`, subset PromQL playground, alert fatigue vs burn-rate SLOs, AWS↔GCP↔Azure↔OSS mapper, multi-region DR/SLA, FinOps cost estimator |
| **i18n & Design Systems Studio** | [`i18n-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/i18n-emulator/) | [`README`](i18n-emulator/README.md) | 8 | 18 | Timezone/DST/ISO `YYYY` trap, CLDR `Intl.PluralRules` (incl. 6-form Arabic), currencies/`en-IN`/banker's rounding, BiDi/RTL logical CSS, ICU MessageFormat & pseudo-loc, fluid `clamp()` type scales, 3-tier WCAG tokens & `Intl.Collator` |

### AI, Math & Science (10)

| Studio | Launch | Docs | Labs | Lessons | Highlights |
| --- | --- | --- | --- | --- | --- |
| **AI & ML Studio** | [`ml-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/ml-emulator/) | [`README`](ml-emulator/README.md) | 9 | 21 | Gradient descent (SGD/Momentum/RMSProp/Adam), OLS/logistic, live backprop MLP (XOR), KNN/K-Means/CART, ROC-AUC/confusion matrix, bias-variance/Ridge, **Embeddings Visualizer** (28×10D, PCA, k-NN, mixer, heatmap, BPE), self-attention (`Q/K/V`), LLM VRAM/FLOPs |
| **AI Skills Studio** | [`aiskills-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/aiskills-emulator/) | [`README`](aiskills-emulator/README.md) | 9 | 20 | Prompt quality linter, context engineering & token budget bar, structured outputs/tool schema builder, ReAct agent loop w/ guards, **`SKILL.md` & MCP server designer**, multi-agent workflows, RAG chunking, evals & regression matrix, guardrails & model router |
| **Discrete Math & Linear Algebra Studio** | [`math-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/math-emulator/) | [`README`](math-emulator/README.md) | 8 | 18 | Logic truth tables/CNF/DNF, 2/3-set Venn & relations, exact `BigInt` combinatorics/Pascal/birthday paradox, sieve/Bézout/totient/CRT, Bayes 1,000-dot grid & distributions, 2D transforms, exact 2×2/3×3 RREF/inverse/eigenvalues, graph theory |
| **Numerical Methods Studio** | [`numeric-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/numeric-emulator/) | [`README`](numeric-emulator/README.md) | 8 | 18 | Bisection/Newton/Secant roots, Simpson & Gauss–Legendre quadrature, Euler/RK4/stiff ODE stability, Runge vs Chebyshev vs natural cubic splines, LU/Cholesky/Jacobi/GS, condition number/cancellation/Kahan, sparse `COO/CSR/CSC` & complex-step V-curve |
| **Computer Graphics & Shaders Studio** | [`graphics-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/graphics-emulator/) | [`README`](graphics-emulator/README.md) | 8 | 18 | 3D MVP pipeline & wireframe, Bresenham/midpoint/barycentric, CPU raytracer, Lambert/Phong/Blinn-Phong/GGX PBR, Z-buffer & Porter–Duff, Bézier/de Casteljau splines, RGB/HSL/HSV/OKLCH & gamma, safe fragment shader sandbox |
| **Computer Vision Studio** | [`cv-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/cv-emulator/) | [`README`](cv-emulator/README.md) | 8 | 18 | Editable 3×3 convolution kernels (+ local image upload), 5-stage Canny edge pipeline, histogram/equalization & exact Otsu, morphology & CCL, affine/bilinear warp loupes, draggable IoU & NMS, Harris corners & CNN vs ViT |
| **RL & Game AI Studio** | [`rl-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/rl-emulator/) | [`README`](rl-emulator/README.md) | 8 | 18 | GridWorld value/policy iteration, cliff-walking Q-learning vs SARSA, multi-armed bandits (UCB1/Thompson), MC vs TD(0), Minimax & alpha–beta tree, unbeatable Tic-Tac-Toe AI, MCTS UCB1 stepper & PPO/RLHF/DPO |
| **Queueing, A/B Stats & Metrics Studio** | [`stats-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/stats-emulator/) | [`README`](stats-emulator/README.md) | 8 | 18 | `M/M/1` & Erlang-C hockey-stick curve, `M/M/1` vs `M/D/1` sim, A/B Z-test/power/SRM, sample size & MDE, 200-A/A peeking trap (Bonferroni/BH FDR), funnel & cohort heatmap, Monte Carlo & Simpson's paradox |
| **Audio & Music DSP Studio** | [`audio-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/audio-emulator/) | [`README`](audio-emulator/README.md) | 8 | 18 | Playable Web Audio synth (piano, ADSR, LPF — 100% local, zero downloads), MIDI/12-TET chords, Mel filterbank & STFT spectrogram, autocorrelation pitch detector, compressor/limiter, 3-band EQ & delay, bitcrusher/PCM & latency |
| **Quantum Computing Studio** | [`quantum-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/quantum-emulator/) | [`README`](quantum-emulator/README.md) | 8 | 18 | 3D Bloch sphere, 2–4Q statevector composer & Born sampling, Bell/GHZ/W entanglement & purity, Grover's search, Deutsch–Jozsa, teleportation (fidelity `1.000`), 3Q bit-flip QEC & QFT / Shor period-finding |

### Security, RE & Craft (7)

| Studio | Launch | Docs | Labs | Lessons | Highlights |
| --- | --- | --- | --- | --- | --- |
| **Crypto & Security Studio** | [`crypto-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/crypto-emulator/) | [`README`](crypto-emulator/README.md) | 9 | 18 | SHA-256 (WebCrypto + FIPS JS), HMAC, PBKDF2, avalanche, Caesar/Vigenère/XOR/AES-256-GCM, DH/MITM & RSA encrypt/sign, modular math/entropy, JWT HS256 & OAuth2/PKCE, PKI/TLS 1.3, OWASP 10, RBAC & STRIDE |
| **AppSec & Defensive CTF Studio** | [`ctf-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/ctf-emulator/) | [`README`](ctf-emulator/README.md) | 8 | 18 | 8 automated-test patch challenges: SQLi, 4-context XSS, JWT audit, path traversal (`....//`), SSRF allowlist, IDOR/RBAC, CORS/CSRF & command injection w/ live `0/8 → 8/8` scorecard |
| **Reverse Engineering & Binary Studio** | [`binary-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/binary-emulator/) | [`README`](binary-emulator/README.md) | 8 | 18 | Hex/ASCII/LE-BE & 9 magic signatures, ELF64 layout & `W^X`, C struct padding optimizer, System V AMD64/`cdecl` stack frames, defensive overflow/canary/NX/ASLR, 64-bit bitwise & decompiler puzzles, overflow/UAF, PLT/GOT/RELRO |
| **Blockchain & Web3 Internals Studio** | [`blockchain-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/blockchain-emulator/) | [`README`](blockchain-emulator/README.md) | 8 | 18 | Pure-JS SHA-256 hash chain & PoW, Merkle tree & SPV proofs, UTXO vs account/nonce, P2P gossip & fork convergence, mempool fee-rate builder, reentrancy vs CEI + EIP-1559 gas, PoW/PoS/BFT finality/slashing, `BigInt` secp256k1 ECDSA |
| **Regex, Text & Unicode Studio** | [`regex-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/regex-emulator/) | [`README`](regex-emulator/README.md) | 8 | 18 | Regex tester, Thompson `Regex→NFA` & backtracking, ReDoS curve analyzer, exact RFC 3629 UTF-8/16/32 & surrogates, Myers/LCS diff, glob/`.gitignore`, JSONPath, NFC/NFD normalization & homoglyphs |
| **Git Studio** | [`git-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/git-emulator/) | [`README`](git-emulator/README.md) | 8 | 18 | Real SHA-1 in-memory Git CLI synced w/ multi-lane SVG commit DAG, three areas + remote, merge strategies & conflict resolver, `.git/objects` browser, undo/reflog, workflows/Conventional Commits, `bisect`, `rebase -i`, hooks, `git blame`, `add -p` & SemVer releases |
| **Testing & Software Engineering Studio** | [`swe-emulator/`](https://nikhilgajam.github.io/ComputerConcepts/swe-emulator/) | [`README`](swe-emulator/README.md) | 8 | 18 | 10 GoF design patterns w/ UML & live demos, SOLID & DI tracer, test pyramid & mutation testing, property-based testing w/ shrinking, TDD katas, McCabe complexity & smells, architecture styles, ADR & PR review studio |

---

## Recommended Learning Paths

| Track | Path |
| --- | --- |
| **CS Foundations** | Math → DS → COA → OS → Net |
| **Technical Interview Prep** | DS → DBMS → SysDesign → Concurrency → SWE |
| **Full-Stack Web & i18n** | Web → API → Regex → i18n → Git |
| **Backend, Cloud & SRE** | Git → DevOps → Cloud → Storage → Stats |
| **AI, ML & Applied Agents** | Math → Stats → AI & ML → Search/IR → AI Skills |
| **Vision, RL & Robotics** | CV → RL → DSP → Robotics |
| **Data, Search & Geospatial** | DBMS → Big Data → Search/IR → Geo → Storage |
| **Hardware & Silicon** | Digital → Arith/OoO → 8086 → COA → Binary |
| **Languages & Compilers** | Regex → Compiler → PL/Types → FP → Concurrency |
| **Security & Blockchain** | Crypto → CTF → Binary → Blockchain → API |
| **Game Dev, Audio & Graphics** | Graphics → Physics → Audio → RL |
| **Scientific & Quantum Computing** | Math → Numeric → Stats → DSP → Quantum |

---

## Keyboard Shortcuts

| Where | Shortcut | Action |
| --- | --- | --- |
| **Hub Portal** | `/` | Focus studio search |
| **Hub Portal** | `Esc` | Reset search & filters |
| **Any Studio** | `1`–`9` | Switch interactive labs |
| **Any Studio** | `Ctrl+K` | Open Quick Jump command palette |
| **Any Studio** | `?` | Open searchable quick reference |
| **Any Studio** | `Esc` | Close active modal |

---

## Architecture

Each studio is a self-contained folder sharing a unified dark engineering theme (`dbms-emulator/css/styles.css`):

```text
ComputerConcepts/
├── index.html          # Searchable, filterable portal for all 42 studios
├── favicon.svg         # Suite icon
├── .nojekyll           # Disables Jekyll on GitHub Pages
├── README.md           # Documentation
└── <topic>-emulator/   # 42 standalone studios
    ├── index.html      # Lab workspace, Tutorial, Ref & Quick Jump modals
    ├── favicon.svg     # Custom studio icon
    ├── README.md       # Studio docs
    └── js/
        ├── engines.js  # Pure client-side simulation & math engines
        ├── reference.js# Searchable cheat sheet
        ├── tutorial.js # Structured beginner-to-expert lessons
        └── app.js      # UI controller & SVG/Canvas renderers
```

---

## Deploy on GitHub Pages

1. Push your changes to the `main` branch.
2. Open **Repository → Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** → `main` · `/ (root)` → **Save**.
4. Open: [`https://nikhilgajam.github.io/ComputerConcepts/`](https://nikhilgajam.github.io/ComputerConcepts/)

> Includes `.nojekyll` so GitHub Pages serves all static files directly without Jekyll processing.

## Run Locally

Open [`index.html`](index.html) directly in any modern browser (or run `npx serve .` / `python -m http.server`) and click any studio card.

## License

MIT — free to learn, modify, and share.
