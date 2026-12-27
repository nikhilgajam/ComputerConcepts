/* ============================================================================
   Compiler Studio — 18-Lesson Academy (Beginner to Expert)
   Each lesson has: title, level, badge, labView, labLabel, html
   ============================================================================ */
(function (global) {
  "use strict";

  global.CMP_TUTORIAL = [
    {
      title: "1. Overview of Compilation vs Interpretation",
      level: "Beginner",
      badge: "Core",
      labView: "lexer",
      labLabel: "Open Lexer Lab",
      html: `
        <p>Every high-level program must eventually run on silicon (or a virtual machine). There are two fundamental execution strategies—and modern runtimes often blend them:</p>
        <ul>
          <li><strong>Ahead-of-Time (AOT) Compiler</strong> (C, C++, Rust, Go): Translates source code into native machine code before execution. Slow compile step, blazing runtime speed, direct binary output.</li>
          <li><strong>Interpreter</strong> (early Python, Bash, basic shells): Parses and executes AST/bytecode directly in a loop. Instant startup, easy portability, higher per-instruction overhead.</li>
          <li><strong>Hybrid / JIT</strong> (JVM, V8 JavaScript, .NET CLR): Compiles source to portable bytecode, interprets initially, then JIT-compiles hot loops to native machine code using runtime type profiles.</li>
        </ul>
        <h4>The Classic Three-Tier Compiler Architecture</h4>
        <pre>Source Code
   │
   ▼  [FRONTEND — language-specific]
   Lexer → Parser (AST) → Semantic Analyzer (Symbol Table &amp; Types)
   │
   ▼  [MIDDLE-END — target-independent]
   IR Lowering (TAC / SSA) → Optimization Passes (Fold, CSE, DCE, LICM)
   │
   ▼  [BACKEND — CPU-specific]
   Instruction Selection → Register Allocation → Assembly / ELF / PE</pre>
        <p><strong>Why split into three tiers?</strong> Supporting <code>M</code> languages on <code>N</code> CPUs naively requires <code>M × N</code> compilers. Sharing a common Intermediate Representation (like LLVM IR) reduces that to just <code>M + N</code>.</p>`
    },
    {
      title: "2. Lexical Analysis & Regular Expressions",
      level: "Beginner",
      badge: "Frontend",
      labView: "lexer",
      labLabel: "Open Lexer & Regex Lab",
      html: `
        <p>The <strong>lexer (scanner)</strong> is the first phase of a compiler. It groups raw characters into meaningful atomic chunks called <strong>tokens</strong>, strips whitespace and comments, and tracks exact <code>line:col</code> positions for error reporting.</p>
        <h4>Key Lexing Rules</h4>
        <ul>
          <li><strong>Maximal Munch (Longest Match):</strong> Given <code>&gt;=</code>, emit one <code>OPERATOR('&gt;=')</code> rather than <code>'&gt;'</code> followed by <code>'='</code>. Given <code>returnVal</code>, emit <code>IDENT('returnVal')</code>, not keyword <code>return</code> + <code>Val</code>.</li>
          <li><strong>Rule Priority:</strong> When two regexes match the same length (e.g. <code>if</code> matches both <code>KEYWORD</code> and <code>IDENT</code>), the higher-priority rule wins.</li>
          <li><strong>Symbol Table Seeding:</strong> Real lexers often intern identifiers into a string pool and flag unexpected characters (like <code>@</code> or unterminated quotes) as <code>ERROR</code> tokens instead of crashing.</li>
        </ul>
        <pre>Regex examples:
  IDENT  : [A-Za-z_][A-Za-z0-9_]*
  HEX    : 0[xX][0-9A-Fa-f]+
  FLOAT  : [0-9]+\\.[0-9]+([eE][+-]?[0-9]+)?
  STRING : "([^"\\\\]|\\\\.)*"</pre>
        <p>Try the <strong>Lex error demo</strong> preset and the interactive Regex tester (with capture groups &amp; flags) in Lab 1.</p>`
    },
    {
      title: "3. Finite Automata (DFA/NFA) & Subset Construction",
      level: "Beginner",
      badge: "Automata",
      labView: "dfa",
      labLabel: "Open DFA & NFA Lab",
      html: `
        <p>Regular expressions are a declarative syntax for <strong>regular languages</strong>. To execute them in guaranteed linear <code>O(n)</code> time with zero catastrophic backtracking, compilers convert Regex → <strong>NFA</strong> (Thompson's construction) → <strong>DFA</strong> (Subset construction).</p>
        <ul>
          <li><strong>DFA (Deterministic Finite Automaton):</strong> Exactly one outgoing transition per <code>(state, symbol)</code>. No ε-moves. Runs in strictly <code>1</code> array lookup per character!</li>
          <li><strong>NFA (Nondeterministic Finite Automaton):</strong> May have zero, one, or multiple targets per symbol, plus ε-transitions. Intuitively "guesses" the right path.</li>
          <li><strong>Equivalence Theorem:</strong> Every NFA with <code>k</code> states can be converted into an equivalent DFA with at most <code>2ᵏ</code> states using <strong>subset construction</strong> (each DFA state represents a set of simultaneously reachable NFA states).</li>
        </ul>
        <pre>Subset construction step:
  DFA_state S = {q0, q1}
  On '1': union of δ_NFA(q, '1') for all q ∈ S
          = δ(q0, '1') ∪ δ(q1, '1') = {q0, q2}  [accepts since q2 ∈ F]</pre>
        <p>Test all 5 DFA presets and inspect the worked <strong>NFA → DFA Subset Construction</strong> table inside Lab 5.</p>`
    },
    {
      title: "4. Context-Free Grammars (CFG) & Ambiguity",
      level: "Beginner",
      badge: "Theory",
      labView: "parser",
      labLabel: "Open Parser Lab",
      html: `
        <p>Finite automata cannot count unbounded nested structures such as balanced parentheses <code>((()))</code>. Programming language syntax therefore uses <strong>Context-Free Grammars (CFGs)</strong>, defined as a 4-tuple <code>(V, Σ, R, S)</code>: non-terminals, terminals, rewrite rules, and start symbol.</p>
        <h4>Ambiguity &amp; Precedence</h4>
        <p>A grammar is <strong>ambiguous</strong> if some valid string has two distinct parse trees. For example, <code>E → E + E | E * E | num</code> parses <code>1 + 2 * 3</code> two ways (giving 7 or 9!).</p>
        <pre>Unambiguous stratified grammar (encodes precedence &amp; left-assoc):
  Expr   → Term ( ('+' | '-') Term )*
  Term   → Factor ( ('*' | '/') Factor )*
  Factor → '(' Expr ')' | NUMBER | IDENT</pre>
        <p>Notice how the classic <em>dangling-else</em> problem (<code>if a then if b then c else d</code>) is resolved by grammar rewriting or binding <code>else</code> to the nearest unmatched <code>if</code>.</p>`
    },
    {
      title: "5. Top-Down Parsing (LL(1), FIRST & FOLLOW)",
      level: "Intermediate",
      badge: "Frontend",
      labView: "parser",
      labLabel: "Open LL(1) Analyzer",
      html: `
        <p>Top-down parsers start at the root symbol <code>S</code> and expand leftmost non-terminals to match the input token stream. <strong>LL(1)</strong> reads <em>Left-to-right</em>, produces a <em>Leftmost</em> derivation, and uses <em>1</em> token of lookahead.</p>
        <h4>Two Prerequisites for LL(1)</h4>
        <ul>
          <li><strong>Eliminate left recursion:</strong> <code>E → E + T | T</code> causes infinite recursion in recursive descent! Rewrite as <code>E → T E'</code> and <code>E' → + T E' | ε</code>.</li>
          <li><strong>Left factor common prefixes:</strong> <code>S → if E then S | if E then S else S</code> must be factored so 1 lookahead token distinguishes alternatives.</li>
        </ul>
        <h4>FIRST &amp; FOLLOW Sets</h4>
        <pre>FIRST(α)  = set of terminals that can begin strings derived from α (plus ε if nullable).
FOLLOW(A) = set of terminals (and $) that can appear immediately after A in any derivation.

LL(1) Table rule M[A, a]:
  For each production A → α:
    • add A → α to M[A, t] for all t ∈ FIRST(α) \\ {ε}
    • if ε ∈ FIRST(α), add A → α to M[A, b] for all b ∈ FOLLOW(A)</pre>
        <p>If no cell holds more than one production, the grammar is strictly <strong>LL(1)</strong> and parses in guaranteed <code>O(n)</code> time without backtracking! Try the presets in Lab 2.</p>`
    },
    {
      title: "6. Bottom-Up Parsing (SLR, LALR & LR(1))",
      level: "Intermediate",
      badge: "Frontend",
      labView: "parser",
      labLabel: "Open Parser Lab",
      html: `
        <p>While LL(1) is easy to write by hand (used by GCC, Clang, Go, TypeScript, and Rust), bottom-up <strong>LR parsers</strong> are strictly more powerful: they handle left-recursion natively and build the parse tree from leaves up to the start symbol via <strong>shift</strong> and <strong>reduce</strong> actions.</p>
        <ul>
          <li><strong>Shift:</strong> Push the next input token onto the parser stack.</li>
          <li><strong>Reduce:</strong> When the top of the stack matches the RHS of a rule <code>A → β</code>, pop <code>β</code> and push <code>A</code>.</li>
        </ul>
        <h4>The LR Family Hierarchy</h4>
        <pre>LR(0)  ⊂  SLR(1)  ⊂  LALR(1)  ⊂  LR(1)
  • SLR(1)  : reduces A → β only when lookahead ∈ FOLLOW(A). Tiny tables, occasional conflicts.
  • LALR(1) : merges LR(1) states sharing the same LR(0) core. Powers Yacc, Bison, Menhir.
  • LR(1)   : tracks full lookahead sets per item. Largest tables, handles most deterministic CFGs.</pre>
        <p><strong>Shift/Reduce conflict:</strong> Ambiguity between shifting another token vs reducing now (often precedence). <strong>Reduce/Reduce conflict:</strong> Two rules match the same stack suffix—usually a real grammar bug.</p>`
    },
    {
      title: "7. AST & Semantic Analysis (Types & Symbol Tables)",
      level: "Intermediate",
      badge: "Frontend",
      labView: "lexer",
      labLabel: "Inspect Symbol Table",
      html: `
        <p>A syntactically valid program can still be meaningless: <code>let x = "hi" + true;</code> or referencing an undeclared variable <code>count</code>. <strong>Semantic Analysis</strong> walks the AST to verify rules that CFGs cannot express.</p>
        <ul>
          <li><strong>Concrete Syntax Tree (CST) vs AST:</strong> CST retains every punctuation mark and grammar wrapper rule (<code>E'</code>). The AST discards syntactic sugar and stores clean semantic nodes (<code>BinOp('+', left, right)</code>).</li>
          <li><strong>Scoped Symbol Table:</strong> Implemented as a stack (or linked chain) of hash maps—one per lexical block. Looking up a variable searches innermost scope outward; entering <code>{ ... }</code> pushes a new scope.</li>
          <li><strong>Type Checking &amp; Inference:</strong> Checks operand compatibility, implicit widening (<code>int → float</code>), function argument arity, and return types. Hindley–Milner (OCaml, Haskell, Rust subsets) infers types via unification constraints!</li>
        </ul>`
    },
    {
      title: "8. Runtime Memory (Stack Frames, Heap & GC)",
      level: "Intermediate",
      badge: "Runtime",
      labView: "codegen",
      labLabel: "Open Stack VM Lab",
      html: `
        <p>Before generating code, a compiler must define the <strong>Application Binary Interface (ABI)</strong>—how functions lay out memory inside a process's virtual address space:</p>
        <pre>High Addr  ┌─────────────────────────┐
           │ Stack (grows down)      │ ← Activation records / frames (locals, saved regs, ret addr)
           │           ▼             │
           │           ▲             │
           │ Heap  (grows up)        │ ← Dynamic allocations (malloc / new / GC-managed objects)
           ├─────────────────────────┤
           │ .bss  (zero-init)       │ ← Uninitialized globals
           │ .data (initialized)     │ ← Global &amp; static variables
Low Addr   │ .text (read+exec)       │ ← Compiled machine instructions
           └─────────────────────────┘</pre>
        <ul>
          <li><strong>Stack Frame:</strong> Holds return address, saved frame pointer, parameters, and local variables. Allocation/deallocation is a single pointer add/sub—nearly free!</li>
          <li><strong>Heap &amp; GC:</strong> Objects that outlive their creating function go on the heap. Managed runtimes reclaim them via <em>Mark-and-Sweep</em>, <em>Copying/Compacting</em>, or <em>Generational GC</em> (G1/ZGC exploit the fact that most objects die young).</li>
        </ul>`
    },
    {
      title: "9. Intermediate Representations (TAC & SSA)",
      level: "Intermediate",
      badge: "Middle",
      labView: "tac",
      labLabel: "Open TAC Optimizer",
      html: `
        <p>High-level expressions can nest arbitrarily deep. <strong>Three-Address Code (TAC)</strong> flattens them into simple instructions with at most one operator and at most three operand slots (<code>dest = a op b</code>):</p>
        <pre>Source: result = (a + b) * (c - d)
TAC:
  t1 = a + b
  t2 = c - d
  t3 = t1 * t2
  result = t3</pre>
        <h4>Static Single Assignment (SSA)</h4>
        <p>Modern optimizing compilers (LLVM, GCC GIMPLE, V8 TurboFan, Go) upgrade TAC to <strong>SSA form</strong>, where every variable is assigned <em>exactly once</em> (using versioned names like <code>x₁, x₂</code>). At control-flow merge points, a special <strong>φ (phi) function</strong> picks the incoming value: <code>x₃ = φ(x₁, x₂)</code>. SSA turns def-use chains into explicit pointers, making optimizations dramatically simpler and faster.</p>`
    },
    {
      title: "10. Machine-Independent Optimizations",
      level: "Intermediate",
      badge: "Middle",
      labView: "tac",
      labLabel: "Try Optimization Passes",
      html: `
        <p>Optimization passes iteratively transform IR to make it smaller and faster <em>without changing observable program behavior</em> (the "as-if" rule). Because one pass unlocks another, compilers run them in a fixed-point loop!</p>
        <ul>
          <li><strong>Constant Folding:</strong> Evaluate constant expressions at compile time (<code>2 * 3 → 6</code>).</li>
          <li><strong>Constant Propagation:</strong> Replace variables known to hold constants with those literals, enabling more folding.</li>
          <li><strong>Algebraic Identities:</strong> Simplify <code>x * 1 → x</code>, <code>x + 0 → x</code>, <code>x * 0 → 0</code>, <code>x - x → 0</code>.</li>
          <li><strong>Common Subexpression Elimination (CSE):</strong> Compute <code>a + b</code> once into <code>t1</code> and reuse it until <code>a</code> or <code>b</code> is modified.</li>
          <li><strong>Dead Code Elimination (DCE):</strong> Remove assignments whose results are never read before being overwritten or returning.</li>
          <li><strong>Loop Invariant Code Motion (LICM):</strong> Hoist unchanging calculations outside hot loops.</li>
        </ul>
        <p>Toggle every pass individually in Lab 3 and inspect the live Before vs After IR diff!</p>`
    },
    {
      title: "11. Data-Flow & Liveness Analysis",
      level: "Advanced",
      badge: "Middle",
      labView: "cfg",
      labLabel: "Open CFG & Liveness Lab",
      html: `
        <p>A variable <code>v</code> is <strong>live</strong> at a program point if its current value may be read along <em>some</em> path before being overwritten. Liveness drives both Dead Code Elimination and Register Allocation.</p>
        <h4>Backward Data-Flow Equations</h4>
        <p>For each Basic Block <code>B</code>, summarize what it reads before writing (<code>USE[B]</code>) and what it writes (<code>DEF[B]</code>). Then iterate backward until <code>IN</code> and <code>OUT</code> stop changing:</p>
        <pre>OUT[B] = ⋃  IN[S]          (for every successor block S of B)
 IN[B] = USE[B] ∪ (OUT[B] \\ DEF[B])</pre>
        <p>Because the sets only grow monotonically over a finite universe of variables (a finite lattice!), fixed-point iteration is <strong>guaranteed to terminate</strong>—typically in just 2–4 passes on reducible CFGs.</p>`
    },
    {
      title: "12. Control Flow Graphs & Dominators",
      level: "Advanced",
      badge: "Middle",
      labView: "cfg",
      labLabel: "Inspect CFG Diagram",
      html: `
        <p>A <strong>Basic Block</strong> is a maximal straight-line sequence of instructions with <em>one entry</em> (at the top) and <em>one exit</em> (at the bottom—no jumps in the middle). Edges connect blocks where control can jump or fall through, forming the <strong>Control Flow Graph (CFG)</strong>.</p>
        <h4>Identifying Leaders (Basic Block Starts)</h4>
        <ol>
          <li>The very first instruction of the program/function.</li>
          <li>Any instruction that is the target of a branch or <code>goto</code>.</li>
          <li>Any instruction immediately following a branch, <code>goto</code>, or <code>return</code>.</li>
        </ol>
        <h4>Dominators &amp; Loops</h4>
        <p>Block <code>D</code> <strong>dominates</strong> block <code>N</code> (<code>D dom N</code>) if every path from entry to <code>N</code> passes through <code>D</code>. An edge <code>u → h</code> where <code>h dom u</code> is a <strong>back-edge</strong>—uniquely identifying natural loops for LICM, unrolling, and vectorization, as well as placing SSA φ-nodes at the <em>dominance frontier</em>.</p>`
    },
    {
      title: "13. Register Allocation (Graph Coloring & Linear Scan)",
      level: "Advanced",
      badge: "Backend",
      labView: "cfg",
      labLabel: "Try Graph Coloring",
      html: `
        <p>IR assumes an <em>infinite</em> pool of virtual temporaries (<code>t1, t2, ...</code>), while real CPUs only offer a handful of fast general-purpose registers (e.g. 16 on x86-64, 31 on ARM64). Accessing a register takes ~1 cycle; spilling to RAM takes tens to hundreds.</p>
        <h4>Chaitin–Briggs Graph Coloring</h4>
        <ol>
          <li><strong>Build Interference Graph:</strong> Variables are nodes; draw an edge between <code>u</code> and <code>v</code> if one is live when the other is defined (they cannot share a register).</li>
          <li><strong>Simplify:</strong> Repeatedly remove any node with degree <code>&lt; K</code> (number of registers) and push it onto a stack. If none exists, pick an optimistic spill candidate.</li>
          <li><strong>Select:</strong> Pop nodes and assign the first register <code>R0..R{K-1}</code> not used by any already-colored neighbor. If none fits, <strong>spill</strong> that variable to the stack frame.</li>
        </ol>
        <p><strong>Linear Scan</strong> skips full graph coloring and assigns registers in a single pass over live intervals—slightly worse code quality, but 10× faster compile times, making it the favorite of JIT compilers (V8, HotSpot).</p>`
    },
    {
      title: "14. Code Generation & Instruction Selection",
      level: "Advanced",
      badge: "Backend",
      labView: "codegen",
      labLabel: "Open Codegen & VM",
      html: `
        <p>The backend turns optimized IR into concrete target instructions. It solves three intertwined problems:</p>
        <ul>
          <li><strong>Instruction Selection:</strong> Maps IR tree patterns to hardware opcodes (e.g., fusing <code>a * b + c</code> into a single <code>FMA</code>, or <code>ptr + idx*8 + 16</code> into one x86 addressing mode). Modern compilers use tree tiling (Maximal Munch / BURG dynamic programming) or LLVM's GlobalISel.</li>
          <li><strong>Instruction Scheduling:</strong> Reorders independent instructions to hide memory/ALU latency and avoid pipeline stalls on superscalar CPUs.</li>
          <li><strong>Peephole Optimization:</strong> Scans a sliding window of emitted assembly to eliminate redundant pairs like <code>MOV AX, BX; MOV BX, AX</code> or replace <code>MUL AX, 2</code> with <code>SHL AX, 1</code>.</li>
        </ul>
        <p>Compare generated <strong>pseudo-x86 / 8086</strong> vs <strong>Stack-VM bytecode</strong> side-by-side in Lab 8 and watch the live Stack Machine execute it!</p>`
    },
    {
      title: "15. Pushdown Automata & Pumping Lemmas",
      level: "Advanced",
      badge: "Theory",
      labView: "pda",
      labLabel: "Open PDA Stack Lab",
      html: `
        <p>To recognize Context-Free Languages like <code>aⁿbⁿ</code> or balanced brackets <code>([()])</code>, we augment a finite automaton with one unbounded <strong>LIFO stack</strong>, creating a <strong>Pushdown Automaton (PDA)</strong>.</p>
        <ul>
          <li><strong>Important subtlety:</strong> Unlike DFAs vs NFAs, <em>nondeterministic</em> PDAs (NPDAs) are strictly <strong>more powerful</strong> than deterministic PDAs (DPDAs). For example, even-length palindromes <code>w wᴿ</code> (without a center marker <code>c</code>) require guessing the midpoint.</li>
        </ul>
        <h4>Pumping Lemmas (Proofs by Contradiction)</h4>
        <pre>Regular Pumping Lemma:
  For any regular L, ∃p such that any s ∈ L with |s| ≥ p splits as s = xyz
  with |xy| ≤ p, |y| ≥ 1, and x yⁱ z ∈ L for all i ≥ 0.
  ⇒ Proves aⁿbⁿ is NOT regular (pumping 'a's breaks the balance!).

CFL Pumping Lemma (u v w x y):
  Splits s into 5 parts; pumps v and x together (u vⁱ w xⁱ y ∈ L).
  ⇒ Proves aⁿbⁿcⁿ is NOT context-free (a single stack can only match 2 counts!).</pre>`
    },
    {
      title: "16. Turing Machines & the Church–Turing Thesis",
      level: "Expert",
      badge: "Theory",
      labView: "turing",
      labLabel: "Open Turing Machine Lab",
      html: `
        <p>A <strong>Turing Machine (TM)</strong> consists of a finite state controller, a read/write head, and an infinite tape of symbols. Each transition rule <code>δ(state, read) → (write, L|R|S, nextState)</code> replaces one symbol, moves left/right/stays, and switches state.</p>
        <ul>
          <li><strong>Robustness:</strong> Adding multiple tapes, a 2D tape, or nondeterminism does <em>not</em> increase what a TM can compute—every variant can be simulated by a single-tape deterministic TM!</li>
          <li><strong>Church–Turing Thesis:</strong> Any function effectively computable by an algorithm (on any modern CPU, quantum simulator, lambda calculus, or cellular automaton) is computable by a Turing Machine.</li>
          <li><strong>Universal TM (UTM):</strong> A single TM that takes <code>⟨M, w⟩</code> (the description of another TM and its input) and simulates it—the theoretical ancestor of the stored-program computer!</li>
        </ul>
        <p>Step through <strong>Binary +1</strong>, <strong>Unary Addition</strong>, <strong>0ⁿ1ⁿ</strong>, and <strong>Binary Palindrome</strong> in Lab 7.</p>`
    },
    {
      title: "17. Decidability, Halting Problem & Reductions",
      level: "Expert",
      badge: "Theory",
      labView: "codegen",
      labLabel: "Explore Complexity Lab",
      html: `
        <p>Some well-defined problems have <strong>no algorithm at all</strong> that always terminates with the right answer—they are <strong>undecidable</strong>.</p>
        <h4>The Halting Problem (Turing, 1936)</h4>
        <p>Assume a decider <code>H(M, w)</code> exists that always returns <em>true</em> if TM <code>M</code> halts on <code>w</code> and <em>false</em> otherwise. Construct a paradoxical machine <code>D(M)</code>:</p>
        <pre>D(M):
  if H(M, ⟨M⟩) == true:
    loop forever!
  else:
    halt!
Now run D(⟨D⟩):
  • If D halts, then H says true, so D loops forever. CONTRADICTION!
  • If D loops, then H says false, so D halts. CONTRADICTION!</pre>
        <p><strong>Rice's Theorem:</strong> Using reductions from the Halting Problem, <em>every</em> nontrivial semantic property of a program's input-output behavior (e.g., "does it ever return 42?", "is this dead code?", "is it virus-free?") is undecidable—which is why static analyzers and type systems must be <strong>conservative approximations</strong>.</p>`
    },
    {
      title: "18. Complexity Classes (P, NP, NP-C) & Modern LLVM/JIT",
      level: "Expert",
      badge: "Frontier",
      labView: "codegen",
      labLabel: "Explore Chomsky & P/NP",
      html: `
        <p>Even among <em>decidable</em> problems, efficiency varies dramatically:</p>
        <ul>
          <li><strong>P:</strong> Solvable in polynomial time <code>O(nᵏ)</code> (sorting, shortest paths, 2-SAT).</li>
          <li><strong>NP:</strong> Proposed solutions are <em>verifiable</em> in polynomial time (Sudoku, SAT, Graph Coloring).</li>
          <li><strong>NP-Complete:</strong> The hardest problems in NP (Cook–Levin theorem: 3-SAT). Real compiler problems like <strong>optimal register allocation</strong> (k-coloring) and <strong>optimal instruction scheduling</strong> are NP-complete—so compilers use fast heuristics!</li>
        </ul>
        <h4>Modern Compiler Ecosystems</h4>
        <ul>
          <li><strong>LLVM &amp; MLIR:</strong> Modular SSA IR with hundreds of passes powering Clang, Rust, Swift, Julia, Zig, and GPU shaders. MLIR adds multi-level dialects for AI/tensor compilers (XLA, Triton).</li>
          <li><strong>JIT &amp; Speculative Opt (V8, HotSpot, LuaJIT):</strong> Use inline caches and runtime type feedback to speculate on monomorphic types, emitting blazing native code with automatic <em>deoptimization</em> bailouts if assumptions break.</li>
          <li><strong>WebAssembly (WASM):</strong> Portable, sandboxed stack-machine bytecode target compiled from C/C++/Rust/Go for near-native speed across browsers and edge runtimes.</li>
        </ul>`
    }
  ];
})(window);
