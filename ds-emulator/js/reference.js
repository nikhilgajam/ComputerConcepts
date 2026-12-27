/* ============================================================================
   DS Studio — Searchable Big-O Cheat Sheet & Coding Interview Patterns
   ============================================================================ */
(function (global) {
  "use strict";

  global.DS_REFERENCE = [
    { name: "Array Access / Update", time: "O(1)", space: "O(1)", note: "Direct base + index × size" },
    { name: "Array Insert / Delete (mid)", time: "O(n)", space: "O(1)", note: "Requires element shifting" },
    { name: "Array Push / Pop (end)", time: "O(1)*", space: "O(1)", note: "*Amortized on dynamic resize" },
    { name: "Linear Search", time: "O(n)", space: "O(1)", note: "Works on unsorted data" },
    { name: "Binary Search (sorted)", time: "O(log n)", space: "O(1)", note: "Halves search space each step" },
    { name: "Sliding Window / Two Pointers", time: "O(n)", space: "O(1)–O(k)", note: "Single pass subarray/pair scan" },
    { name: "Linked List Head Insert/Del", time: "O(1)", space: "O(1)", note: "Pointer update only" },
    { name: "Linked List Search", time: "O(n)", space: "O(1)", note: "Sequential pointer traversal" },
    { name: "Floyd's Cycle Detection", time: "O(n)", space: "O(1)", note: "Slow 1x + Fast 2x pointers" },
    { name: "Stack Push / Pop / Peek", time: "O(1)", space: "O(n)", note: "LIFO; monotonic stack is O(n) total" },
    { name: "Queue Enqueue / Dequeue", time: "O(1)", space: "O(n)", note: "FIFO; circular buffer / deque" },
    { name: "Hash Table (avg / worst)", time: "O(1) / O(n)", space: "O(n)", note: "Rehash when load α > 0.75" },
    { name: "BST (balanced / skewed)", time: "O(log n) / O(n)", space: "O(n)", note: "Insert, search, delete" },
    { name: "AVL / Red-Black Tree", time: "O(log n)", space: "O(n)", note: "Guaranteed balanced via rotations" },
    { name: "Min/Max Heap Push & Pop", time: "O(log n)", space: "O(n)", note: "Peek O(1); Build-Heap is O(n)" },
    { name: "Trie Insert / Search / Prefix", time: "O(L)", space: "O(Σ·N)", note: "L = word length, Σ = alphabet" },
    { name: "Graph BFS / DFS", time: "O(V + E)", space: "O(V)", note: "Adjacency list representation" },
    { name: "Topological Sort (Kahn's)", time: "O(V + E)", space: "O(V)", note: "DAG only; detects cycles" },
    { name: "Dijkstra (Min-Heap)", time: "O((V+E) log V)", space: "O(V)", note: "Non-negative edge weights only" },
    { name: "Bellman-Ford", time: "O(V · E)", space: "O(V)", note: "Supports negative weights & cycles" },
    { name: "Floyd-Warshall (All-Pairs)", time: "O(V³)", space: "O(V²)", note: "DP shortest paths for small V" },
    { name: "Prim's MST (Min-Heap)", time: "O((V+E) log V)", space: "O(V)", note: "Best for dense weighted graphs" },
    { name: "Kruskal's MST (DSU)", time: "O(E log E)", space: "O(V)", note: "Sorts edges + Union-Find" },
    { name: "Bubble Sort", time: "O(n²)", space: "O(1)", note: "Stable; O(n) best w/ early exit" },
    { name: "Selection Sort", time: "O(n²)", space: "O(1)", note: "Unstable; at most n-1 swaps" },
    { name: "Insertion Sort", time: "O(n²)", space: "O(1)", note: "Stable; O(n) on nearly sorted" },
    { name: "Shell Sort", time: "O(n log²n)~", space: "O(1)", note: "Unstable; gap insertion passes" },
    { name: "Merge Sort", time: "O(n log n)", space: "O(n)", note: "Stable; guaranteed worst case" },
    { name: "Quick Sort (avg / worst)", time: "O(n log n) / O(n²)", space: "O(log n)", note: "Unstable; fastest in-place avg" },
    { name: "Heap Sort", time: "O(n log n)", space: "O(1)", note: "Unstable; guaranteed worst case" },
    { name: "Counting Sort", time: "O(n + k)", space: "O(k)", note: "Stable; k = value range" },
    { name: "Radix Sort (LSD)", time: "O(d(n + b))", space: "O(n + b)", note: "Stable; d digits, base b" },
    { name: "Union-Find (DSU)", time: "O(α(n)) ≈ O(1)", space: "O(n)", note: "Path compression + union by rank" },
    { name: "Segment Tree (query/update)", time: "O(log n)", space: "O(n)", note: "Build O(n); lazy range updates" },
    { name: "Fenwick Tree (BIT)", time: "O(log n)", space: "O(n)", note: "Compact prefix-sum tree" },
    { name: "Bloom Filter (insert/check)", time: "O(k)", space: "O(m bits)", note: "No false negatives; tunable FP" },
    { name: "0/1 Knapsack (DP)", time: "O(n · W)", space: "O(n · W)", note: "1D rolling optimizes to O(W)" },
    { name: "LCS / Edit Distance (DP)", time: "O(m · n)", space: "O(m · n)", note: "2D string DP + backtrack" },
    { name: "Coin Change (Min Coins)", time: "O(n · A)", space: "O(A)", note: "Unbounded 1D DP" },
    { name: "KMP String Matching", time: "O(n + m)", space: "O(m)", note: "LPS table guarantees linear scan" },
    { name: "Rabin-Karp (Rolling Hash)", time: "O(n + m) avg", space: "O(1)", note: "Worst O(nm); multi-pattern ready" }
  ];

  global.DS_PATTERNS = [
    {
      name: "Two Pointers",
      when: "Sorted arrays, pair sums, palindromes, partitioning, in-place compaction",
      complexity: "O(n) time · O(1) space",
      idea: "Maintain left/right (or read/write) indices that move monotonically, eliminating inner loops.",
      problems: "Two Sum II, 3Sum, Container With Most Water, Valid Palindrome, Trapping Rain Water",
      template: "let l = 0, r = a.length - 1;\nwhile (l < r) {\n  if (cond(a[l], a[r])) return [l, r];\n  a[l] + a[r] < target ? l++ : r--;\n}"
    },
    {
      name: "Sliding Window",
      when: "Contiguous subarray or substring optimization (max sum, shortest valid, k distinct)",
      complexity: "O(n) time · O(1)–O(k) space",
      idea: "Expand right pointer to include new elements; shrink left pointer while invariant holds or breaks.",
      problems: "Max Sum Subarray (k), Longest Substring Without Repeats, Min Window Substring",
      template: "let l = 0, sum = 0, best = 0;\nfor (let r = 0; r < a.length; r++) {\n  sum += a[r];\n  while (invalid()) sum -= a[l++];\n  best = Math.max(best, r - l + 1);\n}"
    },
    {
      name: "Fast & Slow Pointers (Floyd's)",
      when: "Cycle detection, middle of linked list, duplicate number in [1..n]",
      complexity: "O(n) time · O(1) space",
      idea: "Move slow 1 step and fast 2 steps. Meeting proves a cycle; reset slow to head to find entry.",
      problems: "Linked List Cycle I/II, Happy Number, Find Duplicate Number, Middle of List",
      template: "let s = head, f = head;\nwhile (f && f.next) {\n  s = s.next; f = f.next.next;\n  if (s === f) return true; // cycle!\n}"
    },
    {
      name: "Monotonic Stack",
      when: "Next greater/smaller element, span problems, largest rectangle in histogram",
      complexity: "O(n) time · O(n) space",
      idea: "Keep indices in strictly increasing/decreasing order. Each element is pushed once and popped at most once.",
      problems: "Daily Temperatures, Next Greater Element, Largest Rectangle, Stock Span",
      template: "const st = [], ans = Array(n).fill(-1);\nfor (let i = 0; i < n; i++) {\n  while (st.length && a[st.at(-1)] < a[i])\n    ans[st.pop()] = a[i];\n  st.push(i);\n}"
    },
    {
      name: "Top-K Elements (Heap / Priority Queue)",
      when: "Kth largest/smallest, K closest points, merge K sorted lists, median stream",
      complexity: "O(n log k) time · O(k) space",
      idea: "Keep a Min-Heap of size K for Top-K largest (or Max-Heap of size K for K smallest). Root is the threshold!",
      problems: "Kth Largest Element, Top K Frequent, Merge K Lists, Find Median from Stream",
      template: "for (const x of nums) {\n  minHeap.push(x);\n  if (minHeap.size() > k) minHeap.pop();\n}\nreturn minHeap.peek();"
    },
    {
      name: "Binary Search on Answer",
      when: "Minimize the maximum / maximize the minimum over a monotonic feasibility predicate",
      complexity: "O(n log R) time · O(1) space",
      idea: "Binary search the answer range [lo, hi] instead of array indices, testing feasible(mid) greedily.",
      problems: "Koko Eating Bananas, Capacity To Ship Packages, Split Array Largest Sum",
      template: "while (lo < hi) {\n  const mid = (lo + hi) >> 1;\n  if (can(mid)) hi = mid;\n  else lo = mid + 1;\n}\nreturn lo;"
    },
    {
      name: "Backtracking",
      when: "Generate all valid subsets, permutations, combinations, or constraint puzzles",
      complexity: "O(b^d) time · O(d) space",
      idea: "Choose → Recurse → Un-choose. Prune impossible branches early for huge speedups.",
      problems: "Subsets, Permutations, Combination Sum, N-Queens, Sudoku Solver",
      template: "function bt(start, path) {\n  if (done) return res.push([...path]);\n  for (let i = start; i < n; i++) {\n    path.push(a[i]); bt(i + 1, path); path.pop();\n  }\n}"
    },
    {
      name: "Greedy & Interval Merging",
      when: "Scheduling, interval overlap, jump games, minimum arrows/platforms, Huffman coding",
      complexity: "O(n log n) time · O(1)–O(n) space",
      idea: "Sort by start (merge) or end time (max non-overlapping), then make the provably safe local choice.",
      problems: "Merge Intervals, Non-Overlapping Intervals, Meeting Rooms II, Jump Game",
      template: "intervals.sort((a, b) => a[1] - b[1]);\nlet count = 0, end = -Infinity;\nfor (const [s, e] of intervals)\n  if (s >= end) { count++; end = e; }"
    },
    {
      name: "Dynamic Programming Patterns",
      when: "Optimal value / counting ways with overlapping subproblems & optimal substructure",
      complexity: "O(states × transitions)",
      idea: "Identify state (1D index, 2D prefix pair, capacity, interval, bitmask), write transition, fill bottom-up.",
      problems: "House Robber, Coin Change, 0/1 Knapsack, LCS, Edit Distance, LIS",
      template: "for (let i = 1; i <= n; i++)\n  for (let w = 0; w <= W; w++)\n    dp[i][w] = Math.max(dp[i-1][w],\n      w>=wt[i] ? val[i]+dp[i-1][w-wt[i]] : 0);"
    },
    {
      name: "Topological Sort (Kahn's BFS)",
      when: "Task scheduling, build order, course prerequisites, cycle detection in directed graphs",
      complexity: "O(V + E) time · O(V) space",
      idea: "Queue nodes with in-degree 0; decrement neighbors on dequeue. Output length < V means a cycle exists.",
      problems: "Course Schedule I/II, Alien Dictionary, Parallel Courses, Build Order",
      template: "const q = nodes.filter(u => indeg[u] === 0);\nwhile (q.length) {\n  const u = q.shift(); order.push(u);\n  for (const v of adj[u])\n    if (--indeg[v] === 0) q.push(v);\n}"
    },
    {
      name: "Disjoint Set Union (DSU)",
      when: "Dynamic connectivity, counting components, cycle detection (undirected), Kruskal's MST",
      complexity: "O(α(n)) ≈ O(1) amortized",
      idea: "Maintain representative parent array with path compression in find() and union by rank/size.",
      problems: "Number of Islands II, Redundant Connection, Accounts Merge, Min Cost Connect",
      template: "const find = x => p[x] === x ? x : (p[x] = find(p[x]));\nconst union = (a, b) => {\n  a = find(a); b = find(b);\n  if (a !== b) p[b] = a;\n};"
    },
    {
      name: "Trie & String Hashing (KMP / RK)",
      when: "Autocomplete, word dictionaries, IP prefix routing, exact substring search",
      complexity: "O(L) Trie · O(n + m) KMP",
      idea: "Share prefixes in a tree for instant lookup, or precompute LPS/rolling hash to avoid re-scanning.",
      problems: "Implement Trie, Word Search II, Replace Words, Find Index of First Occurrence",
      template: "let cur = root;\nfor (const ch of prefix) {\n  if (!cur.ch[ch]) return [];\n  cur = cur.ch[ch];\n}"
    }
  ];
})(window);
