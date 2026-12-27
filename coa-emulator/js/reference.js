/* ============================================================================
   COA Studio — Searchable Quick Reference Sheet
   Exposed as window.COAReference
   ============================================================================ */
(function (root) {
  'use strict';

  root.COAReference = [
    {
      cat: 'RV32I',
      title: 'RV32I Base Instruction Formats',
      headers: ['Format', 'Opcode (hex)', 'Fields (31 → 0)', 'Examples'],
      rows: [
        ['R-Type', '0x33', 'funct7 | rs2 | rs1 | funct3 | rd | opcode', 'add, sub, and, or, xor, slt, sll, srl, sra'],
        ['I-Type', '0x13 / 0x03 / 0x67', 'imm[11:0] | rs1 | funct3 | rd | opcode', 'addi, ori, andi, lw, lh, lb, jalr'],
        ['S-Type', '0x23', 'imm[11:5] | rs2 | rs1 | funct3 | imm[4:0] | opcode', 'sw, sh, sb'],
        ['B-Type', '0x63', 'imm[12|10:5] | rs2 | rs1 | funct3 | imm[4:1|11] | opcode', 'beq, bne, blt, bge, bltu, bgeu'],
        ['U-Type', '0x37 / 0x17', 'imm[31:12] | rd | opcode', 'lui, auipc'],
        ['J-Type', '0x6F', 'imm[20|10:1|11|19:12] | rd | opcode', 'jal']
      ]
    },
    {
      cat: 'RV32I',
      title: 'RISC-V ABI Register Conventions',
      headers: ['Registers', 'ABI Name', 'Purpose', 'Saver'],
      rows: [
        ['x0', 'zero', 'Hardwired constant 0', '—'],
        ['x1', 'ra', 'Return address', 'Caller'],
        ['x2', 'sp', 'Stack pointer', 'Callee'],
        ['x3 / x4', 'gp / tp', 'Global / Thread pointer', '—'],
        ['x5–x7, x28–x31', 't0–t6', 'Temporaries', 'Caller'],
        ['x8–x9, x18–x27', 's0/fp–s11', 'Saved registers', 'Callee'],
        ['x10–x17', 'a0–a7', 'Function args & return (a0–a1)', 'Caller']
      ]
    },
    {
      cat: 'Pipeline',
      title: '5-Stage Pipeline Hazards & Mitigations',
      headers: ['Hazard', 'Cause', 'Stall (No Fwd)', 'With Forwarding / Fix'],
      rows: [
        ['Structural', 'Two instructions need same HW unit (e.g. single RAM)', '1+ cycle', 'Separate I-Cache & D-Cache (Harvard)'],
        ['RAW (ALU→ALU)', 'Consumer reads register before producer writes WB', '1–2 cycles', '0 stalls (EX/MEM → EX bypass)'],
        ['Load-Use (LW→ALU)', 'LW data arrives at end of MEM, consumer needs it at EX', '2 cycles', '1 stall (MEM/WB → EX bypass) or compiler schedule'],
        ['WAR / WAW', 'Out-of-order write/read name collision', 'N/A (in-order)', 'Register renaming (Tomasulo / RAT)'],
        ['Control (Branch)', 'Next PC unknown until branch resolves in EX/ID', '2–3 cycles', 'Branch prediction (BTB + 2-bit counter), flush on miss']
      ]
    },
    {
      cat: 'Pipeline',
      title: 'Pipeline Performance Formulas',
      headers: ['Metric', 'Formula', 'Notes'],
      rows: [
        ['Ideal CPI (5-stage)', '1.0', 'Without stalls or flushes'],
        ['Actual CPI', '1 + Stall_cycles / Executed_insts', 'Measured as Total Cycles / Executed'],
        ['Pipeline Speedup', '(N × k) / (k + N − 1 + Stalls)', 'Approaches k (stages) for large N'],
        ['Iron Law (CPU Time)', 'IC × CPI × CycleTime = (IC × CPI) / f', 'All 3 terms matter!'],
        ['Amdahl\'s Law', 'S(N) = 1 / ((1 − p) + p / N)', 'Max speedup = 1 / (1 − p)'],
        ['Gustafson\'s Law', 'S(N) = (1 − p) + p × N', 'Scaled speedup for larger workloads'],
        ['Dynamic CMOS Power', 'P = α × C × V² × f', 'Voltage scales quadratically']
      ]
    },
    {
      cat: 'Cache',
      title: 'Cache Addressing & AMAT Formulas',
      headers: ['Formula / Concept', 'Expression', 'Explanation'],
      rows: [
        ['Offset bits', 'log₂(Block Size in bytes)', 'Selects byte inside a cache block'],
        ['Number of Sets', 'Total Lines / Associativity (Ways)', 'Direct-mapped: Ways=1; Fully-assoc: Sets=1'],
        ['Index bits', 'log₂(Number of Sets)', 'Selects which set to inspect'],
        ['Tag bits', 'AddrWidth − Index − Offset', 'Stored in tag array to verify match'],
        ['1-Level AMAT', 'HitTime + MissRate × MissPenalty', 'Average Memory Access Time'],
        ['2-Level AMAT', 'T_L1 + MR_L1 × (T_L2 + MR_L2 × T_RAM)', 'Recursive formulation'],
        ['Compulsory Miss', 'First-ever access (cold start)', 'Reduced by prefetching / larger blocks'],
        ['Capacity Miss', 'Working set > total cache size', 'Reduced by larger cache'],
        ['Conflict Miss', 'Eviction due to set index collision', 'Reduced by higher associativity']
      ]
    },
    {
      cat: 'VirtualMem',
      title: 'Virtual Memory & TLB Formulas',
      headers: ['Metric', 'Formula / Rule', 'Notes'],
      rows: [
        ['Page Offset bits', 'log₂(Page Size)', '4 KB page → 12 offset bits'],
        ['VPN bits', 'VA Width − Offset bits', '32-bit VA & 4 KB → 20-bit VPN'],
        ['EAT (no fault)', 'h·(t_TLB + t_mem) + (1−h)·(t_TLB + (L+1)·t_mem)', 'L = page table walk levels'],
        ['1-Level PT Entries', '2^(VA − Offset)', 'Too huge for 48-bit / 64-bit VA'],
        ['4-Level x86-64 Walk', 'PML4 → PDPT → PD → PT → Page', '9+9+9+9+12 = 48-bit VA']
      ]
    },
    {
      cat: 'IEEE754',
      title: 'IEEE 754 Special Values & Precision',
      headers: ['Format', 'Sign / Exp / Mant', 'Bias', 'Normal', 'Subnormal', 'Inf / NaN'],
      rows: [
        ['Float32 (Single)', '1 / 8 / 23 (32-bit)', '127', '1 ≤ E ≤ 254', 'E=0, M≠0 (exp=−126)', 'E=255 (M=0 Inf, M≠0 NaN)'],
        ['Float64 (Double)', '1 / 11 / 52 (64-bit)', '1023', '1 ≤ E ≤ 2046', 'E=0, M≠0 (exp=−1022)', 'E=2047 (M=0 Inf, M≠0 NaN)'],
        ['Float16 (Half)', '1 / 5 / 10 (16-bit)', '15', '1 ≤ E ≤ 30', 'E=0, M≠0 (exp=−14)', 'E=31'],
        ['BF16 (Brain Float)', '1 / 8 / 7 (16-bit)', '127', 'Same range as FP32', 'Used heavily in AI/ML', 'E=255']
      ]
    },
    {
      cat: 'ALU',
      title: 'ALU Flags & Boolean Identities',
      headers: ['Flag / Rule', 'Formula', 'Meaning'],
      rows: [
        ['Carry (C)', 'Cout of MSB (bit N−1)', 'Unsigned overflow on addition'],
        ['Overflow (V)', 'C_(N−1) XOR C_(N−2)', 'Signed two\'s-complement overflow'],
        ['Zero (Z)', 'Result == 0', 'All output bits are 0'],
        ['Negative (N)', 'Result[MSB] == 1', 'Result is negative in two\'s complement'],
        ['De Morgan 1', '(A · B)\' = A\' + B\'', 'NAND equals bubbled-OR'],
        ['De Morgan 2', '(A + B)\' = A\' · B\'', 'NOR equals bubbled-AND'],
        ['Two\'s Complement Neg', '−X = (~X) + 1', 'Range: [−2^(N−1), 2^(N−1) − 1]']
      ]
    },
    {
      cat: 'Units',
      title: 'Powers of 2 & SI vs IEC Units',
      headers: ['Power', 'Exact Value', 'SI (Decimal)', 'IEC (Binary)', 'Typical Hardware'],
      rows: [
        ['2^10', '1,024', '1 KB = 10³', '1 KiB', 'Small SRAM / page sub-unit'],
        ['2^12', '4,096', '4.096 KB', '4 KiB', 'Standard OS virtual memory page'],
        ['2^16', '65,536', '65.5 KB', '64 KiB', 'L1 cache / 16-bit address space'],
        ['2^20', '1,048,576', '1 MB = 10⁶', '1 MiB', 'L2 cache size'],
        ['2^24', '16,777,216', '16.8 MB', '16 MiB', 'L3 cache / 24-bit color'],
        ['2^30', '1,073,741,824', '1 GB = 10⁹', '1 GiB', 'Main DRAM / huge page'],
        ['2^32', '4,294,967,296', '4.29 GB', '4 GiB', '32-bit virtual address space'],
        ['2^48', '281,474,976,710,656', '281.5 TB', '256 TiB', 'Current x86-64 canonical VA']
      ]
    },
    {
      cat: 'MESI',
      title: 'MESI Cache Coherence Transition Matrix',
      headers: ['Local State', 'PrRd (Read)', 'PrWr (Write)', 'Snooped BusRd', 'Snooped BusRdX / BusUpgr'],
      rows: [
        ['M (Modified)', 'Hit → M', 'Hit → M', 'Flush WB → S', 'Flush WB → I'],
        ['E (Exclusive)', 'Hit → E', 'Silent Hit → M', '→ S', '→ I'],
        ['S (Shared)', 'Hit → S', 'BusUpgr → M (others I)', '→ S', '→ I'],
        ['I (Invalid)', 'BusRd → E (if sole) else S', 'BusRdX → M (others I)', 'Stay I', 'Stay I']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
