/* ============================================================================
   Blockchain & Web3 Internals Studio — Searchable Reference Data
   Zero hype; pure CS, cryptography, distributed systems & protocol specs.
   ============================================================================ */
window.CHAIN_REFERENCE = [
  {
    id: "consensus",
    title: "Consensus Mechanisms Comparison",
    columns: ["Protocol", "Sybil Resistance", "Finality", "Fault Tolerance", "Typical Throughput", "Primary Trade-off"],
    rows: [
      ["PoW (Nakamoto)", "Proof-of-Work / ASIC energy", "Probabilistic (~6 blocks / 60m)", "< 50% hashrate", "~7 TPS (L1)", "Open & battle-tested, high energy cost"],
      ["PoS (Gasper / FFG)", "Staked capital + slashing", "Economic (~12.8m / 2 epochs)", "< 33.3% safety / < 50% liveness", "~15–30 TPS (L1) + L2", "Low energy, wealth-concentration & weak subjectivity"],
      ["PBFT / Tendermint", "Bonded validator set", "Instant deterministic (~1–3 s)", "f < n/3 Byzantine", "1,000–10,000+ TPS", "Fast finality, O(n²) message overhead limits node count"],
      ["HotStuff", "Bonded validator set", "Deterministic (linear view change)", "f < n/3 Byzantine", "5,000+ TPS", "Leader-pipelined O(n) messages, higher latency per round"],
      ["Raft / Paxos", "Closed cluster identity", "Crash-fault deterministic", "f < n/2 crash faults ONLY", "10,000–100,000+ TPS", "NOT Byzantine-fault-tolerant (assumes honest nodes)"]
    ]
  },
  {
    id: "crypto",
    title: "Cryptographic Primitives in Blockchains",
    columns: ["Primitive", "Output / Key Size", "Where Used", "Security Note"],
    rows: [
      ["SHA-256 (FIPS 180-4)", "256-bit (64 hex)", "Bitcoin PoW (double-SHA-256), Merkle trees", "Collision bound ~2¹²⁸; immune to MD5/SHA-1 breaks"],
      ["Keccak-256", "256-bit (64 hex)", "Ethereum addresses, tx hashes, storage slots", "Pre-NIST padding (differs from FIPS SHA3-256)"],
      ["RIPEMD-160", "160-bit (40 hex)", "Bitcoin HASH160 = RIPEMD160(SHA256(pub))", "Shortens P2PKH / P2WPKH addresses to 20 bytes"],
      ["ECDSA (secp256k1)", "256-bit priv / 33B comp pub", "Bitcoin & Ethereum tx signatures", "Reusing nonce k INSTANTLY leaks the private key!"],
      ["Schnorr (BIP-340)", "64-byte sig", "Bitcoin Taproot (P2TR)", "Linearity enables MuSig2 key/signature aggregation"],
      ["BLS12-381", "48B pub / 96B sig", "Ethereum PoS validator attestations", "Aggregates thousands of signatures into 1 pairing check"]
    ]
  },
  {
    id: "models",
    title: "Bitcoin UTXO vs Ethereum Account State Model",
    columns: ["Dimension", "Bitcoin (UTXO)", "Ethereum (Account)"],
    rows: [
      ["State Unit", "Unspent transaction outputs (coins)", "Account map: address -> (nonce, balance, code, storage)"],
      ["Balance Lookup", "Sum all unspent UTXOs owned by scripts", "O(1) read of account.balance"],
      ["Replay Protection", "Unique outpoint (txid, vout) spent once", "Strict monotonic account nonce (0, 1, 2, …)"],
      ["Change Handling", "Explicit change output back to sender", "Implicit balance subtraction + refund"],
      ["Parallelism", "Disjoint UTXOs validate independently", "Shared mutable state requires conflict tracking"],
      ["Smart Contracts", "Stateless predicate scripts (Bitcoin Script)", "Stateful Turing-complete EVM bytecode"]
    ]
  },
  {
    id: "evm_gas",
    title: "Common EVM Opcodes & Gas Model",
    columns: ["Operation / Opcode", "Approx Gas", "Category", "Why It Matters"],
    rows: [
      ["Base tx intrinsic fee", "21,000", "Transaction", "Minimum cost of a plain ETH transfer"],
      ["ADD / SUB / MUL", "3 – 5", "ALU", "Cheap 256-bit register/stack arithmetic"],
      ["KECCAK256", "30 + 6/word", "Crypto", "Used for mapping slot keys & event signatures"],
      ["SLOAD (cold / warm)", "2,100 / 100", "Storage", "Reading state trie from disk dominates latency"],
      ["SSTORE (0→nonzero)", "20,000", "Storage", "Allocating new persistent slot is most expensive"],
      ["CALL (value transfer)", "2,300+ stipend", "External", "Transfers control to callee — reentrancy vector!"],
      ["EIP-1559 Base Fee", "Dynamic ±12.5%", "Fee Market", "Burned each block to target 50% gas utilization"]
    ]
  },
  {
    id: "security",
    title: "Smart Contract Security Vulnerabilities & Mitigations",
    columns: ["Vulnerability", "Root Cause", "Primary Fix"],
    rows: [
      ["Reentrancy (DAO-style)", "External CALL before updating contract balance/state", "Checks-Effects-Interactions (CEI) + ReentrancyGuard"],
      ["Integer Overflow", "Unchecked uint wraparound (pre-Solidity 0.8)", "Solidity >= 0.8 checked math or SafeMath"],
      ["Replay Attack", "Missing nonce or chainId in signed message", "Include monotonic nonce + EIP-155 chainId + EIP-712 domain"],
      ["Front-Running / MEV", "Public mempool reveals profitable pending tx", "Commit-reveal, batch auctions, private orderflow"],
      ["Access Control Bug", "Missing onlyOwner / role modifier on privileged fn", "Explicit RBAC checks + immutable initializers"],
      ["Oracle Manipulation", "Spot DEX price read inside single atomic tx", "TWAP or decentralized multi-source median feeds"]
    ]
  },
  {
    id: "glossary",
    title: "Blockchain & Distributed Ledger Glossary",
    columns: ["Term", "Definition"],
    rows: [
      ["Block Header", "Compact metadata (~80B in Bitcoin): version, prevHash, merkleRoot, timestamp, target/bits, nonce."],
      ["Byzantine Fault", "A node that fails arbitrarily or maliciously (drops, lies, or sends conflicting messages)."],
      ["Coinbase Tx", "First tx of a block; mints block subsidy + collects transaction fees with no prior input."],
      ["Difficulty Target", "Numeric ceiling H(header) <= T; more leading zeros means exponentially more hash attempts."],
      ["Double-Spend", "Attempting to spend the same unit of value in two conflicting transactions."],
      ["Epoch / Slot", "PoS time units: Ethereum groups 32 slots (12 s each) into one 6.4-minute epoch."],
      ["Equivocation", "Signing two conflicting blocks/votes at the same height/slot (triggers PoS slashing)."],
      ["Finality", "Guarantee that a confirmed block cannot be reverted without astronomical cost or safety break."],
      ["Fork / Reorg", "Competing tips diverge; nodes adopt the heaviest/longest chain and orphan the losing branch."],
      ["Gossip Protocol", "Epidemic P2P broadcast where nodes forward new blocks/txs to connected peers hop-by-hop."],
      ["Mempool", "Per-node RAM pool of valid, unconfirmed transactions awaiting inclusion by a block producer."],
      ["Merkle Proof (SPV)", "O(log n) sibling hashes proving a tx sits inside a block header's Merkle root."],
      ["Nonce", "In PoW: counter varied to meet target. In Ethereum: sender's monotonic tx sequence number."],
      ["Orphan / Stale Block", "Valid block excluded from canonical chain because a competing branch grew heavier/longer."],
      ["Slashing", "Protocol penalty destroying part or all of a PoS validator's stake for provable misbehavior."],
      ["UTXO", "Unspent Transaction Output — indivisible coin record consumed completely when spent."]
    ]
  }
];
