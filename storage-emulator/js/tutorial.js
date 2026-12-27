/* ============================================================================
   Distributed Storage & File Systems Studio — 18-Lesson Curriculum
   Beginner → Expert | Zero leading numbers in titles | Zero quizzes
   Exposes: window.STORAGE_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.STORAGE_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '5 min', labView: 'media', labLabel: 'Open Media Lab',
      title: 'The Storage Hierarchy & Latency Cliff',
      body: `
        <p>Every storage architecture balances three competing constraints: <strong>latency</strong>, <strong>throughput</strong>, and <strong>cost per terabyte</strong>. Crossing tiers jumps latency by orders of magnitude.</p>
        <pre>CPU L1 Cache (~1 ns) → DRAM (~80 ns) → NVMe (~60 µs)
  → 7200 RPM HDD (~9 ms) → LTO-9 Tape (~45 s seek)</pre>
        <ul>
          <li><strong>Volatile vs Persistent:</strong> SRAM/DRAM lose state on power loss; flash, HDD, and tape persist bits across reboots.</li>
          <li><strong>Random vs Sequential:</strong> HDDs and tape stream fast sequentially (220–400 MB/s) but collapse under random seeks.</li>
        </ul>
        <p>Open the <strong>Storage Media Lab</strong> to inspect the log-scale chart and tune workload sliders to rank the optimal tier.</p>`
    },
    {
      id: 2, level: 'Beginner', est: '6 min', labView: 'media', labLabel: 'Test RAID Calculator',
      title: 'RAID Levels, Parity & the Write Penalty',
      body: `
        <p>RAID groups physical disks into a single logical array for performance, capacity, or redundancy.</p>
        <ul>
          <li><strong>RAID 0 (Striping):</strong> 100% capacity, 0 fault tolerance — one dead disk destroys everything.</li>
          <li><strong>RAID 1 / 10 (Mirroring):</strong> 50% efficiency, write penalty of 2, fast rebuilds — ideal for random-write databases.</li>
          <li><strong>RAID 5 / 6 (Parity):</strong> Single (<code>N-1</code>) or dual (<code>N-2</code>) parity. Small random writes trigger a <em>read-modify-write</em> penalty of 4× (RAID 5) or 6× (RAID 6).</li>
        </ul>
        <p>On huge modern HDDs, rebuilding RAID 5 risks hitting an unrecoverable read error (URE) on a surviving drive, which is why dual parity (RAID 6) or erasure coding is preferred.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '6 min', labView: 'ec', labLabel: 'Compare Replication vs EC',
      title: 'Replication Basics & Fault Domains',
      body: `
        <p>Distributed systems replace single-server RAID with <strong>node-level replication</strong>. Writing 3 copies across separate racks or availability zones protects against disk, server, and rack failures simultaneously.</p>
        <ul>
          <li><strong>2× Mirroring:</strong> 2.0× storage overhead; tolerates 1 failure.</li>
          <li><strong>3× Replication:</strong> 3.0× storage overhead (33.3% efficiency); tolerates 2 failures.</li>
          <li><strong>Hot-Data Advantage:</strong> Serving reads from any copy avoids CPU encoding and cuts tail latency via hedged requests.</li>
        </ul>
        <p>Use the <strong>EC vs Replication Lab</strong> to compare 3× replication overhead directly against configurable erasure coding stripes.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'ec', labLabel: 'Run RS Stripe Codec',
      title: 'Erasure Coding & Reed-Solomon GF(2⁸)',
      body: `
        <p>Erasure coding splits an object into <code>k</code> data shards and computes <code>m</code> parity shards using Galois Field arithmetic over <code>GF(2⁸)</code>. Any <code>k</code> of the <code>n = k + m</code> shards recover the original bytes.</p>
        <pre>EC (4+2) : 6 shards total → 1.50× overhead | tolerates 2 failures
EC (8+3) : 11 shards total → 1.38× overhead | tolerates 3 failures</pre>
        <ul>
          <li><strong>Systematic Cauchy Matrix:</strong> Top <code>k</code> rows are the identity matrix (data reads need zero decoding); bottom <code>m</code> rows generate invertible parity.</li>
          <li><strong>Trade-off:</strong> Cuts raw storage cost in half compared to 3× replication, at the cost of network fan-out and CPU during writes and degraded rebuilds.</li>
        </ul>
        <p>Click shards inside the interactive SVG stripe to fail up to <code>m</code> disks and watch real Reed-Solomon reconstruction recover your exact text.</p>`
    },
    {
      id: 5, level: 'Intermediate', est: '7 min', labView: 'ec', labLabel: 'Explore Markov Durability',
      title: 'Annualized Durability, MTTF & Rebuild Windows',
      body: `
        <p>Cloud object stores advertise <em>eleven nines</em> (<code>99.999999999%</code>) of durability. That number comes directly from the race between disk failure hazard rate (<code>λ</code>) and repair rate (<code>μ</code>).</p>
        <ul>
          <li><strong>Birth-Death Markov Chain:</strong> Each failure moves a stripe from state <code>i</code> to <code>i+1</code>; state <code>m+1</code> is absorbing data loss.</li>
          <li><strong>Rebuild Speed Matters Most:</strong> Cutting rebuild time from 24 hours to 4 hours raises MTTF dramatically more than minor disk AFR improvements.</li>
          <li><strong>Cluster Scale Effect:</strong> A single stripe looks ultra-safe, yet thousands of stripes multiply annual cluster-wide failure events linearly.</li>
        </ul>
        <p>Toggle <strong>Parallel Rebuild</strong> and increase <strong>Rebuild Hours</strong> in the EC Lab to watch nines shift in real time.</p>`
    },
    {
      id: 6, level: 'Beginner', est: '6 min', labView: 'fs', labLabel: 'Open Ext4/XFS Lab',
      title: 'Inodes, Direct Pointers & Directory Layout',
      body: `
        <p>UNIX file systems separate a file's <strong>name</strong> (directory entry) from its <strong>metadata</strong> (inode). The inode stores permissions, size, timestamps, and pointers to physical data blocks.</p>
        <ul>
          <li><strong>Classic Ext2/3 Mapping:</strong> 12 direct pointers, followed by single, double, and triple indirect blocks (each holding 1,024 4-byte pointers at 4 KB blocks).</li>
          <li><strong>Lookup Cost:</strong> Reading a huge file traverses up to 3 extra metadata blocks from disk before touching payload bytes.</li>
        </ul>
        <p>Slide <strong>File Size</strong> upward in the Ext4/XFS Lab to see indirect metadata blocks and pointer bytes balloon.</p>`
    },
    {
      id: 7, level: 'Intermediate', est: '6 min', labView: 'fs', labLabel: 'Inspect Extent Tree',
      title: 'Extents in Ext4 & XFS',
      body: `
        <p>Instead of listing every 4 KB block individually, modern file systems group contiguous blocks into <strong>extents</strong>.</p>
        <pre>Extent Descriptor (12 bytes):
  logicalStart (4 B) | length (2 B, max 32,768 blks) | physicalStart (6 B)</pre>
        <ul>
          <li><strong>Inline Efficiency:</strong> An Ext4 inode holds 4 extents directly inside itself (depth 0), mapping up to 512 MB of contiguous data with zero extra metadata reads.</li>
          <li><strong>Fragmentation Impact:</strong> Heavily fragmented files require more extents, deepening the extent B-tree and increasing seek overhead.</li>
        </ul>
        <p>Increase <strong>Fragments</strong> in the Ext4/XFS Lab and compare extent depth against classic indirect pointers.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'fs', labLabel: 'Run Crash Simulator',
      title: 'Journaling Modes & Crash Consistency',
      body: `
        <p>A single file append updates both data blocks and metadata (size, extent pointers, allocation bitmap). Power loss between them risks corrupting the file system.</p>
        <ul>
          <li><strong>data=journal:</strong> Logs both data and metadata before checkpointing. Atomic and safest, but writes data twice (2× write amp).</li>
          <li><strong>data=ordered (default):</strong> Flushes new data blocks to disk <em>first</em>, then commits metadata. Guarantees consistent structure without exposing stale blocks.</li>
          <li><strong>data=writeback:</strong> Commits metadata independently of data flushes — fastest, but a crash can expose zeros or another user's deleted blocks!</li>
        </ul>
        <p>Step through every crash point in the Journaling Simulator to see exact reboot outcomes per mode.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '7 min', labView: 'cow', labLabel: 'Open CoW FS Lab',
      title: 'Copy-on-Write File Systems (ZFS & Btrfs)',
      body: `
        <p>Copy-on-Write (CoW) eliminates in-place overwrites. Every modification allocates a brand-new physical block, updates ancestor pointers up to a new root (uberblock), and commits atomically.</p>
        <ul>
          <li><strong>Zero Write Hole:</strong> A crash mid-TXG leaves the previous root tree untouched and completely consistent.</li>
          <li><strong>Sequential Turning:</strong> Random logical overwrites naturally coalesce into sequential physical writes inside Transaction Groups (TXGs).</li>
        </ul>
        <p>Modify any logical block <code>L0..L5</code> in the CoW Lab and watch the new physical block ID appear with an updated Merkle root hash.</p>`
    },
    {
      id: 10, level: 'Intermediate', est: '6 min', labView: 'cow', labLabel: 'Test Zero-Copy Snapshots',
      title: 'Zero-Copy Snapshots & Refcount Reclamation',
      body: `
        <p>Because old blocks stay untouched while referenced, taking a snapshot is simply freezing the current root pointer — instant and consuming zero extra bytes initially.</p>
        <ul>
          <li><strong>Divergence Only:</strong> Space grows only when live files overwrite shared blocks, pinning old physical blocks to the snapshot.</li>
          <li><strong>Delete Semantics:</strong> Removing a snapshot decrements reference counts and frees <em>only</em> blocks no longer referenced by the live volume or other snapshots.</li>
        </ul>
        <p>Take a snapshot, overwrite <code>L1</code> and <code>L3</code>, note the retained blocks, then delete the snapshot to watch exact unshared blocks reclaim.</p>`
    },
    {
      id: 11, level: 'Advanced', est: '7 min', labView: 'cow', labLabel: 'Inject & Heal Bit-Rot',
      title: 'End-to-End Checksums, Bit-Rot & Self-Healing Scrub',
      body: `
        <p>Silent data corruption (bit-rot, phantom writes, misdirected writes) occurs without disks reporting read errors. ZFS stores each block's checksum in its <strong>parent pointer</strong>, forming a full Merkle tree from root to leaf.</p>
        <ul>
          <li><strong>Detecting Misdirection:</strong> A checksum stored next to data would still validate if the controller returned the wrong block; parent-stored checksums catch it immediately.</li>
          <li><strong>Self-Healing Scrub:</strong> Periodic scrubs traverse every reachable block, verify hashes, and transparently reconstruct bad blocks from healthy mirror/parity copies.</li>
        </ul>
        <p>Inject silent bit-rot onto a physical block in the CoW Lab, observe the broken root integrity badge, then click <strong>Scrub &amp; Heal</strong>.</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '7 min', labView: 'ftl', labLabel: 'Open SSD / FTL Lab',
      title: 'NAND Flash Geometry & Out-of-Place Writes',
      body: `
        <p>Unlike HDDs, NAND flash cannot overwrite a byte in place. Flash reads and programs at the <strong>page</strong> level, yet must erase an entire <strong>block</strong> of many pages back to free state using high voltage.</p>
        <ul>
          <li><strong>FTL (Flash Translation Layer):</strong> Firmware maintains an LBA-to-Physical mapping table (<code>L2P</code>), redirecting overwrites to fresh free pages and marking old copies <code>invalid</code>.</li>
          <li><strong>Asymmetry:</strong> Erasing blocks is slow and wears out floating-gate/charge-trap cells (finite P/E cycles).</li>
        </ul>
        <p>Write and overwrite LBAs in the SSD/FTL Lab to watch the L2P mapping jump across the 6×4 physical page grid.</p>`
    },
    {
      id: 13, level: 'Advanced', est: '8 min', labView: 'ftl', labLabel: 'Measure GC & WAF',
      title: 'Garbage Collection, TRIM & Write Amplification',
      body: `
        <p>When free flash blocks run low, Garbage Collection (GC) picks a victim block, copies all remaining <code>valid</code> pages to a free block, and erases the victim.</p>
        <pre>Write Amplification Factor (WAF) = Flash Writes / Host Writes</pre>
        <ul>
          <li><strong>Why TRIM Matters:</strong> Without <code>TRIM/UNMAP</code>, deleted OS files still look <code>valid</code> to the SSD controller, forcing GC to copy dead garbage repeatedly and inflating WAF.</li>
          <li><strong>Greedy vs Wear-Aware:</strong> Greedy GC minimizes immediate copies (most invalid pages); wear-aware spreads erases evenly across the die.</li>
        </ul>
        <p>Turn <strong>TRIM OFF</strong>, delete LBAs, burst writes, and run GC to observe WAF climb and dead pages linger.</p>`
    },
    {
      id: 14, level: 'Intermediate', est: '7 min', labView: 's3', labLabel: 'Open Object Storage Lab',
      title: 'Object Storage, Flat Namespaces & Prefix Scaling',
      body: `
        <p>Object stores like Amazon S3 ditch hierarchical directory locking for a flat <code>(bucket, key) → blob + metadata</code> namespace accessed over HTTP.</p>
        <ul>
          <li><strong>Strong Consistency:</strong> Modern S3 provides strong read-after-write consistency for PUTs, overwrites, DELETEs, and LISTs.</li>
          <li><strong>Prefix Partitioning:</strong> Throughput scales per key prefix (e.g., ~3,500 PUT / 5,500 GET per second). Hot sequential prefixes throttle until split or hashed.</li>
        </ul>
        <p>Test clustered vs hashed keys in the Object Storage Lab to compare naive prefix routing against FNV-1a distribution.</p>`
    },
    {
      id: 15, level: 'Intermediate', est: '6 min', labView: 's3', labLabel: 'Plan Multipart & Tiers',
      title: 'Multipart Uploads & Lifecycle Cost Optimization',
      body: `
        <p>Uploading multi-gigabyte objects in a single HTTP stream wastes bandwidth whenever a transient socket reset occurs at 95%.</p>
        <ul>
          <li><strong>Multipart Uploads:</strong> Split files into 5 MB–5 GB parts (up to 10,000 parts), upload concurrently, and retry <em>only</em> failed parts before committing the manifest.</li>
          <li><strong>Automated Tiering:</strong> Transition cooling data from <em>Standard</em> → <em>Standard-IA</em> → <em>Glacier Instant</em> → <em>Deep Archive</em> to cut storage bills by 70–90% — watching minimum duration and retrieval fees.</li>
        </ul>
        <p>Simulate a failed part in the Multipart Planner and tune hot/warm/cold sliders in the Lifecycle Calculator.</p>`
    },
    {
      id: 16, level: 'Advanced', est: '8 min', labView: 'dynamo', labLabel: 'Open Dynamo Ring Lab',
      title: 'Consistent Hashing, Quorums & Sloppy Handoff',
      body: `
        <p>Dynamo-style stores place nodes on a circular hash ring. Each key replicates clockwise onto its <code>N</code> primary nodes (preference list). Clients tune durability and latency via write quorum <code>W</code> and read quorum <code>R</code>.</p>
        <ul>
          <li><strong>Quorum Overlap:</strong> Setting <code>W + R &gt; N</code> ensures reads intersect the latest write set under normal operation.</li>
          <li><strong>Sloppy Quorum &amp; Hinted Handoff:</strong> When a primary node goes down, writes spill onto the next healthy fallback node tagged with a hint. Once the primary recovers, hints replay back to heal placement.</li>
        </ul>
        <p>Toggle a primary node <strong>DOWN</strong> in the Dynamo Ring, issue a <code>PUT</code>, inspect the hint badge, then restore the node and click <strong>Replay Hints</strong>.</p>`
    },
    {
      id: 17, level: 'Expert', est: '8 min', labView: 'dynamo', labLabel: 'Run Merkle Anti-Entropy',
      title: 'Merkle Anti-Entropy & Replica Convergence',
      body: `
        <p>Hinted handoff handles brief outages, but long partitions or dropped hints leave replicas silently divergent. Copying whole databases across nodes to compare keys wastes massive bandwidth.</p>
        <ul>
          <li><strong>Hash Tree Exchange:</strong> Each node summarizes key ranges into a Merkle tree. If two roots match, the nodes are synchronized in <strong>1 comparison</strong>.</li>
          <li><strong>Targeted Descent:</strong> On mismatch, peers traverse <em>only</em> differing child branches until reaching the exact divergent leaf bucket — repairing stale keys with minimal traffic.</li>
        </ul>
        <p>Click <strong>Inject Divergence</strong> on a node in the Dynamo Ring Lab, run <strong>Diff Merkle</strong> to highlight the exact divergent leaf, then <strong>Sync Anti-Entropy</strong>.</p>`
    },
    {
      id: 18, level: 'Expert', est: '7 min', labView: 'backup', labLabel: 'Open Backup & GFS Lab',
      title: 'Resilient Backups: 3-2-1-1-0, GFS & RPO/RTO',
      body: `
        <p>Replication copies deletions and ransomware instantaneously. Only independent, immutable, tested backups guarantee survival from human error and cyberattacks.</p>
        <ul>
          <li><strong>3-2-1-1-0 Rule:</strong> 3 copies, 2 media types, 1 offsite, 1 immutable/air-gapped (WORM Object Lock), and 0 restore errors verified by drills.</li>
          <li><strong>GFS &amp; Chains:</strong> Pair daily incrementals with periodic synthetic or full backups to balance deduped storage against restore chain length and <strong>RTO</strong>.</li>
          <li><strong>RPO vs RTO:</strong> RPO bounds tolerable data loss (snapshot/backup cadence); RTO bounds tolerable downtime (restore throughput + chain depth).</li>
        </ul>
        <p>Model your recovery objectives and verify full 3-2-1-1-0 compliance inside the Backup &amp; GFS Calculator.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
