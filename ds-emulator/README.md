# DS Studio — Data Structures & Algorithms Visualizer & Academy

A standalone, zero-dependency, dark-themed **Data Structures & Algorithms Visualizer and 20-Lesson Academy** spanning beginner foundations through expert competitive-programming & systems concepts.

Open [`index.html`](index.html) directly in any modern browser (works 100% offline via `file://`). Includes a **← Hub** link back to the ComputerConcepts Suite (`../index.html`).

---

## Interactive Labs (12 Modules)
1. **Arrays, Search Race & Sliding Window** — Push, Pop, Sort, Reverse, animated Binary Search, side-by-side **Linear vs Binary Search comparison counter & speedup ratio**, plus an interactive **Two-Pointer / Sliding Window** max-sum subarray visualizer.
2. **Linked List & Floyd's Cycle Detection** — **Singly / Doubly / Circular** mode toggle, Head/Tail/Delete/Reverse/Search, and animated **Floyd's Tortoise & Hare** cycle detection (finds meeting node & cycle entry).
3. **Stack, Queue & Expression Parsers** — Live LIFO Stack & FIFO Queue plus built-in **Balanced Brackets Validator** and **Infix → Postfix (Shunting-Yard)** converter showing live stack states.
4. **BST + AVL Self-Balancing Tree** — Insert, Search, **Delete (0/1/2 children)**, animated Inorder/Preorder/Postorder/Level-Order traversals, **AVL Mode toggle** with live **Balance Factors (`BF`)**, automatic **LL / RR / LR / RL rotations**, rotation event log, and clickable rotation demos.
5. **Min-Heap / Max-Heap & Priority Queue** — Live SVG binary heap tree + backing array, **Min/Max toggle**, Bubble-Up, Extract Min/Max, and **Floyd's `O(n)` Heapify Array** builder.
6. **Hash Table (Chaining, Linear Probing & Auto-Rehash)** — Toggle **Separate Chaining** vs **Open Addressing (Linear Probing)** with `<DEL>` tombstones, probe sequences, live Load Factor (`α`), and **automatic rehashing** when `α > 0.75` (`7 → 17 → 37`).
7. **Graphs (BFS, DFS, Dijkstra, MST & Topo Sort)** — Configurable `Start`/`End` weighted graph SVG with **BFS**, **DFS**, **Dijkstra**, **Prim's MST**, **Kruskal's MST (with DSU)**, and **Topological Sort (Kahn's)** on a DAG — clearly highlighting paths, tree edges, and total cost.
8. **Sorting Studio (8 Classic Algorithms)** — Animated visualizer for **Bubble, Selection, Insertion, Shell, Merge, Quick, Heap, and Radix/Counting Sort** with **Pause/Resume**, **Stop**, **Speed & Size sliders**, **Input Distributions** (`Random`, `Nearly Sorted`, `Reversed`, `Few Unique`), live **Comparisons / Swaps / Writes** counters, and dynamic **Time / Space / Stability** badges.
9. **Real SVG Trie & DSU Forest** — Live **SVG Trie** with prefix path highlighting, Insert, Delete (with pruning), and autocomplete — plus a live **SVG Union-Find (DSU) Forest** with **Union by Rank**, **Path Compression**, and a deep-tree flattening demo.
10. **Dynamic Programming Lab** *(New)* — Animated cell-by-cell DP table, dependency highlighting, recurrence formulas, and **backtracked optimal answer** for **0/1 Knapsack**, **Longest Common Subsequence (LCS)**, **Coin Change (Min Coins)**, and **Edit Distance (Levenshtein)**.
11. **Segment Tree & Bloom Filter Lab** *(New)* — Interactive **SVG Segment Tree** (Range Sum/Min query `[l, r]` highlighting `O(log n)` visited nodes + point update) and **Bloom Filter** bit array (`k = 3` hashes, insert/check membership, real false-positive probability `(1 - e^(-kn/m))^k`).
12. **Big-O Curves & Wall-Clock Estimator** — Capped linear & log-scale SVG curves (`O(1)`, `O(log n)`, `O(n)`, `O(n log n)`, `O(n²)`, `O(2ⁿ)`) with an interactive **N slider** computing exact operation counts and estimated runtimes at **`10⁸ ops/sec`**.

---

## Academy & Reference
- **📖 Tutorial (20)**: 20 structured beginner-to-expert lessons covering Big-O, Arrays, Two Pointers, Linked Lists & Floyd's, Stacks/Shunting-Yard, Queues, Hashing/Rehashing, Recursion/Backtracking, Trees, BST Deletion, AVL & Red-Black, Heaps & Heapify, Tries, BFS/DFS/Topological Sort, Dijkstra/Bellman-Ford/Floyd-Warshall, Prim/Kruskal MST, 8 Sorts, DP, Segment/Fenwick Trees & DSU, and Bloom Filters & KMP/Rabin-Karp — with `localStorage` progress tracking and **Open Live Lab** buttons.
- **? Big-O & Patterns**: Searchable **Big-O Time & Space Cheat Sheet** (41 entries) plus **12 Coding Interview Algorithm Patterns** (Two Pointers, Sliding Window, Fast & Slow, Monotonic Stack, Top-K Heap, Binary Search on Answer, Backtracking, Greedy, DP Patterns, Topological Sort, DSU, Trie & String Hashing).
- **Shortcuts**: `1`–`9` switch labs 1–9 · `Ctrl+K` / `⌘K` Quick Jump palette · `Esc` close modals.

---

## Project Structure
```text
ds-emulator/
├── index.html          # Main shell, 12 labs, Tutorial (20), Reference & Palette modals
├── favicon.svg         # Custom binary tree SVG favicon
├── README.md           # Project documentation
├── css/
│   └── styles.css      # Dark engineering theme & responsive layout
└── js/
    ├── tutorial.js     # 20-lesson Data Structures & Algorithms Academy
    ├── reference.js    # Searchable Big-O table & 12 Interview Algorithm Patterns
    ├── advanced-labs.js# DP Lab, Segment Tree SVG, Bloom Filter & Big-O Estimator
    └── app.js          # Shell, navigation, shortcuts & core Labs 1–9
```

## License
MIT — free to learn, modify, and share.
