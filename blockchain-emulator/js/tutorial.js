/* ============================================================================
   Blockchain & Web3 Internals Studio — 18-Lesson Beginner-to-Expert Academy
   Pure CS/cryptography/distributed-consensus focus. No quizzes; no leading
   numbers in lesson titles.
   ============================================================================ */
window.CHAIN_TUTORIAL = [
  {
    id: 1,
    level: "Beginner",
    title: "What a Blockchain Actually Is",
    lab: "chain",
    summary: "An append-only replicated state machine built from hash links, signatures, and consensus.",
    html: `
      <h3>What a Blockchain Actually Is</h3>
      <p>Strip away the marketing and a blockchain is a classic computer science data structure: an <strong>append-only, hash-linked log replicated across mutually distrusting nodes</strong>.</p>
      <pre>  [ Block #0 ]  <── prevHash ── [ Block #1 ]  <── prevHash ── [ Block #2 ]
  hash: 00a9f...                prev: 00a9f...                prev: 004c1...
  data: Genesis                 hash: 004c1...                hash: 00e7b...</pre>
      <p>Three pillars combine to make it tamper-evident without a central database admin:</p>
      <ul>
        <li><strong>Cryptography:</strong> One-way hashes (SHA-256) lock block contents; digital signatures (ECDSA) authorize transfers.</li>
        <li><strong>Peer-to-Peer Gossip:</strong> Every full node independently validates blocks and propagates valid state.</li>
        <li><strong>Consensus &amp; Sybil Resistance:</strong> PoW, PoS, or BFT decides which competing block extends the canonical chain.</li>
      </ul>
      <div class="callout"><strong>Mental Model:</strong> A normal SQL database trusts one operator not to rewrite history. A blockchain makes rewriting history <em>cryptographically obvious</em> and <em>economically prohibitive</em>.</div>`
  },
  {
    id: 2,
    level: "Beginner",
    title: "Cryptographic Hash Functions & Avalanche",
    lab: "chain",
    summary: "FIPS 180-4 SHA-256, collision resistance, pre-image resistance, and the 50% bit-flip avalanche.",
    html: `
      <h3>Cryptographic Hash Functions &amp; Avalanche</h3>
      <p>A cryptographic hash function maps arbitrary bytes to a fixed 256-bit digest (64 hex characters). Blockchains rely on three hardness properties:</p>
      <ol>
        <li><strong>Pre-image resistance:</strong> Given <code>h</code>, infeasible to recover input <code>m</code> such that <code>SHA-256(m) = h</code>.</li>
        <li><strong>Second pre-image resistance:</strong> Given <code>m₁</code>, infeasible to find a different <code>m₂</code> with the same hash.</li>
        <li><strong>Collision resistance:</strong> Infeasible to find <em>any</em> pair <code>m₁ ≠ m₂</code> with the same hash (birthday bound ~2¹²⁸ work for SHA-256).</li>
      </ol>
      <h4>Why Avalanche Matters</h4>
      <p>Changing a single comma or digit in Block #1 flips ~50% of its SHA-256 bits unpredictably. Because Block #2 embeds Block #1's hash in <code>prevHash</code>, Block #2's hash also changes — cascading through the entire chain.</p>
      <p>Try editing 1 character in the <strong>Hash-Linked Chain</strong> lab and watch every downstream block immediately turn <code>INVALID</code>.</p>`
  },
  {
    id: 3,
    level: "Beginner",
    title: "Block Headers, prevHash & Tamper Evidence",
    lab: "chain",
    summary: "Inside an 80-byte block header and why changing historical data breaks every successor.",
    html: `
      <h3>Block Headers, prevHash &amp; Tamper Evidence</h3>
      <p>Full blocks can be megabytes large, but miners only hash a tiny fixed-size <strong>block header</strong>:</p>
      <pre>Header = {
  version:     4 bytes
  prevHash:    32 bytes  // SHA-256 digest of parent header
  merkleRoot:  32 bytes  // Root hash summarizing ALL transactions
  timestamp:   4 bytes
  bits/target: 4 bytes   // Difficulty ceiling
  nonce:       4 bytes   // Counter iterated during mining
}</pre>
      <p>Because <code>prevHash</code> chains backwards to Block #0 (Genesis), altering any byte in an old transaction changes:</p>
      <ul>
        <li>the leaf hash in the Merkle tree,</li>
        <li>the <code>merkleRoot</code> in that block's header,</li>
        <li>that block's SHA-256 hash (breaking its PoW target), and</li>
        <li>every subsequent block's <code>prevHash</code> link.</li>
      </ul>`
  },
  {
    id: 4,
    level: "Beginner",
    title: "Proof-of-Work & Nonce Mining",
    lab: "chain",
    summary: "Finding a nonce so H(header) starts with leading zeros — hard to produce, trivial to verify.",
    html: `
      <h3>Proof-of-Work &amp; Nonce Mining</h3>
      <p>If anyone could instantaneously recompute valid hashes, an attacker could rewrite Block #1 and re-hash Blocks #2..#100 in milliseconds. <strong>Proof-of-Work (PoW)</strong> attaches a computational cost: find a <code>nonce</code> such that:</p>
      <pre>SHA-256(index | timestamp | data | prevHash | nonce) &lt; target</pre>
      <p>In hexadecimal, each required leading zero multiplies the expected work by <strong>16×</strong>:</p>
      <ul>
        <li><code>1</code> leading zero (<code>0...</code>): ~16 attempts on average</li>
        <li><code>2</code> leading zeros (<code>00...</code>): ~256 attempts</li>
        <li><code>3</code> leading zeros (<code>000...</code>): ~4,096 attempts</li>
        <li><code>4</code> leading zeros (<code>0000...</code>): ~65,536 attempts</li>
      </ul>
      <div class="callout ok"><strong>Asymmetry:</strong> Finding a valid nonce takes brute-force trial and error; verifying it takes <strong>1 single hash call</strong>.</div>`
  },
  {
    id: 5,
    level: "Beginner",
    title: "Merkle Trees & Odd-Leaf Duplication",
    lab: "merkle",
    summary: "Compressing thousands of transactions into one 32-byte root hash via pairwise hashing.",
    html: `
      <h3>Merkle Trees &amp; Odd-Leaf Duplication</h3>
      <p>A <strong>binary Merkle tree</strong> hashes pairs of nodes bottom-up until a single 32-byte <code>Merkle Root</code> remains:</p>
      <pre>               Root = H(H01 || H23)
               /                  \\
       H01 = H(H0 || H1)     H23 = H(H2 || H3)
          /        \\            /        \\
       H(tx0)    H(tx1)      H(tx2)    H(tx3)</pre>
      <h4>Handling Odd Numbers of Nodes</h4>
      <p>Bitcoin's Merkle construction requires pairs at every level. If a level has an odd count (e.g., 5 transactions), the last node is <strong>duplicated and hashed with itself</strong>: <code>H(H4 || H4)</code>.</p>
      <p>This guarantees a complete binary reduction down to exactly one root hash. Explore 5 or 7 transactions in the <strong>Merkle Tree &amp; SPV</strong> lab to see the duplicated edge clearly highlighted.</p>`
  },
  {
    id: 6,
    level: "Beginner",
    title: "SPV Inclusion Proofs in Logarithmic Time",
    lab: "merkle",
    summary: "How lightweight wallets verify a transaction exists without downloading gigabytes of blocks.",
    html: `
      <h3>SPV Inclusion Proofs in Logarithmic Time</h3>
      <p>With <strong>Simplified Payment Verification (SPV)</strong>, a light client only downloads block headers (80 bytes/block). To prove <code>tx₂</code> is inside a block containing <strong>4,096 transactions</strong>, a full node sends just <strong>log₂(4096) = 12 sibling hashes</strong> (384 bytes) instead of the entire megabyte block!</p>
      <pre>Verify(tx2, proof = [(R, H3), (L, H01)], expectedRoot):
  h = H(tx2)
  h = H(h || H3)        // sibling on Right
  h = H(H01 || h)       // sibling on Left
  return h == expectedRoot</pre>
      <p>Notice that L/R order is critical because SHA-256 is <strong>not commutative</strong>: <code>H(A || B) ≠ H(B || A)</code>. Tampering a single character in <code>tx₂</code> completely changes the recomputed root and fails verification instantly.</p>`
  },
  {
    id: 7,
    level: "Intermediate",
    title: "UTXO Model & Supply Conservation",
    lab: "utxo",
    summary: "Why Bitcoin tracks unspent outputs instead of mutable account balances.",
    html: `
      <h3>UTXO Model &amp; Supply Conservation</h3>
      <p>Bitcoin does not store a row saying <code>Alice: 70 BTC</code>. Instead, it stores a set of <strong>Unspent Transaction Outputs (UTXOs)</strong> — think of them like digital bills that must be spent whole:</p>
      <pre>Alice holds UTXOs: [20] and [50]
To send 25 BTC to Bob (fee: 1 BTC):
  Inputs:  utxo_02 (20) + utxo_01 (50)  => Σinputs = 70
  Outputs: Bob (25) + Alice change (44) => Σoutputs = 69
  Fee (implicit to miner): 70 - 69 = 1 BTC</pre>
      <div class="callout"><strong>Conservation Invariant:</strong> Every valid non-coinbase transaction satisfies <code>Σinputs == Σoutputs + fee</code>, and every input outpoint can transition from <code>unspent → spent</code> at most once.</div>
      <p>Try spending a consumed UTXO again in the <strong>UTXO vs Account</strong> lab to see instant double-spend rejection.</p>`
  },
  {
    id: 8,
    level: "Intermediate",
    title: "Account Model & Nonce Replay Protection",
    lab: "utxo",
    summary: "Ethereum's global state map, balance mutations, and monotonic nonces.",
    html: `
      <h3>Account Model &amp; Nonce Replay Protection</h3>
      <p>Ethereum models state like a bank ledger: each address maps to <code>{ nonce, balance, storageRoot, codeHash }</code>. Transfers subtract from the sender and add to the recipient directly — no change output needed.</p>
      <h4>Why Nonces Are Mandatory</h4>
      <p>Without a nonce, Alice's signed message <em>"Pay Bob 5 ETH"</em> could be captured and re-broadcast ten times until Alice is drained (a <strong>replay attack</strong>). Ethereum requires:</p>
      <pre>tx.nonce == state.accounts[sender].nonce</pre>
      <p>Each accepted transaction increments the account nonce strictly by <code>+1</code>. Cross-chain replay is prevented by EIP-155 mixing <code>chainId</code> into the signed payload.</p>`
  },
  {
    id: 9,
    level: "Intermediate",
    title: "Peer-to-Peer Gossip & Propagation Delay",
    lab: "p2p",
    summary: "Epidemic message flooding, compact block relay, and why latency causes natural forks.",
    html: `
      <h3>Peer-to-Peer Gossip &amp; Propagation Delay</h3>
      <p>Public blockchains have no central broker. Nodes maintain persistent connections to ~8–125 peers and spread new transactions and blocks via a <strong>gossip protocol</strong>:</p>
      <ol>
        <li>Node A mines or receives a valid block and validates PoW + every tx.</li>
        <li>Node A sends an inventory announcement (<code>inv</code>) containing the block hash to neighbors.</li>
        <li>Neighbors that lack the block request it (<code>getdata</code>), validate it, and forward onward.</li>
      </ol>
      <p>Information travels at finite network speed. If Node B across the globe mines a competing block at the same height before Node A's block arrives, the network temporarily splits into a <strong>fork</strong>.</p>`
  },
  {
    id: 10,
    level: "Intermediate",
    title: "Network Partitions, Forks & Orphan Blocks",
    lab: "p2p",
    summary: "Longest/heaviest chain convergence, chain reorganizations, and returning orphan txs to mempool.",
    html: `
      <h3>Network Partitions, Forks &amp; Orphan Blocks</h3>
      <p>When a network partition isolates two clusters, both sides keep mining independently — creating diverging branches. Once the partition heals, Nakamoto consensus resolves the fork deterministically:</p>
      <div class="callout"><strong>Fork Choice Rule:</strong> Nodes follow the valid chain with the <strong>greatest cumulative Proof-of-Work</strong> (visually approximated by longest chain when difficulty is equal). Equal-height ties break deterministically until one branch mines ahead.</div>
      <p>Blocks on the losing branch become <strong>orphaned / stale</strong>. Crucially, valid transactions that were only inside the orphaned block are <strong>not lost</strong> — nodes return them back to the mempool for inclusion in a future canonical block.</p>
      <p>Use the <strong>P2P Gossip &amp; Fork</strong> lab to partition the 6-node graph, mine competing tips, heal the link, and inspect the automatic reorg.</p>`
  },
  {
    id: 11,
    level: "Intermediate",
    title: "Mempool Dynamics & Fee-Rate Markets",
    lab: "mempool",
    summary: "Block space scarcity, sat/vB sorting, and why FIFO loses money for miners.",
    html: `
      <h3>Mempool Dynamics &amp; Fee-Rate Markets</h3>
      <p>Each node keeps valid unconfirmed transactions in its local RAM <strong>mempool</strong>. Because blocks have a strict size/weight ceiling (e.g., 4M weight units ≈ 1 MB vB in Bitcoin, or a gas limit in Ethereum), block producers maximize revenue by greedily packing the highest <strong>fee rate</strong>:</p>
      <pre>feeRate = feeSats / vsize   (sat/vB)</pre>
      <p>Compare <strong>Greedy Fee-Rate</strong> vs <strong>FIFO (First-In, First-Out)</strong> in the <strong>Mempool &amp; Block Builder</strong> lab: a huge low-fee transaction arriving early wastes scarce block space under FIFO, lowering total miner revenue and pushing high-urgency users into later blocks.</p>`
  },
  {
    id: 12,
    level: "Intermediate",
    title: "EIP-1559 Base Fee, Tip & Fee Burn",
    lab: "contract",
    summary: "How algorithmic fee elasticity smooths congestion and separates base fee burn from priority tips.",
    html: `
      <h3>EIP-1559 Base Fee, Tip &amp; Fee Burn</h3>
      <p>Legacy first-price gas auctions made users overpay blindly. Ethereum's <strong>EIP-1559</strong> splits gas price into two components:</p>
      <ul>
        <li><strong>Base Fee (burned):</strong> Protocol-computed per block. When a block uses more than <code>gasTarget</code> (50% of max gas), the next block's base fee rises by up to <strong>+12.5%</strong>; when under target, it drops by up to <strong>−12.5%</strong>.</li>
        <li><strong>Priority Fee / Tip (to validator):</strong> Optional reward compensating the validator for including your tx ahead of others.</li>
        <li><strong>Max Fee:</strong> Upper cap the user agrees to pay; any excess <code>maxFee − (baseFee + tip)</code> is refunded automatically.</li>
      </ul>
      <pre>nextBaseFee = baseFee × (1 + 0.125 × (parentGasUsed - target) / target)</pre>`
  },
  {
    id: 13,
    level: "Expert",
    title: "EVM Execution & Reentrancy Vulnerabilities",
    lab: "contract",
    summary: "Why calling an untrusted external address before updating storage drains vaults.",
    html: `
      <h3>EVM Execution &amp; Reentrancy Vulnerabilities</h3>
      <p>In the EVM, sending ETH with <code>msg.sender.call{value: amt}("")</code> hands <strong>execution control</strong> to the recipient's <code>receive()</code> fallback function before the caller finishes executing.</p>
      <pre>// VULNERABLE (DAO-style bug):
uint amt = balances[msg.sender];
require(amt > 0);
(bool ok, ) = msg.sender.call{value: amt}(""); // ← Re-enters here!
balances[msg.sender] = 0;                     // ← TOO LATE!</pre>
      <p>Because <code>balances[msg.sender]</code> is still non-zero during the callback, the attacker recursively calls <code>withdraw()</code> over and over until the contract hits 0 ETH. Step through the call stack inside the <strong>Smart Contract Sandbox</strong> to watch the drain happen frame by frame.</p>`
  },
  {
    id: 14,
    level: "Expert",
    title: "Checks-Effects-Interactions & ReentrancyGuard",
    lab: "contract",
    summary: "Hardening stateful contracts against single-function and cross-function reentrancy.",
    html: `
      <h3>Checks-Effects-Interactions &amp; ReentrancyGuard</h3>
      <p>Two complementary defenses completely neutralize classic reentrancy:</p>
      <ol>
        <li><strong>Checks-Effects-Interactions (CEI):</strong> Always validate preconditions (<code>require</code>), mutate all contract storage (<code>balances[msg.sender] = 0</code>), and perform external <code>CALL</code>s <em>last</em>.</li>
        <li><strong>Mutex Lock (<code>nonReentrant</code>):</strong> A boolean/uint guard flips to <code>LOCKED</code> on entry and reverts any nested re-entry across functions sharing the same state.</li>
      </ol>
      <pre>// SAFE:
function withdraw() external nonReentrant {
  uint amt = balances[msg.sender];
  require(amt > 0, "Empty");      // 1. CHECK
  balances[msg.sender] = 0;       // 2. EFFECT
  (bool ok,) = msg.sender.call{value: amt}(""); // 3. INTERACT
  require(ok, "Transfer failed");
}</pre>`
  },
  {
    id: 15,
    level: "Expert",
    title: "Probabilistic Finality & Nakamoto Double-Spend Math",
    lab: "consensus",
    summary: "Quantifying the 6-confirmation rule with the Bitcoin whitepaper's Poisson gambler's-ruin curve.",
    html: `
      <h3>Probabilistic Finality &amp; Nakamoto Double-Spend Math</h3>
      <p>PoW chains never declare an absolute mathematical stop — finality is <strong>probabilistic</strong>. If an attacker holds hashrate fraction <code>q &lt; 0.5</code> while honest miners hold <code>p = 1 − q</code>, the chance the attacker catches up after <code>z</code> confirmations decays exponentially:</p>
      <pre>λ = z · (q / p)
P(catch up) = 1 − Σ_{k=0..z} (λ^k · e^(−λ) / k!) · (1 − (q / p)^(z − k))</pre>
      <p>At <code>q = 0.10</code> (10% attacker hashrate) and <code>z = 6</code> confirmations, success probability drops to <strong>~0.024%</strong>. At <code>q = 0.30</code>, 6 confirmations still leaves ~<strong>17.7%</strong> risk — why large exchanges require more confirmations during volatile hashrate events.</p>`
  },
  {
    id: 16,
    level: "Expert",
    title: "Proof-of-Stake Finality, Attestations & Slashing",
    lab: "consensus",
    summary: "Supermajority 2/3 checkpoints, inactivity leaks, and punishing double-signing equivocation.",
    html: `
      <h3>Proof-of-Stake Finality, Attestations &amp; Slashing</h3>
      <p>Instead of burning electricity, PoS protocols lock capital as collateral. Validators attest to checkpoints each epoch:</p>
      <ul>
        <li><strong>2/3 Supermajority (≥ 66.67% stake):</strong> Justifies and then finalizes checkpoints with <strong>economic finality</strong>.</li>
        <li><strong>Inactivity Leak:</strong> Offline validators gradually bleed stake if finality stalls, allowing remaining online validators to regain 2/3.</li>
        <li><strong>Slashing (Equivocation):</strong> Signing two conflicting blocks/votes for the same slot is cryptographically provable fraud. The protocol burns a base penalty (<code>1/32</code> stake) plus a <em>correlation penalty</em> that scales up to <strong>100%</strong> if many validators attack together!</li>
      </ul>
      <p>Toggle validators offline or double-signing inside the <strong>Consensus Comparator</strong> lab to observe finality loss and slashing math.</p>`
  },
  {
    id: 17,
    level: "Expert",
    title: "Classical BFT & The FLP / CAP Trade-Off",
    lab: "consensus",
    summary: "Why deterministic BFT tolerates f < n/3 malicious nodes and favors safety over liveness under partitions.",
    html: `
      <h3>Classical BFT &amp; The FLP / CAP Trade-Off</h3>
      <p>Byzantine Fault Tolerant algorithms like <strong>PBFT</strong>, <strong>Tendermint</strong>, and <strong>HotStuff</strong> achieve instant single-block finality using two phases of voting (<code>prevote</code> / <code>precommit</code>). Why the <code>n ≥ 3f + 1</code> bound?</p>
      <pre>Any two quorums of size ⌈2n/3⌉ must intersect in at least f + 1 nodes.
Since at most f nodes are Byzantine, at least 1 HONEST node sits in
the intersection — preventing two conflicting blocks from finalizing!</pre>
      <div class="callout warn"><strong>CAP Trade-Off:</strong> Under a network partition, BFT halts (chooses <strong>Consistency/Safety</strong> over Availability), whereas Nakamoto PoW keeps producing forked blocks on both sides (chooses <strong>Availability/Liveness</strong> until healed).</div>`
  },
  {
    id: 18,
    level: "Expert",
    title: "Elliptic Curve Keys, Addresses & ECDSA Signing",
    lab: "keys",
    summary: "One-way scalar multiplication on secp256k1, checksummed addresses, and signature verification.",
    html: `
      <h3>Elliptic Curve Keys, Addresses &amp; ECDSA Signing</h3>
      <p>Ownership on Bitcoin and Ethereum derives from one-way math on the <strong>secp256k1</strong> curve <code>y² ≡ x³ + 7 (mod p)</code>:</p>
      <pre>Private Key d  (random 256-bit integer in [1, n-1])
      │  scalar multiply: Q = d · G  (one-way: ECDLP is intractable)
      ▼
Public Key Q   (x, y point; compressed 33 bytes: 02/03 || x)
      │  hash (Keccak-256 on ETH; SHA-256 + RIPEMD-160 on BTC)
      ▼
Address        (last 20 bytes, mixed-case checksummed)</pre>
      <h4>ECDSA Verification Equation</h4>
      <p>Given digest <code>z = H(msg)</code> and signature <code>(r, s)</code>, anyone computes <code>w = s⁻¹ mod n</code>, <code>u₁ = z·w</code>, <code>u₂ = r·w</code>, and checks <code>(u₁·G + u₂·Q).x mod n == r</code>. Changing even 1 character of the amount or recipient scrambles <code>z</code> and breaks the equation instantly!</p>
      <div class="callout warn"><strong>Critical Implementation Pitfall:</strong> Production ECDSA must use <strong>constant-time arithmetic</strong> and <strong>RFC-6979 deterministic nonces</strong>. Reusing nonce <code>k</code> across two signatures lets anyone recover private key <code>d</code> via basic algebra.</div>`
  }
];
