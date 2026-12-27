/* ============================================================================
   OS Studio — Searchable Reference
   Syscalls, POSIX Signals, /proc & /sys, Formulas, Shell Commands, Modern Linux
   ============================================================================ */
(function (global) {
  "use strict";

  global.OS_REFERENCE = [
    // ---- Syscalls (POSIX & Linux) ----
    { cat: "syscalls", group: "Process & Thread Syscalls", syntax: "fork() / clone()", desc: "Clones process (CoW pages) or creates thread/container with namespace flags.", tag: "PID" },
    { cat: "syscalls", group: "Process & Thread Syscalls", syntax: "execve(path, argv, envp)", desc: "Replaces current process memory image with a new ELF executable.", tag: "Exec" },
    { cat: "syscalls", group: "Process & Thread Syscalls", syntax: "waitpid(pid, &st, opts)", desc: "Reaps terminated child process to prevent zombie entries in PCB table.", tag: "Lifecycle" },
    { cat: "syscalls", group: "Process & Thread Syscalls", syntax: "exit(code) / _exit(code)", desc: "Terminates process and returns exit status code to parent.", tag: "Lifecycle" },
    { cat: "syscalls", group: "Process & Thread Syscalls", syntax: "futex(addr, op, val, ...)", desc: "Fast userspace mutex primitive backing pthread mutexes & condvars.", tag: "Sync" },
    { cat: "syscalls", group: "File, Memory & I/O Syscalls", syntax: "open() / read() / write()", desc: "Opens a file descriptor and transfers bytes through the VFS layer.", tag: "FD" },
    { cat: "syscalls", group: "File, Memory & I/O Syscalls", syntax: "close() / lseek() / fsync()", desc: "Closes FD, moves file offset, or flushes dirty page-cache blocks to disk.", tag: "FD" },
    { cat: "syscalls", group: "File, Memory & I/O Syscalls", syntax: "mmap() / munmap() / mprotect()", desc: "Maps files or anonymous RAM into virtual address space and sets RWX flags.", tag: "VM" },
    { cat: "syscalls", group: "File, Memory & I/O Syscalls", syntax: "pipe() / shm_open() / socket()", desc: "Creates unidirectional pipes, POSIX shared memory, or IPC/network sockets.", tag: "IPC" },
    { cat: "syscalls", group: "File, Memory & I/O Syscalls", syntax: "epoll_wait() / io_uring_enter()", desc: "Scalable multiplexed I/O wait or lock-free ring-buffer async I/O submission.", tag: "Async I/O" },
    { cat: "syscalls", group: "Signals & Security Syscalls", syntax: "kill(pid, sig) / sigaction()", desc: "Sends a POSIX signal or registers a custom signal handler.", tag: "Signal" },
    { cat: "syscalls", group: "Signals & Security Syscalls", syntax: "prctl() / seccomp()", desc: "Restricts process privileges or attaches BPF syscall allowlists.", tag: "Security" },

    // ---- POSIX Signals ----
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGHUP (1)", desc: "Hangup / terminal closed. Catchable. Often reloads daemon config.", tag: "Term" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGINT (2)", desc: "Keyboard interrupt (Ctrl+C). Catchable. Graceful stop.", tag: "Term" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGQUIT (3)", desc: "Keyboard quit (Ctrl+\\). Catchable. Terminates with core dump.", tag: "Core" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGKILL (9)", desc: "Force kill. CANNOT be caught, blocked, or ignored by user space.", tag: "Uncatchable" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGSEGV (11)", desc: "Segmentation fault (invalid memory access / page protection violation).", tag: "Core" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGPIPE (13)", desc: "Write to a pipe/socket with no readers remaining.", tag: "Term" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGTERM (15)", desc: "Standard polite termination request. Catchable for cleanup.", tag: "Term" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGCHLD (17)", desc: "Child stopped or exited. Default ignore; parent calls waitpid().", tag: "Ignore" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGCONT (18)", desc: "Resumes a stopped process. Cannot be blocked while stopped.", tag: "Cont" },
    { cat: "signals", group: "POSIX Signals (x86_64 Linux)", syntax: "SIGSTOP (19)", desc: "Pauses process execution. CANNOT be caught, blocked, or ignored.", tag: "Uncatchable" },

    // ---- Linux /proc & /sys ----
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/cpuinfo", desc: "CPU model, core count, cache sizes, and ISA flags (avx2, vmx, etc.).", tag: "CPU" },
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/meminfo", desc: "Detailed RAM stats: MemTotal, MemAvailable, Buffers, Cached, Swap.", tag: "RAM" },
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/loadavg", desc: "1/5/15-min load averages, runnable/total tasks, last created PID.", tag: "Sched" },
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/<pid>/maps", desc: "Virtual memory mappings (code, heap, libs, stack) and RWXP perms.", tag: "VM" },
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/<pid>/status & fd/", desc: "Process state, UID/GID, Seccomp mode, memory RSS, and open FDs.", tag: "PCB" },
    { cat: "procfs", group: "Linux /proc Pseudo-Filesystem", syntax: "/proc/interrupts", desc: "Per-CPU counts of hardware IRQs (timer, NVMe, NIC, keyboard).", tag: "IRQ" },
    { cat: "procfs", group: "Linux /sys (sysfs)", syntax: "/sys/fs/cgroup/", desc: "Unified cgroups v2 hierarchy for CPU, memory, and I/O quotas.", tag: "cgroups" },
    { cat: "procfs", group: "Linux /sys (sysfs)", syntax: "/sys/block/<dev>/queue/", desc: "Block device I/O scheduler, queue depth, rotational flag (0=SSD).", tag: "Block I/O" },
    { cat: "procfs", group: "Linux /sys (sysfs)", syntax: "/sys/kernel/mm/transparent_hugepage/", desc: "Controls 2 MB Transparent Huge Pages (THP) to reduce TLB misses.", tag: "MM" },

    // ---- Formulas ----
    { cat: "formulas", group: "CPU & Real-Time Scheduling", syntax: "TAT = CT - AT", desc: "Turnaround Time = Completion Time minus Arrival Time.", tag: "CPU" },
    { cat: "formulas", group: "CPU & Real-Time Scheduling", syntax: "WT = TAT - BT", desc: "Waiting Time = Turnaround Time minus Burst Time (incl. CS delay).", tag: "CPU" },
    { cat: "formulas", group: "CPU & Real-Time Scheduling", syntax: "RT = FirstStart - AT", desc: "Response Time = Time from arrival to first CPU execution.", tag: "Interactive" },
    { cat: "formulas", group: "CPU & Real-Time Scheduling", syntax: "Δvruntime = Δt × (1024 / weight)", desc: "Linux CFS virtual runtime growth; higher weight (lower nice) grows slower.", tag: "CFS" },
    { cat: "formulas", group: "CPU & Real-Time Scheduling", syntax: "Util_RMS ≤ n × (2^(1/n) - 1)", desc: "Rate Monotonic schedulability bound (~69.3% as n → ∞). EDF allows 100%.", tag: "RTOS" },
    { cat: "formulas", group: "Memory, Paging & TLB", syntax: "Page = ⌊VA / PageSize⌋", desc: "Virtual page index; Offset = VA mod PageSize.", tag: "MMU" },
    { cat: "formulas", group: "Memory, Paging & TLB", syntax: "EAT = h(t + m) + (1 - h)(t + 2m)", desc: "Effective Access Time (1-level PT): TLB hit ratio h, TLB t, RAM m.", tag: "TLB" },
    { cat: "formulas", group: "Memory, Paging & TLB", syntax: "EAT_k = h(t + m) + (1 - h)(t + (k+1)m)", desc: "Effective Access Time for k-level page table walk on TLB miss.", tag: "Multi-Lvl" },
    { cat: "formulas", group: "Memory, Paging & TLB", syntax: "PTEs = 2^(VA_bits - Offset_bits)", desc: "Max flat page table entries; sparse multi-level saves huge RAM.", tag: "PT Size" },
    { cat: "formulas", group: "Storage & Deadlocks", syntax: "MaxFile = (D + P + P² + P³) × B", desc: "Unix inode max size: D direct ptrs, P = B / ptrSize ptrs per block.", tag: "Inode" },
    { cat: "formulas", group: "Storage & Deadlocks", syntax: "Need[i] = Max[i] - Allocation[i]", desc: "Remaining resources process i may request in Banker's Algorithm.", tag: "Banker" },
    { cat: "formulas", group: "Storage & Deadlocks", syntax: "RAID5=(N-1)S | RAID6=(N-2)S", desc: "Usable storage for N disks of size S (RAID 1/10 = N/2 × S).", tag: "RAID" },

    // ---- Shell Commands ----
    { cat: "commands", group: "OS Studio Shell", syntax: "ls [-la] / cd / pwd", desc: "List entries (with inodes/perms), change directory, print path.", tag: "VFS" },
    { cat: "commands", group: "OS Studio Shell", syntax: "mkdir / touch / cp / mv / rm", desc: "Create, copy, move/rename, or remove files and directories.", tag: "VFS" },
    { cat: "commands", group: "OS Studio Shell", syntax: "cat / head / tail / write", desc: "Display full file, first N lines, last N lines, or write text.", tag: "File" },
    { cat: "commands", group: "OS Studio Shell", syntax: "cmd1 | grep <pat> | wc -l", desc: "Pipe output through grep, wc, head, or tail right inside the shell.", tag: "Pipes" },
    { cat: "commands", group: "OS Studio Shell", syntax: "stat / chmod / find / echo", desc: "Inspect inode, change mode, search VFS tree, print or redirect (> >>).", tag: "Inode" },
    { cat: "commands", group: "OS Studio Shell", syntax: "ps / kill <pid> / free / df", desc: "Inspect processes, terminate PID, view RAM & disk usage.", tag: "System" },
    { cat: "commands", group: "OS Studio Shell", syntax: "uptime / dmesg / lscpu / env", desc: "System uptime, kernel ring buffer logs, CPU topology, environment.", tag: "Diag" },
    { cat: "commands", group: "OS Studio Shell", syntax: "man <cmd> / uname -a / date", desc: "Built-in manual page, kernel banner, clock, history & clear.", tag: "Info" },

    // ---- Modern OS & Linux ----
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "cgroups v2", desc: "Unified single-hierarchy resource controller (CPU, RAM, PSI, I/O) with better delegation.", tag: "Containers" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "Namespaces (PID/NET/MNT/USER/IPC/UTS)", desc: "Isolate kernel views so containers think they own a private OS.", tag: "Containers" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "eBPF / XDP", desc: "Verifier-proven sandboxed bytecode running inside Linux kernel for tracing, networking & security.", tag: "Kernel" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "io_uring", desc: "Shared-memory SQ/CQ ring buffers enabling zero-copy batched async I/O with minimal syscalls.", tag: "Async I/O" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "EEVDF Scheduler (Linux 6.6+)", desc: "Earliest Eligible Virtual Deadline First — replaces CFS heuristics with tighter latency bounds.", tag: "Sched" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "KVM (Kernel Virtual Machine)", desc: "Turns Linux into a Type-1 hypervisor using VT-x/AMD-V with QEMU/Firecracker.", tag: "Virt" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "seccomp-bpf / Landlock / LSM", desc: "Syscall filtering and unprivileged sandboxing on top of DAC & capabilities.", tag: "Security" },
    { cat: "modern", group: "Modern Linux & Cloud OS", syntax: "ASLR + NX/DEP + Canaries", desc: "Defends against buffer overflows and ROP chains via randomized layout & W^X pages.", tag: "Security" }
  ];
})(window);
