/* ============================================================================
   OS Studio — Complete Interactive Operating System Controller
   ============================================================================ */
(function () {
  "use strict";

  const {
    VFS, runScheduler, runPaging, checkBankerSafety, runDiskSchedule,
    calcInodeSize, calcMultiLevelPT, calcWorkingSetCurve, linuxNiceWeight,
    BOOT_STEPS, OS_TIMELINE
  } = OSSimulators;

  const state = {
    view: "shell",
    ticks: 0,
    running: false,
    tickTimer: null,
    vfs: new VFS(),
    cmdHistory: [],
    histIdx: -1,
    processes: [
      { pid: "P1", arrival: 0, burst: 5, priority: 2, nice: 0 },
      { pid: "P2", arrival: 1, burst: 3, priority: 1, nice: -5 },
      { pid: "P3", arrival: 2, burst: 8, priority: 4, nice: 5 },
      { pid: "P4", arrival: 3, burst: 2, priority: 3, nice: 0 }
    ],
    // Contiguous RAM blocks (total 1024 KB)
    ramBlocks: [
      { label: "OS Kernel", size: 128, used: true },
      { label: "Free", size: 220, used: false },
      { label: "Proc A", size: 160, used: true },
      { label: "Free", size: 300, used: false },
      { label: "Proc B", size: 100, used: true },
      { label: "Free", size: 116, used: false }
    ],
    // Banker's matrices
    banker: {
      alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1]],
      max:   [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2]],
      avail: [3, 3, 2]
    },
    // Sync lab
    buffer: [],
    bufMax: 6,
    nextItem: 1,
    philStates: ["THINK", "THINK", "THINK", "THINK", "THINK"],
    philSafeMode: true,
    philStep: 0,
    // Modals
    tutIndex: 0,
    refCat: "all",
    completedLessons: new Set(JSON.parse(localStorage.getItem("osStudioDone") || "[]"))
  };

  function toast(msg, kind = "info") {
    const wrap = document.getElementById("toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  const GANTT_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#c084fc", "#fb923c", "#f472b6", "#2dd4bf", "#a3e635"];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // ---- Navigation ----
  function switchView(view) {
    state.view = view;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
    if (view === "scheduler") renderScheduler();
    if (view === "memory") { renderPaging(); renderRamBar(); translateVirtAddr(); renderMultiLevelPT(); renderWorkingSet(); }
    if (view === "deadlock") { renderBanker(); renderCoffman(); }
    if (view === "sync") { renderSync(); renderLockCompare(); renderIpcTable(); }
    if (view === "disk") { renderDisk(); calcRaid(); renderStorageTech(); }
    if (view === "kernel") { renderKernel(); renderSignals(); renderSandbox(); }
  }

  document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
  document.getElementById("btnToggleNav").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("is-collapsed");
  });

  // ---- Top Bar Run / Boot / Reset ----
  function setStatus(s) {
    const b = document.getElementById("statusBadge");
    b.textContent = s;
    b.className = "status-badge status-" + s.toLowerCase();
  }

  document.getElementById("btnRunAll").addEventListener("click", () => {
    if (state.running) {
      state.running = false;
      clearInterval(state.tickTimer);
      document.getElementById("runIcon").innerHTML = "&#9654;";
      document.getElementById("runLabel").textContent = "Run";
      document.getElementById("btnRunAll").classList.remove("running");
      setStatus("PAUSED");
    } else {
      state.running = true;
      document.getElementById("runIcon").innerHTML = "&#9208;";
      document.getElementById("runLabel").textContent = "Pause";
      document.getElementById("btnRunAll").classList.add("running");
      setStatus("RUNNING");
      state.tickTimer = setInterval(() => {
        state.ticks++;
        document.getElementById("metricTicks").textContent = String(state.ticks);
        if (state.view === "sync") {
          if (state.ticks % 2 === 0) stepPhilosophers();
        }
      }, 650);
    }
  });

  document.getElementById("btnBoot").addEventListener("click", () => {
    switchView("kernel");
    replayBoot();
  });

  document.getElementById("btnResetAll").addEventListener("click", () => {
    state.ticks = 0;
    document.getElementById("metricTicks").textContent = "0";
    if (state.view === "shell") { state.vfs = new VFS(); printTerm("ok", "VFS reset to default state."); renderVfsTree(); updatePrompt(); }
    else if (state.view === "memory") { resetRam(); renderPaging(); }
    else if (state.view === "sync") { state.buffer = []; state.philStates.fill("THINK"); renderSync(); }
    else if (state.view === "deadlock") { loadSafePreset(); }
    else if (state.view === "scheduler") { renderScheduler(); }
    else if (state.view === "disk") { renderDisk(); }
  });

  // ===========================================================================
  // 1. SHELL & VFS
  // ===========================================================================
  const termOutput = document.getElementById("termOutput");
  const termInput = document.getElementById("termInput");
  const realTerminal = document.getElementById("realTerminal");
  let activePromptEl = null;

  function promptText() {
    return `root@os-studio:${state.vfs.getPath()}$`;
  }

  function renderActivePrompt() {
    if (activePromptEl) activePromptEl.remove();
    const wrap = document.createElement("div");
    wrap.className = "term-line";
    wrap.innerHTML = `<span class="term-prompt">${esc(promptText())}</span><span class="term-active-line">${esc(termInput.value)}</span><span class="term-cursor"></span>`;
    activePromptEl = wrap;
    termOutput.appendChild(wrap);
    termOutput.scrollTop = termOutput.scrollHeight;
  }

  function printTerm(cls, text) {
    const div = document.createElement("div");
    div.className = `term-line ${cls || ""}`;
    div.textContent = text;
    if (activePromptEl && activePromptEl.parentElement === termOutput) {
      termOutput.insertBefore(div, activePromptEl);
    } else {
      termOutput.appendChild(div);
    }
    termOutput.scrollTop = termOutput.scrollHeight;
  }

  function updatePrompt() {
    document.getElementById("vfsPathTag").textContent = state.vfs.getPath();
    renderActivePrompt();
  }

  realTerminal.addEventListener("click", () => termInput.focus({ preventScroll: true }));
  termInput.addEventListener("input", () => {
    if (!activePromptEl) renderActivePrompt();
    const txtSpan = activePromptEl.querySelector(".term-active-line");
    if (txtSpan) txtSpan.textContent = termInput.value;
    termOutput.scrollTop = termOutput.scrollHeight;
  });

  function renderVfsTree() {
    const el = document.getElementById("vfsTreeView");
    const lines = [];
    const walk = (node, depth, parentPath) => {
      const pad = "  ".repeat(depth);
      const isDir = node.type === "dir";
      const icon = isDir ? "\uD83D\uDCC1" : "\uD83D\uDCC4";
      const label = node === state.vfs.root ? "/" : node.name + (isDir ? "/" : "");
      const fullPath = node === state.vfs.root
        ? "/"
        : (parentPath === "/" ? "/" + node.name : parentPath + "/" + node.name);
      lines.push(`<div class="vfs-node ${isDir ? "dir" : "file"}" data-path="${esc(fullPath)}" data-type="${node.type}" title="Click to ${isDir ? "cd" : "cat"} ${esc(fullPath)}">${pad}${icon} ${esc(label)} <span style="opacity:0.45">#${node.inode}</span></div>`);
      if (isDir) {
        Object.keys(node.children).sort().forEach((k) => walk(node.children[k], depth + 1, fullPath));
      }
    };
    walk(state.vfs.root, 0, "/");
    el.innerHTML = lines.join("");
    el.querySelectorAll(".vfs-node").forEach((item) => {
      item.addEventListener("click", () => {
        const p = item.dataset.path;
        execCommand(item.dataset.type === "dir" ? `cd ${p}` : `cat ${p}`);
        renderActivePrompt();
        termInput.focus({ preventScroll: true });
      });
    });
  }

  const MAN_PAGES = {
    ls: "ls [-la] [path] — List directory entries (-l/-la shows mode, owner, size, inode).",
    cd: "cd [dir] — Change working directory (defaults to /home/guest).",
    pwd: "pwd — Print the current working directory path.",
    mkdir: "mkdir <dir> — Create a new directory in the VFS.",
    touch: "touch <file> — Create an empty file and allocate an inode.",
    rm: "rm <name> — Remove a file or directory entry.",
    cp: "cp <src> <dst> — Copy a file to a new destination.",
    mv: "mv <src> <dst> — Move or rename a file or directory.",
    echo: "echo <text> [> file | >> file] — Print text or redirect/append to a file.",
    cat: "cat <file> — Output full file contents (works with pipes: cat file | grep pat).",
    head: "head [-n N] [file] — Print the first N lines (default 10). Supports stdin pipes.",
    tail: "tail [-n N] [file] — Print the last N lines (default 10). Supports stdin pipes.",
    grep: "grep <pattern> [file] — Filter lines matching pattern (case-insensitive). Supports pipes.",
    wc: "wc [-l|-w|-c] [file] — Count lines, words, and bytes. Supports stdin pipes.",
    chmod: "chmod <perm> <name> — Change rwx permissions on a VFS node.",
    find: "find [substr] — Recursively search the VFS tree by name.",
    stat: "stat <name> — Show inode metadata, type, size, permissions, and owner.",
    ps: "ps — Display active Process Control Blocks (PID, arrival, burst, priority, state).",
    kill: "kill <pid> — Terminate a process by PID (e.g. kill P3).",
    free: "free — Show virtual RAM total, used, and free space in KB.",
    df: "df — Show mounted filesystem disk usage summary.",
    uptime: "uptime — Print kernel uptime, user count, and 1/5/15m load averages.",
    dmesg: "dmesg — Dump simulated kernel ring-buffer boot & driver log messages.",
    lscpu: "lscpu — Display CPU architecture, cores, cache hierarchy, and flags.",
    env: "env — Print shell environment variables (PATH, HOME, SHELL, TERM, USER).",
    uname: "uname [-a] — Print kernel name, release, and architecture.",
    man: "man <cmd> — Display concise manual entry for a shell command.",
    pipe: "cmd1 | cmd2 — Connects stdout of cmd1 to stdin of cmd2 (e.g. ls -la | grep txt | wc -l)."
  };

  function runSingleCmd(seg, stdinLines = null) {
    const out = [];
    const emit = (cls, text) => out.push({ cls, text });
    const parts = seg.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return out;
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);
    const vfs = state.vfs;

    const parseN = (a) => {
      let n = 10;
      const files = [];
      for (let i = 0; i < a.length; i++) {
        if (a[i] === "-n" && a[i + 1] && !Number.isNaN(parseInt(a[i + 1], 10))) { n = Math.max(1, parseInt(a[++i], 10)); }
        else if (/^-\d+$/.test(a[i])) { n = Math.max(1, parseInt(a[i].slice(1), 10)); }
        else files.push(a[i]);
      }
      return { n, file: files[0] };
    };

    const readInputLines = (fileArg) => {
      if (fileArg) {
        const node = vfs.resolve(fileArg);
        if (!node || node.type !== "file") return { err: `${cmd}: ${fileArg}: No such file` };
        return { lines: node.content.replace(/\n$/, "").split("\n") };
      }
      if (stdinLines !== null) return { lines: stdinLines };
      return { err: `${cmd}: missing file operand (or pipe stdin)` };
    };

    switch (cmd) {
      case "help":
        emit("ok", "Available commands (pipes supported: cmd1 | grep x | wc -l):");
        emit("dim", "  ls [-la] [path]      List directory entries");
        emit("dim", "  cd / pwd             Navigate & print working dir");
        emit("dim", "  mkdir / touch / rm   Create or remove entries");
        emit("dim", "  cp / mv <src> <dst>  Copy or move/rename files");
        emit("dim", "  echo <txt> [> / >>]  Print text or redirect to file");
        emit("dim", "  cat / write          Read or write file contents");
        emit("dim", "  head / tail [-n N]   Show first / last N lines");
        emit("dim", "  grep <pat> [file]    Filter matching lines");
        emit("dim", "  wc [-l|-w|-c] [file] Count lines / words / bytes");
        emit("dim", "  chmod / find / stat  Permissions, search, inode info");
        emit("dim", "  ps / kill / free/df  Processes, RAM, disk stats");
        emit("dim", "  uptime / dmesg       Uptime & kernel ring buffer");
        emit("dim", "  lscpu / env / uname  CPU topology, env vars, kernel");
        emit("dim", "  man <cmd> / history  Manual page & command history");
        emit("dim", "  clear                Clear terminal output");
        emit("dim", "  Tip: Tab autocompletes commands & files; ↑/↓ history");
        break;
      case "man": {
        const topic = (args[0] || "").toLowerCase();
        if (!topic) { emit("err", "Usage: man <command>  (try: man pipe, man grep, man ls)"); break; }
        if (MAN_PAGES[topic]) {
          emit("ok", `MANUAL — ${topic}`);
          emit("", `  ${MAN_PAGES[topic]}`);
        } else emit("err", `No manual entry for '${topic}'`);
        break;
      }
      case "echo": {
        const redirIdx = args.findIndex((a) => a === ">" || a === ">>");
        if (redirIdx !== -1 && args[redirIdx + 1]) {
          const mode = args[redirIdx];
          const text = args.slice(0, redirIdx).join(" ") + "\n";
          const target = args[redirIdx + 1];
          const { parent, name } = vfs.resolveParentAndName(target);
          if (!parent || parent.type !== "dir") { emit("err", `echo: invalid path '${target}'`); break; }
          if (mode === ">>" && parent.children[name] && parent.children[name].type === "file") {
            parent.children[name].content += text;
            parent.children[name].size = parent.children[name].content.length;
          } else {
            parent.children[name] = vfs._mkFile(name, text);
          }
          emit("ok", `Redirected ${text.length} bytes (${mode}) to '${name}'`);
          renderVfsTree();
        } else {
          emit("", args.join(" "));
        }
        break;
      }
      case "head": {
        const { n, file } = parseN(args);
        const inp = readInputLines(file);
        if (inp.err) { emit("err", inp.err); break; }
        inp.lines.slice(0, n).forEach((l) => emit("", l));
        break;
      }
      case "tail": {
        const { n, file } = parseN(args);
        const inp = readInputLines(file);
        if (inp.err) { emit("err", inp.err); break; }
        inp.lines.slice(-n).forEach((l) => emit("", l));
        break;
      }
      case "grep": {
        if (!args.length) { emit("err", "Usage: grep <pattern> [file]"); break; }
        const pat = args[0].toLowerCase();
        const inp = readInputLines(args[1]);
        if (inp.err) { emit("err", inp.err); break; }
        const hits = inp.lines.filter((l) => l.toLowerCase().includes(pat));
        if (!hits.length) { if (stdinLines === null) emit("dim", "(no matching lines)"); }
        else hits.forEach((h) => emit("ok", h));
        break;
      }
      case "wc": {
        const flag = args.find((a) => a === "-l" || a === "-w" || a === "-c");
        const fileArg = args.find((a) => !a.startsWith("-"));
        const inp = readInputLines(fileArg);
        if (inp.err) { emit("err", inp.err); break; }
        const nonEmpty = inp.lines.filter((l) => l.length > 0);
        const joined = inp.lines.join("\n");
        const lines = stdinLines !== null ? nonEmpty.length : nonEmpty.length;
        const words = joined.trim() ? joined.trim().split(/\s+/).length : 0;
        const bytes = joined.length + (joined.length ? 1 : 0);
        if (flag === "-l") emit("", String(lines));
        else if (flag === "-w") emit("", String(words));
        else if (flag === "-c") emit("", String(bytes));
        else emit("", `  ${lines} lines  ${words} words  ${bytes} bytes${fileArg ? "  " + fileArg : ""}`);
        break;
      }
      case "chmod": {
        if (args.length < 2) { emit("err", "Usage: chmod <perm> <name>"); break; }
        const node = vfs.resolve(args[1]);
        if (!node) { emit("err", `chmod: '${args[1]}' not found`); break; }
        node.perm = (node.type === "dir" ? "d" : "-") + args[0];
        emit("ok", `Updated permissions of '${node.name}' to ${node.perm}`);
        break;
      }
      case "cp": {
        if (args.length < 2) { emit("err", "Usage: cp <src> <dst>"); break; }
        const src = vfs.resolve(args[0]);
        if (!src || src.type !== "file") { emit("err", `cp: '${args[0]}' not a file`); break; }
        const { parent, name } = vfs.resolveParentAndName(args[1]);
        if (!parent || parent.type !== "dir") { emit("err", "cp: invalid destination"); break; }
        parent.children[name] = vfs._mkFile(name, src.content, src.owner, src.perm);
        emit("ok", `Copied '${src.name}' -> '${name}'`);
        renderVfsTree();
        break;
      }
      case "mv": {
        if (args.length < 2) { emit("err", "Usage: mv <src> <dst>"); break; }
        const sp = vfs.resolveParentAndName(args[0]);
        const dp = vfs.resolveParentAndName(args[1]);
        if (!sp.parent || !sp.parent.children[sp.name]) { emit("err", `mv: '${args[0]}' not found`); break; }
        if (!dp.parent || dp.parent.type !== "dir") { emit("err", "mv: invalid destination"); break; }
        const item = sp.parent.children[sp.name];
        delete sp.parent.children[sp.name];
        item.name = dp.name;
        item.parent = dp.parent;
        dp.parent.children[dp.name] = item;
        emit("ok", `Moved '${sp.name}' -> '${dp.name}'`);
        renderVfsTree();
        break;
      }
      case "find": {
        const needle = (args[0] || "").toLowerCase();
        const found = [];
        const walk = (n, parentPath) => {
          const p = n === vfs.root ? "/" : (parentPath === "/" ? "/" + n.name : parentPath + "/" + n.name);
          if (!needle || n.name.toLowerCase().includes(needle)) found.push(p);
          if (n.type === "dir") Object.values(n.children).forEach((ch) => walk(ch, p));
        };
        walk(vfs.root, "/");
        if (!found.length) emit("dim", "(no matches)");
        else found.forEach((p) => emit("", p));
        break;
      }
      case "clear":
        termOutput.innerHTML = "";
        activePromptEl = null;
        renderActivePrompt();
        break;
      case "pwd":
        emit("", vfs.getPath());
        break;
      case "ls": {
        const showLong = args.includes("-la") || args.includes("-l");
        const targetPath = args.find((a) => !a.startsWith("-")) || ".";
        const node = vfs.resolve(targetPath);
        if (!node) { emit("err", `ls: cannot access '${targetPath}': No such file or directory`); break; }
        if (node.type === "file") {
          emit("", showLong ? `${node.perm} ${node.owner} ${node.size}B inode:${node.inode} ${node.name}` : node.name);
        } else {
          const names = Object.keys(node.children).sort();
          if (!names.length) { emit("dim", "(empty directory)"); break; }
          if (showLong) {
            names.forEach((n) => {
              const c = node.children[n];
              emit(c.type === "dir" ? "cmd" : "", `${c.perm}  ${c.owner.padEnd(6)} ${String(c.size).padStart(5)}B  #${String(c.inode).padEnd(3)} ${c.name}${c.type === "dir" ? "/" : ""}`);
            });
          } else {
            emit("", names.map((n) => node.children[n].type === "dir" ? n + "/" : n).join("   "));
          }
        }
        break;
      }
      case "cd": {
        const node = vfs.resolve(args[0] || "/home/guest");
        if (!node || node.type !== "dir") emit("err", `cd: ${args[0] || ""}: Not a directory`);
        else { vfs.cwd = node; updatePrompt(); }
        break;
      }
      case "mkdir": {
        if (!args[0]) { emit("err", "mkdir: missing operand"); break; }
        const { parent, name } = vfs.resolveParentAndName(args[0]);
        if (!parent || parent.type !== "dir") { emit("err", "mkdir: invalid parent path"); break; }
        if (parent.children[name]) { emit("err", `mkdir: '${name}' already exists`); break; }
        parent.children[name] = vfs._mkDir(name, "root", "drwxr-xr-x", parent);
        emit("ok", `Created directory '${name}'`);
        renderVfsTree();
        break;
      }
      case "touch": {
        if (!args[0]) { emit("err", "touch: missing file operand"); break; }
        const { parent, name } = vfs.resolveParentAndName(args[0]);
        if (!parent || parent.type !== "dir") { emit("err", "touch: invalid path"); break; }
        if (!parent.children[name]) parent.children[name] = vfs._mkFile(name, "");
        emit("ok", `Touched '${name}' (inode #${parent.children[name].inode})`);
        renderVfsTree();
        break;
      }
      case "write": {
        if (args.length < 2) { emit("err", "Usage: write <file> <text...>"); break; }
        const { parent, name } = vfs.resolveParentAndName(args[0]);
        if (!parent || parent.type !== "dir") { emit("err", "write: invalid path"); break; }
        const txt = args.slice(1).join(" ") + "\n";
        parent.children[name] = vfs._mkFile(name, txt);
        emit("ok", `Wrote ${txt.length} bytes to '${name}'`);
        renderVfsTree();
        break;
      }
      case "cat": {
        const node = vfs.resolve(args[0]);
        if (!node || node.type !== "file") emit("err", `cat: ${args[0] || ""}: No such file`);
        else {
          const lines = (node.content || "(empty file)").replace(/\n$/, "").split("\n");
          lines.forEach((l) => emit("", l));
        }
        break;
      }
      case "rm": {
        if (!args[0]) { emit("err", "rm: missing operand"); break; }
        const { parent, name } = vfs.resolveParentAndName(args[0]);
        if (!parent || !parent.children[name]) emit("err", `rm: cannot remove '${args[0]}': Not found`);
        else { delete parent.children[name]; emit("ok", `Removed '${name}'`); renderVfsTree(); }
        break;
      }
      case "stat": {
        const node = vfs.resolve(args[0]);
        if (!node) { emit("err", `stat: cannot stat '${args[0] || ""}'`); break; }
        emit("", `  File: ${node.name || "/"}`);
        emit("", `  Type: ${node.type}`);
        emit("", ` Inode: ${node.inode}`);
        emit("", `  Size: ${node.size} bytes`);
        emit("", `  Mode: ${node.perm}  Owner: ${node.owner}`);
        break;
      }
      case "ps":
        emit("ok", "PID   ARR  BURST  PRI  NICE  STATE");
        state.processes.forEach((p) => {
          emit("", `${p.pid.padEnd(5)} ${String(p.arrival).padEnd(4)} ${String(p.burst).padEnd(6)} ${String(p.priority).padEnd(4)} ${String(p.nice ?? 0).padEnd(5)} READY`);
        });
        break;
      case "kill": {
        const pid = (args[0] || "").toUpperCase();
        const idx = state.processes.findIndex((p) => p.pid === pid);
        if (idx === -1) emit("err", `kill: process '${pid}' not found`);
        else {
          state.processes.splice(idx, 1);
          document.getElementById("metricProcs").textContent = String(state.processes.length);
          emit("ok", `Sent SIGTERM -> terminated ${pid}`);
        }
        break;
      }
      case "free": {
        const total = state.ramBlocks.reduce((s, b) => s + b.size, 0);
        const used = state.ramBlocks.filter((b) => b.used).reduce((s, b) => s + b.size, 0);
        emit("", "              total     used     free");
        emit("", `Mem (KB):   ${String(total).padStart(7)}  ${String(used).padStart(7)}  ${String(total - used).padStart(7)}`);
        break;
      }
      case "df":
        emit("", "Filesystem      Size   Used  Avail  Use%  Mounted on");
        emit("", "/dev/vfs0       64M    12M   52M    19%   /");
        break;
      case "uptime": {
        const sec = Math.floor(state.ticks * 0.65) + 42;
        const m = Math.floor(sec / 60), s = sec % 60;
        emit("", ` ${new Date().toTimeString().slice(0, 8)} up ${m} min ${s}s,  1 user,  load average: 0.18, 0.24, 0.19  (${state.ticks} kernel ticks)`);
        break;
      }
      case "dmesg":
        [
          "[    0.000000] OS Studio version 6.x-edu (x86_64) Long Mode active",
          "[    0.012400] BIOS-e820: 1024 KB usable RAM, 4 KB paging enabled",
          "[    0.031200] APIC: Timer IRQ0 calibrated (1000 Hz tick rate)",
          "[    0.058900] MMU: TLB & 4-level paging initialized (PML4/PDPT/PD/PT)",
          "[    0.094100] VFS: Mounted root filesystem (inode-vfs) read-write",
          "[    0.118000] nvme0: PCIe Gen4 queue depth=64 ready",
          "[    0.142500] eBPF: Verifier & io_uring subsystem online",
          "[    0.180200] systemd[1]: Reached target Multi-User System"
        ].forEach((line) => emit("dim", line));
        break;
      case "lscpu":
        [
          "Architecture:        x86_64",
          "CPU(s):              4 (Virtual Quad-Core @ 3.2 GHz)",
          "Thread(s) per core:  1",
          "Virtualization:      VT-x / KVM enabled",
          "L1d / L1i cache:     32K / 32K",
          "L2 / L3 cache:       512K / 8192K",
          "Address sizes:       48 bits virtual (4-level), 40 bits physical",
          "Flags:               paging tlb sse4_2 avx2 vtx eBPF io_uring"
        ].forEach((line) => emit("", line));
        break;
      case "env":
        [
          "USER=root",
          "HOME=/home/guest",
          "SHELL=/bin/sh",
          "TERM=xterm-256color",
          "PATH=/usr/local/bin:/usr/bin:/bin",
          `PWD=${vfs.getPath()}`,
          "LANG=en_US.UTF-8",
          "OS_STUDIO=1.0"
        ].forEach((line) => emit("", line));
        break;
      case "uname":
        emit("", "OS-Studio 6.x-edu x86_64 POSIX-Compatible Virtual Kernel");
        break;
      case "date":
        emit("", new Date().toString());
        break;
      case "history":
        state.cmdHistory.forEach((c, i) => emit("dim", `  ${i + 1}  ${c}`));
        break;
      default:
        emit("err", `sh: ${cmd}: command not found (try 'help')`);
    }
    return out;
  }

  function execCommand(raw) {
    const cmdLine = raw.trim();
    if (cmdLine) {
      state.cmdHistory.push(cmdLine);
      state.histIdx = state.cmdHistory.length;
    }
    printTerm("cmd", `${promptText()} ${cmdLine}`);
    if (!cmdLine) { renderActivePrompt(); return; }

    // Support pipes: cmd1 | cmd2 | cmd3
    const segments = cmdLine.split("|").map((s) => s.trim()).filter(Boolean);
    let currentLines = null;
    let lastOut = [];
    for (let i = 0; i < segments.length; i++) {
      lastOut = runSingleCmd(segments[i], i === 0 ? null : currentLines);
      currentLines = lastOut.map((item) => item.text);
    }
    lastOut.forEach((item) => printTerm(item.cls, item.text));
  }

  termInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const val = termInput.value;
      termInput.value = "";
      execCommand(val);
      renderActivePrompt();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const val = termInput.value;
      const parts = val.split(/\s+/);
      const last = parts[parts.length - 1] || "";
      const cmds = ["help","ls","cd","pwd","mkdir","touch","write","cat","head","tail","rm","stat","ps","kill","free","df","uname","uptime","dmesg","lscpu","env","man","date","history","clear","echo","grep","wc","chmod","cp","mv","find"];
      const pool = parts.length === 1 ? cmds : Object.keys(state.vfs.cwd.children);
      const matches = pool.filter((x) => x.toLowerCase().startsWith(last.toLowerCase()));
      if (matches.length === 1) {
        parts[parts.length - 1] = matches[0];
        termInput.value = parts.join(" ");
        renderActivePrompt();
      } else if (matches.length > 1) {
        printTerm("dim", matches.join("   "));
        renderActivePrompt();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (state.histIdx > 0) { state.histIdx--; termInput.value = state.cmdHistory[state.histIdx]; renderActivePrompt(); }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (state.histIdx < state.cmdHistory.length - 1) { state.histIdx++; termInput.value = state.cmdHistory[state.histIdx]; }
      else { state.histIdx = state.cmdHistory.length; termInput.value = ""; }
      renderActivePrompt();
    }
  });
  document.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => { execCommand(b.dataset.cmd); renderActivePrompt(); termInput.focus({ preventScroll: true }); }));
  document.getElementById("btnClearTerm").addEventListener("click", () => { termOutput.innerHTML = ""; activePromptEl = null; renderActivePrompt(); termInput.focus({ preventScroll: true }); });

  // Format byte sizes cleanly (B / KB / MB / GB / TB / PB / EB)
  function fmtBytes(b) {
    if (b >= 1024 ** 6) return (b / 1024 ** 6).toFixed(2) + " EB";
    if (b >= 1024 ** 5) return (b / 1024 ** 5).toFixed(2) + " PB";
    if (b >= 1024 ** 4) return (b / 1024 ** 4).toFixed(2) + " TB";
    if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + " GB";
    if (b >= 1024 ** 2) return (b / 1024 ** 2).toFixed(2) + " MB";
    if (b >= 1024) return (b / 1024).toFixed(2) + " KB";
    return b + " B";
  }

  // Unix Inode Block Size Calculator
  function renderInodeCalc() {
    const blockSize = parseInt(document.getElementById("inodeBlockSize").value, 10) || 4096;
    const ptrSize = parseInt(document.getElementById("inodePtrSize").value, 10) || 4;
    const direct = Math.max(0, parseInt(document.getElementById("inodeDirect").value, 10) || 0);
    const single = Math.max(0, parseInt(document.getElementById("inodeSingle").value, 10) || 0);
    const dbl = Math.max(0, parseInt(document.getElementById("inodeDouble").value, 10) || 0);
    const triple = Math.max(0, parseInt(document.getElementById("inodeTriple").value, 10) || 0);
    const r = calcInodeSize(blockSize, ptrSize, direct, single, dbl, triple);
    document.getElementById("inodeMaxTag").textContent = `Max: ${fmtBytes(r.totalBytes)}`;
    document.getElementById("inodeCalcOut").innerHTML = `
      Pointers per block (<code>B / ptr</code>) = <strong>${r.ptrsPerBlock.toLocaleString()}</strong><br>
      Direct (${direct}) : <strong>${r.directBlocks.toLocaleString()}</strong> blocks = <strong style="color:#38bdf8">${fmtBytes(r.directBytes)}</strong><br>
      Single Indirect (${single}) : <strong>${r.singleBlocks.toLocaleString()}</strong> blocks = <strong style="color:#34d399">${fmtBytes(r.singleBytes)}</strong><br>
      Double Indirect (${dbl}) : <strong>${r.doubleBlocks.toLocaleString()}</strong> blocks = <strong style="color:#fbbf24">${fmtBytes(r.doubleBytes)}</strong><br>
      Triple Indirect (${triple}) : <strong>${r.tripleBlocks.toLocaleString()}</strong> blocks = <strong style="color:#c084fc">${fmtBytes(r.tripleBytes)}</strong><br>
      <span style="color:#34d399;font-weight:700">Total Addressable: ${r.totalBlocks.toLocaleString()} blocks &rarr; Max File Size = ${fmtBytes(r.totalBytes)}</span>
    `;
  }
  ["inodeBlockSize", "inodePtrSize", "inodeDirect", "inodeSingle", "inodeDouble", "inodeTriple"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderInodeCalc);
    document.getElementById(id).addEventListener("change", renderInodeCalc);
  });

  // ===========================================================================
  // 2. CPU SCHEDULING (+ Context Switch Overhead + Linux CFS Table)
  // ===========================================================================
  function renderCFS() {
    const latency = Math.max(4, parseInt(document.getElementById("cfsLatency").value, 10) || 20);
    const rows = state.processes.map((p) => {
      const nice = Number.isFinite(p.nice) ? p.nice : 0;
      const weight = linuxNiceWeight(nice);
      return { pid: p.pid, nice, weight };
    });
    const totalWeight = rows.reduce((s, r) => s + r.weight, 0) || 1;
    // Lowest Δvruntime rate runs ahead / gets picked more often in RB-tree
    const minRate = Math.min(...rows.map((r) => 10 * (1024 / r.weight)));
    document.getElementById("cfsTableBody").innerHTML = rows.map((r) => {
      const share = (r.weight / totalWeight) * 100;
      const slice = (latency * r.weight) / totalWeight;
      const dv = 10 * (1024 / r.weight);
      const isFav = Math.abs(dv - minRate) < 0.01;
      return `<tr>
        <td style="color:#fde68a;font-weight:700">${esc(r.pid)}</td>
        <td><input type="number" min="-20" max="19" value="${r.nice}" data-pid="${esc(r.pid)}" class="cfs-nice-inp" style="width:62px" /></td>
        <td>${r.weight}</td>
        <td><strong style="color:#38bdf8">${share.toFixed(1)}%</strong></td>
        <td>${slice.toFixed(2)} ms</td>
        <td>+${dv.toFixed(2)} ms</td>
        <td>${isFav ? '<span class="tag ok">Slowest vruntime</span>' : '<span class="tab-meta">Fair share</span>'}</td>
      </tr>`;
    }).join("");
    document.querySelectorAll(".cfs-nice-inp").forEach((inp) => {
      inp.addEventListener("change", () => {
        const proc = state.processes.find((x) => x.pid === inp.dataset.pid);
        if (proc) {
          proc.nice = Math.max(-20, Math.min(19, parseInt(inp.value, 10) || 0));
          renderCFS();
        }
      });
    });
  }
  document.getElementById("cfsLatency").addEventListener("input", renderCFS);

  function renderScheduler() {
    const algo = document.getElementById("schedAlgo").value;
    const quantum = parseInt(document.getElementById("schedQuantum").value, 10) || 2;
    const cs = Math.max(0, parseInt(document.getElementById("schedCS").value, 10) || 0);
    const res = runScheduler(state.processes, algo, quantum, cs);

    const tbody = document.getElementById("schedProcBody");
    tbody.innerHTML = res.procs.map((p) => `
      <tr>
        <td style="color:#fde68a;font-weight:700">${esc(p.pid)}</td>
        <td><input type="number" min="0" value="${p.arrival}" data-pid="${p.pid}" data-field="arrival" class="pcb-inp" /></td>
        <td><input type="number" min="1" value="${p.burst}" data-pid="${p.pid}" data-field="burst" class="pcb-inp" /></td>
        <td><input type="number" min="1" value="${p.priority}" data-pid="${p.pid}" data-field="priority" class="pcb-inp" /></td>
        <td>${p.completion}</td>
        <td>${p.turnaround}</td>
        <td>${p.waiting}</td>
        <td><button class="btn btn-ghost btn-xs del-proc" data-pid="${p.pid}">&times;</button></td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".pcb-inp").forEach((inp) => {
      inp.addEventListener("change", () => {
        const proc = state.processes.find((x) => x.pid === inp.dataset.pid);
        if (proc) { proc[inp.dataset.field] = Math.max(inp.dataset.field === "burst" ? 1 : 0, parseInt(inp.value, 10) || 0); renderScheduler(); }
      });
    });
    tbody.querySelectorAll(".del-proc").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.processes.length <= 1) return;
        state.processes = state.processes.filter((x) => x.pid !== btn.dataset.pid);
        document.getElementById("metricProcs").textContent = String(state.processes.length);
        renderScheduler();
      });
    });

    const colorMap = {};
    state.processes.forEach((p, i) => { colorMap[p.pid] = GANTT_COLORS[i % GANTT_COLORS.length]; });

    document.getElementById("ganttChart").innerHTML = res.gantt.map((g) => {
      const isCS = g.pid === "CS";
      const bg = isCS ? "#fb7185" : (g.pid === "IDLE" ? "#334155" : (colorMap[g.pid] || "#38bdf8"));
      const fg = g.pid === "IDLE" ? "#e2e8f0" : "#06101b";
      const title = isCS ? `Context Switch overhead: ${g.start} -> ${g.end} (${g.end - g.start} ticks)` : `${g.pid}: ran ${g.start} -> ${g.end} (${g.end - g.start} ticks)`;
      return `<div class="gantt-block" style="background:${bg};color:${fg};flex-grow:${g.end - g.start}" title="${esc(title)}">
        <div>${esc(g.pid)}</div>
        <span>${g.start}–${g.end}</span>
      </div>`;
    }).join("");

    document.getElementById("schedKpis").innerHTML = `
      <span>Avg TAT: <strong>${res.avgTAT.toFixed(2)}</strong></span>
      <span>Avg WT: <strong>${res.avgWT.toFixed(2)}</strong></span>
      <span>Avg RT: <strong>${res.avgRT.toFixed(2)}</strong></span>
      <span>CS: <strong>${res.contextSwitches}</strong> (${res.csTicks}t)</span>
      <span>CPU Util: <strong>${res.utilization.toFixed(1)}%</strong></span>
    `;
    renderCFS();
  }

  document.getElementById("btnRunSched").addEventListener("click", renderScheduler);
  document.getElementById("schedAlgo").addEventListener("change", renderScheduler);
  document.getElementById("schedCS").addEventListener("change", renderScheduler);
  document.getElementById("schedQuantum").addEventListener("change", renderScheduler);
  document.getElementById("btnCloseSchedCompare").addEventListener("click", () => {
    document.getElementById("schedCompareCard").classList.add("hidden");
  });
  document.getElementById("btnCompareSched").addEventListener("click", () => {
    const q = parseInt(document.getElementById("schedQuantum").value, 10) || 2;
    const cs = Math.max(0, parseInt(document.getElementById("schedCS").value, 10) || 0);
    const algos = ["FCFS", "SJF", "SRTF", "RR", "PRIORITY", "PRIORITY_P", "MLFQ"];
    const results = algos.map((a) => ({ algo: a, ...runScheduler(state.processes, a, q, cs) }))
      .sort((a, b) => a.avgWT - b.avgWT);
    const maxWT = Math.max(0.1, ...results.map((r) => r.avgWT));
    document.getElementById("schedCompareBody").innerHTML = results.map((r, i) => `
      <div class="cmp-row" style="grid-template-columns:110px 1fr 220px;">
        <span class="cmp-label">${r.algo}</span>
        <div class="cmp-track"><div class="cmp-fill${i === 0 ? " best" : ""}" style="width:${(r.avgWT / maxWT) * 100}%"></div></div>
        <span class="cmp-val">WT ${r.avgWT.toFixed(2)} | Util ${r.utilization.toFixed(0)}% | CS ${r.contextSwitches}</span>
      </div>
    `).join("");
    document.getElementById("schedCompareCard").classList.remove("hidden");
    toast(`Best Avg Waiting Time (CS=${cs}): ${results[0].algo} (${results[0].avgWT.toFixed(2)})`, "ok");
  });
  document.getElementById("btnAddProc").addEventListener("click", () => {
    const nextNum = state.processes.length + 1;
    state.processes.push({ pid: `P${nextNum}`, arrival: nextNum, burst: 3 + (nextNum % 4), priority: 1 + (nextNum % 4), nice: 0 });
    document.getElementById("metricProcs").textContent = String(state.processes.length);
    renderScheduler();
  });
  document.getElementById("btnPresetConvoy").addEventListener("click", () => {
    state.processes = [
      { pid: "P1", arrival: 0, burst: 16, priority: 3, nice: 0 },
      { pid: "P2", arrival: 1, burst: 2, priority: 1, nice: -5 },
      { pid: "P3", arrival: 2, burst: 2, priority: 1, nice: -5 },
      { pid: "P4", arrival: 3, burst: 1, priority: 1, nice: 0 }
    ];
    document.getElementById("metricProcs").textContent = "4";
    renderScheduler();
    toast("Convoy Effect loaded! Compare FCFS vs SJF / RR.", "info");
  });
  document.getElementById("btnPresetStarve").addEventListener("click", () => {
    state.processes = [
      { pid: "P1", arrival: 0, burst: 10, priority: 5, nice: 10 },
      { pid: "P2", arrival: 1, burst: 3, priority: 1, nice: -5 },
      { pid: "P3", arrival: 2, burst: 3, priority: 1, nice: -5 },
      { pid: "P4", arrival: 3, burst: 4, priority: 2, nice: 0 }
    ];
    document.getElementById("metricProcs").textContent = "4";
    renderScheduler();
    toast("Starvation Demo loaded! Watch low-priority P1 wait.", "info");
  });
  document.getElementById("btnPresetInter").addEventListener("click", () => {
    state.processes = [
      { pid: "P1", arrival: 0, burst: 4, priority: 2, nice: 0 },
      { pid: "P2", arrival: 0, burst: 5, priority: 1, nice: -3 },
      { pid: "P3", arrival: 1, burst: 2, priority: 3, nice: 2 },
      { pid: "P4", arrival: 2, burst: 6, priority: 2, nice: 0 }
    ];
    document.getElementById("metricProcs").textContent = "4";
    renderScheduler();
    toast("Interactive Burst workload loaded!", "ok");
  });

  // ===========================================================================
  // 3. MEMORY, PAGING, MMU & CONTIGUOUS FIT
  // ===========================================================================
  function renderPaging() {
    const raw = document.getElementById("pageRefInput").value;
    const refs = raw.split(/[\s,]+/).filter(Boolean).map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n));
    const frames = Math.max(2, Math.min(7, parseInt(document.getElementById("pageFrames").value, 10) || 3));
    const algo = document.getElementById("pageAlgo").value;
    const res = runPaging(refs, frames, algo);

    document.getElementById("pageStats").textContent = `Faults: ${res.faults} | Hits: ${res.hits} (${res.hitRatio.toFixed(0)}%)`;

    let html = `<table class="mono-table"><thead><tr><th>REF</th>`;
    res.steps.forEach((s) => { html += `<th style="text-align:center">${s.page}</th>`; });
    html += `</tr></thead><tbody>`;
    for (let f = 0; f < frames; f++) {
      html += `<tr><td style="color:#94a3b8">F${f}</td>`;
      res.steps.forEach((s) => { html += `<td style="text-align:center">${s.frames[f] === null ? "–" : s.frames[f]}</td>`; });
      html += `</tr>`;
    }
    html += `<tr><td>STAT</td>`;
    res.steps.forEach((s) => { html += `<td class="${s.hit ? "hit-cell" : "fault-cell"}" style="text-align:center">${s.hit ? "H" : "F"}</td>`; });
    html += `</tr></tbody></table>`;
    document.getElementById("pageMatrixWrap").innerHTML = html;
  }

  function translateVirtAddr() {
    const raw = document.getElementById("virtAddrInput").value.trim().replace(/^0x/i, "");
    const va = parseInt(raw, 16) || 0;
    const pageSize = 4096;
    const pageNum = Math.floor(va / pageSize);
    const offset = va % pageSize;
    const frameMap = { 0: 5, 1: 2, 2: 7, 3: 1, 4: 9 };
    const mapped = Object.prototype.hasOwnProperty.call(frameMap, pageNum);
    const frame = mapped ? frameMap[pageNum] : null;
    const phys = mapped ? (frame * pageSize + offset) : null;

    document.getElementById("mmuOutput").innerHTML = mapped
      ? `Virtual Address : <strong style="color:#38bdf8">0x${va.toString(16).toUpperCase().padStart(4, "0")}</strong><br>
         Page Number     : <strong>${pageNum}</strong> &nbsp;|&nbsp; Offset: <strong>0x${offset.toString(16).toUpperCase().padStart(3, "0")}</strong> (${offset} B)<br>
         TLB / PageTable : <span style="color:#34d399">HIT &rarr; Physical Frame #${frame}</span><br>
         Physical Address: <strong style="color:#34d399">0x${phys.toString(16).toUpperCase().padStart(4, "0")}</strong>`
      : `Virtual Address : <strong style="color:#38bdf8">0x${va.toString(16).toUpperCase().padStart(4, "0")}</strong><br>
         Page Number     : <strong>${pageNum}</strong> &nbsp;|&nbsp; Offset: <strong>0x${offset.toString(16).toUpperCase().padStart(3, "0")}</strong><br>
         Status          : <span style="color:#fb7185">PAGE FAULT (Page ${pageNum} not loaded in RAM — try 0x0000–0x4FFF)</span>`;
  }

  function renderRamBar() {
    const total = state.ramBlocks.reduce((s, b) => s + b.size, 0);
    const freeBlocks = state.ramBlocks.filter((b) => !b.used);
    const totalFree = freeBlocks.reduce((s, b) => s + b.size, 0);
    const maxHole = freeBlocks.length ? Math.max(...freeBlocks.map((b) => b.size)) : 0;

    document.getElementById("memBarView").innerHTML = state.ramBlocks.map((b) =>
      `<div class="mem-seg ${b.used ? "used" : "free"}" style="width:${(b.size / total) * 100}%" title="${b.label}: ${b.size} KB">
        <span>${esc(b.label)}</span>
        <span style="opacity:0.7">${b.size}K</span>
      </div>`
    ).join("");
    document.getElementById("memFragInfo").textContent = `Total RAM: ${total} KB | Free: ${totalFree} KB | Largest Free Hole: ${maxHole} KB | External Holes: ${freeBlocks.length}`;
  }

  function resetRam() {
    state.ramBlocks = [
      { label: "OS Kernel", size: 128, used: true },
      { label: "Free", size: 220, used: false },
      { label: "Proc A", size: 160, used: true },
      { label: "Free", size: 300, used: false },
      { label: "Proc B", size: 100, used: true },
      { label: "Free", size: 116, used: false }
    ];
    renderRamBar();
  }

  document.getElementById("btnRunPaging").addEventListener("click", renderPaging);
  document.getElementById("pageAlgo").addEventListener("change", renderPaging);
  document.getElementById("btnClosePageCompare").addEventListener("click", () => {
    document.getElementById("pageCompareCard").classList.add("hidden");
  });
  document.getElementById("btnComparePaging").addEventListener("click", () => {
    const raw = document.getElementById("pageRefInput").value;
    const refs = raw.split(/[\s,]+/).filter(Boolean).map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n));
    const frames = Math.max(2, Math.min(7, parseInt(document.getElementById("pageFrames").value, 10) || 3));
    const algos = ["OPT", "LRU", "CLOCK", "FIFO"];
    const results = algos.map((a) => ({ algo: a, ...runPaging(refs, frames, a) }))
      .sort((a, b) => a.faults - b.faults);
    const maxF = Math.max(1, ...results.map((r) => r.faults));
    document.getElementById("pageCompareBody").innerHTML = results.map((r, i) => `
      <div class="cmp-row">
        <span class="cmp-label">${r.algo}</span>
        <div class="cmp-track"><div class="cmp-fill${i === 0 ? " best" : ""}" style="width:${(r.faults / maxF) * 100}%"></div></div>
        <span class="cmp-val">${r.faults} faults (${r.hitRatio.toFixed(0)}% hit)</span>
      </div>
    `).join("");
    document.getElementById("pageCompareCard").classList.remove("hidden");
    toast(`Fewest faults: ${results[0].algo} (${results[0].faults})`, "ok");
  });
  document.getElementById("btnBeladyDemo").addEventListener("click", () => {
    document.getElementById("pageRefInput").value = "1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5";
    document.getElementById("pageAlgo").value = "FIFO";
    document.getElementById("pageFrames").value = "4";
    renderPaging();
    toast("Belady's Demo loaded! Compare FIFO with 3 frames (9 faults) vs 4 frames (10 faults)!", "info");
  });
  document.getElementById("btnTranslateAddr").addEventListener("click", translateVirtAddr);
  document.getElementById("btnResetMem").addEventListener("click", resetRam);
  document.getElementById("btnAllocBlock").addEventListener("click", () => {
    const req = Math.max(10, parseInt(document.getElementById("allocSize").value, 10) || 64);
    const algo = document.getElementById("fitAlgo").value;
    let pick = -1;
    state.ramBlocks.forEach((b, i) => {
      if (b.used || b.size < req) return;
      if (pick === -1) pick = i;
      else if (algo === "BEST" && b.size < state.ramBlocks[pick].size) pick = i;
      else if (algo === "WORST" && b.size > state.ramBlocks[pick].size) pick = i;
    });
    if (pick === -1) { toast(`No single free hole >= ${req} KB (External Fragmentation!)`, "err"); return; }
    const hole = state.ramBlocks[pick];
    const rem = hole.size - req;
    const replacement = [{ label: `P-${Math.floor(Math.random() * 90 + 10)}`, size: req, used: true }];
    if (rem > 0) replacement.push({ label: "Free", size: rem, used: false });
    state.ramBlocks.splice(pick, 1, ...replacement);
    renderRamBar();
    toast(`Allocated ${req} KB using ${algo} Fit`, "ok");
  });

  // ---- Multi-Level Page Table Size Calculator ----
  function renderMultiLevelPT() {
    const arch = document.getElementById("ptArch").value;
    const pageSize = parseInt(document.getElementById("ptPageSize").value, 10) || 4096;
    const residentMB = Math.max(1, parseInt(document.getElementById("ptResidentMB").value, 10) || 256);
    const r = calcMultiLevelPT(arch, pageSize, residentMB, 8);
    document.getElementById("ptWalkTag").textContent = `${r.tlbMissWalks}-Level Walk (${r.vaBits}-bit VA)`;

    const segColors = ["#c084fc", "#38bdf8", "#818cf8", "#fbbf24", "#2dd4bf"];
    let barHtml = r.levels.map((lv, i) => `
      <div class="bit-seg" style="background:${segColors[i % segColors.length]};flex-grow:${lv.bits}" title="${lv.label}: ${lv.bits} bits (${lv.entries} entries)">
        <div>${esc(lv.label)}</div><span>${lv.bits}b</span>
      </div>
    `).join("");
    barHtml += `<div class="bit-seg" style="background:#34d399;flex-grow:${r.offsetBits}" title="Page Offset: ${r.offsetBits} bits (${fmtBytes(r.pageSize)})">
      <div>Offset</div><span>${r.offsetBits}b</span>
    </div>`;
    document.getElementById("ptBitBar").innerHTML = barHtml;

    const savings = r.flatTableBytes > 0 ? ((1 - r.multiLevelBytes / r.flatTableBytes) * 100) : 0;
    document.getElementById("ptCalcOut").innerHTML = `
      <strong>${esc(r.name)}</strong> &middot; Max Virtual Space: <strong style="color:#38bdf8">${fmtBytes(r.maxVASpaceBytes)}</strong><br>
      Flat 1-Level PT (per process): <strong style="color:#fb7185">${fmtBytes(r.flatTableBytes)}</strong> (${r.totalFlatEntries.toLocaleString()} PTEs &times; 8B)<br>
      Sparse Multi-Level PT (${residentMB} MB used): <strong style="color:#34d399">${fmtBytes(r.multiLevelBytes)}</strong> (${r.tableCount.toLocaleString()} tables &middot; ${r.overheadPct.toFixed(3)}% overhead)<br>
      Memory Saved vs Flat: <strong style="color:#fbbf24">${savings.toFixed(savings > 99 ? 4 : 2)}%</strong> &middot; TLB Miss Cost: <strong>${r.tlbMissWalks} extra RAM reads</strong> (+1 for data)
    `;
  }
  ["ptArch", "ptPageSize", "ptResidentMB"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderMultiLevelPT);
    document.getElementById(id).addEventListener("change", renderMultiLevelPT);
  });

  // ---- Working Set & Thrashing Simulator ----
  function renderWorkingSet() {
    const procs = parseInt(document.getElementById("wsProcs").value, 10) || 4;
    const delta = parseInt(document.getElementById("wsDelta").value, 10) || 6;
    const ram = parseInt(document.getElementById("wsRam").value, 10) || 28;
    document.getElementById("wsProcsVal").textContent = String(procs);
    document.getElementById("wsDeltaVal").textContent = String(delta);
    document.getElementById("wsRamVal").textContent = String(ram);

    const r = calcWorkingSetCurve(procs, delta, ram);
    const tag = document.getElementById("thrashTag");
    tag.textContent = r.thrashing ? `THRASHING! (ΣWSS ${r.totalWSS} > ${ram})` : `Healthy (ΣWSS ${r.totalWSS} ≤ ${ram})`;
    tag.className = `tag ${r.thrashing ? "err" : "ok"}`;

    const svg = document.getElementById("thrashSvg");
    const ox = 36, oy = 18, w = 408, h = 142;
    const xPos = (n) => ox + ((n - 1) / 9) * w;
    const yPos = (u) => oy + (1 - u / 100) * h;

    // Thrashing threshold x
    const threshN = Math.max(1, Math.min(10, ram / r.wssPerProc));
    const tx = xPos(threshN);
    let s = `<rect x="${tx}" y="${oy}" width="${Math.max(0, ox + w - tx)}" height="${h}" fill="rgba(251,113,133,0.10)" />`;
    s += `<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + h}" stroke="#334155" stroke-width="1"/>`;
    s += `<line x1="${ox}" y1="${oy + h}" x2="${ox + w}" y2="${oy + h}" stroke="#334155" stroke-width="1"/>`;
    [0, 50, 100].forEach((u) => {
      s += `<text x="${ox - 5}" y="${yPos(u) + 3}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9">${u}%</text>`;
      s += `<line x1="${ox}" y1="${yPos(u)}" x2="${ox + w}" y2="${yPos(u)}" stroke="#1e293b" stroke-width="1" stroke-dasharray="3,3"/>`;
    });
    s += `<line x1="${tx}" y1="${oy}" x2="${tx}" y2="${oy + h}" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4,3"/>`;
    s += `<text x="${Math.min(ox + w - 4, tx + 4)}" y="${oy + 11}" fill="#fb7185" font-family="monospace" font-size="9" text-anchor="${tx > ox + w - 90 ? "end" : "start"}">Thrashing Zone</text>`;

    const pts = r.points.map((p) => `${xPos(p.procs)},${yPos(p.cpuUtil)}`).join(" ");
    s += `<polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
    r.points.forEach((p) => {
      const isCur = p.procs === procs;
      const col = isCur ? (r.thrashing ? "#fb7185" : "#34d399") : "#38bdf8";
      s += `<circle cx="${xPos(p.procs)}" cy="${yPos(p.cpuUtil)}" r="${isCur ? 6 : 3}" fill="${col}" />`;
      s += `<text x="${xPos(p.procs)}" y="${oy + h + 14}" text-anchor="middle" fill="${isCur ? "#f8fafc" : "#64748b"}" font-family="monospace" font-size="9">${p.procs}</text>`;
    });
    s += `<text x="${ox + w / 2}" y="185" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">Degree of Multiprogramming (Active Processes)</text>`;
    svg.innerHTML = s;

    document.getElementById("wsStats").textContent =
      `WSS/proc ≈ ${r.wssPerProc} frames | ΣWSS = ${r.totalWSS} / ${ram} RAM | CPU Util = ${r.currentCpuUtil}% | Page Fault Rate ≈ ${r.pageFaultRate}%`;
  }
  ["wsProcs", "wsDelta", "wsRam"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderWorkingSet);
  });

  // ===========================================================================
  // 4. DEADLOCKS (BANKER'S ALGORITHM)
  // ===========================================================================
  function renderBanker() {
    const { alloc, max, avail } = state.banker;
    const res = checkBankerSafety(alloc, max, avail);
    const tag = document.getElementById("bankerStatus");
    tag.textContent = res.safe ? `SAFE: ${res.seq.join(" -> ")}` : "DEADLOCK / UNSAFE";
    tag.className = `tag ${res.safe ? "ok" : "err"}`;

    let html = `<table class="mono-table"><thead><tr><th>PROC</th><th>ALLOC (A,B,C)</th><th>MAX (A,B,C)</th><th>NEED (MAX-ALLOC)</th></tr></thead><tbody>`;
    alloc.forEach((row, i) => {
      const aInputs = row.map((v, j) => `<input type="number" min="0" value="${v}" data-m="alloc" data-i="${i}" data-j="${j}" class="bk-inp" style="width:42px" />`).join(" ");
      const mInputs = max[i].map((v, j) => `<input type="number" min="0" value="${v}" data-m="max" data-i="${i}" data-j="${j}" class="bk-inp" style="width:42px" />`).join(" ");
      html += `<tr><td style="color:#fde68a;font-weight:700">P${i}</td><td>${aInputs}</td><td>${mInputs}</td><td>[${res.need[i].join(", ")}]</td></tr>`;
    });
    const avInputs = avail.map((v, j) => `<input type="number" min="0" value="${v}" data-m="avail" data-j="${j}" class="bk-inp" style="width:46px" />`).join(" ");
    html += `</tbody></table><div class="helper-line">Available (A, B, C): ${avInputs}</div>`;
    const wrap = document.getElementById("bankerMatrixWrap");
    wrap.innerHTML = html;
    wrap.querySelectorAll(".bk-inp").forEach((inp) => {
      inp.addEventListener("change", () => {
        const val = Math.max(0, parseInt(inp.value, 10) || 0);
        if (inp.dataset.m === "avail") state.banker.avail[+inp.dataset.j] = val;
        else state.banker[inp.dataset.m][+inp.dataset.i][+inp.dataset.j] = val;
        renderBanker();
      });
    });
    document.getElementById("bankerTrace").innerHTML = res.trace.map((l) => `<div>${esc(l)}</div>`).join("");

    // Draw simple RAG / Wait-For Graph
    const svg = document.getElementById("ragSvg");
    const color = res.safe ? "#34d399" : "#fb7185";
    const coords = [[80, 55], [340, 55], [340, 145], [80, 145]];
    let s = `<defs><marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 Z" fill="${color}"/></marker></defs>`;
    for (let i = 0; i < 4; i++) {
      const next = res.safe ? (i + 1) % 3 : (i + 1) % 4;
      if (res.safe && i === 3) continue;
      s += `<line x1="${coords[i][0]}" y1="${coords[i][1]}" x2="${coords[next][0]}" y2="${coords[next][1]}" stroke="${color}" stroke-width="2" marker-end="url(#arr)" opacity="0.7" />`;
    }
    coords.forEach(([x, y], i) => {
      s += `<circle cx="${x}" cy="${y}" r="22" fill="#141b27" stroke="${color}" stroke-width="2"/>`;
      s += `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">P${i}</text>`;
    });
    s += `<text x="210" y="104" text-anchor="middle" fill="${color}" font-family="monospace" font-size="12" font-weight="700">${res.safe ? "NO CYCLE (SAFE)" : "CIRCULAR WAIT!"}</text>`;
    svg.innerHTML = s;
  }

  function loadSafePreset() {
    state.banker = {
      alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1]],
      max:   [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2]],
      avail: [3, 3, 2]
    };
    renderBanker();
  }
  document.getElementById("btnCheckSafe").addEventListener("click", renderBanker);
  document.getElementById("btnLoadSafe").addEventListener("click", loadSafePreset);
  document.getElementById("btnLoadDeadlock").addEventListener("click", () => {
    state.banker = {
      alloc: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1]],
      max:   [[2, 1, 0], [0, 2, 1], [1, 0, 2], [2, 1, 2]],
      avail: [0, 0, 0]
    };
    renderBanker();
    toast("Deadlock scenario loaded!", "err");
  });
  document.getElementById("btnTestReq").addEventListener("click", () => {
    const pid = parseInt(document.getElementById("reqPid").value, 10) || 0;
    const req = [
      parseInt(document.getElementById("reqA").value, 10) || 0,
      parseInt(document.getElementById("reqB").value, 10) || 0,
      parseInt(document.getElementById("reqC").value, 10) || 0
    ];
    const { alloc, max, avail } = state.banker;
    const need = max[pid].map((m, j) => m - alloc[pid][j]);
    if (req.some((v, j) => v > need[j])) { toast(`DENIED: Request exceeds P${pid} Need [${need.join(",")}]`, "err"); return; }
    if (req.some((v, j) => v > avail[j])) { toast(`WAIT: Not enough Available [${avail.join(",")}]`, "err"); return; }
    const nextAlloc = alloc.map((r, i) => i === pid ? r.map((v, j) => v + req[j]) : [...r]);
    const nextAvail = avail.map((v, j) => v - req[j]);
    const chk = checkBankerSafety(nextAlloc, max, nextAvail);
    if (chk.safe) {
      state.banker.alloc = nextAlloc;
      state.banker.avail = nextAvail;
      renderBanker();
      toast(`GRANTED P${pid} [${req.join(",")}]! Safe: ${chk.seq.join("->")}`, "ok");
    } else {
      toast(`DENIED: Granting P${pid} [${req.join(",")}] would lead to UNSAFE state!`, "err");
    }
  });

  // ---- Coffman's 4 Conditions Interactive Toggle Guide ----
  const COFFMAN_CONDITIONS = [
    {
      id: "mutex",
      title: "1. Mutual Exclusion",
      desc: "At least one resource must be held in a non-sharable mode (only one process uses it at a time).",
      fix: "Break by: Making resources sharable (read-only files, spooling, lock-free reads).",
      tradeoff: "Not possible for inherently exclusive hardware/state like write locks."
    },
    {
      id: "holdwait",
      title: "2. Hold and Wait",
      desc: "A process holds at least one resource while waiting to acquire additional resources held by others.",
      fix: "Break by: Requesting ALL resources atomically upfront (or releasing all before re-requesting).",
      tradeoff: "Low resource utilization & risk of starvation for large requests."
    },
    {
      id: "nopreempt",
      title: "3. No Preemption",
      desc: "Resources cannot be forcibly taken away; a process must release them voluntarily.",
      fix: "Break by: Preempting / rolling back held resources (works for CPU registers, RAM pages, DB transactions).",
      tradeoff: "Hard or destructive for printers, mutexes, and non-idempotent I/O."
    },
    {
      id: "circular",
      title: "4. Circular Wait",
      desc: "A closed chain P0 → P1 → ... → Pn → P0 exists where each waits for a resource held by the next.",
      fix: "Break by: Global lock ordering — always acquire resources in strictly ascending ID order!",
      tradeoff: "Most practical prevention method used inside Linux & production databases."
    }
  ];
  const coffmanActive = { mutex: true, holdwait: true, nopreempt: true, circular: true };

  function renderCoffman() {
    const brokenCount = Object.values(coffmanActive).filter((v) => !v).length;
    const tag = document.getElementById("coffmanTag");
    tag.textContent = brokenCount === 0
      ? "ALL 4 ACTIVE — Deadlock Possible"
      : `${brokenCount} CONDITION${brokenCount > 1 ? "S" : ""} BROKEN — Deadlock Prevented!`;
    tag.className = `tag ${brokenCount === 0 ? "err" : "ok"}`;

    const grid = document.getElementById("coffmanGrid");
    grid.innerHTML = COFFMAN_CONDITIONS.map((c) => {
      const on = coffmanActive[c.id];
      return `<div class="coffman-card${on ? "" : " broken"}" data-cid="${c.id}" title="Click to toggle condition">
        <div class="coffman-card-head">
          <span>${esc(c.title)}</span>
          <span class="tag ${on ? "err" : "ok"}">${on ? "ACTIVE" : "BROKEN"}</span>
        </div>
        <p>${esc(c.desc)}</p>
        <div class="coffman-fix">${esc(on ? "Click to break → " + c.fix : "✓ " + c.fix + " Tradeoff: " + c.tradeoff)}</div>
      </div>`;
    }).join("");
    grid.querySelectorAll(".coffman-card").forEach((card) => {
      card.addEventListener("click", () => {
        coffmanActive[card.dataset.cid] = !coffmanActive[card.dataset.cid];
        renderCoffman();
      });
    });
  }

  // ===========================================================================
  // 5. SYNCHRONIZATION (PRODUCER-CONSUMER & DINING PHILOSOPHERS)
  // ===========================================================================
  function syncLogMsg(m) {
    const box = document.getElementById("syncLog");
    box.innerHTML = `<div>${esc(m)}</div>` + box.innerHTML;
  }

  function renderSync() {
    const full = state.buffer.length;
    const empty = state.bufMax - full;
    document.getElementById("semState").textContent = `mutex=1 empty=${empty} full=${full}`;
    let slots = "";
    for (let i = 0; i < state.bufMax; i++) {
      const val = state.buffer[i];
      slots += `<div class="buf-slot${val ? " filled" : ""}">${val ? esc(val) : "EMPTY"}</div>`;
    }
    document.getElementById("bufferSlots").innerHTML = slots;

    // Render Dining Philosophers SVG
    const svg = document.getElementById("philSvg");
    const cx = 160, cy = 130, r = 86;
    let s = `<circle cx="${cx}" cy="${cy}" r="52" fill="#141b27" stroke="#2d3d57" stroke-width="2" />`;
    s += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11">${state.philSafeMode ? "SAFE" : "RISKY"}</text>`;
    for (let i = 0; i < 5; i++) {
      const ang = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + r * Math.cos(ang);
      const y = cy + r * Math.sin(ang);
      const st = state.philStates[i];
      const col = st === "EAT" ? "#34d399" : st === "WAIT" ? "#fbbf24" : "#38bdf8";
      s += `<circle cx="${x}" cy="${y}" r="24" fill="#0b0f17" stroke="${col}" stroke-width="2.5" />`;
      s += `<text x="${x}" y="${y - 2}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">P${i}</text>`;
      s += `<text x="${x}" y="${y + 11}" text-anchor="middle" fill="${col}" font-family="monospace" font-size="9">${st}</text>`;
    }
    svg.innerHTML = s;
  }

  function stepPhilosophers() {
    state.philStep++;
    if (state.philSafeMode) {
      // Ordered pickup prevents circular wait — at most 2 non-adjacent eat
      const a = state.philStep % 5;
      const b = (a + 2) % 5;
      state.philStates = state.philStates.map((_, i) => (i === a || i === b ? "EAT" : "THINK"));
    } else {
      // Everyone grabs left fork -> deadlock WAIT!
      state.philStates = ["WAIT", "WAIT", "WAIT", "WAIT", "WAIT"];
    }
    renderSync();
  }

  document.getElementById("btnProduce").addEventListener("click", () => {
    if (state.buffer.length >= state.bufMax) { syncLogMsg("wait(empty): Buffer FULL — Producer blocked!"); return; }
    const item = `Item#${state.nextItem++}`;
    state.buffer.push(item);
    syncLogMsg(`Producer: wait(empty) -> lock(mutex) -> pushed ${item} -> unlock -> signal(full)`);
    renderSync();
  });
  document.getElementById("btnConsume").addEventListener("click", () => {
    if (!state.buffer.length) { syncLogMsg("wait(full): Buffer EMPTY — Consumer blocked!"); return; }
    const item = state.buffer.shift();
    syncLogMsg(`Consumer: wait(full) -> lock(mutex) -> popped ${item} -> unlock -> signal(empty)`);
    renderSync();
  });
  document.getElementById("btnPhilStep").addEventListener("click", stepPhilosophers);
  document.getElementById("btnTogglePhilMode").addEventListener("click", (e) => {
    state.philSafeMode = !state.philSafeMode;
    e.currentTarget.textContent = `Mode: ${state.philSafeMode ? "Safe (Ordered)" : "Unsafe (Deadlock)"}`;
    stepPhilosophers();
  });

  // Readers-Writers Interactive Lab
  let rwReaders = 0, rwWriter = false;
  function updateRW(msg) {
    document.getElementById("rwStateTag").textContent = `Readers: ${rwReaders} | Writer: ${rwWriter ? "ACTIVE" : "Idle"}`;
    const log = document.getElementById("rwLog");
    log.innerHTML = `<div>${esc(msg)}</div>` + log.innerHTML;
  }
  document.getElementById("btnRwAddReader").addEventListener("click", () => {
    if (rwWriter) { toast("Reader BLOCKED: Writer holds exclusive lock!", "err"); updateRW("Reader blocked (writer active)."); return; }
    rwReaders++;
    updateRW(`Reader entered (shared read lock). Active readers: ${rwReaders}.`);
  });
  document.getElementById("btnRwRelReader").addEventListener("click", () => {
    if (rwReaders > 0) { rwReaders--; updateRW(`Reader exited. Active readers: ${rwReaders}.`); }
  });
  document.getElementById("btnRwStartWriter").addEventListener("click", () => {
    if (rwWriter || rwReaders > 0) { toast("Writer BLOCKED: Must wait for all readers/writer to exit!", "err"); updateRW("Writer blocked (resource busy)."); return; }
    rwWriter = true;
    updateRW("Writer acquired EXCLUSIVE lock (no readers allowed).");
  });
  document.getElementById("btnRwRelWriter").addEventListener("click", () => {
    if (rwWriter) { rwWriter = false; updateRW("Writer released exclusive lock."); }
  });

  // ---- Spinlock vs Blocking Mutex Cost Comparator ----
  function renderLockCompare() {
    const cores = document.getElementById("lockCores").value;
    const csUs = Math.max(1, parseInt(document.getElementById("lockCsUs").value, 10) || 4);
    const ctxUs = Math.max(1, parseInt(document.getElementById("lockCtxUs").value, 10) || 10);
    const spinCost = cores === "single" ? Infinity : csUs;
    const mutexCost = ctxUs * 2; // sleep + wakeup context switches
    const useSpin = cores === "multi" && spinCost < mutexCost;

    const tag = document.getElementById("lockRecTag");
    tag.textContent = cores === "single" ? "Use Mutex (Single-Core!)" : (useSpin ? "Use Spinlock" : "Use Blocking Mutex");
    tag.className = `tag ${cores === "single" ? "err" : (useSpin ? "ok" : "info")}`;

    document.getElementById("lockCompareOut").innerHTML = cores === "single"
      ? `<strong style="color:#fb7185">NEVER spin on a single-core CPU!</strong><br>
         The spinning thread hogs the only core, preventing the lock holder from ever running to release it.<br>
         Blocking Mutex cost (sleep + wakeup): <strong>~${mutexCost} &mu;s</strong> &rarr; <strong style="color:#34d399">Use Blocking Mutex (futex)</strong>.`
      : `Spinlock busy-wait cost: <strong style="color:${useSpin ? "#34d399" : "#fbbf24"}">~${spinCost} &mu;s</strong> (burns 1 core, zero context switch)<br>
         Blocking Mutex cost (2&times; context switch): <strong style="color:${!useSpin ? "#34d399" : "#fbbf24"}">~${mutexCost} &mu;s</strong> (frees core for other threads)<br>
         Verdict: <strong style="color:#34d399">${useSpin ? "Spinlock wins" : "Blocking Mutex wins"}</strong> (hybrid <em>adaptive mutexes</em> spin briefly, then sleep via <code>futex</code>).`;
  }
  ["lockCores", "lockCsUs", "lockCtxUs"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderLockCompare);
    document.getElementById(id).addEventListener("change", renderLockCompare);
  });

  // ---- IPC Mechanisms Comparison Table ----
  const IPC_MECHANISMS = [
    { name: "Anonymous Pipe", speed: "Fast", scope: "Parent/Child", dir: "Half-duplex", copies: "2 (K-buf)", sync: "Built-in" },
    { name: "Named FIFO", speed: "Fast", scope: "Same Host", dir: "Half-duplex", copies: "2 (K-buf)", sync: "Built-in" },
    { name: "Shared Memory", speed: "Fastest", scope: "Same Host", dir: "Bidirectional", copies: "0 (Zero-copy)", sync: "Manual (Mutex)" },
    { name: "Message Queue", speed: "Medium", scope: "Same Host", dir: "Queued Msgs", copies: "2 (K-buf)", sync: "Built-in" },
    { name: "Unix Domain Socket", speed: "Fast", scope: "Same Host", dir: "Full-duplex", copies: "2 (K-buf)", sync: "Built-in" },
    { name: "POSIX Signals", speed: "Async", scope: "Same Host", dir: "1-way notify", copies: "0 (bitmask)", sync: "Async-safe" }
  ];
  function renderIpcTable() {
    document.getElementById("ipcTableBody").innerHTML = IPC_MECHANISMS.map((m) => `
      <tr>
        <td style="color:#fde68a;font-weight:700">${esc(m.name)}</td>
        <td><strong style="color:${m.speed === "Fastest" ? "#34d399" : "#38bdf8"}">${esc(m.speed)}</strong></td>
        <td>${esc(m.scope)}</td>
        <td>${esc(m.dir)}</td>
        <td>${esc(m.copies)}</td>
        <td>${esc(m.sync)}</td>
      </tr>
    `).join("");
  }

  // ===========================================================================
  // 6. DISK SCHEDULING
  // ===========================================================================
  function renderDisk() {
    const algo = document.getElementById("diskAlgo").value;
    const head = Math.max(0, Math.min(199, parseInt(document.getElementById("diskHead").value, 10) || 53));
    const queue = document.getElementById("diskQueueInput").value
      .split(/[\s,]+/).filter(Boolean).map((n) => Math.max(0, Math.min(199, parseInt(n, 10)))).filter((n) => !Number.isNaN(n));
    const res = runDiskSchedule(queue, head, algo, 199);

    document.getElementById("diskStats").textContent = `Total Seek: ${res.totalSeek} cylinders`;
    document.getElementById("diskOrder").textContent = `Order: ${res.order.join(" → ")}`;

    const svg = document.getElementById("diskSvg");
    const w = 720, h = 230, ox = 20, oy = 22;
    const xPos = (cyl) => ox + (cyl / 199) * w;
    const yPos = (i) => oy + (i / Math.max(1, res.order.length - 1)) * (h - 10);

    let pts = res.order.map((c, i) => `${xPos(c)},${yPos(i)}`).join(" ");
    let s = `<line x1="${ox}" y1="${oy}" x2="${ox + w}" y2="${oy}" stroke="#334155" stroke-width="1"/>`;
    [0, 50, 100, 150, 199].forEach((tk) => {
      s += `<text x="${xPos(tk)}" y="14" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">${tk}</text>`;
    });
    s += `<polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2.5" />`;
    res.order.forEach((c, i) => {
      const cx = xPos(c), cy = yPos(i);
      s += `<circle cx="${cx}" cy="${cy}" r="5" fill="${i === 0 ? "#fbbf24" : "#34d399"}" />`;
      s += `<text x="${cx + 8}" y="${cy + 4}" fill="#f1f5f9" font-family="monospace" font-size="10">${c}</text>`;
    });
    svg.innerHTML = s;
  }
  document.getElementById("btnRunDisk").addEventListener("click", renderDisk);
  document.getElementById("diskAlgo").addEventListener("change", renderDisk);

  // RAID Calculator (0 / 1 / 5 / 6 / 10)
  function calcRaid() {
    const lvl = document.getElementById("raidLevel").value;
    let n = Math.max(2, parseInt(document.getElementById("raidDisks").value, 10) || 4);
    const sz = Math.max(1, parseInt(document.getElementById("raidSize").value, 10) || 4);
    let usable = 0, tol = "", note = "";
    if (lvl === "0") { usable = n * sz; tol = "0 disks (no redundancy!)"; note = "Max speed & capacity, striping only."; }
    else if (lvl === "1") { usable = Math.floor(n / 2) * sz; tol = "1 disk per mirror pair"; note = "High read speed & simple mirroring."; }
    else if (lvl === "5") { n = Math.max(3, n); usable = (n - 1) * sz; tol = "1 disk failure"; note = "Single distributed parity (XOR) across drives."; }
    else if (lvl === "6") { n = Math.max(4, n); usable = (n - 2) * sz; tol = "2 simultaneous disk failures!"; note = "Dual distributed parity (P+Q) — safer rebuilds on large arrays."; }
    else { n = n % 2 === 0 ? Math.max(4, n) : Math.max(4, n + 1); usable = (n / 2) * sz; tol = "1 disk per mirror pair"; note = "Fast + fault-tolerant (enterprise database favorite)."; }
    const eff = ((usable / (n * sz)) * 100).toFixed(0);
    document.getElementById("raidOut").innerHTML = `
      <strong>RAID ${lvl}</strong> with ${n} &times; ${sz} TB = Raw <strong>${n * sz} TB</strong><br>
      Usable Capacity: <strong style="color:#34d399">${usable} TB</strong> (${eff}% efficiency)<br>
      Fault Tolerance: <strong style="color:#38bdf8">${tol}</strong> &mdash; ${note}
    `;
  }
  document.getElementById("btnCalcRaid").addEventListener("click", calcRaid);
  document.getElementById("raidLevel").addEventListener("change", calcRaid);
  document.getElementById("raidDisks").addEventListener("input", calcRaid);
  document.getElementById("raidSize").addEventListener("input", calcRaid);
  calcRaid();

  // ---- NVMe vs SATA SSD vs HDD Comparison ----
  const STORAGE_TECH = [
    { name: "NVMe SSD (PCIe Gen4/5)", iops: "1,000,000+", pct: 100, latency: "20–80 µs", bw: "7,000–14,000 MB/s", qd: "64K queues × 64K depth", color: "best" },
    { name: "SATA SSD (AHCI)", iops: "90,000", pct: 32, latency: "100–250 µs", bw: "550 MB/s", qd: "1 queue × 32 depth", color: "" },
    { name: "HDD (7200 RPM Spinning)", iops: "100–150", pct: 5, latency: "8,000–12,000 µs", bw: "160 MB/s", qd: "1 head (mechanical seek!)", color: "" }
  ];
  function renderStorageTech() {
    document.getElementById("storageTechBody").innerHTML = STORAGE_TECH.map((st) => `
      <div class="storage-row">
        <div class="storage-head"><span>${esc(st.name)}</span><span style="color:#34d399">${esc(st.iops)} IOPS</span></div>
        <div class="cmp-track"><div class="cmp-fill${st.color ? " " + st.color : ""}" style="width:${st.pct}%"></div></div>
        <div class="storage-meta">Latency: ${esc(st.latency)} &middot; Throughput: ${esc(st.bw)} &middot; Queue: ${esc(st.qd)}</div>
      </div>
    `).join("");
  }

  // ---- io_uring vs epoll vs Blocking read Overview ----
  const IO_MODELS = {
    uring: {
      nodes: [
        { label: "App writes SQE", cls: "fast" },
        { label: "Shared Ring (SQ)", cls: "fast" },
        { label: "Kernel Async Worker / NVMe", cls: "" },
        { label: "Shared Ring (CQ)", cls: "fast" },
        { label: "App reads CQE", cls: "fast" }
      ],
      summary: "<strong>Syscalls:</strong> Often <strong>0–1 per batch</strong> (optional SQPOLL kernel thread). Supports files, sockets, fsync, and zero-copy registered buffers. Built for millions of IOPS."
    },
    epoll: {
      nodes: [
        { label: "epoll_wait()", cls: "" },
        { label: "Ready FD list", cls: "" },
        { label: "read()/write() syscall", cls: "slow" },
        { label: "Kernel → User copy", cls: "slow" }
      ],
      summary: "<strong>Syscalls:</strong> <code>1 + N</code> per batch of N ready FDs. Great for network sockets (nginx, Node.js), but <strong>cannot truly async regular disk files</strong>."
    },
    sync: {
      nodes: [
        { label: "App calls read()", cls: "slow" },
        { label: "Thread BLOCKS", cls: "slow" },
        { label: "Disk IRQ wakes thread", cls: "" },
        { label: "Return to User Space", cls: "" }
      ],
      summary: "<strong>Syscalls:</strong> 1 blocking call per I/O. Simplest programming model, but requires a thread per concurrent operation (high context-switch &amp; stack RAM cost)."
    }
  };
  function renderIoOverview(key = "uring") {
    const m = IO_MODELS[key] || IO_MODELS.uring;
    document.querySelectorAll(".io-mode-btn").forEach((b) => {
      const on = b.dataset.io === key;
      b.classList.toggle("active", on);
      b.classList.toggle("btn-accent", on);
      b.classList.toggle("btn-ghost", !on);
    });
    const pipe = m.nodes.map((n, i) => `<span class="io-node ${n.cls}">${esc(n.label)}</span>${i < m.nodes.length - 1 ? '<span class="st-arrow">&rarr;</span>' : ""}`).join("");
    document.getElementById("ioOverviewBody").innerHTML = `<div class="io-pipeline">${pipe}</div><div class="mmu-box" style="margin-top:0">${m.summary}</div>`;
  }
  document.querySelectorAll(".io-mode-btn").forEach((b) => b.addEventListener("click", () => renderIoOverview(b.dataset.io)));

  // Containers vs VMs Visualizer
  function updateContainerBox() {
    const ns = [...document.querySelectorAll(".ns-chk:checked")].map((c) => c.value);
    const cpuLim = Math.max(10, Math.min(100, parseInt(document.getElementById("cgroupCpu").value, 10) || 50));
    document.getElementById("containerSummary").innerHTML = `
      <strong>Container (Shared Host Kernel)</strong>: Isolated Namespaces: <strong style="color:#38bdf8">${ns.length ? ns.join(", ") : "None (host view!)"}</strong><br>
      <strong>cgroup Quota</strong>: CPU capped at <strong style="color:#34d399">${cpuLim}%</strong> &middot; Boot time: <strong>~50 ms</strong> (vs ~15 s for a full Guest VM)
    `;
  }
  document.querySelectorAll(".ns-chk").forEach((c) => c.addEventListener("change", updateContainerBox));
  document.getElementById("cgroupCpu").addEventListener("input", updateContainerBox);
  updateContainerBox();
  document.getElementById("btnCloseDiskCompare").addEventListener("click", () => {
    document.getElementById("diskCompareCard").classList.add("hidden");
  });
  document.getElementById("btnCompareDisk").addEventListener("click", () => {
    const head = Math.max(0, Math.min(199, parseInt(document.getElementById("diskHead").value, 10) || 53));
    const queue = document.getElementById("diskQueueInput").value
      .split(/[\s,]+/).filter(Boolean).map((n) => Math.max(0, Math.min(199, parseInt(n, 10)))).filter((n) => !Number.isNaN(n));
    const algos = ["FCFS", "SSTF", "SCAN", "CSCAN", "LOOK", "CLOOK"];
    const results = algos.map((a) => ({ algo: a, ...runDiskSchedule(queue, head, a, 199) }))
      .sort((a, b) => a.totalSeek - b.totalSeek);
    const maxS = Math.max(1, ...results.map((r) => r.totalSeek));
    document.getElementById("diskCompareBody").innerHTML = results.map((r, i) => `
      <div class="cmp-row">
        <span class="cmp-label">${r.algo}</span>
        <div class="cmp-track"><div class="cmp-fill${i === 0 ? " best" : ""}" style="width:${(r.totalSeek / maxS) * 100}%"></div></div>
        <span class="cmp-val">${r.totalSeek} cyl</span>
      </div>
    `).join("");
    document.getElementById("diskCompareCard").classList.remove("hidden");
    toast(`Lowest seek: ${results[0].algo} (${results[0].totalSeek} cyl)`, "ok");
  });

  // ===========================================================================
  // 7. KERNEL BOOT & EVOLUTION TIMELINE
  // ===========================================================================
  function renderKernel() {
    document.getElementById("bootSteps").innerHTML = BOOT_STEPS.map((b, i) => `
      <div class="boot-card" id="bootCard${i}">
        <strong>${esc(b.stage)}</strong>
        <span>${esc(b.desc)}</span>
      </div>
    `).join("");

    document.getElementById("timelineGrid").innerHTML = OS_TIMELINE.map((t) => `
      <div class="tl-card">
        <div class="tl-era">${esc(t.era)}</div>
        <div class="tl-title">${esc(t.title)}</div>
        <div class="tl-desc">${esc(t.desc)}</div>
      </div>
    `).join("");
  }

  function replayBoot() {
    renderKernel();
    const tag = document.getElementById("bootStatusTag");
    tag.textContent = "Booting...";
    BOOT_STEPS.forEach((_, i) => {
      setTimeout(() => {
        const el = document.getElementById(`bootCard${i}`);
        if (el) el.classList.add("active");
        if (i === BOOT_STEPS.length - 1) {
          tag.textContent = "PID 1 Ready (User Space)";
          tag.className = "tag ok";
        }
      }, i * 380);
    });
  }
  document.getElementById("btnAnimateBoot").addEventListener("click", replayBoot);

  // Process State Machine transitions
  document.querySelectorAll("[data-ptrans]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.ptrans;
      document.getElementById("procStateTag").textContent = `State: ${next}`;
      document.querySelectorAll(".st-pill").forEach((p) => p.classList.toggle("active", p.dataset.st === next));
      toast(`Process transitioned to ${next}`, "info");
    });
  });

  // Ring 3 -> Ring 0 Syscall Tracer
  const SYSCALL_TRACES = {
    open: ["1. [Ring 3] User calls libc open('/etc/hostname', O_RDONLY)", "2. [Trap] CPU executes SYSCALL -> switches Ring 3 -> Ring 0", "3. [Kernel] VFS resolves path -> finds inode #10", "4. [Kernel] Allocates fd=3 in process open-file table", "5. [SYSRET] Returns fd=3 to User Space"],
    fork: ["1. [Ring 3] User calls fork()", "2. [Trap] SYSCALL -> Ring 0 sys_clone()", "3. [Kernel] Duplicates PCB & assigns new PID", "4. [MMU] Marks parent/child pages Copy-on-Write (read-only)", "5. [SYSRET] Returns child PID to parent, 0 to child"],
    read: ["1. [Ring 3] User calls read(fd=3, buf, 64)", "2. [Trap] SYSCALL -> Ring 0 sys_read()", "3. [Kernel] Looks up fd=3 -> checks read permission", "4. [VFS/Cache] Copies bytes from page cache to user buf", "5. [SYSRET] Returns byte count (e.g., 10) to User Space"],
    mmap: ["1. [Ring 3] User calls mmap(NULL, 4096, RW)", "2. [Trap] SYSCALL -> Ring 0 sys_mmap()", "3. [Kernel] Creates Virtual Memory Area (VMA) entry", "4. [MMU] Demand-paged: physical frame allocated on first fault", "5. [SYSRET] Returns virtual pointer 0x7F000000"]
  };
  document.getElementById("btnTraceSyscall").addEventListener("click", () => {
    const key = document.getElementById("syscallSelect").value;
    const steps = SYSCALL_TRACES[key] || [];
    document.getElementById("syscallTraceBox").innerHTML = steps.map((s) => `<div>${esc(s)}</div>`).join("");
    toast(`Traced ${key}() syscall (Ring 3 -> Ring 0 -> Ring 3)`, "ok");
  });

  // Interactive Kernel Architecture Explorer
  const ARCH_DATA = {
    monolithic: {
      name: "Monolithic Kernel",
      examples: "Linux, FreeBSD, OpenBSD, classic UNIX",
      ring3: ["User Apps", "Shell / libc", "Daemons"],
      ring0: ["Scheduler", "Memory Mgr", "VFS & ext4", "Network Stack", "Device Drivers", "IPC"],
      speed: 95, isolation: 45,
      note: "Fastest direct in-kernel calls with loadable modules (LKMs), but a buggy driver can crash the whole OS."
    },
    microkernel: {
      name: "Microkernel",
      examples: "seL4, QNX, MINIX 3, Zircon (Fuchsia)",
      ring3: ["User Apps", "Device Drivers", "File System Server", "Network Server"],
      ring0: ["IPC", "Minimal Scheduler", "Basic Address Spaces"],
      speed: 70, isolation: 96,
      note: "Tiny trusted computing base in Ring 0. Crashed drivers restart safely in Ring 3 without bringing down the system."
    },
    hybrid: {
      name: "Hybrid Kernel",
      examples: "Windows NT, macOS / iOS (XNU)",
      ring3: ["User Apps", "Win32 / Cocoa Subsystems", "User Services"],
      ring0: ["Microkernel Core", "Executive", "VFS / NTFS / APFS", "Graphics / Core Drivers"],
      speed: 88, isolation: 70,
      note: "Balances microkernel modularity with monolithic performance by keeping hot-path subsystems in Ring 0."
    },
    unikernel: {
      name: "Unikernel",
      examples: "MirageOS, OSv, Unikraft",
      ring3: ["(No separate Ring 3 boundary!)"],
      ring0: ["Single App", "libc", "Minimal Net Stack", "VirtIO Driver"],
      speed: 99, isolation: 85,
      note: "Compiles one app + only the kernel libraries it needs into a tiny single-address-space VM image. Boots in ~5 ms."
    },
    exokernel: {
      name: "Exokernel",
      examples: "MIT Exokernel (Xok / Aegis), Nemesis",
      ring3: ["User App", "Library OS (libOS)", "Custom Scheduler / FS"],
      ring0: ["Multiplexed Raw Hardware Protection Only"],
      speed: 94, isolation: 88,
      note: "Separates protection (Ring 0) from abstraction (Ring 3 libOS), giving apps direct customized hardware control."
    }
  };

  function renderArchExplorer(key = "monolithic") {
    const a = ARCH_DATA[key] || ARCH_DATA.monolithic;
    document.querySelectorAll(".arch-btn").forEach((b) => {
      const on = b.dataset.arch === key;
      b.classList.toggle("active", on);
      b.classList.toggle("btn-accent", on);
      b.classList.toggle("btn-ghost", !on);
    });
    document.getElementById("archExplorerBody").innerHTML = `
      <div class="arch-rings">
        <div class="ring-box ring3">
          <div class="ring-title">RING 3 &mdash; USER SPACE (Sandboxed)</div>
          <div class="ring-chips">${a.ring3.map((c) => `<span class="ring-chip">${esc(c)}</span>`).join("")}</div>
        </div>
        <div class="ring-box ring0">
          <div class="ring-title">RING 0 &mdash; KERNEL SPACE (Privileged)</div>
          <div class="ring-chips">${a.ring0.map((c) => `<span class="ring-chip">${esc(c)}</span>`).join("")}</div>
        </div>
      </div>
      <div class="cmp-row"><span class="cmp-label">Performance</span><div class="cmp-track"><div class="cmp-fill best" style="width:${a.speed}%"></div></div><span class="cmp-val">${a.speed}%</span></div>
      <div class="cmp-row"><span class="cmp-label">Fault Isolation</span><div class="cmp-track"><div class="cmp-fill" style="width:${a.isolation}%"></div></div><span class="cmp-val">${a.isolation}%</span></div>
      <div class="helper-line"><strong>${esc(a.name)}</strong> (${esc(a.examples)}): ${esc(a.note)}</div>
    `;
  }
  document.querySelectorAll(".arch-btn").forEach((b) => b.addEventListener("click", () => renderArchExplorer(b.dataset.arch)));
  renderArchExplorer("monolithic");

  // IDT / Hardware IRQ & Bottom-Half Processing Simulator
  const BH_STAGES = [
    { id: "hard", title: "1. Hard IRQ (Top Half)", desc: "Runs immediately in interrupt context (IRQs masked). Cannot sleep. Does minimal ack & schedules deferred work." },
    { id: "soft", title: "2. SoftIRQ / Tasklet", desc: "High-priority atomic bottom half (NET_RX, TIMER, BLOCK). Cannot sleep, runs before returning to user space." },
    { id: "wq", title: "3. Workqueue (kworker)", desc: "Runs inside a real kernel thread (process context). CAN sleep, allocate memory, or perform blocking I/O." }
  ];
  function renderBhPipeline(litSet = new Set()) {
    document.getElementById("bhPipeline").innerHTML = BH_STAGES.map((st) => `
      <div class="bh-stage${litSet.has(st.id) ? " lit" : ""}">
        <strong>${esc(st.title)}</strong>
        <span>${esc(st.desc)}</span>
      </div>
    `).join("");
  }

  const IRQ_TRACES = {
    timer: {
      lit: ["hard", "soft"],
      steps: ["[Hard IRQ / Vec 32] APIC timer fires (~1 ms) -> saves RIP/CS/RFLAGS -> Ring 0", "[Top Half] Increments jiffies/uptime & updates tick counter (IRQs masked)", "[SoftIRQ: TIMER_SOFTIRQ] Updates process vruntime & sets TIF_NEED_RESCHED if slice expired", "[Scheduler] Picks lowest-vruntime runnable task -> context switch if needed", "[IRET] Restores registers & resumes Ring 3"]
    },
    kbd: {
      lit: ["hard", "soft", "wq"],
      steps: ["[Hard IRQ / Vec 33] Keyboard asserts IRQ1 -> IDT[33]", "[Top Half] Reads raw scancode from port 0x60 & queues work", "[SoftIRQ / Tasklet] Translates scancode -> ASCII char", "[Workqueue] Pushes byte into tty line discipline & wakes blocked read(stdin)", "[IRET] Returns to Ring 3 shell"]
    },
    disk: {
      lit: ["hard", "soft", "wq"],
      steps: ["[Hard IRQ / Vec 46] NVMe/Disk finishes DMA transfer directly into RAM", "[Top Half] Acknowledges MSI-X IRQ & marks completion queue entry", "[SoftIRQ: BLOCK_SOFTIRQ] Completes block I/O request & updates page cache", "[Workqueue] Runs filesystem journal/writeback callbacks (can sleep)", "[Wake] Unblocks waiting user processes -> IRET"]
    },
    pf: {
      lit: ["hard"],
      steps: ["[#PF / Vec 14] MMU fails translation (unmapped / Copy-on-Write page)", "[CPU] Saves faulting VA in CR2 -> synchronous trap to IDT[14]", "[Kernel MM] Validates VMA: allocates physical frame (or copies CoW page)", "[Page Table] Updates PTE & flushes stale TLB entry (invlpg)", "[IRET] Re-executes the exact faulting instruction seamlessly!"]
    },
    div0: {
      lit: ["hard"],
      steps: ["[#DE / Vec 0] CPU ALU catches integer division by zero", "[CPU] Synchronous exception traps immediately to IDT[0]", "[Kernel] Detects Ring 3 user-mode fault", "[Signal] Sends SIGFPE to offending process (core dump / terminate)", "[Scheduler] Dispatches next READY process"]
    }
  };
  document.querySelectorAll(".irq-btn").forEach((b) => {
    b.addEventListener("click", () => {
      const info = IRQ_TRACES[b.dataset.irq] || { lit: [], steps: [] };
      renderBhPipeline(new Set(info.lit));
      document.getElementById("irqTraceBox").innerHTML = info.steps.map((s) => `<div>${esc(s)}</div>`).join("");
      toast(`Dispatched ${b.textContent} via IDT`, "info");
    });
  });

  // ---- POSIX Signals Explorer ----
  const POSIX_SIGNALS = [
    { name: "SIGHUP", num: 1, catchable: true, action: "Terminate", use: "Terminal hangup / SSH disconnect. Daemons (nginx, sshd) often trap it to reload config without restart." },
    { name: "SIGINT", num: 2, catchable: true, action: "Terminate", use: "Keyboard interrupt (Ctrl+C). Apps catch it for graceful shutdown (flush buffers, close DB)." },
    { name: "SIGQUIT", num: 3, catchable: true, action: "Core Dump", use: "Keyboard quit (Ctrl+\\). Terminates and writes a core dump for post-mortem debugging." },
    { name: "SIGKILL", num: 9, catchable: false, action: "Force Kill", use: "Immediate termination by the kernel. CANNOT be caught, blocked, or ignored by any process." },
    { name: "SIGSEGV", num: 11, catchable: true, action: "Core Dump", use: "Invalid memory access (null pointer, writing read-only page, stack overflow) triggered by MMU #PF." },
    { name: "SIGPIPE", num: 13, catchable: true, action: "Terminate", use: "Writing to a pipe or socket whose reading end is closed (e.g., head closes early in cmd | head)." },
    { name: "SIGTERM", num: 15, catchable: true, action: "Terminate", use: "Polite termination request (default of kill <pid>). Allows clean resource release before exit." },
    { name: "SIGCHLD", num: 17, catchable: true, action: "Ignore", use: "Sent to parent when a child stops or exits. Parent calls waitpid() to reap the zombie PCB." },
    { name: "SIGCONT", num: 18, catchable: true, action: "Continue", use: "Resumes a stopped process (fg / bg job control in shells)." },
    { name: "SIGSTOP", num: 19, catchable: false, action: "Stop (Pause)", use: "Freezes process execution immediately. CANNOT be caught, blocked, or ignored." }
  ];
  let activeSig = "SIGKILL";
  function renderSignals() {
    const flt = document.getElementById("sigFilter").value;
    const list = POSIX_SIGNALS.filter((s) => flt === "all" || (flt === "uncatchable" ? !s.catchable : s.catchable));
    if (!list.some((s) => s.name === activeSig) && list.length) activeSig = list[0].name;
    const grid = document.getElementById("signalsGrid");
    grid.innerHTML = list.map((s) => `<button class="sig-pill${!s.catchable ? " uncatchable" : ""}${s.name === activeSig ? " active" : ""}" data-sig="${s.name}">${s.name} (${s.num})</button>`).join("");
    grid.querySelectorAll(".sig-pill").forEach((btn) => {
      btn.addEventListener("click", () => { activeSig = btn.dataset.sig; renderSignals(); });
    });
    const cur = list.find((s) => s.name === activeSig);
    if (cur) {
      document.getElementById("signalDetailBox").innerHTML = `
        <strong style="color:${cur.catchable ? "#38bdf8" : "#fb7185"}">${cur.name}</strong> (Signal #${cur.num}) &middot;
        Catchable: <strong style="color:${cur.catchable ? "#34d399" : "#fb7185"}">${cur.catchable ? "YES (sigaction)" : "NO (Kernel Enforced!)"}</strong> &middot;
        Default Action: <strong>${esc(cur.action)}</strong><br>
        ${esc(cur.use)}
      `;
    }
  }
  document.getElementById("sigFilter").addEventListener("change", renderSignals);

  // ---- Linux Capabilities & Security Sandbox ----
  const SANDBOX_LAYERS = [
    { id: "seccomp", name: "seccomp-bpf", layer: "Syscall Filter (Ring 0)", scope: "Blocks dangerous syscalls using a BPF allowlist (e.g., Chrome tabs & Docker disallow mount, ptrace, kexec)." },
    { id: "mac", name: "AppArmor / SELinux", layer: "Mandatory Access Control (LSM)", scope: "Enforces strict path/socket/capability policies even if a service runs as root." },
    { id: "caps", name: "Linux Capabilities", layer: "Fine-Grained Root", scope: "Splits almighty root into ~40 discrete privileges (e.g., CAP_NET_BIND_SERVICE for port 80 without full root!)." },
    { id: "ns", name: "Namespaces", layer: "View Isolation", scope: "PID, NET, MNT, USER, IPC, UTS, CGROUP namespaces give each container a private virtual OS view." },
    { id: "ebpf", name: "eBPF / KRSI", layer: "In-Kernel Programmable Security", scope: "Verifier-safe bytecode attaches to LSM hooks & tracepoints for real-time runtime defense & observability." },
    { id: "landlock", name: "Landlock", layer: "Unprivileged Sandboxing", scope: "Lets normal apps restrict their own future filesystem/network access irreversibly without root privileges." }
  ];
  let activeSandbox = "seccomp";
  function renderSandbox() {
    const grid = document.getElementById("sandboxGrid");
    grid.innerHTML = SANDBOX_LAYERS.map((it) => `<button class="sandbox-pill${it.id === activeSandbox ? " active" : ""}" data-sb="${it.id}">${esc(it.name)}</button>`).join("");
    grid.querySelectorAll(".sandbox-pill").forEach((b) => {
      b.addEventListener("click", () => { activeSandbox = b.dataset.sb; renderSandbox(); });
    });
    const cur = SANDBOX_LAYERS.find((x) => x.id === activeSandbox) || SANDBOX_LAYERS[0];
    document.getElementById("sandboxDetailBox").innerHTML = `
      <strong style="color:#34d399">${esc(cur.name)}</strong> &middot; <span style="color:#38bdf8">${esc(cur.layer)}</span><br>
      ${esc(cur.scope)}
    `;
  }

  // Export Lab Report (JSON)
  document.getElementById("btnExportReport").addEventListener("click", () => {
    const cs = Math.max(0, parseInt(document.getElementById("schedCS").value, 10) || 0);
    const refs = document.getElementById("pageRefInput").value.split(/[\s,]+/).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
    const report = {
      generatedAt: new Date().toISOString(),
      tutorialLessons: (OS_TUTORIAL || []).length,
      completedLessons: state.completedLessons.size,
      scheduler: runScheduler(state.processes, document.getElementById("schedAlgo").value, parseInt(document.getElementById("schedQuantum").value, 10) || 2, cs),
      paging: runPaging(refs, Math.max(2, parseInt(document.getElementById("pageFrames").value, 10) || 3), document.getElementById("pageAlgo").value),
      banker: checkBankerSafety(state.banker.alloc, state.banker.max, state.banker.avail),
      disk: runDiskSchedule(
        document.getElementById("diskQueueInput").value.split(/[\s,]+/).filter(Boolean).map(Number),
        parseInt(document.getElementById("diskHead").value, 10) || 53,
        document.getElementById("diskAlgo").value
      )
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "os-studio-report.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Exported os-studio-report.json!", "ok");
  });

  // ===========================================================================
  // TUTORIAL MODAL (DYNAMIC LESSON COUNT + INTERACTIVE GRADED QUIZZES)
  // ===========================================================================
  function renderTutorial(idx = state.tutIndex) {
    const list = OS_TUTORIAL || [];
    state.tutIndex = Math.max(0, Math.min(list.length - 1, idx));
    const l = list[state.tutIndex];

    document.getElementById("tutSidebar").innerHTML = list.map((it, i) => `
      <button class="tut-nav-item${i === state.tutIndex ? " active" : ""}" data-idx="${i}">
        <span class="tut-nav-title">${esc(it.title)}${state.completedLessons.has(it.id) ? '<span class="tut-done-dot">&#10003;</span>' : ""}</span>
        <span class="tut-nav-badge">${esc(it.badge)}</span>
      </button>
    `).join("");

    const pct = list.length ? Math.round((state.completedLessons.size / list.length) * 100) : 0;
    document.getElementById("tutProgFill").style.width = `${pct}%`;
    document.getElementById("tutProgPct").textContent = `${pct}% (${state.completedLessons.size}/${list.length})`;
    document.getElementById("tutProgress").textContent = `Lesson ${state.tutIndex + 1} / ${list.length}`;
    document.getElementById("btnTutPrev").disabled = state.tutIndex === 0;
    document.getElementById("btnTutNext").disabled = state.tutIndex === list.length - 1;

    const done = state.completedLessons.has(l.id);
    const quizzes = l.quizzes || (l.quiz ? [l.quiz] : []);
    const quizItemsHtml = quizzes.map((qz, qi) => `
      <div class="tut-quiz-item" data-qi="${qi}">
        <div class="tut-quiz-q">Q${qi + 1}. ${esc(qz.q)}</div>
        <div class="tut-quiz-opts">
          ${qz.opts.map((opt, oi) => `<button class="tut-opt-btn" data-qi="${qi}" data-oi="${oi}">${esc(opt)}</button>`).join("")}
        </div>
        <div class="tut-quiz-feedback" id="qfb-${qi}"></div>
      </div>
    `).join("");

    const quizHtml = `
      <div class="tut-quiz">
        ${quizzes.length ? `<div class="tab-meta" style="margin-bottom:8px;color:#c084fc;font-weight:700;">Knowledge Check (${quizzes.length} Questions)</div>${quizItemsHtml}` : ""}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
          <span class="tab-meta">${done ? "Lesson completed!" : "Finished reading this lesson?"}</span>
          <button id="btnMarkDone" class="btn ${done ? "btn-run" : "btn-accent"} btn-xs">
            ${done ? "&#10003; Completed" : "Mark Complete"}
          </button>
        </div>
      </div>
    `;

    document.getElementById("tutContent").innerHTML = `
      <span class="tag">${esc(l.badge)}</span>
      <h3 class="tut-lesson-title">${esc(l.title)}</h3>
      <p class="tut-lesson-summary">${esc(l.summary)}</p>
      ${l.body}
      ${quizHtml}
    `;
    document.querySelectorAll(".tut-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qi = parseInt(btn.dataset.qi, 10);
        const oi = parseInt(btn.dataset.oi, 10);
        const qz = quizzes[qi];
        const parent = btn.closest(".tut-quiz-item");
        parent.querySelectorAll(".tut-opt-btn").forEach((b) => b.classList.remove("correct", "wrong"));
        const fb = document.getElementById(`qfb-${qi}`);
        if (oi === qz.ans) {
          btn.classList.add("correct");
          if (fb) { fb.textContent = "✓ Correct!"; fb.className = "tut-quiz-feedback ok"; }
        } else {
          btn.classList.add("wrong");
          if (fb) { fb.textContent = "✗ Try again — check the lesson above."; fb.className = "tut-quiz-feedback err"; }
        }
      });
    });
    document.getElementById("btnMarkDone").addEventListener("click", () => {
      state.completedLessons.add(l.id);
      localStorage.setItem("osStudioDone", JSON.stringify([...state.completedLessons]));
      toast(`Completed: ${l.title}`, "ok");
      renderTutorial(state.tutIndex);
    });
  }

  document.getElementById("btnTutorial").addEventListener("click", () => {
    document.getElementById("tutModal").classList.remove("hidden");
    renderTutorial(state.tutIndex);
  });
  document.getElementById("btnCloseTut").addEventListener("click", () => document.getElementById("tutModal").classList.add("hidden"));
  document.getElementById("tutModal").addEventListener("click", (e) => { if (e.target.id === "tutModal") e.target.classList.add("hidden"); });
  document.getElementById("tutSidebar").addEventListener("click", (e) => {
    const b = e.target.closest(".tut-nav-item");
    if (b) renderTutorial(parseInt(b.dataset.idx, 10));
  });
  document.getElementById("btnTutPrev").addEventListener("click", () => renderTutorial(state.tutIndex - 1));
  document.getElementById("btnTutNext").addEventListener("click", () => renderTutorial(state.tutIndex + 1));
  document.getElementById("btnResetTutProg").addEventListener("click", () => {
    state.completedLessons.clear();
    localStorage.removeItem("osStudioDone");
    toast("Tutorial progress reset.", "info");
    renderTutorial(state.tutIndex);
  });
  document.getElementById("btnTutTry").addEventListener("click", () => {
    const l = OS_TUTORIAL[state.tutIndex];
    document.getElementById("tutModal").classList.add("hidden");
    if (l && l.lab) switchView(l.lab);
  });

  // ===========================================================================
  // REFERENCE MODAL
  // ===========================================================================
  function renderRef() {
    const q = document.getElementById("refSearch").value.trim().toLowerCase();
    const filtered = OS_REFERENCE.filter((it) => {
      if (state.refCat !== "all" && it.cat !== state.refCat) return false;
      if (!q) return true;
      return it.syntax.toLowerCase().includes(q) || it.desc.toLowerCase().includes(q) || it.group.toLowerCase().includes(q);
    });
    const groups = {};
    filtered.forEach((it) => { (groups[it.group] ||= []).push(it); });
    const body = document.getElementById("refContent");
    const keys = Object.keys(groups);
    if (!keys.length) { body.innerHTML = `<div class="helper-line">No matches found.</div>`; return; }
    body.innerHTML = keys.map((g) => `
      <div>
        <div class="ref-group-title">${esc(g)}</div>
        ${groups[g].map((it) => `
          <div class="ref-row">
            <code>${esc(it.syntax)}</code>
            <span>${esc(it.desc)}</span>
            <span class="ref-flags">${esc(it.tag)}</span>
          </div>`).join("")}
      </div>
    `).join("");
  }

  document.getElementById("btnReference").addEventListener("click", () => {
    document.getElementById("refModal").classList.remove("hidden");
    renderRef();
  });
  document.getElementById("btnCloseRef").addEventListener("click", () => document.getElementById("refModal").classList.add("hidden"));
  document.getElementById("refModal").addEventListener("click", (e) => { if (e.target.id === "refModal") e.target.classList.add("hidden"); });
  document.getElementById("refSearch").addEventListener("input", renderRef);
  document.getElementById("refFilterTabs").addEventListener("click", (e) => {
    const b = e.target.closest(".ref-tab");
    if (!b) return;
    state.refCat = b.dataset.cat;
    document.querySelectorAll(".ref-tab").forEach((t) => t.classList.toggle("active", t === b));
    renderRef();
  });

  // ===========================================================================
  // CTRL+K QUICK COMMAND PALETTE
  // ===========================================================================
  const PALETTE_ITEMS = [
    { label: "Open Shell & VFS Lab", tag: "1", run: () => switchView("shell") },
    { label: "Open CPU Scheduling Lab", tag: "2", run: () => switchView("scheduler") },
    { label: "Open Memory, Paging & MMU Lab", tag: "3", run: () => switchView("memory") },
    { label: "Open Deadlocks & Banker's Lab", tag: "4", run: () => switchView("deadlock") },
    { label: "Open Synchronization Lab", tag: "5", run: () => switchView("sync") },
    { label: "Open Disk Scheduling & RAID Lab", tag: "6", run: () => switchView("disk") },
    { label: "Open Kernel Boot, Containers & History", tag: "7", run: () => switchView("kernel") },
    { label: `Open Tutorial (${(OS_TUTORIAL || []).length} Lessons)`, tag: "Learn", run: () => { document.getElementById("tutModal").classList.remove("hidden"); renderTutorial(state.tutIndex); } },
    { label: "Open Reference Glossary", tag: "Ref", run: () => { document.getElementById("refModal").classList.remove("hidden"); renderRef(); } },
    { label: "Replay Kernel Boot Sequence", tag: "Action", run: () => { switchView("kernel"); replayBoot(); } },
    { label: "Load Belady's Anomaly Demo", tag: "Demo", run: () => { switchView("memory"); document.getElementById("btnBeladyDemo").click(); } }
  ];

  function openPalette() {
    document.getElementById("paletteModal").classList.remove("hidden");
    const inp = document.getElementById("paletteInput");
    inp.value = "";
    renderPalette("");
    inp.focus();
  }
  function renderPalette(q) {
    const query = q.trim().toLowerCase();
    const list = PALETTE_ITEMS.filter((it) => !query || it.label.toLowerCase().includes(query) || it.tag.toLowerCase().includes(query));
    const el = document.getElementById("paletteList");
    el.innerHTML = list.map((it, i) => `<button class="palette-item" data-pi="${i}"><span>${esc(it.label)}</span><code>${esc(it.tag)}</code></button>`).join("");
    el.querySelectorAll(".palette-item").forEach((b) => {
      b.addEventListener("click", () => {
        document.getElementById("paletteModal").classList.add("hidden");
        list[parseInt(b.dataset.pi, 10)].run();
      });
    });
  }
  document.getElementById("btnPalette").addEventListener("click", openPalette);
  document.getElementById("paletteModal").addEventListener("click", (e) => { if (e.target.id === "paletteModal") e.target.classList.add("hidden"); });
  document.getElementById("paletteInput").addEventListener("input", (e) => renderPalette(e.target.value));

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "Escape") {
      document.getElementById("tutModal").classList.add("hidden");
      document.getElementById("refModal").classList.add("hidden");
      document.getElementById("paletteModal").classList.add("hidden");
    }
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      const views = ["shell", "scheduler", "memory", "deadlock", "sync", "disk", "kernel"];
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < views.length) switchView(views[idx]);
    }
  });

  // ---- Boot & Dynamic Initialization ----
  const tutLen = (OS_TUTORIAL || []).length;
  const topCnt = document.getElementById("tutCountTop");
  const sideCnt = document.getElementById("tutCountSide");
  if (topCnt) topCnt.textContent = String(tutLen);
  if (sideCnt) sideCnt.textContent = String(tutLen);
  document.getElementById("btnTutorial").title = `Complete ${tutLen}-Lesson OS Tutorial (Old to New)`;

  renderInodeCalc();
  renderCoffman();
  renderLockCompare();
  renderIpcTable();
  renderStorageTech();
  renderIoOverview("uring");
  renderBhPipeline();
  renderSignals();
  renderSandbox();

  printTerm("ok", "OS Studio Kernel v6.x-edu initialized.");
  printTerm("dim", "Click anywhere & type commands (Tab autocomplete, pipes | grep/wc/head/tail), or try 'help'!");
  renderVfsTree();
  updatePrompt();
  termInput.focus({ preventScroll: true });
})();
