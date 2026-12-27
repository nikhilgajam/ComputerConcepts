# OS Studio — Complete Operating System Emulator & Academy

A comprehensive, zero-dependency, dark-themed **Operating Systems Emulator, Interactive Simulator Suite, and 19-Lesson Academy** covering every major OS topic from **1950s Batch systems to modern Linux, Containers, eBPF, `io_uring`, RTOS, Distributed Consensus, and Kernel Internals**.

Open [`index.html`](index.html) directly in any modern browser (including offline via `file://`) — zero build step, server, or external dependencies required.

---

## Interactive Labs (7 Subsystems)

1. **Real Inline Shell, Pipes & Virtual File System (VFS)**
   - True terminal experience with inline prompt (`root@os-studio:/$`), **blinking block cursor**, click-anywhere focus, **Tab autocomplete** (commands & files), and `↑`/`↓` command history.
   - **Pipes**: chain commands with `|` (e.g., `ls -la | grep txt`, `dmesg | tail -n 5`, `ps | wc -l`, `cat /etc/passwd | grep root`).
   - **Clickable VFS Inode Tree**: click any directory to `cd` into it, click any file to `cat` it.
   - Commands: `ls [-la]`, `cd`, `pwd`, `mkdir`, `touch`, `cp`, `mv`, `rm`, `echo [> / >>]`, `cat`, `head [-n N]`, `tail [-n N]`, `write`, `grep`, `wc [-l|-w|-c]`, `chmod`, `find`, `stat`, `ps`, `kill`, `free`, `df`, `uptime`, `dmesg`, `lscpu`, `env`, `man <cmd>`, `uname -a`, `date`, `history`, `help`, `clear`.
   - **Unix Inode Block Size Calculator**: adjust block size (`512B`–`8KB`), pointer size (`4B`/`8B`), direct, single, double, and triple indirect block counts to calculate total addressable blocks and maximum file size.
2. **CPU Scheduling Simulator & Linux CFS**
   - Algorithms: **FCFS, SJF, SRTF, Round Robin (custom quantum), Priority (Non-Preemptive & Preemptive), and MLFQ (3-Level Feedback Queue)**.
   - **Context Switch Overhead (`cs` ticks)** input inserts live `CS` blocks in the Gantt chart and reports total context switches, overhead ticks, Avg RT, Avg WT, Avg TAT, and effective CPU utilization.
   - Editable Process Control Blocks (PCB), hover-annotated Gantt chart, **Compare All** ranked bar chart, and presets (**Convoy Effect**, **Starvation Demo**, **Interactive Burst**).
   - **Linux CFS (`vruntime` / nice weight)** side-by-side table showing exact `nice` (`-20` to `19`) weight mapping, CPU share %, target-latency slice, and `Δvruntime`.
3. **Memory Management, Paging & MMU**
   - **Page Replacement**: `LRU`, `FIFO`, `Optimal (Belady's)`, and `Clock (Second-Chance)` with frame-by-frame hit/fault matrix, **Compare All** chart, and one-click **Belady's Anomaly Demo**.
   - **MMU Virtual → Physical Translator**: computes page number, offset, TLB hit/fault, and physical address (`4 KB` pages).
   - **Contiguous Allocation**: `First Fit`, `Best Fit`, and `Worst Fit` with live RAM bar and external fragmentation metrics.
   - **Multi-Level Page Table Size Calculator**: compare **32-bit 2-level**, **64-bit 4-level (x86-64)**, and **64-bit 5-level (LA57)** paging across `4 KB`, `2 MB`, and `1 GB` pages with visual VA bit-split bar and flat vs sparse table memory overhead.
   - **Working Set & Thrashing Simulator**: adjust active processes, working-set window `Δ`, and total RAM frames to watch `ΣWSS`, page fault rate, and CPU utilization collapse inside the highlighted thrashing zone.
4. **Deadlocks & Banker's Algorithm**
   - **Inline-editable** `Allocation`, `Max`, and `Available` matrices + `Need` computation.
   - Live **Resource Request Tester** (grants/denies requests based on safety check), Safe vs Deadlock presets, and **Resource Allocation / Wait-For Graph** SVG.
   - **Coffman's 4 Conditions Interactive Toggle Guide**: click any of the 4 necessary conditions (Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait) to inspect how breaking it prevents deadlock and the real-world tradeoff.
5. **Synchronization & Concurrency**
   - **Producer–Consumer** bounded buffer with `mutex` / `empty` / `full` semaphores.
   - **Dining Philosophers** (Safe ordered mode vs Deadlock mode).
   - **Readers–Writers** interactive shared-read / exclusive-write lock lab.
   - **Spinlock vs Blocking Mutex Cost Comparator**: compare Single-Core vs Multi-Core behavior across critical section duration and context-switch cost.
   - **IPC Mechanisms Comparison**: Anonymous Pipe, Named FIFO, Shared Memory, Message Queue, Unix Domain Socket, and POSIX Signals.
6. **Disk Scheduling, RAID & Modern Storage I/O**
   - Head seek trajectory SVG and **Compare All** bar chart for **FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK**.
   - **RAID Levels Calculator** (`0`, `1`, `5`, `6`, `10`) showing raw/usable capacity, efficiency %, and fault tolerance (including RAID 6 dual parity).
   - **Storage Tech Comparison**: NVMe SSD (PCIe Gen4/5) vs SATA SSD vs 7200 RPM HDD (IOPS, latency, throughput, queue depth).
   - **`io_uring` vs `epoll` vs Blocking `read()`** interactive pipeline overview.
7. **Kernel Boot, Architecture, Signals, Security & OS Evolution**
   - Animated **Boot Pipeline** (`POST → BIOS/UEFI → Bootloader → Mode Switch → Kernel Init → PID 1`).
   - Interactive **Process State Machine** (`NEW → READY ↔ RUNNING → WAITING → TERMINATED`).
   - **Ring 3 → Ring 0 Syscall Tracer** (`open()`, `fork()`, `read()`, `mmap()`).
   - **Kernel Architecture Explorer** (Monolithic, Microkernel, Hybrid, Unikernel, Exokernel).
   - **IDT / Hardware IRQ & Bottom-Half Processing Pipeline** (`Hard IRQ (Top Half) → SoftIRQ / Tasklet → Workqueue`).
   - **POSIX Signals Explorer** (`SIGHUP`, `SIGINT`, `SIGQUIT`, `SIGKILL`, `SIGSEGV`, `SIGPIPE`, `SIGTERM`, `SIGCHLD`, `SIGCONT`, `SIGSTOP`) with catchability filter.
   - **Linux Capabilities & Security Sandbox** (`seccomp-bpf`, `AppArmor / SELinux`, `Linux Capabilities`, `Namespaces`, `eBPF / KRSI`, `Landlock`).
   - **Containers vs VMs Visualizer** (toggle Linux **Namespaces** & **cgroup** CPU quota).
   - **1950s → 2020s OS Evolution Timeline**.

---

## 19-Lesson Interactive Tutorial (Old to New)
Click **📖 Tutorial (19)** in the top bar for a complete OS curriculum with **interactive graded quizzes (3 questions per lesson / 57 total)**, **`localStorage`-persisted progress bar**, completion checkmarks, reset button, and **Open Live Lab** buttons. Lesson counts update dynamically from `OS_TUTORIAL.length`.

1. What is an Operating System?
2. OS History: Old to New (1950s–2020s)
3. Booting & System Calls
4. Kernel Architectures (Deep Dive)
5. Processes, PCB & Threads
6. CPU Scheduling Algorithms (`FCFS → CFS/EEVDF`)
7. Synchronization & Concurrency
8. Deadlocks & Banker's Algorithm
9. Contiguous Memory Allocation
10. Paging, Virtual Memory & TLB
11. Page Replacement & Thrashing
12. File Systems, Inodes & Journaling
13. Disk Scheduling & Modern I/O (`NVMe`, `io_uring`)
14. Inter-Process Communication (IPC)
15. OS Security, Sandboxing & Protection
16. Modern OS: VMs, Containers (`namespaces` + `cgroups`) & `eBPF`
17. Real-Time & Embedded OS (`RMS` / `EDF`)
18. Distributed OS & Consensus (Lamport Clocks, CAP, `Raft` / `Paxos`)
19. Kernel Internals: IRQs, Drivers & Page Cache

---

## Searchable Reference (`? Ref`)
Filterable across **Syscalls**, **POSIX Signals**, **`/proc` & `/sys`**, **Formulas**, **Shell Commands**, and **Modern Linux** (`cgroups v2`, `eBPF`, `io_uring`, `EEVDF`, `KVM`, `seccomp-bpf`, `Landlock`).

---

## Productivity Features & Shortcuts
| Shortcut / Control | Action |
| --- | --- |
| `Ctrl + K` / `⌘K` | Open Quick Command Palette |
| `1` – `7` | Switch between the 7 interactive OS labs |
| `Tab` (in Terminal) | Autocomplete commands & file names |
| `↑` / `↓` (in Terminal) | Navigate command history |
| `Esc` | Close active modal / palette |
| `↧ Report` | Export simulation results as `os-studio-report.json` |
| `? Ref` | Open searchable OS Reference glossary |

---

## Project Structure
```text
os-emulator/
├── index.html          # Main IDE shell, 7 labs, Tutorial, Ref & Palette modals
├── favicon.svg         # Custom OS chip SVG favicon
├── README.md           # Project documentation
├── css/
│   └── styles.css      # Dark engineering theme, visualizers & responsive layout
└── js/
    ├── simulators.js   # VFS, Scheduler (CS overhead), Paging, Inode, Multi-Lvl PT, WSS, CFS, Banker's, Disk
    ├── tutorial.js     # 19-lesson OS Academy with 57 graded quiz questions
    ├── reference.js    # Searchable Syscalls, Signals, /proc & /sys, Formulas, Commands & Modern Linux
    └── app.js          # UI controller, piped inline terminal, SVGs, calculators, quizzes, export
```

## License
MIT — free to learn, modify, and share.
