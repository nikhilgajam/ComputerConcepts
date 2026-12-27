/* ============================================================================
   OS Studio — Complete 19-Lesson Operating Systems Academy (Old to New)
   ============================================================================ */
(function (global) {
  "use strict";

  global.OS_TUTORIAL = [
    {
      id: "what_is_os",
      title: "1. What is an Operating System?",
      badge: "Foundations",
      lab: "kernel",
      summary: "The OS is the bridge between hardware and software — a resource manager and an extended machine.",
      body: `<h4>Two Core Roles of Every OS</h4>
      <ul>
        <li><strong>Resource Manager:</strong> Fairly multiplexes CPU time, RAM, disk, and network across competing programs.</li>
        <li><strong>Abstraction Layer:</strong> Turns raw hardware (sectors, voltage, interrupts) into clean abstractions like <em>files</em>, <em>processes</em>, <em>virtual memory</em>, and <em>sockets</em>.</li>
      </ul>
      <h4>Kernel vs User Mode (Protection Rings)</h4>
      <p>Modern CPUs enforce privilege rings. <strong>Ring 0 (Kernel Mode)</strong> has unrestricted hardware access; <strong>Ring 3 (User Mode)</strong> is sandboxed so buggy apps cannot crash the machine.</p>`
    },
    {
      id: "evolution",
      title: "2. OS History: Old to New (1950s–2020s)",
      badge: "History",
      lab: "kernel",
      summary: "Trace how operating systems evolved from punch-card batch jobs to cloud containers and eBPF.",
      body: `<ul>
        <li><strong>1950s — Batch OS:</strong> Jobs queued on punch cards, run one by one (GM-NAA I/O).</li>
        <li><strong>1960s — Multiprogramming &amp; Time-Sharing:</strong> Multiple jobs in RAM; CTSS, Multics, and IBM OS/360 brought interactive terminals.</li>
        <li><strong>1970s — UNIX &amp; C:</strong> "Everything is a file", pipes, <code>fork/exec</code>, portable kernels written in C.</li>
        <li><strong>1980s — DOS &amp; Early GUIs:</strong> 16-bit MS-DOS on Intel 8086, FAT filesystem, Apple Mac &amp; Windows 1.0.</li>
        <li><strong>1990s — Linux, BSD &amp; Windows NT:</strong> Preemptive multitasking, 32-bit virtual memory, POSIX, NTFS/ext2.</li>
        <li><strong>2000s — 64-Bit, VMs &amp; Mobile:</strong> Hypervisors (KVM, VMware, Xen), iOS &amp; Android sandboxing.</li>
        <li><strong>2010s — Containers &amp; Cloud:</strong> Namespaces, cgroups, Docker, Kubernetes, overlayfs.</li>
        <li><strong>2020s — eBPF, io_uring &amp; Rust:</strong> Zero-copy async I/O, safe in-kernel eBPF programs, memory-safe Rust drivers.</li>
      </ul>`
    },
    {
      id: "boot_syscalls",
      title: "3. Booting & System Calls",
      badge: "Kernel",
      lab: "kernel",
      summary: "What happens between pressing the power button and seeing a shell prompt — plus how Ring 3 calls Ring 0.",
      body: `<h4>Boot Sequence</h4>
      <div class="tut-formula">POST &rarr; BIOS/UEFI &rarr; Bootloader (GRUB) &rarr; Real/Long Mode &rarr; Kernel Init &rarr; PID 1 (init/systemd)</div>
      <h4>System Calls (Syscalls)</h4>
      <p>User programs cannot run privileged instructions directly. Instead, they execute a trap instruction (<code>INT 21h</code> on DOS/8086, <code>INT 80h</code> on 32-bit Linux, or <code>SYSCALL</code> on 64-bit CPUs) that safely transitions Ring 3 &rarr; Ring 0, dispatches the kernel handler, and returns the result.</p>`
    },
    {
      id: "architectures",
      title: "4. Kernel Architectures (Deep Dive)",
      badge: "Design",
      lab: "kernel",
      summary: "Compare Monolithic, Microkernel, Hybrid, Exokernel, and Unikernel — which subsystems live in Ring 0 vs Ring 3.",
      body: `<ul>
        <li><strong>Monolithic (Linux, FreeBSD):</strong> Scheduler, VFS, memory manager, network stack, and device drivers all share Ring 0 address space. Ultra-fast direct function calls, but a buggy driver can panic the entire OS.</li>
        <li><strong>Microkernel (MINIX 3, QNX, seL4):</strong> Keeps only IPC, minimal scheduling, and address-space primitives in Ring 0 (~10K LOC for seL4!). Drivers, VFS, and networking run isolated in Ring 3 — faults restart cleanly without crashing the kernel.</li>
        <li><strong>Hybrid (Windows NT, macOS XNU):</strong> Microkernel-inspired internal structure with performance-critical subsystems (GUI/graphics/drivers) placed in Ring 0 to reduce IPC overhead.</li>
        <li><strong>Unikernel (MirageOS, OSv):</strong> Compiles your app + only the needed kernel libraries into one tiny Ring 0 single-address-space VM image. Boots in milliseconds with minimal attack surface.</li>
        <li><strong>Exokernel (MIT):</strong> Exposes raw hardware safely to library OSes (<em>libOS</em>) in user space so apps choose custom abstractions.</li>
      </ul>
      <div class="tut-formula">Open the Kernel &amp; History lab to switch all 5 architectures visually!</div>`
    },
    {
      id: "processes_threads",
      title: "5. Processes, PCB & Threads",
      badge: "Execution",
      lab: "shell",
      summary: "Understand the Process Control Block (PCB), process states, context switching, and lightweight threads.",
      body: `<h4>Process States</h4>
      <div class="tut-formula">NEW &rarr; READY &harr; RUNNING &rarr; WAITING (I/O) &rarr; TERMINATED</div>
      <h4>Process vs Thread</h4>
      <p>A <strong>process</strong> owns an isolated address space, open files, and a PCB (PID, registers, memory map). <strong>Threads</strong> share code, heap, and open files within the same process, each with its own stack and register state — making thread creation and switching much faster.</p>`
    },
    {
      id: "cpu_scheduling",
      title: "6. CPU Scheduling Algorithms",
      badge: "Scheduling",
      lab: "scheduler",
      summary: "Master FCFS, SJF, SRTF, Round Robin, Priority, and Linux's modern CFS/EEVDF schedulers.",
      body: `<div class="tut-formula">Turnaround = Completion &minus; Arrival &nbsp;|&nbsp; Waiting = Turnaround &minus; Burst</div>
      <ul>
        <li><strong>FCFS:</strong> Simple FIFO queue; suffers from the <em>convoy effect</em>.</li>
        <li><strong>SJF / SRTF:</strong> Provably minimizes average waiting time, but can starve long jobs.</li>
        <li><strong>Round Robin (RR):</strong> Fair time-quantum preemption; ideal for interactive time-sharing systems.</li>
        <li><strong>Priority &amp; MLFQ:</strong> Runs critical or I/O-bound tasks first with aging to prevent starvation.</li>
        <li><strong>Modern (Linux CFS / EEVDF):</strong> Uses virtual runtime (vruntime) in a red-black tree to guarantee proportional CPU fairness.</li>
      </ul>`
    },
    {
      id: "synchronization",
      title: "7. Synchronization & Concurrency",
      badge: "Concurrency",
      lab: "sync",
      summary: "Fix race conditions using Mutexes, Semaphores, Monitors, Condition Variables, and Spinlocks.",
      body: `<h4>The Critical Section Problem</h4>
      <p>Every correct solution must satisfy <strong>Mutual Exclusion</strong>, <strong>Progress</strong>, and <strong>Bounded Waiting</strong>.</p>
      <ul>
        <li><strong>Mutex:</strong> Binary ownership lock (only the locking thread unlocks it).</li>
        <li><strong>Semaphore:</strong> Atomic integer counter with <code>wait()</code> (P) and <code>signal()</code> (V) — used in Producer–Consumer (<code>empty</code>, <code>full</code>, <code>mutex</code>).</li>
        <li><strong>Spinlock:</strong> Busy-waits in a tight loop — ideal for tiny multi-core kernel critical sections.</li>
        <li><strong>Classic Problems:</strong> Producer–Consumer, Readers–Writers, and Dining Philosophers.</li>
      </ul>`
    },
    {
      id: "deadlocks",
      title: "8. Deadlocks & Banker's Algorithm",
      badge: "Safety",
      lab: "deadlock",
      summary: "Learn Coffman's 4 necessary conditions and how Banker's Algorithm proves a system state is safe.",
      body: `<h4>4 Necessary Conditions (All must hold!)</h4>
      <ul>
        <li><strong>Mutual Exclusion:</strong> Resource cannot be shared simultaneously.</li>
        <li><strong>Hold and Wait:</strong> Process holds one resource while waiting for another.</li>
        <li><strong>No Preemption:</strong> Resources cannot be forcibly taken away.</li>
        <li><strong>Circular Wait:</strong> A closed cycle exists in the Wait-For Graph.</li>
      </ul>
      <div class="tut-formula">Need[i] = Max[i] &minus; Allocation[i] &nbsp;(Safe if Need &le; Work for all)</div>
      <p>Open the <strong>Deadlocks</strong> lab to test both Safe and Deadlock presets with Banker's Algorithm!</p>`
    },
    {
      id: "memory_mgmt",
      title: "9. Contiguous Memory Allocation",
      badge: "Memory",
      lab: "memory",
      summary: "How early OSes allocated RAM with First Fit, Best Fit, Worst Fit — and why fragmentation happens.",
      body: `<ul>
        <li><strong>First Fit:</strong> Picks the first hole big enough (fast).</li>
        <li><strong>Best Fit:</strong> Picks the smallest hole big enough (leaves tiny useless fragments).</li>
        <li><strong>Worst Fit:</strong> Picks the largest hole (tries to leave usable remainders).</li>
        <li><strong>Internal Fragmentation:</strong> Wasted space <em>inside</em> an allocated block/page.</li>
        <li><strong>External Fragmentation:</strong> Enough total free RAM, but split into non-contiguous holes — solved by <strong>Paging</strong> or compaction.</li>
      </ul>`
    },
    {
      id: "paging_tlb",
      title: "10. Paging, Virtual Memory & TLB",
      badge: "MMU",
      lab: "memory",
      summary: "Translate virtual addresses into physical frames using Page Tables and the hardware TLB cache.",
      body: `<div class="tut-formula">Page # = Virtual Addr &divide; Page Size &nbsp;|&nbsp; Offset = Virtual Addr mod Page Size</div>
      <ul>
        <li><strong>Page Table:</strong> Maps virtual page numbers to physical frame numbers (plus Valid, Dirty, RWX bits).</li>
        <li><strong>TLB (Translation Lookaside Buffer):</strong> Ultra-fast associative cache inside the CPU avoiding extra RAM lookups.</li>
        <li><strong>Multi-Level Paging (x86_64 4-level):</strong> Saves huge RAM by allocating page tables only for used address regions.</li>
        <li><strong>Copy-on-Write (CoW):</strong> <code>fork()</code> shares read-only pages until a write triggers a private copy.</li>
      </ul>`
    },
    {
      id: "page_replacement",
      title: "11. Page Replacement & Thrashing",
      badge: "Paging",
      lab: "memory",
      summary: "Compare FIFO, LRU, Optimal (Belady's), and Clock — and learn why thrashing destroys performance.",
      body: `<ul>
        <li><strong>FIFO:</strong> Evicts the oldest loaded page. Simple, but suffers from <em>Belady's Anomaly</em> (more frames can cause more faults!).</li>
        <li><strong>LRU (Least Recently Used):</strong> Evicts the page unused for the longest time. Excellent locality.</li>
        <li><strong>Optimal (OPT):</strong> Evicts the page needed farthest in the future (theoretical benchmark).</li>
        <li><strong>Clock (Second-Chance):</strong> Hardware-friendly circular approximation of LRU using a Reference bit.</li>
        <li><strong>Thrashing:</strong> When the working set exceeds RAM, the CPU spends nearly all its time swapping pages instead of executing code.</li>
      </ul>`
    },
    {
      id: "filesystems",
      title: "12. File Systems, Inodes & Journaling",
      badge: "Storage",
      lab: "shell",
      summary: "Explore how FAT, ext4, NTFS, APFS, and ZFS organize blocks, directories, permissions, and crash recovery.",
      body: `<ul>
        <li><strong>Inode (Unix/Linux):</strong> Stores file metadata (size, owner, permissions <code>rwx</code>, timestamps, direct/indirect block pointers) — separate from the filename!</li>
        <li><strong>VFS (Virtual File System):</strong> Common kernel interface unifying ext4, FAT32, NTFS, procfs, and network FS (NFS).</li>
        <li><strong>Journaling (ext4/NTFS):</strong> Writes metadata changes to a log before committing so power loss never corrupts the filesystem.</li>
        <li><strong>CoW Filesystems (ZFS/Btrfs/APFS):</strong> Atomic snapshots, checksums, and zero-copy cloning.</li>
      </ul>`
    },
    {
      id: "disk_io",
      title: "13. Disk Scheduling & Modern I/O",
      badge: "I/O",
      lab: "disk",
      summary: "Minimize mechanical seek times with SSTF/SCAN/C-SCAN, and understand modern NVMe & io_uring.",
      body: `<ul>
        <li><strong>FCFS:</strong> Services requests in arrival order (high seek distance).</li>
        <li><strong>SSTF:</strong> Picks nearest cylinder next (lower seek, can starve distant tracks).</li>
        <li><strong>SCAN / C-SCAN (Elevator):</strong> Sweeps smoothly end-to-end; C-SCAN gives uniform wait times.</li>
        <li><strong>LOOK / C-LOOK:</strong> Like SCAN/C-SCAN, but reverses at the last actual request instead of the disk edge.</li>
        <li><strong>Modern NVMe &amp; <code>io_uring</code>:</strong> SSDs have no moving head; deep parallel queues and ring buffers deliver millions of IOPS with minimal syscall overhead.</li>
      </ul>`
    },
    {
      id: "ipc_networking",
      title: "14. Inter-Process Communication (IPC)",
      badge: "Comms",
      lab: "shell",
      summary: "How isolated processes talk safely via Pipes, Shared Memory, Message Queues, Signals, and Sockets.",
      body: `<ul>
        <li><strong>Pipes &amp; FIFOs:</strong> Unidirectional byte streams (e.g., <code>ls | grep txt</code>).</li>
        <li><strong>Shared Memory:</strong> Fastest IPC — maps the same physical frames into two processes (requires Mutex/Semaphore sync).</li>
        <li><strong>Message Queues &amp; Signals:</strong> Structured async packets or OS notifications (<code>SIGINT</code>, <code>SIGTERM</code>, <code>SIGKILL</code>).</li>
        <li><strong>Sockets (Unix &amp; TCP/IP):</strong> Enable communication both locally and across the internet.</li>
      </ul>`
    },
    {
      id: "security",
      title: "15. OS Security, Sandboxing & Protection",
      badge: "Security",
      lab: "shell",
      summary: "From Unix rwx permissions and ACLs to ASLR, DEP/NX, seccomp, and capability-based security.",
      body: `<ul>
        <li><strong>Classic DAC:</strong> Owner / Group / Others <code>rwx</code> bits (<code>chmod 755</code>) and Access Control Lists.</li>
        <li><strong>Memory Defenses:</strong> <strong>NX/DEP</strong> (non-executable stack), <strong>ASLR</strong> (randomized addresses), and stack canaries block exploit chains.</li>
        <li><strong>Least Privilege:</strong> Linux capabilities, <code>seccomp-bpf</code> syscall filtering, SELinux/AppArmor MAC policies.</li>
      </ul>`
    },
    {
      id: "modern_os",
      title: "16. Modern OS: VMs, Containers & eBPF",
      badge: "Modern Era",
      lab: "kernel",
      summary: "How today's cloud runs thousands of isolated workloads securely on a single kernel.",
      body: `<ul>
        <li><strong>Hypervisors (Type 1 &amp; Type 2):</strong> Hardware-assisted virtualization (Intel VT-x / AMD-V) runs complete guest OSes with isolated kernels.</li>
        <li><strong>Containers (Docker / Kubernetes):</strong> Share the host kernel but isolate views using <strong>Namespaces</strong> (PID, NET, MNT, USER) and limit resources with <strong>cgroups</strong>.</li>
        <li><strong>eBPF:</strong> Verifier-checked sandboxed bytecode running safely inside the Linux kernel for observability, tracing, and high-speed packet filtering (XDP).</li>
        <li><strong>The Future:</strong> Memory-safe Rust kernel subsystems, heterogeneous CPU/GPU/NPU scheduling, and WebAssembly (WASI) sandboxes.</li>
      </ul>`
    },
    {
      id: "rtos",
      title: "17. Real-Time & Embedded OS (RMS/EDF)",
      badge: "RTOS",
      lab: "scheduler",
      summary: "When missing a deadline is a failure: Hard vs Soft RTOS, Rate Monotonic Scheduling (RMS), and Earliest Deadline First (EDF).",
      body: `<ul>
        <li><strong>Hard RTOS (FreeRTOS, QNX, VxWorks):</strong> Missing a deadline causes system failure (airbags, avionics, medical devices).</li>
        <li><strong>Soft RTOS:</strong> Occasional misses degrade quality (audio/video streaming).</li>
        <li><strong>RMS (Rate Monotonic Scheduling):</strong> Static priority — shorter period gets higher priority. Guaranteed schedulable if utilization &le; <code>n(2<sup>1/n</sup> &minus; 1)</code> (~69% as n&rarr;&infin;).</li>
        <li><strong>EDF (Earliest Deadline First):</strong> Dynamic priority — job with the nearest deadline runs next. Can achieve up to <strong>100% CPU utilization</strong>.</li>
      </ul>`
    },
    {
      id: "distributed_os",
      title: "18. Distributed OS & Consensus",
      badge: "Distributed",
      lab: "kernel",
      summary: "Coordinate multiple independent machines using Lamport logical clocks, distributed locks, and Raft/Paxos consensus.",
      body: `<ul>
        <li><strong>No Global Clock:</strong> Machines drift; <strong>Lamport Clocks</strong> and <strong>Vector Clocks</strong> establish causal <em>happens-before</em> ordering.</li>
        <li><strong>CAP Theorem:</strong> Under a network partition (<strong>P</strong>), a distributed system chooses between <strong>Consistency</strong> and <strong>Availability</strong>.</li>
        <li><strong>Consensus (Raft / Paxos):</strong> Replicates a state-machine log safely across a cluster quorum so leader failure never loses committed state.</li>
        <li><strong>Modern Examples:</strong> Kubernetes <code>etcd</code> (Raft), Google Spanner (TrueTime), distributed filesystems (GFS/HDFS/Ceph).</li>
      </ul>`
    },
    {
      id: "kernel_internals",
      title: "19. Kernel Internals: IRQs, Drivers & Page Cache",
      badge: "Kernel",
      lab: "kernel",
      summary: "How hardware interrupts, DMA, top/bottom halves, loadable kernel modules, and the page cache power real kernels.",
      body: `<ul>
        <li><strong>IDT (Interrupt Descriptor Table):</strong> Maps 256 interrupt/exception vectors (e.g., <code>IRQ0</code> timer, <code>IRQ1</code> keyboard, <code>#PF</code> page fault) to Ring 0 handler functions.</li>
        <li><strong>Top-Half vs Bottom-Half:</strong> Interrupt handlers do minimal urgent work in the <em>top half</em> (interrupts masked), then defer heavy processing to <em>softirqs / tasklets / workqueues</em>.</li>
        <li><strong>DMA (Direct Memory Access):</strong> Lets disks and NICs transfer megabytes directly into RAM without tying up the CPU for every byte, raising one IRQ when done.</li>
        <li><strong>Loadable Kernel Modules (LKMs):</strong> Add drivers or filesystems (like <code>ext4</code>, <code>nvidia</code>) into a running monolithic kernel without rebooting.</li>
        <li><strong>Page Cache:</strong> Keeps recently read disk blocks in free RAM so repeated reads serve directly from memory at RAM speed.</li>
      </ul>`
    }
  ];

  // Attach a crisp graded multiple-choice check to every lesson
  const QUIZZES = {
    what_is_os:       { q: "Which CPU privilege ring has unrestricted hardware access?", opts: ["Ring 3 (User Mode)", "Ring 0 (Kernel Mode)", "Ring 2 (I/O Shell)"], ans: 1 },
    evolution:        { q: "Which era introduced Unix, pipes, and C-based portable kernels?", opts: ["1950s", "1970s (1969–1978)", "2010s"], ans: 1 },
    boot_syscalls:    { q: "What is the first user-space process launched by a Unix/Linux kernel?", opts: ["BIOS", "PID 1 (init/systemd)", "GRUB"], ans: 1 },
    architectures:    { q: "In which kernel design do device drivers run mostly in user space?", opts: ["Monolithic", "Microkernel", "Batch OS"], ans: 1 },
    processes_threads:{ q: "Which resource do threads in the SAME process share?", opts: ["Stack pointer", "Register set", "Heap & open files"], ans: 2 },
    cpu_scheduling:   { q: "Which algorithm provably minimizes average waiting time?", opts: ["FCFS", "SJF / SRTF", "Round Robin"], ans: 1 },
    synchronization:  { q: "Which condition is NOT required for a critical section solution?", opts: ["Mutual Exclusion", "Progress", "Zero CPU Usage"], ans: 2 },
    deadlocks:        { q: "In Banker's Algorithm, how is Need calculated?", opts: ["Allocation + Max", "Max - Allocation", "Available - Max"], ans: 1 },
    memory_mgmt:      { q: "Wasted space split across small non-contiguous free holes is called:", opts: ["External fragmentation", "Internal fragmentation", "Thrashing"], ans: 0 },
    paging_tlb:       { q: "What hardware cache accelerates virtual-to-physical page lookups?", opts: ["DMA", "TLB", "ALU"], ans: 1 },
    page_replacement: { q: "Which algorithm can suffer from Belady's Anomaly?", opts: ["LRU", "Optimal", "FIFO"], ans: 2 },
    filesystems:      { q: "Where are file permissions, size, and block pointers stored on Unix?", opts: ["Filename string", "Inode", "MBR"], ans: 1 },
    disk_io:          { q: "Which disk scheduler sweeps end-to-end and reverses at the last request?", opts: ["FCFS", "LOOK", "SSTF"], ans: 1 },
    ipc_networking:   { q: "Which is generally the FASTEST IPC mechanism on one machine?", opts: ["Shared Memory", "Disk files", "TCP loopback"], ans: 0 },
    security:         { q: "What does ASLR randomize to make exploits harder?", opts: ["CPU clock speed", "Memory layout addresses", "File timestamps"], ans: 1 },
    modern_os:        { q: "Which two Linux primitives isolate and limit containers?", opts: ["FAT & MBR", "Namespaces & cgroups", "DMA & IRQ"], ans: 1 },
    rtos:             { q: "Which real-time algorithm can reach up to 100% CPU utilization?", opts: ["EDF", "FCFS", "FIFO Paging"], ans: 0 },
    distributed_os:   { q: "What consensus protocol powers Kubernetes etcd?", opts: ["LRU", "Raft", "SSTF"], ans: 1 },
    kernel_internals: { q: "What allows a disk or NIC to copy data directly to RAM without CPU byte-by-byte polling?", opts: ["TLB", "DMA", "ALU"], ans: 1 }
  };

  const EXTRA_QUIZZES = {
    what_is_os: [
      { q: "What is the main risk if user apps could run in Ring 0?", opts: ["Slower clock speed", "A buggy app could crash the entire machine", "Less disk space"], ans: 1 },
      { q: "Which abstraction turns raw disk sectors into named data?", opts: ["Registers", "File system", "ALU"], ans: 1 }
    ],
    evolution: [
      { q: "Which OS era maximized expensive mainframe uptime using punch cards?", opts: ["1950s Batch OS", "1980s PC GUI", "2020s eBPF"], ans: 0 },
      { q: "Which 2010s innovation enabled lightweight isolated containers?", opts: ["FAT16", "Namespaces & cgroups", "Punch cards"], ans: 1 }
    ],
    boot_syscalls: [
      { q: "What instruction transitions from Ring 3 to Ring 0 on modern x86_64 Linux?", opts: ["MOV", "SYSCALL", "NOP"], ans: 1 },
      { q: "Which component loads the Linux kernel image and initramfs into RAM?", opts: ["Bootloader (GRUB)", "Browser", "Shell"], ans: 0 }
    ],
    architectures: [
      { q: "Which kernel architecture is used by Linux and FreeBSD?", opts: ["Monolithic", "Pure Microkernel", "Exokernel"], ans: 0 },
      { q: "What is a major advantage of a Unikernel for cloud VMs?", opts: ["Runs Windows apps", "Tiny image & millisecond boot", "Unlimited GUI drivers"], ans: 1 }
    ],
    processes_threads: [
      { q: "Which structure stores a process's PID, state, and saved registers?", opts: ["MBR", "PCB (Process Control Block)", "TLB"], ans: 1 },
      { q: "When a running process waits for disk I/O, which state does it enter?", opts: ["TERMINATED", "WAITING / BLOCKED", "NEW"], ans: 1 }
    ],
    cpu_scheduling: [
      { q: "What classic problem occurs when short jobs get stuck behind one huge job in FCFS?", opts: ["Belady's Anomaly", "Convoy effect", "Thrashing"], ans: 1 },
      { q: "Which data structure does Linux CFS use to pick the lowest vruntime task?", opts: ["Red-black tree", "Circular array", "Stack"], ans: 0 }
    ],
    synchronization: [
      { q: "What operation decrements a semaphore and blocks if it is zero?", opts: ["wait() / P", "signal() / V", "fork()"], ans: 0 },
      { q: "Which lock busy-waits in a tight loop for short kernel sections?", opts: ["Spinlock", "Pipe", "Socket"], ans: 0 }
    ],
    deadlocks: [
      { q: "Breaking which Coffman condition prevents Circular Wait in Dining Philosophers?", opts: ["Ordered resource pickup", "Removing RAM", "Using FIFO"], ans: 0 },
      { q: "A system state is called SAFE if:", opts: ["No processes exist", "A sequence exists where all processes can finish", "RAM is 100% free"], ans: 1 }
    ],
    memory_mgmt: [
      { q: "Which contiguous allocator picks the smallest free hole that fits?", opts: ["First Fit", "Best Fit", "Worst Fit"], ans: 1 },
      { q: "How do OSes solve external fragmentation?", opts: ["Paging / compaction", "Disabling cache", "Increasing CPU frequency"], ans: 0 }
    ],
    paging_tlb: [
      { q: "For 4 KB (4096 B) pages, what is the offset of virtual address 0x200A?", opts: ["0x00A (10 bytes)", "0x200", "0xFFF"], ans: 0 },
      { q: "What mechanism lets fork() avoid copying memory until a write occurs?", opts: ["Copy-on-Write (CoW)", "Spinlock", "FCFS"], ans: 0 }
    ],
    page_replacement: [
      { q: "What happens during thrashing?", opts: ["CPU runs at 100% useful work", "System spends almost all time swapping pages", "Disk turns off"], ans: 1 },
      { q: "Which algorithm uses a single reference bit in a circular hand?", opts: ["Clock (Second-Chance)", "OPT", "Best Fit"], ans: 0 }
    ],
    filesystems: [
      { q: "Why do modern filesystems like ext4 and NTFS use journaling?", opts: ["To prevent corruption on sudden power loss", "To double CPU speed", "To shrink monitor size"], ans: 0 },
      { q: "Which Linux layer unifies ext4, procfs, and NFS under one API?", opts: ["VFS (Virtual File System)", "GRUB", "PIC"], ans: 0 }
    ],
    disk_io: [
      { q: "Which modern Linux interface uses lock-free ring buffers for async I/O?", opts: ["io_uring", "FAT12", "BIOS INT 13h"], ans: 0 },
      { q: "Which algorithm simply services disk requests in exact arrival order?", opts: ["FCFS", "SSTF", "C-LOOK"], ans: 0 }
    ],
    ipc_networking: [
      { q: "What does the shell operator '|' create between two commands?", opts: ["A pipe", "A swap file", "A page fault"], ans: 0 },
      { q: "Which signal forcefully terminates a process immediately?", opts: ["SIGKILL", "SIGINT", "SIGCONT"], ans: 0 }
    ],
    security: [
      { q: "What does NX / DEP prevent?", opts: ["Executing code placed on data/stack pages", "Reading files", "Running DNS"], ans: 0 },
      { q: "Which Linux feature filters which syscalls a sandboxed process may call?", opts: ["seccomp-bpf", "MBR", "SSTF"], ans: 0 }
    ],
    modern_os: [
      { q: "What does eBPF verify before running bytecode inside the Linux kernel?", opts: ["Safety via an in-kernel verifier", "Graphics colors", "Font sizes"], ans: 0 },
      { q: "Unlike VMs, what do containers share with the host?", opts: ["The host OS kernel", "Separate BIOS", "Separate physical CPU"], ans: 0 }
    ],
    rtos: [
      { q: "In Rate Monotonic Scheduling (RMS), which task gets higher static priority?", opts: ["Shorter period task", "Longer period task", "Random task"], ans: 0 },
      { q: "Which system is a classic Hard Real-Time OS?", opts: ["FreeRTOS / QNX", "MS-DOS", "Notepad"], ans: 0 }
    ],
    distributed_os: [
      { q: "In the CAP theorem, during a partition (P) you must trade off between:", opts: ["CPU and RAM", "Consistency and Availability", "Disk and Screen"], ans: 1 },
      { q: "What do Lamport clocks establish across machines without synchronized wall time?", opts: ["Happens-before causal ordering", "Exact nanosecond time", "Screen resolution"], ans: 0 }
    ],
    kernel_internals: [
      { q: "What is the role of the Linux Page Cache?", opts: ["Caches recently read disk blocks in RAM", "Stores mouse drivers", "Replaces the CPU"], ans: 0 },
      { q: "Why do interrupt handlers split work into top-half and bottom-half?", opts: ["To keep interrupts masked for the shortest time", "To use more electricity", "To disable multitasking"], ans: 0 }
    ]
  };

  global.OS_TUTORIAL.forEach((l) => {
    const bank = [];
    if (QUIZZES[l.id]) bank.push(QUIZZES[l.id]);
    if (EXTRA_QUIZZES[l.id]) bank.push(...EXTRA_QUIZZES[l.id]);
    l.quiz = QUIZZES[l.id];
    l.quizzes = bank;
  });
})(window);
