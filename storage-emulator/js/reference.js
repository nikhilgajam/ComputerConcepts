/* ============================================================================
   Distributed Storage & File Systems Studio — Searchable Reference Cheat Sheet
   Exposes: window.STORAGE_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.STORAGE_REFERENCE = [
    {
      cat: 'EC & Replication',
      title: 'Erasure Coding (k+m) vs N-Way Replication',
      code: 'EC (k, m)   : Overhead = (k+m)/k  | Fault Tolerance = m disks\nEC (4+2)    : 1.50× overhead | 66.7% eff | survives 2 failures\nEC (8+3)    : 1.38× overhead | 72.7% eff | survives 3 failures\nEC (10+4)   : 1.40× overhead | 71.4% eff | survives 4 failures\n2× Mirror   : 2.00× overhead | 50.0% eff | survives 1 failure\n3× Replica  : 3.00× overhead | 33.3% eff | survives 2 failures',
      notes: 'Reed-Solomon over GF(2^8) encodes k data shards into k+m total shards via a systematic Cauchy matrix. Any k surviving shards reconstruct the full stripe. Replication is cheaper for small hot writes; EC wins massively on cold/warm capacity.'
    },
    {
      cat: 'EC & Replication',
      title: 'Birth-Death Markov Durability & Rebuild Window',
      code: 'λ = -ln(1 - AFR)         // annual disk hazard rate\nμ = 8760 / rebuildHours  // annual repair rate per stream\nDurability (11 nines) = 99.999999999% (1e-11 loss/yr)\nRisk spike: large disks (20TB+) extend rebuildHours → ↑ P(m more fail)',
      notes: 'Data loss happens when m+1 disks fail before rebuild finishes. Faster parallel declustered rebuilds (higher μ) dramatically multiply MTTF — often more than adding another parity disk.'
    },
    {
      cat: 'EC & Replication',
      title: 'RAID Levels & Write Penalty',
      code: 'RAID 0  : Strip only   | 100% eff | 0 tol | WP=1\nRAID 1  : Full mirror  | 50% eff  | N-1   | WP=N\nRAID 5  : Single par   | (N-1)/N  | 1 tol | WP=4 (R-M-W)\nRAID 6  : Dual parity  | (N-2)/N  | 2 tol | WP=6 (R-M-W)\nRAID 10 : Mirror+strip | 50% eff  | 1/pair| WP=2',
      notes: 'Random write penalty counts IOs per logical write: RAID 5 must read old data + old parity, write new data + new parity (4 IOs). Avoid RAID 5 on large (>4 TB) HDD arrays due to URE risk during rebuild.'
    },
    {
      cat: 'ZFS & CoW',
      title: 'Copy-on-Write (CoW) & Atomic TXGs',
      code: 'Overwrite block L3:\n  1. Allocate new physical block P_new (never overwrite P_old!)\n  2. Write data + checksum into P_new\n  3. CoW ancestor pointers up to new uberblock root\n  4. Atomically swap active uberblock pointer on commit',
      notes: 'Because live data is never overwritten in place, power loss mid-write leaves the previous consistent tree completely intact — eliminating classic fsck repairs and the RAID write hole.'
    },
    {
      cat: 'ZFS & CoW',
      title: 'Zero-Copy Snapshots & Refcount GC',
      code: 'Snapshot creation : O(1), 0 KB copied (saves current root pointer)\nDivergence cost   : Only overwritten blocks retained by old root\nDelete snapshot   : Free physical blocks whose refcount drops to 0\nClones            : Writable branch anchored to an immutable snapshot',
      notes: 'Deleting a snapshot only reclaims blocks exclusive to that snapshot. Blocks still referenced by the live volume or another snapshot remain allocated.'
    },
    {
      cat: 'ZFS & CoW',
      title: 'Merkle Checksums, Silent Bit-Rot & Scrub',
      code: 'Parent block stores checksum(Child_hash)\nRead / Scrub path:\n  computed = hash(physical_bytes)\n  if (computed !== stored_checksum):\n    fetch healthy mirror/parity copy → self-heal → rewrite bad block',
      notes: 'Disk firmware can silently return corrupted bytes without raising an I/O error (bit-rot). Storing checksums in parent pointers (not alongside data) detects misdirected writes and phantom writes too.'
    },
    {
      cat: 'SSD & FTL',
      title: 'NAND Flash Rules & Write Amplification (WAF)',
      code: 'Read unit   : Page (4–16 KB)\nWrite unit  : Page (cannot overwrite in place!)\nErase unit  : Block (e.g., 256–1024 pages; high voltage)\nWAF         = Physical Flash Writes / Host Logical Writes (>= 1.0)',
      notes: 'FTL maps Logical Block Addresses (LBA) to physical pages out-of-place. Overwrites mark old pages INVALID. When free blocks run low, Garbage Collection (GC) copies live VALID pages elsewhere before erasing.'
    },
    {
      cat: 'SSD & FTL',
      title: 'TRIM / UNMAP, Over-Provisioning & Wear Leveling',
      code: 'TRIM / UNMAP : OS notifies FTL of deleted LBAs → marked INVALID\nWithout TRIM : FTL treats dead files as VALID → GC copies junk → WAF↑\nOP %         = (Raw NAND - Exposed Capacity) / Exposed Capacity\nWear Level   : Balance P/E erase cycles across all blocks (dynamic/static)',
      notes: 'Over-provisioning (7–28%+) gives GC extra free slots so victim blocks hold fewer valid pages, sharply cutting WAF and keeping tail write latency steady. Static wear leveling moves cold data off low-erase blocks.'
    },
    {
      cat: 'S3 & Objects',
      title: 'S3 Consistency Model & Prefix Partitioning',
      code: 'PUT new / overwrite / DELETE : Strong Read-After-Write consistency\nLIST buckets / objects       : Strong consistency (since Dec 2020)\nScale limit                  : ~3,500 PUT / 5,500 GET per sec per prefix\nHotspot fix                  : Hash prefix or fan out across prefixes',
      notes: 'Sequential timestamps under a single prefix can hit partition limits before auto-splitting finishes. Hashing or sharding prefixes spreads I/O evenly across metadata partitions.'
    },
    {
      cat: 'S3 & Objects',
      title: 'S3 Storage Tiers & Multipart Upload Rules',
      code: 'Standard       : ~$0.023/GB-mo | 0 min days   | ms latency\nStandard-IA    : ~$0.0125/GB-mo| 30 min days  | ms + retrieval fee\nGlacier IR     : ~$0.004/GB-mo | 90 min days  | ms + higher retr.\nGlacier Flex   : ~$0.0036/GB-mo| 90 min days  | mins–hours\nDeep Archive   : ~$0.00099/GB  | 180 min days | 12–48 hours\nMultipart      : Part size 5 MB–5 GB | max 10,000 parts | parallel retry',
      notes: 'Multipart upload isolates transient failures: only the failed part is retried instead of restarting a multi-GB upload. Lifecycle rules must account for minimum storage duration fees and retrieval charges.'
    },
    {
      cat: 'Dynamo & Quorum',
      title: 'Consistent Hashing & Quorum Rule (N, W, R)',
      code: 'N = replication factor (preference list of N clockwise nodes)\nW = write acks required for success\nR = read acks required for success\nStrong overlap : W + R > N  (e.g., N=3, W=2, R=2)\nFast writes    : W=1, R=3   | Fast reads: W=3, R=1',
      notes: 'Strict quorum guarantees at least one node in the read set witnessed the latest write — assuming no sloppy quorum fallback and monotonic/vector clock reconciliation.'
    },
    {
      cat: 'Dynamo & Quorum',
      title: 'Sloppy Quorum, Hinted Handoff & Merkle Anti-Entropy',
      code: 'Primary node down → write to next healthy fallback node with HINT tag\nWhen target returns → replay hinted writes to restore primary replicas\nAnti-entropy        → compare Merkle tree roots recursively:\n  Root match = O(1) sync verified\n  Mismatch   = descend ONLY differing branch to find exact stale leaf',
      notes: 'Sloppy quorum favors Availability over strict consistency during failures (AP in CAP). Hinted handoff covers short outages; background Merkle anti-entropy heals long partitions and dropped hints.'
    },
    {
      cat: 'Ext4 & XFS',
      title: 'Classic Indirect Pointers vs Ext4/XFS Extents',
      code: 'Ext2/3 Inode : 12 direct + single + double + triple indirect (4B ptrs)\nExt4 Extent  : 12 bytes = (logical 4B, length 2B, physical 6B)\nInline inode : Holds 4 extents directly (depth 0 → 1 inode read!)\nMax extent   : 32,768 blocks (128 MB at 4 KB block size)',
      notes: 'Contiguous large files collapse thousands of 4-byte block pointers into a single 12-byte extent descriptor, slashing metadata overhead and B-tree depth for faster sequential reads and deletes.'
    },
    {
      cat: 'Ext4 & XFS',
      title: 'Journaling Modes & Crash Consistency',
      code: 'data=journal   : Data + metadata written to journal (2× write, safest)\ndata=ordered   : Data flushed BEFORE metadata commits (Ext4 default)\ndata=writeback : Metadata may commit before data (fastest, riskiest)\nCheckpointing  : Copy committed journal txns to permanent FS blocks',
      notes: 'data=writeback guarantees filesystem structure stays valid, but a crash can leave a file pointing at zeros or stale blocks from previously deleted files (security exposure!).'
    },
    {
      cat: 'Backup & GFS',
      title: '3-2-1-1-0 Rule & GFS Retention',
      code: '3 copies    : 1 production + at least 2 backup copies\n2 media     : e.g., NVMe/HDD + Object Storage or LTO Tape\n1 offsite   : Separate region / physical vault (site disaster)\n1 immutable : WORM Object Lock or offline air-gap (ransomware)\n0 errors    : Automated restore drills verified clean\nGFS         : Grandfather (Y) / Father (M) / Son (W/D) rotation',
      notes: 'RPO (Recovery Point Objective) = max tolerable data loss window (backup frequency). RTO (Recovery Time Objective) = max tolerable downtime (restore chain length & throughput).'
    },
    {
      cat: 'Backup & GFS',
      title: 'Full vs Incremental vs Differential Chains',
      code: 'Full + Incremental : Smallest daily storage | Chain = Full + all N incs\nFull + Differential: Larger daily growth    | Chain = Full + 1 latest diff\nForever Incremental: 1 initial full + synthetic full merges on target\nStorage saved      : Source / (DedupRatio × CompressionRatio)',
      notes: 'Long incremental chains increase restore latency and failure blast radius (any missing link breaks the chain). Periodic synthetic fulls keep storage low while capping restore chain length.'
    },
    {
      cat: 'Media & Latency',
      title: 'Storage Media Latency Hierarchy (Log Scale)',
      code: 'CPU L1 Cache  : ~1 ns      | SRAM on-die     | ~$1.5M/TB (volatile)\nDRAM (DDR5)   : ~80 ns     | Main memory     | ~$3.5k/TB (volatile)\nOptane / SCM  : ~10 µs     | Persistent mem  | ~$1.4k/TB (60 DWPD)\nNVMe Gen5 SSD : ~60 µs     | 1.5M IOPS       | ~$130/TB\nSATA SSD      : ~150 µs    | 95k IOPS (AHCI) | ~$75/TB\n7200 RPM HDD  : ~9 ms      | ~120 IOPS seek  | ~$18/TB\nLTO-9 Tape    : ~45 s seek | 400 MB/s stream | ~$5/TB',
      notes: 'The gap from DRAM (80 ns) to HDD (9 ms) is ~112,500×; to tape (45 s) is ~560,000,000×. Great storage architectures match hot working sets to fast tiers and cold bytes to cheap streaming media.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
