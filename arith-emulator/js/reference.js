/* ============================================================================
   Computer Arithmetic, ECC & OoO Studio — Searchable Reference Data
   Exports: window.ARITH_REFERENCE
   ============================================================================ */
window.ARITH_REFERENCE = [
  {
    id: "booth",
    title: "Booth's Signed Multiplication Rules",
    columns: ["(Q0, Q-1)", "Bit Transition", "Operation on Accumulator A", "Then Shift"],
    rows: [
      ["0 0", "Inside a run of 0s", "NOP (no add/sub)", "Arithmetic Right Shift [A | Q | Q-1]"],
      ["0 1", "End of a run of 1s", "A = A + M", "Arithmetic Right Shift [A | Q | Q-1]"],
      ["1 0", "Start of a run of 1s", "A = A - M", "Arithmetic Right Shift [A | Q | Q-1]"],
      ["1 1", "Inside a run of 1s", "NOP (no add/sub)", "Arithmetic Right Shift [A | Q | Q-1]"]
    ]
  },
  {
    id: "division",
    title: "Restoring vs Non-Restoring Unsigned Division",
    columns: ["Algorithm", "Each Step", "When A < 0", "Final Correction", "Avg Add/Sub Ops"],
    rows: [
      ["Restoring", "Shift [A,Q] left; trial A = A - M", "Set Q0 = 0, restore A = A + M", "Never needed", "~1.5n (n sub + ~0.5n restore)"],
      ["Non-Restoring", "If A>=0: shift, A-M; else: shift, A+M", "Set Q0 = 0 (skip restore!)", "If final A < 0: A = A + M", "n (+1 optional fix)"],
      ["SRT (Radix-4)", "Redundant digits {-2,-1,0,+1,+2}", "Quotient lookup table (PD plot)", "On-the-fly convert", "~n/2 iterations"]
    ]
  },
  {
    id: "adders",
    title: "Adder & Multiplier Gate-Delay Models (Unit Gate Delays Δ)",
    columns: ["Structure", "Complexity", "Formula (n bits)", "16-bit", "32-bit", "64-bit"],
    rows: [
      ["Ripple-Carry (RCA)", "O(n)", "2n + 1", "33 Δ", "65 Δ", "129 Δ"],
      ["Hierarchical 4-bit CLA", "O(log4 n)", "4 * ceil(log4 n)", "8 Δ", "12 Δ", "12 Δ"],
      ["Kogge-Stone Prefix", "O(log2 n)", "2 * ceil(log2 n) + 2", "10 Δ", "12 Δ", "14 Δ"],
      ["3:2 CSA Layer (per stage)", "O(1)", "2 Δ (carry-free!)", "2 Δ", "2 Δ", "2 Δ"],
      ["Wallace Tree (CSA + CLA)", "O(log n)", "2 * CSA_stages + CLA", "20 Δ", "28 Δ", "32 Δ"],
      ["Ripple Array Multiplier", "O(n²)", "(n - 1) * 2n + 1", "481 Δ", "1,985 Δ", "8,065 Δ"]
    ]
  },
  {
    id: "crc",
    title: "Standard CRC Generator Polynomials",
    columns: ["Standard", "Degree", "Normal Hex", "Polynomial Equation", "Common Uses"],
    rows: [
      ["CRC-4 (ITU)", "4", "0x3", "x⁴ + x + 1 (10011)", "G.704 framing, compact trace demos"],
      ["CRC-8 (SMBus)", "8", "0x07", "x⁸ + x² + x + 1", "ATM HEC, SMBus, I²C sensors"],
      ["CRC-16-CCITT", "16", "0x1021", "x¹⁶ + x¹² + x⁵ + 1", "X.25, Bluetooth, SD cards, HDLC"],
      ["CRC-32 (IEEE 802.3)", "32", "0x04C11DB7", "x³²+x²⁶+x²³+x²²+x¹⁶+x¹²+x¹¹+x¹⁰+x⁸+x⁷+x⁵+x⁴+x²+x+1", "Ethernet, ZIP, PNG, gzip, SATA"],
      ["CRC-32C (Castagnoli)", "32", "0x1EDC6F41", "Hardware SSE4.2 / ARM CRC", "iSCSI, ext4, RocksDB, gRPC, SCTP"]
    ]
  },
  {
    id: "hamming",
    title: "Hamming (7,4) & SECDED (8,4) Bit Positions & Syndrome",
    columns: ["Bit Index", "Label", "Role", "Covered By Parity", "Parity Equation (Even)"],
    rows: [
      ["0", "p0", "Overall parity (SECDED)", "All bits 0..7", "p0 = p1 ⊕ p2 ⊕ d1 ⊕ p4 ⊕ d2 ⊕ d3 ⊕ d4"],
      ["1 (001)", "p1", "Parity bit 1", "Positions with bit 0 = 1 (1,3,5,7)", "p1 = d1 ⊕ d2 ⊕ d4"],
      ["2 (010)", "p2", "Parity bit 2", "Positions with bit 1 = 1 (2,3,6,7)", "p2 = d1 ⊕ d3 ⊕ d4"],
      ["3 (011)", "d1", "Data bit 1", "p1, p2, p0", "—"],
      ["4 (100)", "p4", "Parity bit 4", "Positions with bit 2 = 1 (4,5,6,7)", "p4 = d2 ⊕ d3 ⊕ d4"],
      ["5 (101)", "d2", "Data bit 2", "p1, p4, p0", "—"],
      ["6 (110)", "d3", "Data bit 3", "p2, p4, p0", "—"],
      ["7 (111)", "d4", "Data bit 4", "p1, p2, p4, p0", "—"]
    ]
  },
  {
    id: "secded",
    title: "SECDED Decoding Decision Table",
    columns: ["Syndrome (s4 s2 s1)", "Overall Parity P", "Diagnosis", "Action"],
    rows: [
      ["000", "0", "No error", "Accept codeword as-is"],
      ["≠ 000", "1", "Single-bit error at index = syndrome", "Flip bit at index (SEC)"],
      ["000", "1", "Error in overall parity bit p0 (pos 0)", "Flip p0; data bits intact"],
      ["≠ 000", "0", "Double-bit error (uncorrectable)", "Raise exception / ECC scrub alert (DED)"]
    ]
  },
  {
    id: "tomasulo",
    title: "Tomasulo Out-of-Order Structures & Hazards",
    columns: ["Structure", "Full Name", "Primary Job", "Hazard Solved"],
    rows: [
      ["RAT", "Register Alias Table", "Maps architectural regs (F0..F14) to producing ROB tag", "WAR & WAW (register renaming)"],
      ["RS", "Reservation Stations", "Hold ops + operands (Vj/Vk) or producer tags (Qj/Qk)", "Dynamic scheduling / structural decoupling"],
      ["CDB", "Common Data Bus", "Broadcasts (ROB tag, value) to ROB & waiting RS entries", "Low-latency RAW wakeup"],
      ["ROB", "Reorder Buffer", "Circular FIFO retiring instructions strictly in program order", "Precise exceptions & WAW safety"],
      ["ARF", "Architectural Reg File", "Committed ground-truth register state visible to software", "Updated ONLY at ROB head commit"]
    ]
  },
  {
    id: "floats",
    title: "IEEE 754, BFloat16 & FP8 Format Comparison",
    columns: ["Format", "Layout (S|E|M)", "Bias", "Max Finite", "Min Normal", "Primary Use"],
    rows: [
      ["FP32", "1 | 8 | 23 (32b)", "127", "3.40×10³⁸", "1.18×10⁻³⁸", "General compute, master weights"],
      ["BFloat16", "1 | 8 | 7 (16b)", "127", "3.39×10³⁸", "1.18×10⁻³⁸", "LLM training on GPUs/TPUs (FP32 range)"],
      ["FP16", "1 | 5 | 10 (16b)", "15", "65,504", "6.10×10⁻⁵", "Graphics, inference (needs loss scaling)"],
      ["FP8 E4M3", "1 | 4 | 3 (8b)", "7", "448", "1.56×10⁻²", "Forward-pass weights & activations"],
      ["FP8 E5M2", "1 | 5 | 2 (8b)", "15", "57,344", "6.10×10⁻⁵", "Backward-pass gradients (FP16 range)"],
      ["Q8.8 / Q16.16", "Signed int / 2^f", "—", "+127.996 / +32767.99998", "LSB 1/256 / 1/65536", "DSP, audio, microcontrollers without FPU"]
    ]
  },
  {
    id: "branch",
    title: "Dynamic Branch Predictors & BTB",
    columns: ["Predictor", "State Per Branch", "Strength", "Weakness"],
    rows: [
      ["1-Bit Last Outcome", "1 bit (T/N)", "Tiny hardware cost", "Mispredicts TWICE on every loop exit; 0% on TNTN"],
      ["2-Bit Saturating", "2 bits (SN/WN/WT/ST)", "Hysteresis absorbs 1 loop-exit anomaly", "Misses correlated / alternating patterns"],
      ["gshare (Correlating)", "4-bit GHR ⊕ PC → 2-bit PHT", "Learns global history & alternating sequences", "Cold-start aliasing with small PHTs"],
      ["Tournament (Meta)", "2-bit selector (LOCAL vs GSHARE)", "Picks best predictor per PC dynamically", "Slightly higher SRAM & update logic"],
      ["BTB", "Direct-mapped (PC → Target)", "Supplies branch target in Fetch stage", "Capacity misses trigger fetch bubble"]
    ]
  }
];
