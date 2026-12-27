/* ============================================================================
   DS Studio — Complete 20-Lesson Data Structures & Algorithms Academy
   Beginner to Expert · Offline · Zero-Dependency
   ============================================================================ */
(function (global) {
  "use strict";

  global.DS_TUTORIAL = [
    {
      id: "bigo",
      title: "1. Big-O & Complexity Analysis",
      badge: "Foundations",
      lab: "bigo",
      summary: "Measure how runtime and memory scale as input size N grows — independent of CPU speed or language.",
      body: `
        <h4>Core Complexity Classes</h4>
        <ul>
          <li><code>O(1)</code> <strong>Constant</strong> — Array index lookup, stack push/pop, hash table lookup (avg).</li>
          <li><code>O(log n)</code> <strong>Logarithmic</strong> — Binary search, balanced BST/AVL search, heap insert/pop, segment tree query.</li>
          <li><code>O(n)</code> <strong>Linear</strong> — Single scan, two pointers, sliding window, counting sort (when k=O(n)).</li>
          <li><code>O(n log n)</code> <strong>Linearithmic</strong> — Merge Sort, Heap Sort, Quick Sort (avg), TimSort.</li>
          <li><code>O(n²)</code> <strong>Quadratic</strong> — Nested loops (Bubble/Selection/Insertion Sort), dense adjacency matrix checks.</li>
          <li><code>O(2ⁿ)</code> <strong>Exponential</strong> — Naive recursive Fibonacci, subset enumeration, brute-force 0/1 Knapsack.</li>
        </ul>
        <h4>Rule of Thumb for 1-Second Time Limits (~10⁸ ops/sec)</h4>
        <p><code>n ≤ 20</code> → O(2ⁿ) · <code>n ≤ 500</code> → O(n³) · <code>n ≤ 10⁴</code> → O(n²) · <code>n ≤ 10⁶</code> → O(n log n) · <code>n ≤ 10⁸</code> → O(n) · <code>n ≥ 10¹²</code> → O(log n) or O(1).</p>
        <h4>Amortized Analysis</h4>
        <p>A dynamic array doubles its capacity only when full (costing O(n) once per n appends), so the <em>average</em> cost per append stays <code>O(1)</code> amortized.</p>`
    },
    {
      id: "arrays",
      title: "2. Arrays & Dynamic Arrays",
      badge: "Linear",
      lab: "array",
      summary: "Contiguous memory blocks giving instant O(1) random access and superb CPU cache locality.",
      body: `
        <h4>Memory Layout</h4>
        <p>Element <code>i</code> lives at <code>base_address + i × sizeof(T)</code>. Because elements sit side-by-side in RAM, CPU caches prefetch neighbors automatically — making linear array scans drastically faster than pointer chasing.</p>
        <h4>Operation Complexities</h4>
        <ul>
          <li>Access / Update by index: <code>O(1)</code></li>
          <li>Push / Pop at end: <code>O(1)</code> amortized</li>
          <li>Insert / Delete at front or middle: <code>O(n)</code> (shifting elements)</li>
          <li>Linear Search (unsorted): <code>O(n)</code> · Binary Search (sorted): <code>O(log n)</code></li>
        </ul>
        <h4>Binary Search Invariant</h4>
        <p>Always use <code>mid = lo + ((hi - lo) >> 1)</code> to avoid integer overflow in typed languages. When comparing Linear vs Binary Search on 1,000,000 sorted items, Binary Search checks at most <strong>20 elements</strong>!</p>`
    },
    {
      id: "two_pointers",
      title: "3. Strings, Two Pointers & Sliding Window",
      badge: "Patterns",
      lab: "array",
      summary: "Turn nested O(n²) subarray and pair problems into sleek single-pass O(n) scans.",
      body: `
        <h4>Two Pointers</h4>
        <ul>
          <li><strong>Opposite Ends:</strong> Place <code>left=0</code>, <code>right=n-1</code> on sorted arrays (Two Sum II, Container With Most Water, Palindrome check, In-place Reverse).</li>
          <li><strong>Same Direction (Read/Write):</strong> Compact arrays in-place (Remove Duplicates, Move Zeroes).</li>
        </ul>
        <h4>Sliding Window</h4>
        <p>Maintain a contiguous window <code>[l..r]</code> updating state incrementally as <code>r</code> expands and <code>l</code> shrinks — instead of recomputing the sum/frequency map from scratch.</p>
        <ul>
          <li><strong>Fixed Size (k):</strong> Add <code>a[r]</code>, subtract <code>a[l]</code>, slide both → Maximum Sum Subarray of size k in <code>O(n)</code>.</li>
          <li><strong>Variable Size:</strong> Expand <code>r</code> until invariant breaks, shrink <code>l</code> until restored (Longest Substring Without Repeating Characters).</li>
        </ul>`
    },
    {
      id: "linkedlist",
      title: "4. Linked Lists & Floyd's Cycle Detection",
      badge: "Linear",
      lab: "linkedlist",
      summary: "Pointer-chained nodes enabling O(1) splices — plus the classic Tortoise & Hare cycle algorithm.",
      body: `
        <h4>Variants</h4>
        <ul>
          <li><strong>Singly Linked:</strong> <code>data + next</code>. O(1) head insert/delete, O(n) search &amp; tail delete.</li>
          <li><strong>Doubly Linked:</strong> Adds <code>prev</code> pointer. O(1) delete given node reference; powers LRU Caches and browser history.</li>
          <li><strong>Circular Linked:</strong> Tail's <code>next</code> points back to <code>HEAD</code>; ideal for round-robin schedulers.</li>
        </ul>
        <h4>Floyd's Tortoise &amp; Hare Algorithm</h4>
        <p>Advance <code>slow</code> by 1 step and <code>fast</code> by 2 steps. In any cycle, <code>fast</code> gains 1 node per step relative to <code>slow</code>, so they <strong>must meet</strong> in <code>O(n)</code> time and <code>O(1)</code> space! To locate the cycle entry, reset <code>slow = head</code> and move both 1 step at a time until they meet again.</p>`
    },
    {
      id: "stack",
      title: "5. Stacks, Monotonic Stack & Shunting-Yard",
      badge: "Linear",
      lab: "stackqueue",
      summary: "Last-In, First-Out (LIFO) power behind call frames, syntax parsers, and next-greater-element problems.",
      body: `
        <h4>Classic Stack Applications</h4>
        <ul>
          <li><strong>Balanced Brackets:</strong> Push openers <code>( [ {</code>; on closers, pop and verify the top matches.</li>
          <li><strong>Infix → Postfix (Shunting-Yard):</strong> Dijkstra's algorithm converts <code>3 + 4 * 2</code> into Reverse Polish Notation <code>3 4 2 * +</code> using an operator stack ordered by precedence and associativity.</li>
          <li><strong>Monotonic Stack:</strong> Keep elements strictly increasing/decreasing to solve <em>Next Greater Element</em>, <em>Daily Temperatures</em>, and <em>Largest Rectangle in Histogram</em> in <code>O(n)</code>.</li>
        </ul>`
    },
    {
      id: "queue",
      title: "6. Queues, Deques & Circular Buffers",
      badge: "Linear",
      lab: "stackqueue",
      summary: "First-In, First-Out (FIFO) ordering for BFS, task queues, rate limiters, and streaming ring buffers.",
      body: `
        <h4>Core Queue Family</h4>
        <ul>
          <li><strong>FIFO Queue:</strong> Enqueue at rear, dequeue from front in <code>O(1)</code> (avoid <code>Array.shift()</code> in hot loops — use head pointer or linked list).</li>
          <li><strong>Circular Buffer (Ring Buffer):</strong> Fixed array with <code>(idx + 1) % cap</code> wrap-around. Zero allocations — beloved in OS kernels and audio DSP.</li>
          <li><strong>Deque (Double-Ended Queue):</strong> O(1) push/pop on both ends; enables <em>Sliding Window Maximum</em> in <code>O(n)</code> using a monotonic deque!</li>
        </ul>`
    },
    {
      id: "hashing",
      title: "7. Hash Tables, Open Addressing & Rehashing",
      badge: "Hashing",
      lab: "hashmap",
      summary: "Average O(1) key-value maps powered by hash functions, collision resolution, and dynamic resizing.",
      body: `
        <h4>Collision Resolution Strategies</h4>
        <ul>
          <li><strong>Separate Chaining:</strong> Each bucket stores a list/chain of colliding entries. Simple deletion; tolerates high load factors.</li>
          <li><strong>Open Addressing (Linear Probing):</strong> If slot <code>h(k)</code> is taken, probe <code>(h(k) + i) % m</code>. Great cache locality, requires <em>tombstone</em> markers (<code>&lt;DEL&gt;</code>) on delete so probe chains never break!</li>
        </ul>
        <h4>Load Factor &amp; Rehashing</h4>
        <p>Load factor <code>α = n / m</code>. When <code>α &gt; 0.75</code>, allocate a larger prime-sized table (e.g., <code>7 → 17 → 37</code>) and <strong>rehash</strong> every live key to keep expected operations <code>O(1)</code>.</p>`
    },
    {
      id: "recursion",
      title: "8. Recursion & Backtracking",
      badge: "Paradigm",
      lab: "bst",
      summary: "Break problems into smaller self-similar calls, explore decision trees, and undo dead ends cleanly.",
      body: `
        <h4>The Backtracking Template</h4>
        <ul>
          <li>1. <strong>Base Case:</strong> If solution is complete, record/return it.</li>
          <li>2. <strong>Choose:</strong> Try each valid candidate at the current step.</li>
          <li>3. <strong>Explore:</strong> Recurse to solve the remaining subproblem.</li>
          <li>4. <strong>Un-choose (Backtrack):</strong> Undo the choice before trying the next candidate.</li>
        </ul>
        <p>Used for Subsets, Permutations, Combination Sum, N-Queens, Sudoku Solver, Word Search, and Graph Coloring. Always watch call-stack depth (<code>O(depth)</code> space) to prevent stack overflow.</p>`
    },
    {
      id: "trees",
      title: "9. Trees & Binary Tree Traversals",
      badge: "Hierarchical",
      lab: "bst",
      summary: "Acyclic connected hierarchies navigated by DFS (Pre/In/Post) and BFS (Level-Order).",
      body: `
        <h4>The 4 Classic Traversals</h4>
        <ul>
          <li><strong>Inorder (L → Root → R):</strong> Visits a BST in sorted ascending order.</li>
          <li><strong>Preorder (Root → L → R):</strong> Ideal for cloning or serializing a tree structure.</li>
          <li><strong>Postorder (L → R → Root):</strong> Ideal for bottom-up computations (height, size, delete/free).</li>
          <li><strong>Level-Order (BFS):</strong> Queue-driven row-by-row visit — finds minimum depth &amp; shortest tree path.</li>
        </ul>
        <h4>Key Formulas</h4>
        <p>In a full binary tree with <code>L</code> leaves, internal nodes = <code>L - 1</code>. Perfect tree of height <code>h</code> has <code>2^(h+1) - 1</code> nodes.</p>`
    },
    {
      id: "bst",
      title: "10. Binary Search Trees (BST) & Deletion",
      badge: "Hierarchical",
      lab: "bst",
      summary: "Ordered binary trees with O(log n) search when balanced — and the 3 cases of BST deletion.",
      body: `
        <h4>BST Invariant</h4>
        <p>For every node <code>x</code>: all keys in <code>x.left &lt; x.val &lt;</code> all keys in <code>x.right</code>.</p>
        <h4>The 3 Deletion Cases</h4>
        <ul>
          <li><strong>Leaf (0 children):</strong> Simply detach and return <code>null</code>.</li>
          <li><strong>1 child:</strong> Bypass the node by returning its single child.</li>
          <li><strong>2 children:</strong> Replace <code>node.val</code> with its <em>inorder successor</em> (smallest key in right subtree), then delete that successor recursively.</li>
        </ul>
        <p><strong>Pitfall:</strong> Inserting sorted keys <code>1,2,3,4,5</code> degenerates a plain BST into a linked list of height <code>O(n)</code>. That's why we need AVL and Red-Black trees!</p>`
    },
    {
      id: "balanced_trees",
      title: "11. Self-Balancing Trees (AVL & Red-Black)",
      badge: "Advanced",
      lab: "bst",
      summary: "Automatic tree rotations guarantee strict O(log n) height for worst-case insertions and deletions.",
      body: `
        <h4>AVL Balance Factor</h4>
        <p><code>BF(node) = height(left) - height(right)</code>. Every AVL node maintains <code>BF ∈ {-1, 0, +1}</code>.</p>
        <h4>The 4 AVL Rotations</h4>
        <ul>
          <li><strong>LL (BF = +2, left BF ≥ 0):</strong> Single <strong>Right Rotate</strong>.</li>
          <li><strong>RR (BF = -2, right BF ≤ 0):</strong> Single <strong>Left Rotate</strong>.</li>
          <li><strong>LR (BF = +2, left BF = -1):</strong> Left Rotate child, then Right Rotate root.</li>
          <li><strong>RL (BF = -2, right BF = +1):</strong> Right Rotate child, then Left Rotate root.</li>
        </ul>
        <h4>AVL vs Red-Black Trees</h4>
        <p><strong>AVL</strong> keeps stricter balance (height ≤ 1.44 log₂n) → slightly faster reads. <strong>Red-Black</strong> permits height ≤ 2 log₂n → fewer rotations on write-heavy workloads (Linux CFS, C++ <code>std::map</code>, Java <code>TreeMap</code>).</p>`
    },
    {
      id: "heaps",
      title: "12. Heaps, Priority Queues & O(n) Heapify",
      badge: "Hierarchical",
      lab: "heap",
      summary: "Complete binary trees packed cleanly in flat arrays powering schedulers, Dijkstra, and Top-K queries.",
      body: `
        <h4>Array Index Formulas (0-based)</h4>
        <ul>
          <li><code>parent(i) = Math.floor((i - 1) / 2)</code></li>
          <li><code>left(i) = 2i + 1</code> · <code>right(i) = 2i + 2</code></li>
        </ul>
        <h4>Why Bottom-Up Heapify is O(n), Not O(n log n)</h4>
        <p>Starting from the last internal node <code>⌊n/2⌋ - 1</code> down to <code>0</code> and sifting down means <strong>half the nodes (leaves) do 0 work</strong>, a quarter do at most 1 swap, an eighth do 2 swaps — summing to <code>Σ k/2^k ≤ 2 = O(n)</code>! Switch to the Heap lab and test <strong>Heapify Array (O(n))</strong> live.</p>`
    },
    {
      id: "tries",
      title: "13. Tries (Prefix Trees) & Autocomplete",
      badge: "Strings",
      lab: "trie",
      summary: "Character-by-character trees delivering O(L) prefix search regardless of dictionary size.",
      body: `
        <h4>Why Tries Beat Hash Tables for Prefixes</h4>
        <p>A hash table can tell you if <code>"graph"</code> exists in <code>O(L)</code>, but cannot list all words starting with <code>"gr"</code> without scanning every key. A Trie walks directly down <code>g → r</code> in <code>O(2)</code> and enumerates only matching descendants!</p>
        <h4>Real-World Applications</h4>
        <ul>
          <li>Search-bar autocomplete &amp; spellcheckers (edit-distance pruning)</li>
          <li>IP longest-prefix routing tables (Radix/Patricia tries)</li>
          <li>Word games (Boggle, Scrabble solver with DFS + Trie)</li>
        </ul>`
    },
    {
      id: "graphs_topo",
      title: "14. Graphs: BFS, DFS & Topological Sort (Kahn's)",
      badge: "Graphs",
      lab: "graph",
      summary: "Represent networks with adjacency lists and order task dependencies using Kahn's DAG algorithm.",
      body: `
        <h4>Representations</h4>
        <ul>
          <li><strong>Adjacency List:</strong> <code>O(V + E)</code> space — standard for sparse real-world graphs.</li>
          <li><strong>Adjacency Matrix:</strong> <code>O(V²)</code> space — <code>O(1)</code> edge query, great for dense graphs / Floyd-Warshall.</li>
        </ul>
        <h4>BFS vs DFS</h4>
        <p><strong>BFS</strong> (Queue) guarantees shortest path in <em>unweighted</em> graphs. <strong>DFS</strong> (Stack/Recursion) excels at connected components, cycle detection, bridges, and articulation points.</p>
        <h4>Topological Sort (Kahn's Algorithm)</h4>
        <p>Valid only for <strong>DAGs</strong> (Directed Acyclic Graphs): repeatedly dequeue nodes with <code>in-degree = 0</code>, emit them, and decrement neighbors' in-degrees. If fewer than <code>V</code> nodes are emitted, the graph contains a <strong>cycle</strong>! Used in build systems, course prerequisites, and package managers.</p>`
    },
    {
      id: "shortest_path",
      title: "15. Shortest Paths: Dijkstra, Bellman-Ford & Floyd-Warshall",
      badge: "Graphs",
      lab: "graph",
      summary: "Choose the exact right shortest-path algorithm based on negative weights and query count.",
      body: `
        <ul>
          <li><strong>Dijkstra (Min-Heap):</strong> <code>O((V + E) log V)</code>. Greedy single-source shortest path. <em>Requires non-negative edge weights!</em></li>
          <li><strong>Bellman-Ford:</strong> <code>O(V · E)</code>. Relaxes all edges <code>V-1</code> times; supports negative weights and detects negative cycles on pass <code>V</code>.</li>
          <li><strong>Floyd-Warshall:</strong> <code>O(V³)</code>. Dynamic programming all-pairs shortest path — great for small dense graphs (<code>V ≤ 400</code>).</li>
          <li><strong>0-1 BFS (Deque):</strong> <code>O(V + E)</code> when all weights are strictly <code>0</code> or <code>1</code>.</li>
        </ul>`
    },
    {
      id: "mst",
      title: "16. Minimum Spanning Trees: Prim & Kruskal",
      badge: "Graphs",
      lab: "graph",
      summary: "Connect all V vertices with minimum total edge weight and exactly V-1 edges (zero cycles).",
      body: `
        <ul>
          <li><strong>Kruskal's MST:</strong> Sort all edges by weight, greedily add edge <code>(u, v)</code> if <code>find(u) ≠ find(v)</code> using <strong>Union-Find (DSU)</strong>. Time: <code>O(E log E)</code>. Best for sparse graphs.</li>
          <li><strong>Prim's MST:</strong> Grow one connected tree from a start vertex, always picking the cheapest frontier edge with a Min-Heap. Time: <code>O((V + E) log V)</code>. Best for dense graphs.</li>
        </ul>
        <p><strong>Cut Property:</strong> The minimum-weight edge crossing any partition of vertices belongs to some MST — proving both greedy algorithms are 100% optimal.</p>`
    },
    {
      id: "sorting",
      title: "17. Sorting Algorithms (Bubble through Radix)",
      badge: "Algorithms",
      lab: "sorting",
      summary: "Compare all 8 classic sorts by time, space, stability, and real-world input distributions.",
      body: `
        <ul>
          <li><strong>Bubble / Selection:</strong> <code>O(n²)</code> — educational; Selection minimizes swaps (at most n-1).</li>
          <li><strong>Insertion:</strong> <code>O(n²)</code> worst, <code>O(n)</code> on nearly sorted data — used inside TimSort &amp; Introsort for small chunks!</li>
          <li><strong>Shell Sort:</strong> Gap-sequence insertion sort (~<code>O(n^1.3)</code> to <code>O(n log²n)</code>), in-place.</li>
          <li><strong>Merge Sort:</strong> Guaranteed <code>O(n log n)</code>, <strong>stable</strong>, <code>O(n)</code> extra space; ideal for linked lists &amp; external sorting.</li>
          <li><strong>Quick Sort:</strong> Fastest in-place average <code>O(n log n)</code> via cache locality; randomized pivot prevents <code>O(n²)</code> worst case.</li>
          <li><strong>Heap Sort:</strong> Guaranteed <code>O(n log n)</code>, <code>O(1)</code> space, unstable, weaker cache locality.</li>
          <li><strong>Counting / Radix Sort:</strong> Non-comparison linear-time sorting <code>O(n + k)</code> / <code>O(d(n + b))</code> for bounded integers &amp; fixed-length strings!</li>
        </ul>`
    },
    {
      id: "dp",
      title: "18. Dynamic Programming (Knapsack, LCS, Coin, Edit)",
      badge: "Expert",
      lab: "dp",
      summary: "Master optimal substructure + overlapping subproblems via top-down memoization and bottom-up tabulation.",
      body: `
        <h4>The 4-Step DP Framework</h4>
        <ol>
          <li><strong>State:</strong> Define what <code>dp[i][j]</code> means in plain English.</li>
          <li><strong>Recurrence:</strong> Express <code>dp[i][j]</code> from smaller subproblems.</li>
          <li><strong>Base Cases:</strong> Fill row 0 / col 0 (empty input, 0 capacity, 0 amount).</li>
          <li><strong>Iteration Order &amp; Reconstruction:</strong> Fill bottom-up, then backtrack arrows to recover the actual optimal answer.</li>
        </ol>
        <h4>Classic Families</h4>
        <ul>
          <li><strong>0/1 Knapsack:</strong> Take or skip item → <code>max(dp[i-1][w], val + dp[i-1][w-wt])</code>.</li>
          <li><strong>LCS:</strong> Match adds <code>1 + diag</code>; mismatch takes <code>max(up, left)</code>.</li>
          <li><strong>Coin Change (Min):</strong> Unbounded DP → <code>min(dp[a], 1 + dp[a-coin])</code>.</li>
          <li><strong>Edit Distance (Levenshtein):</strong> Min insert / delete / replace to transform string A into B.</li>
        </ul>`
    },
    {
      id: "seg_fenwick_dsu",
      title: "19. Segment Trees, Fenwick Trees (BIT) & DSU",
      badge: "Expert",
      lab: "advanced",
      summary: "Logarithmic range queries and near-constant dynamic connectivity used in databases and competitive programming.",
      body: `
        <ul>
          <li><strong>Segment Tree:</strong> Binary tree storing aggregate (sum/min/max/gcd) over intervals <code>[l, r]</code>. Supports arbitrary range query AND point update in <code>O(log n)</code>. With <em>lazy propagation</em>, range updates are also <code>O(log n)</code>!</li>
          <li><strong>Fenwick Tree (Binary Indexed Tree):</strong> Compact <code>O(n)</code> array using <code>i &amp; -i</code> lowest-set-bit jumps for prefix sums &amp; point updates in <code>O(log n)</code> — half the memory and code of a segment tree (requires invertible ops like sum/xor).</li>
          <li><strong>Disjoint Set Union (DSU):</strong> Combining <em>Path Compression</em> + <em>Union by Rank</em> drops operations to <code>O(α(n))</code> (inverse Ackermann — effectively ≤ 4 for any input in the observable universe!).</li>
        </ul>`
    },
    {
      id: "bloom_strings",
      title: "20. Bloom Filters & String Matching (KMP / Rabin-Karp)",
      badge: "Systems / Pro",
      lab: "advanced",
      summary: "Probabilistic memory-saving filters in databases/CDNs and linear-time substring search.",
      body: `
        <h4>Bloom Filter</h4>
        <p>A bit array of <code>m</code> bits with <code>k</code> independent hash functions. Inserting sets <code>k</code> bits to <code>1</code>. Checking verifies all <code>k</code> bits:</p>
        <ul>
          <li>Any bit is <code>0</code> → <strong>Definitely NOT in the set</strong> (zero false negatives!).</li>
          <li>All bits are <code>1</code> → <strong>MAYBE in the set</strong> (false positive probability <code>P ≈ (1 - e^(-kn/m))^k</code>).</li>
        </ul>
        <p>Powers LSM-tree databases (RocksDB, LevelDB, Cassandra), Chrome safe-browsing, and CDN caches to skip expensive disk reads.</p>
        <h4>Linear-Time String Matching</h4>
        <ul>
          <li><strong>KMP (Knuth-Morris-Pratt):</strong> Precomputes LPS (Longest Prefix Suffix) array so the text pointer never moves backward → guaranteed <code>O(n + m)</code>.</li>
          <li><strong>Rabin-Karp:</strong> Uses a <em>rolling hash</em> to compare pattern windows in <code>O(1)</code> average; ideal for multi-pattern search and plagiarism detection.</li>
        </ul>`
    }
  ];
})(window);
