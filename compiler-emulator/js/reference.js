/* ============================================================================
   Compiler Studio — Searchable Reference
   Pipeline phases, tokens, AST vs CST, optimizations, FIRST/FOLLOW,
   LL vs LR parsing, automata hierarchy, and Chomsky grammar rules.
   ============================================================================ */
(function (global) {
  "use strict";

  global.CMP_REFERENCE = [
    // Compiler Pipeline Phases
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "1. Lexical Analysis (Scanner)", desc: "Converts raw character stream into typed tokens using regex/DFA and maximal munch. Drops whitespace/comments.", tag: "Frontend" },
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "2. Syntax Analysis (Parser)", desc: "Verifies token stream against a CFG and constructs a Parse Tree / Abstract Syntax Tree (AST).", tag: "Frontend" },
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "3. Semantic Analysis", desc: "Builds scoped Symbol Table, resolves identifiers, checks types, arity, mutability, and return paths.", tag: "Frontend" },
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "4. IR Lowering (TAC / SSA)", desc: "Translates AST into machine-independent Three-Address Code (TAC) or Static Single Assignment (SSA) form.", tag: "Middle" },
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "5. Optimization Passes", desc: "Transforms IR to reduce instructions, memory ops, and branches while preserving observable semantics.", tag: "Middle" },
    { cat: "pipeline", group: "Compiler Pipeline Phases", syntax: "6. Code Generation & RegAlloc", desc: "Instruction selection, graph-coloring/linear-scan register allocation, and emitting assembly/machine code.", tag: "Backend" },

    // Token Patterns
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "[A-Za-z_][A-Za-z0-9_]*", desc: "Identifiers & keywords (check keyword table after matching via maximal munch).", tag: "IDENT" },
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "0[xX][0-9A-Fa-f]+", desc: "Hexadecimal integer literal (e.g. 0x1A4, 0xFF).", tag: "HEX" },
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "\\d+\\.\\d+([eE][+-]?\\d+)?", desc: "Floating-point literal with optional scientific exponent.", tag: "FLOAT" },
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "\"([^\"\\\\]|\\\\.)*\"", desc: "Double-quoted string literal supporting backslash escape sequences.", tag: "STRING" },
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "//.*|/\\*[\\s\\S]*?\\*/", desc: "Line comments and non-nested block comments.", tag: "COMMENT" },
    { cat: "tokens", group: "Common Lexer Token Patterns", syntax: "==|!=|<=|>=|&&|\\|\\||->|=>", desc: "Multi-character operators matched before single-char ops (longest-match rule).", tag: "OP" },

    // AST vs CST
    { cat: "ast", group: "AST vs CST (Parse Tree)", syntax: "CST (Concrete Syntax Tree)", desc: "Exact grammar derivation containing every punctuation token (, ; ( )) and intermediate non-terminal (E', T').", tag: "Verbose" },
    { cat: "ast", group: "AST vs CST (Parse Tree)", syntax: "AST (Abstract Syntax Tree)", desc: "Condensed semantic tree storing only meaningful constructs (BinOp '+', left, right); drops redundant parens/rules.", tag: "Compact" },
    { cat: "ast", group: "AST vs CST (Parse Tree)", syntax: "Postfix (RPN)", desc: "Reverse Polish Notation: a b c * + — parentheses-free, directly maps to Stack VM bytecode.", tag: "Order" },
    { cat: "ast", group: "AST vs CST (Parse Tree)", syntax: "Prefix (Polish)", desc: "Operator before operands: (+ a (* b c)) — identical structure to Lisp S-expressions.", tag: "Order" },

    // Optimization Passes
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "Constant Folding", desc: "Evaluates constant ops at compile time: t1 = 2 * 3 → t1 = 6.", tag: "Local" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "Constant Propagation", desc: "Substitutes known constant values into downstream uses: x = 5; y = x + 1 → y = 5 + 1.", tag: "Dataflow" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "Algebraic Identities", desc: "Simplifies trivial math: x + 0 → x, x * 1 → x, x * 0 → 0, x - x → 0.", tag: "Peephole" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "CSE (Common Subexpr Elim)", desc: "Reuses already-computed identical expressions if operands have not been reassigned.", tag: "Local/Global" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "DCE (Dead Code Elim)", desc: "Removes assignments to variables never read again (and unreachable code blocks).", tag: "Liveness" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "LICM (Loop Invariant)", desc: "Hoists computations whose operands don't change inside a loop to the loop pre-header.", tag: "Loop" },
    { cat: "opt", group: "Compiler Optimization Passes", syntax: "Inlining & Tail Call Opt", desc: "Replaces small call sites with callee body; converts tail recursion into a loop.", tag: "IPO" },

    // FIRST & FOLLOW Rules
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "FIRST(terminal a)", desc: "FIRST(a) = { a }. FIRST(ε) = { ε }.", tag: "FIRST" },
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "FIRST(X₁ X₂ ... Xₖ)", desc: "Add FIRST(X₁)\\{ε}. If ε ∈ FIRST(X₁), continue to X₂, etc. Add ε only if ALL Xᵢ are nullable.", tag: "FIRST" },
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "FOLLOW(Start S)", desc: "Always place end-of-input marker $ into FOLLOW(S).", tag: "FOLLOW" },
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "A → α B β", desc: "Add FIRST(β)\\{ε} to FOLLOW(B). If ε ∈ FIRST(β) or β is empty, add FOLLOW(A) to FOLLOW(B).", tag: "FOLLOW" },
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "LL(1) Table Entry M[A, a]", desc: "For A → α: add rule to M[A, a] for each a ∈ FIRST(α). If ε ∈ FIRST(α), add to M[A, b] for each b ∈ FOLLOW(A).", tag: "Table" },
    { cat: "ll1", group: "FIRST & FOLLOW Rules", syntax: "LL(1) Conflict Condition", desc: "A grammar is LL(1) iff every table cell M[A, a] contains AT MOST one production.", tag: "Check" },

    // LL vs LR Parsing
    { cat: "parsing", group: "LL vs LR Parsing Comparison", syntax: "LL(1) Top-Down", desc: "Left-to-right, Leftmost derivation, 1 lookahead. No left-recursion allowed. Easy to hand-write (GCC/Clang/Go).", tag: "Top-Down" },
    { cat: "parsing", group: "LL vs LR Parsing Comparison", syntax: "SLR(1) Bottom-Up", desc: "Simple LR: LR(0) items + FOLLOW sets for reductions. Small tables, occasionally has shift/reduce conflicts.", tag: "Bottom-Up" },
    { cat: "parsing", group: "LL vs LR Parsing Comparison", syntax: "LALR(1) Bottom-Up", desc: "Merges LR(1) states with identical cores. Same size as SLR, much stronger. Used by Yacc/Bison.", tag: "Bottom-Up" },
    { cat: "parsing", group: "LL vs LR Parsing Comparison", syntax: "LR(1) Canonical", desc: "Full lookahead per item. Most powerful deterministic bottom-up parser; larger state tables.", tag: "Bottom-Up" },
    { cat: "parsing", group: "LL vs LR Parsing Comparison", syntax: "Pratt / Precedence Climbing", desc: "Compact operator-precedence parser ideal for expressions inside recursive-descent frontends.", tag: "Hybrid" },

    // Automata & Chomsky Hierarchy
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Type 3 — Regular", desc: "DFA / NFA / Regex. O(1) memory, O(n) recognition. Rules: A → aB | a. Closed under complement & intersection.", tag: "Type 3" },
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Type 2 — Context-Free", desc: "Pushdown Automaton (PDA) with 1 stack. Rules: A → γ. Handles nested syntax like aⁿbⁿ & balanced parens.", tag: "Type 2" },
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Type 1 — Context-Sensitive", desc: "Linear Bounded Automaton (LBA), O(n) tape. Rules: αAβ → αγβ (|αAβ| ≤ |αγβ|). Example: aⁿbⁿcⁿ.", tag: "Type 1" },
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Type 0 — Rec. Enumerable", desc: "Turing Machine (infinite tape). Unrestricted rules α → β. Captures all computable/recognizable languages.", tag: "Type 0" },
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Liveness Equation", desc: "IN[B] = USE[B] ∪ (OUT[B] \\ DEF[B]);  OUT[B] = ⋃ IN[S] for all successors S of B.", tag: "Dataflow" },
    { cat: "theory", group: "Automata & Chomsky Hierarchy", syntax: "Halting Problem & Rice's Thm", desc: "No algorithm decides whether arbitrary ⟨M, w⟩ halts. Rice: any nontrivial semantic property of TM languages is undecidable.", tag: "Undecidable" }
  ];
})(window);
