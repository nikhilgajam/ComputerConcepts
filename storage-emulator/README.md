# Distributed Storage & File Systems Studio

An interactive, zero-dependency browser studio for exploring distributed storage, file systems, flash internals, durability math, and backup engineering. Part of the **ComputerConcepts** suite.

## Included Labs (Shortcuts `1`–`8`)

1. **Erasure Coding vs Replication** — Exact `GF(2⁸)` Cauchy Reed-Solomon encoder/reconstructor with clickable shard failure simulation and Birth-Death Markov durability/MTTF comparison against `2×` and `3×` replication.
2. **CoW Snapshots & Merkle Scrub** — ZFS/Btrfs-style Copy-on-Write block store with zero-copy snapshots, refcount reclamation on delete, silent bit-rot injection, and self-healing Merkle scrub.
3. **SSD / NVMe FTL & Wear Leveling** — `6×4` NAND Blocks×Pages simulator with L2P mapping, `TRIM/UNMAP` toggle, Greedy vs Wear-Aware Garbage Collection, erase-count tracking, and live Write Amplification Factor (`WAF`).
4. **S3 Object Storage & Lifecycle** — Prefix hotspot vs FNV-1a hashed partitioning, multipart upload retry savings planner, and 5-tier lifecycle storage cost calculator.
5. **Dynamo Sloppy Quorum & Merkle Anti-Entropy** — 5-node consistent-hashing ring with tunable `N/W/R`, node down/up toggles, Hinted Handoff storage & replay, and 4-leaf Merkle tree diff & sync.
6. **Ext4 / XFS Extents & Journaling** — Classic indirect pointers vs 12-byte inline/tree extents comparator plus step-by-step crash consistency simulator (`data=journal`, `data=ordered`, `data=writeback`).
7. **3-2-1-1-0 Backup & GFS Planner** — Full/Incremental/Differential/Forever-Incremental chain estimator, dedup/compression math, RPO/RTO checks, and 3-2-1-1-0 compliance checklist.
8. **Storage Media Hierarchy & RAID** — Log-scale latency chart (`L1 Cache` → `LTO-9 Tape`), weighted workload matcher, and `RAID 0/1/5/6/10` efficiency/write-penalty calculator.

## Extras

- **18-Lesson Curriculum** (`Tutorial (18)` modal) — Beginner to Expert, each linked to a live lab.
- **Searchable Cheat Sheet** (`? Ref` modal) — Filter by topic or search terms instantly.
- **Command Palette** (`Ctrl+K`) — Quick-jump to any lab, lesson, or reference card.
- **Keyboard Shortcuts** — `1`–`8` switch labs, `?` opens reference, `Esc` closes modals.

## Usage

Open [index.html](index.html) directly in any modern browser. No build step, server, or external dependencies required.
Reuses the shared theme from `../dbms-emulator/css/styles.css`.
