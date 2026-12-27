/* ============================================================================
   OS Studio — Core Simulation Engines
   VFS + Shell, CPU Scheduler, Paging/MMU/Fit, Banker's Deadlock, Disk & Boot
   ============================================================================ */
(function (global) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. VIRTUAL FILE SYSTEM (INODE-BASED)
  // ---------------------------------------------------------------------------
  class VFS {
    constructor() {
      this.nextInode = 1;
      this.root = this._mkDir("", "root", "drwxr-xr-x");
      this.cwd = this.root;
      this._seed();
    }

    _mkDir(name, owner = "root", perm = "drwxr-xr-x", parent = null) {
      return { inode: this.nextInode++, type: "dir", name, owner, perm, children: {}, parent, size: 4096 };
    }

    _mkFile(name, content = "", owner = "root", perm = "-rw-r--r--") {
      return { inode: this.nextInode++, type: "file", name, owner, perm, content, size: content.length };
    }

    _seed() {
      const bin = this._mkDir("bin", "root", "drwxr-xr-x", this.root);
      const etc = this._mkDir("etc", "root", "drwxr-xr-x", this.root);
      const home = this._mkDir("home", "root", "drwxr-xr-x", this.root);
      const proc = this._mkDir("proc", "root", "dr-xr-xr-x", this.root);
      const tmp = this._mkDir("tmp", "root", "drwxrwxrwx", this.root);
      this.root.children = { bin, etc, home, proc, tmp };

      bin.children.sh = this._mkFile("sh", "[ELF binary: POSIX Shell]");
      bin.children.init = this._mkFile("init", "[ELF binary: PID 1 Init]");
      etc.children.hostname = this._mkFile("hostname", "os-studio\n");
      etc.children.passwd = this._mkFile("passwd", "root:x:0:0:Superuser:/root:/bin/sh\nguest:x:1000:1000:Student:/home/guest:/bin/sh\n");
      etc.children["os-release"] = this._mkFile("os-release", "NAME=OS-Studio\nVERSION=1.0\nKERNEL=6.x-edu\nARCH=x86_64\n");
      proc.children.cpuinfo = this._mkFile("cpuinfo", "model name: Virtual Quad-Core @ 3.2GHz\nflags: paging tlb vtx eBPF io_uring\n");
      proc.children.meminfo = this._mkFile("meminfo", "MemTotal: 1024 KB\nMemFree: 512 KB\nPageSize: 4 KB\nBuffers: 64 KB\nCached: 128 KB\nSwapTotal: 2048 KB\nSwapFree: 2048 KB\n");
      proc.children.loadavg = this._mkFile("loadavg", "0.18 0.24 0.19 1/42 104\n");
      proc.children.interrupts = this._mkFile("interrupts", "  0:  48210  APIC-edge  timer\n  1:   1204  APIC-edge  i8042-kbd\n 14:  19305  PCI-MSI    nvme0q1\n 16:   8420  PCI-MSI    eth0\n");
      etc.children.motd = this._mkFile("motd", "OS Studio Kernel v6.x-edu — Beginner to Expert Lab\nType 'help' or 'man ls' to explore.\nTry pipes: ls -la | grep txt   or   dmesg | tail -n 5\n");

      const guest = this._mkDir("guest", "guest", "drwxr-xr-x", home);
      home.children.guest = guest;
      guest.children["readme.txt"] = this._mkFile(
        "readme.txt",
        "Welcome to OS Studio!\nLine 2: Real in-memory inode VFS with POSIX-style shell.\nLine 3: Pipes supported: cmd | grep pat | wc -l\nLine 4: Try head -n 3 readme.txt or tail -n 2 readme.txt\nLine 5: System commands: uptime, dmesg, lscpu, env, man <cmd>\nLine 6: Click any folder in the VFS tree to cd, or file to cat!\n"
      );
    }

    getPath(node = this.cwd) {
      if (node === this.root) return "/";
      const parts = [];
      let cur = node;
      while (cur && cur !== this.root) {
        parts.push(cur.name);
        cur = cur.parent;
      }
      return "/" + parts.reverse().join("/");
    }

    resolve(pathStr) {
      if (!pathStr || pathStr === ".") return this.cwd;
      let cur = pathStr.startsWith("/") ? this.root : this.cwd;
      const parts = pathStr.split("/").filter(Boolean);
      for (const p of parts) {
        if (p === ".") continue;
        if (p === "..") { cur = cur.parent || this.root; continue; }
        if (cur.type !== "dir" || !cur.children[p]) return null;
        cur = cur.children[p];
      }
      return cur;
    }

    resolveParentAndName(pathStr) {
      const clean = pathStr.replace(/\/+$/, "");
      const idx = clean.lastIndexOf("/");
      if (idx === -1) return { parent: this.cwd, name: clean };
      const parentPath = clean.slice(0, idx) || "/";
      const name = clean.slice(idx + 1);
      return { parent: this.resolve(parentPath), name };
    }
  }

  // ---------------------------------------------------------------------------
  // 2. CPU SCHEDULER (Supports Context Switch Overhead + MLFQ + Metrics)
  // ---------------------------------------------------------------------------
  function runScheduler(processes, algo, quantum = 2, csOverhead = 0) {
    const cs = Math.max(0, Math.min(10, Number(csOverhead) || 0));
    const procs = processes.map((p) => ({
      pid: p.pid,
      arrival: Math.max(0, Number(p.arrival) || 0),
      burst: Math.max(1, Number(p.burst) || 1),
      priority: Number(p.priority) || 1,
      remaining: Math.max(1, Number(p.burst) || 1),
      completion: 0,
      turnaround: 0,
      waiting: 0,
      response: 0,
      firstStart: null
    }));

    const gantt = [];
    let lastProcPid = null;
    let contextSwitches = 0;
    let csTicks = 0;

    const pushGantt = (pid, start, end) => {
      if (end <= start) return;
      const last = gantt[gantt.length - 1];
      if (last && last.pid === pid && last.end === start) last.end = end;
      else gantt.push({ pid, start, end });
    };

    const n = procs.length;
    let done = 0, t = 0;

    // Insert context switch ticks when switching between two different real processes
    const maybeCS = (nextPid) => {
      if (lastProcPid && lastProcPid !== nextPid) {
        contextSwitches++;
        if (cs > 0) {
          pushGantt("CS", t, t + cs);
          t += cs;
          csTicks += cs;
        }
      }
      lastProcPid = nextPid;
    };

    if (algo === "FCFS") {
      procs.sort((a, b) => a.arrival - b.arrival || a.pid.localeCompare(b.pid));
      for (const p of procs) {
        if (t < p.arrival) { pushGantt("IDLE", t, p.arrival); t = p.arrival; }
        maybeCS(p.pid);
        p.firstStart = t;
        pushGantt(p.pid, t, t + p.burst);
        t += p.burst;
        p.completion = t;
      }
    } else if (algo === "SJF" || algo === "PRIORITY") {
      const finished = new Set();
      while (finished.size < n) {
        const avail = procs.filter((p) => !finished.has(p.pid) && p.arrival <= t);
        if (!avail.length) {
          const nextA = Math.min(...procs.filter((p) => !finished.has(p.pid)).map((p) => p.arrival));
          pushGantt("IDLE", t, nextA);
          t = nextA;
          continue;
        }
        avail.sort((a, b) =>
          algo === "SJF" ? (a.burst - b.burst || a.arrival - b.arrival) : (a.priority - b.priority || a.arrival - b.arrival)
        );
        const p = avail[0];
        maybeCS(p.pid);
        p.firstStart = t;
        pushGantt(p.pid, t, t + p.burst);
        t += p.burst;
        p.completion = t;
        finished.add(p.pid);
      }
    } else if (algo === "SRTF" || algo === "PRIORITY_P") {
      let guard = 0;
      while (done < n && guard++ < 1500) {
        const avail = procs.filter((p) => p.remaining > 0 && p.arrival <= t);
        if (!avail.length) {
          pushGantt("IDLE", t, t + 1);
          t++;
          continue;
        }
        avail.sort((a, b) =>
          algo === "SRTF"
            ? (a.remaining - b.remaining || a.arrival - b.arrival)
            : (a.priority - b.priority || a.arrival - b.arrival)
        );
        const p = avail[0];
        maybeCS(p.pid);
        if (p.firstStart === null) p.firstStart = t;
        pushGantt(p.pid, t, t + 1);
        p.remaining--;
        t++;
        if (p.remaining === 0) { p.completion = t; done++; }
      }
    } else if (algo === "RR") {
      const q = Math.max(1, Number(quantum) || 2);
      const sorted = [...procs].sort((a, b) => a.arrival - b.arrival);
      const queue = [];
      let idx = 0;
      const enqueueArrived = () => {
        while (idx < n && sorted[idx].arrival <= t) queue.push(sorted[idx++]);
      };
      enqueueArrived();
      let guard = 0;
      while (done < n && guard++ < 1500) {
        if (!queue.length) {
          const nextA = sorted[idx].arrival;
          pushGantt("IDLE", t, nextA);
          t = nextA;
          enqueueArrived();
          continue;
        }
        const p = queue.shift();
        maybeCS(p.pid);
        enqueueArrived();
        if (p.firstStart === null) p.firstStart = t;
        const slice = Math.min(q, p.remaining);
        pushGantt(p.pid, t, t + slice);
        t += slice;
        p.remaining -= slice;
        enqueueArrived();
        if (p.remaining > 0) queue.push(p);
        else { p.completion = t; done++; }
      }
    } else if (algo === "MLFQ") {
      // 3-Level Multi-Level Feedback Queue: Q0 (q=1), Q1 (q=2), Q2 (FCFS/q=4)
      const sorted = [...procs].sort((a, b) => a.arrival - b.arrival);
      const q0 = [], q1 = [], q2 = [];
      let idx = 0;
      const enqueue = () => {
        while (idx < n && sorted[idx].arrival <= t) q0.push(sorted[idx++]);
      };
      enqueue();
      let guard = 0;
      while (done < n && guard++ < 1500) {
        let p = null, level = 0, slice = 1;
        if (q0.length) { p = q0.shift(); level = 0; slice = 1; }
        else if (q1.length) { p = q1.shift(); level = 1; slice = 2; }
        else if (q2.length) { p = q2.shift(); level = 2; slice = 4; }
        else {
          const nextA = sorted[idx].arrival;
          pushGantt("IDLE", t, nextA);
          t = nextA;
          enqueue();
          continue;
        }
        maybeCS(p.pid);
        enqueue();
        if (p.firstStart === null) p.firstStart = t;
        const run = Math.min(slice, p.remaining);
        pushGantt(p.pid, t, t + run);
        t += run;
        p.remaining -= run;
        enqueue();
        if (p.remaining > 0) {
          if (level === 0) q1.push(p);
          else q2.push(p);
        } else {
          p.completion = t;
          done++;
        }
      }
    }

    let sumTAT = 0, sumWT = 0, sumRT = 0, busy = 0;
    for (const p of procs) {
      p.turnaround = p.completion - p.arrival;
      p.waiting = p.turnaround - p.burst;
      p.response = p.firstStart === null ? 0 : Math.max(0, p.firstStart - p.arrival);
      sumTAT += p.turnaround;
      sumWT += p.waiting;
      sumRT += p.response;
      busy += p.burst;
    }
    const totalTime = gantt.length ? gantt[gantt.length - 1].end : 1;

    return {
      procs: procs.sort((a, b) => a.pid.localeCompare(b.pid)),
      gantt,
      avgTAT: n ? (sumTAT / n) : 0,
      avgWT: n ? (sumWT / n) : 0,
      avgRT: n ? (sumRT / n) : 0,
      utilization: totalTime ? (busy / totalTime) * 100 : 0,
      overheadPct: totalTime ? (csTicks / totalTime) * 100 : 0,
      contextSwitches,
      csTicks,
      totalTime
    };
  }

  // ---------------------------------------------------------------------------
  // 3. PAGE REPLACEMENT (FIFO, LRU, OPT, CLOCK)
  // ---------------------------------------------------------------------------
  function runPaging(refs, frameCount, algo) {
    const frames = new Array(frameCount).fill(null);
    const lastUsed = new Array(frameCount).fill(-1);
    const refBit = new Array(frameCount).fill(0);
    let clockPtr = 0;
    let fifoPtr = 0;
    let faults = 0, hits = 0;
    const steps = [];

    for (let i = 0; i < refs.length; i++) {
      const page = refs[i];
      const hitIdx = frames.indexOf(page);
      let isHit = false;
      if (hitIdx !== -1) {
        isHit = true;
        hits++;
        lastUsed[hitIdx] = i;
        refBit[hitIdx] = 1;
      } else {
        faults++;
        const emptyIdx = frames.indexOf(null);
        let victim = -1;
        if (emptyIdx !== -1) {
          victim = emptyIdx;
        } else if (algo === "FIFO") {
          victim = fifoPtr;
          fifoPtr = (fifoPtr + 1) % frameCount;
        } else if (algo === "LRU") {
          let oldest = Infinity;
          for (let f = 0; f < frameCount; f++) {
            if (lastUsed[f] < oldest) { oldest = lastUsed[f]; victim = f; }
          }
        } else if (algo === "OPT") {
          let farthest = -1;
          for (let f = 0; f < frameCount; f++) {
            const nextUse = refs.indexOf(frames[f], i + 1);
            if (nextUse === -1) { victim = f; break; }
            if (nextUse > farthest) { farthest = nextUse; victim = f; }
          }
        } else if (algo === "CLOCK") {
          while (true) {
            if (refBit[clockPtr] === 0) {
              victim = clockPtr;
              clockPtr = (clockPtr + 1) % frameCount;
              break;
            }
            refBit[clockPtr] = 0;
            clockPtr = (clockPtr + 1) % frameCount;
          }
        }
        frames[victim] = page;
        lastUsed[victim] = i;
        refBit[victim] = 1;
      }
      steps.push({ page, frames: [...frames], hit: isHit });
    }

    return { steps, faults, hits, hitRatio: refs.length ? (hits / refs.length) * 100 : 0 };
  }

  // ---------------------------------------------------------------------------
  // 4. BANKER'S ALGORITHM (DEADLOCK SAFETY)
  // ---------------------------------------------------------------------------
  function checkBankerSafety(alloc, max, avail) {
    const n = alloc.length;
    const m = avail.length;
    const need = alloc.map((row, i) => row.map((v, j) => max[i][j] - v));
    const work = [...avail];
    const finish = new Array(n).fill(false);
    const seq = [];
    const trace = [`Initial Available: [${work.join(", ")}]`];

    let progressed = true;
    while (seq.length < n && progressed) {
      progressed = false;
      for (let i = 0; i < n; i++) {
        if (finish[i]) continue;
        const canRun = need[i].every((val, j) => val <= work[j]);
        if (canRun) {
          trace.push(`P${i} runs (Need [${need[i].join(",")}] <= Work [${work.join(",")}]) -> releases [${alloc[i].join(",")}]`);
          for (let j = 0; j < m; j++) work[j] += alloc[i][j];
          finish[i] = true;
          seq.push(`P${i}`);
          progressed = true;
        }
      }
    }

    const safe = seq.length === n;
    if (safe) trace.push(`SAFE SEQUENCE FOUND: ${seq.join(" -> ")}`);
    else trace.push(`DEADLOCK / UNSAFE STATE: Remaining processes cannot satisfy Need!`);
    return { safe, seq, need, trace };
  }

  // ---------------------------------------------------------------------------
  // 5. DISK SCHEDULING
  // ---------------------------------------------------------------------------
  function runDiskSchedule(queue, startHead, algo, maxCyl = 199) {
    const reqs = [...queue];
    const order = [startHead];
    let cur = startHead;

    if (algo === "FCFS") {
      order.push(...reqs);
    } else if (algo === "SSTF") {
      const rem = [...reqs];
      while (rem.length) {
        let bestIdx = 0, bestDist = Infinity;
        for (let i = 0; i < rem.length; i++) {
          const d = Math.abs(rem[i] - cur);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        cur = rem.splice(bestIdx, 1)[0];
        order.push(cur);
      }
    } else {
      const left = reqs.filter((r) => r < startHead).sort((a, b) => a - b);
      const right = reqs.filter((r) => r >= startHead).sort((a, b) => a - b);
      if (algo === "SCAN") {
        order.push(...right);
        if (left.length) {
          order.push(maxCyl);
          order.push(...left.reverse());
        }
      } else if (algo === "CSCAN") {
        order.push(...right);
        if (left.length) {
          order.push(maxCyl, 0);
          order.push(...left);
        }
      } else if (algo === "LOOK") {
        order.push(...right, ...left.reverse());
      } else if (algo === "CLOOK") {
        order.push(...right, ...left);
      }
    }

    let totalSeek = 0;
    for (let i = 1; i < order.length; i++) totalSeek += Math.abs(order[i] - order[i - 1]);
    return { order, totalSeek };
  }

  // ---------------------------------------------------------------------------
  // 6. BOOT PIPELINE & OLD-TO-NEW OS EVOLUTION
  // ---------------------------------------------------------------------------
  const BOOT_STEPS = [
    { stage: "1. Power-On / POST", desc: "CPU resets to reset vector, firmware tests RAM, buses & controllers." },
    { stage: "2. BIOS / UEFI", desc: "Locates bootable device (MBR sector 0 or EFI System Partition)." },
    { stage: "3. Bootloader (GRUB)", desc: "Loads kernel image & initramfs into memory, passes boot args." },
    { stage: "4. Mode Switch", desc: "Transitions Real Mode (16-bit) -> Protected (32-bit) -> Long Mode (64-bit)." },
    { stage: "5. Kernel Init", desc: "Sets up GDT/IDT, paging, scheduler, VFS, device drivers & syscall table." },
    { stage: "6. PID 1 (init/systemd)", desc: "Switches to Ring 3 user space, mounts filesystems, launches shell/services." }
  ];

  const OS_TIMELINE = [
    { era: "1950s", title: "Batch Systems (GM-NAA I/O)", desc: "Punch cards ran sequentially with zero interactivity. Maximized expensive mainframe uptime." },
    { era: "1960s", title: "Multiprogramming & Time-Sharing", desc: "IBM OS/360, CTSS & Multics introduced CPU scheduling, memory protection, and interactive terminals." },
    { era: "1969–1978", title: "UNIX & C Revolution", desc: "Ken Thompson & Dennis Ritchie pioneered files-as-everything, pipes, fork/exec, and portable C kernels." },
    { era: "1981–1985", title: "PC Era: MS-DOS & Early GUIs", desc: "Single-user 16-bit OS on Intel 8086, FAT filesystem, BIOS/DOS interrupts (INT 21h), Mac System 1 & Windows 1.0." },
    { era: "1991–1995", title: "Linux, Windows NT & BSD", desc: "Preemptive multitasking, protected virtual memory, POSIX standards, NTFS/ext2, and open-source kernels." },
    { era: "2000s", title: "64-Bit, Virtualization & Mobile", desc: "Hypervisors (VMware/KVM/Xen), iOS & Android sandboxing, power-aware schedulers, and journaling FS (ext4)." },
    { era: "2010s", title: "Containers & Cloud-Native OS", desc: "Linux namespaces, cgroups, Docker, Kubernetes, overlayfs, and immutable OS images." },
    { era: "2020s", title: "eBPF, Rust Kernels & AI Scheduling", desc: "Safe in-kernel observability (eBPF), io_uring async I/O, Rust drivers, heterogeneous big.LITTLE/NPU scheduling." }
  ];

  // ---------------------------------------------------------------------------
  // 7. UNIX INODE, MULTI-LEVEL PAGE TABLE, WORKING SET & CFS HELPERS
  // ---------------------------------------------------------------------------
  function calcInodeSize(blockSize = 4096, ptrSize = 4, direct = 12, single = 1, dbl = 1, triple = 1) {
    const ptrsPerBlock = Math.floor(blockSize / ptrSize);
    const directBlocks = direct;
    const singleBlocks = single * ptrsPerBlock;
    const doubleBlocks = dbl * ptrsPerBlock * ptrsPerBlock;
    const tripleBlocks = triple * ptrsPerBlock * ptrsPerBlock * ptrsPerBlock;
    const totalBlocks = directBlocks + singleBlocks + doubleBlocks + tripleBlocks;
    return {
      blockSize,
      ptrSize,
      ptrsPerBlock,
      directBlocks,
      singleBlocks,
      doubleBlocks,
      tripleBlocks,
      directBytes: directBlocks * blockSize,
      singleBytes: singleBlocks * blockSize,
      doubleBytes: doubleBlocks * blockSize,
      tripleBytes: tripleBlocks * blockSize,
      totalBlocks,
      totalBytes: totalBlocks * blockSize
    };
  }

  function calcMultiLevelPT(arch = "x64_4", pageSize = 4096, residentMB = 256, entryBytes = 8) {
    const offsetBits = Math.round(Math.log2(pageSize));
    const specs = {
      x86_2: { name: "32-bit x86 (2-Level)", vaBits: 32, baseLevels: [10, 10] },
      x64_4: { name: "64-bit x86-64 (4-Level)", vaBits: 48, baseLevels: [9, 9, 9, 9] },
      x64_5: { name: "64-bit LA57 (5-Level)", vaBits: 57, baseLevels: [9, 9, 9, 9, 9] }
    };
    const sp = specs[arch] || specs.x64_4;
    const idxBitsTotal = sp.vaBits - offsetBits;
    // Build per-level bit splits from remaining bits after offset
    const labelsMap = {
      x86_2: ["PDE", "PTE"],
      x64_4: ["PML4", "PDPT", "PD", "PT"],
      x64_5: ["PML5", "PML4", "PDPT", "PD", "PT"]
    };
    const labels = labelsMap[arch] || labelsMap.x64_4;
    const levels = [];
    let rem = idxBitsTotal;
    for (let i = 0; i < sp.baseLevels.length && rem > 0; i++) {
      const b = Math.min(sp.baseLevels[i], rem);
      levels.push({ label: labels[i] || `L${i + 1}`, bits: b, entries: Math.pow(2, b) });
      rem -= b;
    }
    const maxVASpaceBytes = Math.pow(2, sp.vaBits);
    const totalFlatEntries = Math.pow(2, idxBitsTotal);
    const flatTableBytes = totalFlatEntries * entryBytes;

    // Multi-level sparse estimate for a single contiguous resident region
    const residentBytes = Math.max(pageSize, residentMB * 1024 * 1024);
    const residentPages = Math.ceil(residentBytes / pageSize);
    const leafEntries = levels.length ? levels[levels.length - 1].entries : 512;
    let nodes = residentPages;
    let tableCount = 0;
    for (let i = levels.length - 1; i >= 0; i--) {
      const tablesAtLevel = Math.max(1, Math.ceil(nodes / levels[i].entries));
      tableCount += tablesAtLevel;
      nodes = tablesAtLevel;
    }
    // Each page table occupies 1 standard 4KB page (or exact entries * entryBytes for leaf > 4KB)
    const ptPageBytes = Math.max(4096, Math.min(leafEntries * entryBytes, 4096));
    const multiLevelBytes = tableCount * ptPageBytes;
    const tlbMissWalks = levels.length;

    return {
      name: sp.name,
      vaBits: sp.vaBits,
      pageSize,
      offsetBits,
      idxBitsTotal,
      levels,
      maxVASpaceBytes,
      totalFlatEntries,
      flatTableBytes,
      tableCount,
      multiLevelBytes,
      residentMB,
      tlbMissWalks,
      overheadPct: residentBytes ? (multiLevelBytes / residentBytes) * 100 : 0
    };
  }

  function calcWorkingSetCurve(numProcs = 4, delta = 6, ramFrames = 24) {
    // Representative unique pages accessed in window Delta per process (sublinear locality curve)
    const wssPerProc = Math.max(1, Math.round(1.6 + Math.pow(delta, 0.72) * 1.15));
    const totalWSS = numProcs * wssPerProc;
    const ratio = ramFrames / Math.max(1, totalWSS);
    const thrashing = totalWSS > ramFrames;

    const utilFor = (procs) => {
      const wss = procs * wssPerProc;
      if (wss <= ramFrames) {
        // I/O overlap boosts CPU utilization until RAM fills
        return Math.min(96, 52 + procs * 11 - (wss / ramFrames) * 8);
      }
      const overload = wss / ramFrames;
      return Math.max(4, Math.round(92 / Math.pow(overload, 2.35)));
    };

    const points = [];
    for (let n = 1; n <= 10; n++) {
      points.push({ procs: n, wss: n * wssPerProc, cpuUtil: Math.round(utilFor(n)) });
    }
    const currentCpuUtil = Math.round(utilFor(numProcs));
    const pageFaultRate = thrashing ? Math.min(98, Math.round((1 - ratio) * 115 + 12)) : Math.max(1, Math.round((1 - Math.min(1, ratio * 0.92)) * 18 + 2));

    return { numProcs, delta, ramFrames, wssPerProc, totalWSS, thrashing, currentCpuUtil, pageFaultRate, points };
  }

  function linuxNiceWeight(nice = 0) {
    const n = Math.max(-20, Math.min(19, Math.round(nice)));
    return Math.max(15, Math.round(1024 / Math.pow(1.25, n)));
  }

  global.OSSimulators = {
    VFS,
    runScheduler,
    runPaging,
    checkBankerSafety,
    runDiskSchedule,
    calcInodeSize,
    calcMultiLevelPT,
    calcWorkingSetCurve,
    linuxNiceWeight,
    BOOT_STEPS,
    OS_TIMELINE
  };
})(window);
