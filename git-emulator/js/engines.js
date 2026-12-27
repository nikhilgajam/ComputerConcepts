/* ============================================================================
   Git Studio — Pure-JS SHA-1, In-Memory Git Repository Engine & Lab Data
   Zero dependencies, offline-ready (file://).
   ============================================================================ */
(function (global) {
  'use strict';

  // ---------- Pure-JS SHA-1 (UTF-8) ----------
  function sha1(input) {
    const str = String(input);
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);

    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push(
      (hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff,
      (lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff
    );

    let h0 = 0x67452301;
    let h1 = 0xefcdab89;
    let h2 = 0x98badcfe;
    let h3 = 0x10325476;
    let h4 = 0xc3d2e1f0;
    const w = new Array(80);
    const rotl = (n, s) => (n << s) | (n >>> (32 - s));

    for (let i = 0; i < bytes.length; i += 64) {
      for (let j = 0; j < 16; j++) {
        w[j] =
          (bytes[i + j * 4] << 24) |
          (bytes[i + j * 4 + 1] << 16) |
          (bytes[i + j * 4 + 2] << 8) |
          bytes[i + j * 4 + 3];
      }
      for (let j = 16; j < 80; j++) {
        w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let j = 0; j < 80; j++) {
        let f, k;
        if (j < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
        else if (j < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
        else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
        else { f = b ^ c ^ d; k = 0xca62c1d6; }
        const tmp = (rotl(a, 5) + f + e + k + w[j]) | 0;
        e = d; d = c; c = rotl(b, 30); b = a; a = tmp;
      }
      h0 = (h0 + a) | 0;
      h1 = (h1 + b) | 0;
      h2 = (h2 + c) | 0;
      h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0;
    }

    const toHex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return toHex(h0) + toHex(h1) + toHex(h2) + toHex(h3) + toHex(h4);
  }

  // ---------- Utility Helpers ----------
  const shortSha = (sha) => (sha ? sha.slice(0, 7) : '');
  const cloneObj = (o) => JSON.parse(JSON.stringify(o));

  function tokenizeArgs(input) {
    const tokens = [];
    let cur = '';
    let quote = null;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === '\\' && i + 1 < input.length) {
          cur += input[++i];
        } else if (ch === quote) {
          quote = null;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (/\s/.test(ch)) {
          if (cur.length) { tokens.push(cur); cur = ''; }
        } else {
          cur += ch;
        }
      }
    }
    if (cur.length) tokens.push(cur);
    return tokens;
  }

  function simpleLineDiff(oldText, newText, fileName) {
    const a = oldText == null ? [] : oldText.split('\n');
    const b = newText == null ? [] : newText.split('\n');
    const lines = [];
    lines.push({ kind: 'hdr', text: `--- a/${fileName}` });
    lines.push({ kind: 'hdr', text: `+++ b/${fileName}` });
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      const al = a[i];
      const bl = b[i];
      if (al === bl) {
        lines.push({ kind: 'ctx', text: ` ${al}` });
      } else {
        if (al !== undefined) lines.push({ kind: 'del', text: `-${al}` });
        if (bl !== undefined) lines.push({ kind: 'add', text: `+${bl}` });
      }
    }
    return lines;
  }

  // ---------- GitRepo Class ----------
  class GitRepo {
    constructor() {
      this.author = 'Ada Lovelace <ada@gitstudio.dev>';
      this.reset();
    }

    reset() {
      this.objects = new Map();
      this.workingTree = {};
      this.index = {};
      this.branches = {};
      this.tags = {};
      this.remote = {
        name: 'origin',
        url: 'https://github.com/gitstudio/demo-app.git',
        branches: {},
        objects: new Map(),
      };
      this.HEAD = { type: 'branch', name: 'main' };
      this.stash = [];
      this.reflog = [];
      this.commitSeq = 1;
      this.lastModifiedTime = 1766700000;
      this._seedInitialRepo();
    }

    _nextTimestamp() {
      this.lastModifiedTime += 3600 * 3 + 720;
      const d = new Date(this.lastModifiedTime * 1000);
      return d.toISOString().replace('T', ' ').slice(0, 19) + 'Z';
    }

    _storeObject(type, content, meta) {
      const header = `${type} ${content.length}\0`;
      const sha = sha1(header + content);
      if (!this.objects.has(sha)) {
        this.objects.set(sha, {
          sha,
          type,
          size: content.length,
          content,
          meta: meta || {},
        });
      }
      return sha;
    }

    _hashBlob(text) {
      return this._storeObject('blob', text, {});
    }

    _hashTree(fileMap) {
      const names = Object.keys(fileMap).sort();
      const entries = names.map((name) => ({
        mode: '100644',
        type: 'blob',
        sha: fileMap[name],
        name,
      }));
      const content = entries
        .map((e) => `${e.mode} ${e.type} ${e.sha}\t${e.name}`)
        .join('\n');
      return this._storeObject('tree', content, { entries });
    }

    _createCommit(treeSha, parents, message, dateOverride) {
      const date = dateOverride || this._nextTimestamp();
      const lines = [`tree ${treeSha}`];
      for (const p of parents) lines.push(`parent ${p}`);
      lines.push(`author ${this.author} ${date}`);
      lines.push(`committer ${this.author} ${date}`);
      lines.push('');
      lines.push(message);
      const content = lines.join('\n');
      const seq = this.commitSeq++;
      const sha = this._storeObject('commit', content, {
        tree: treeSha,
        parents: [...parents],
        author: this.author,
        date,
        message,
        seq,
      });
      return sha;
    }

    _pushReflog(sha, action, message) {
      this.reflog.unshift({
        sha,
        action,
        message,
        time: new Date().toISOString().slice(11, 19),
      });
      if (this.reflog.length > 60) this.reflog.length = 60;
    }

    _seedInitialRepo() {
      // C1: Initial commit
      this.workingTree = {
        'README.md': '# Demo App\n\nInteractive repository for Git Studio.\n',
        'app.js': 'const app = {\n  name: "git-studio",\n  version: "1.0.0",\n};\nconsole.log(app.name);\n',
        'config.json': '{\n  "env": "development",\n  "port": 3000,\n  "debug": true\n}\n',
      };
      this.index = {};
      for (const [k, v] of Object.entries(this.workingTree)) this.index[k] = this._hashBlob(v);
      const t1 = this._hashTree(this.index);
      const c1 = this._createCommit(t1, [], 'chore: initial project scaffold');
      this.branches.main = c1;
      this.HEAD = { type: 'branch', name: 'main' };
      this._pushReflog(c1, 'commit (initial)', 'chore: initial project scaffold');

      // Tag v1.0.0 on C1 (lightweight vs annotated — let's make annotated)
      const tagContent = `object ${c1}\ntype commit\ntag v1.0.0\ntagger ${this.author}\n\nInitial public baseline`;
      const tagSha = this._storeObject('tag', tagContent, {
        object: c1,
        type: 'commit',
        tag: 'v1.0.0',
        tagger: this.author,
        message: 'Initial public baseline',
      });
      this.tags['v1.0.0'] = { sha: tagSha, target: c1, annotated: true, message: 'Initial public baseline' };

      // C2: main adds styles
      this.workingTree['styles.css'] = 'body {\n  background: #090c11;\n  color: #f1f5f9;\n}\n';
      this.index['styles.css'] = this._hashBlob(this.workingTree['styles.css']);
      const t2 = this._hashTree(this.index);
      const c2 = this._createCommit(t2, [c1], 'feat(ui): add dark theme stylesheet');
      this.branches.main = c2;
      this._pushReflog(c2, 'commit', 'feat(ui): add dark theme stylesheet');

      // Sync origin/main at C2
      this._syncRemoteFromLocal('main');

      // C3: create branch feat/auth from C2
      this.branches['feat/auth'] = c2;
      this.HEAD = { type: 'branch', name: 'feat/auth' };
      this.workingTree['auth.js'] = 'export function login(user) {\n  return Boolean(user && user.token);\n}\n';
      this.index['auth.js'] = this._hashBlob(this.workingTree['auth.js']);
      const t3 = this._hashTree(this.index);
      const c3 = this._createCommit(t3, [c2], 'feat(auth): add token login helper');
      this.branches['feat/auth'] = c3;
      this._pushReflog(c3, 'commit', 'feat(auth): add token login helper');

      // C4: main gets docs update (diverging history!)
      this.HEAD = { type: 'branch', name: 'main' };
      this.workingTree = this.getCommitFiles(c2);
      this.index = this.getCommitIndex(c2);
      this.workingTree['README.md'] = '# Demo App\n\nInteractive repository for Git Studio.\n\n## Run\nOpen `index.html` in your browser.\n';
      this.index['README.md'] = this._hashBlob(this.workingTree['README.md']);
      const t4 = this._hashTree(this.index);
      const c4 = this._createCommit(t4, [c2], 'docs: add quickstart run section');
      this.branches.main = c4;
      this._pushReflog(c4, 'commit', 'docs: add quickstart run section');
      this._pushReflog(c4, 'checkout', 'moving from feat/auth to main');

      // Leave one friendly unstaged change so status/diff/three-areas are immediately interesting
      this.workingTree['app.js'] = 'const app = {\n  name: "git-studio",\n  version: "1.1.0",\n};\nconsole.log(app.name, app.version);\n';
    }

    _syncRemoteFromLocal(branchName) {
      const tip = this.branches[branchName];
      if (!tip) return;
      this.remote.branches[branchName] = tip;
      // Copy reachable objects into remote store
      const seen = new Set();
      const visit = (sha) => {
        if (!sha || seen.has(sha)) return;
        const obj = this.objects.get(sha);
        if (!obj) return;
        seen.add(sha);
        this.remote.objects.set(sha, cloneObj(obj));
        if (obj.type === 'commit') {
          visit(obj.meta.tree);
          for (const p of obj.meta.parents) visit(p);
        } else if (obj.type === 'tree') {
          for (const e of obj.meta.entries) visit(e.sha);
        }
      };
      visit(tip);
    }

    // ---------- Read Helpers ----------
    getHeadSha() {
      if (this.HEAD.type === 'detached') return this.HEAD.sha;
      return this.branches[this.HEAD.name] || null;
    }

    getHeadLabel() {
      if (this.HEAD.type === 'detached') return `detached @ ${shortSha(this.HEAD.sha)}`;
      return this.HEAD.name;
    }

    getCommitIndex(commitSha) {
      if (!commitSha) return {};
      const c = this.objects.get(commitSha);
      if (!c || c.type !== 'commit') return {};
      const tree = this.objects.get(c.meta.tree);
      if (!tree || tree.type !== 'tree') return {};
      const idx = {};
      for (const e of tree.meta.entries) {
        idx[e.name] = e.sha;
      }
      return idx;
    }

    getCommitFiles(commitSha) {
      const idx = this.getCommitIndex(commitSha);
      const files = {};
      for (const [name, sha] of Object.entries(idx)) {
        const blob = this.objects.get(sha);
        files[name] = blob ? blob.content : '';
      }
      return files;
    }

    getStatus() {
      const headSha = this.getHeadSha();
      const headIdx = this.getCommitIndex(headSha);
      const staged = [];
      const unstaged = [];
      const untracked = [];

      const allIdxKeys = new Set([...Object.keys(headIdx), ...Object.keys(this.index)]);
      for (const name of [...allIdxKeys].sort()) {
        const h = headIdx[name];
        const i = this.index[name];
        if (h === undefined && i !== undefined) staged.push({ file: name, status: 'new' });
        else if (h !== undefined && i === undefined) staged.push({ file: name, status: 'deleted' });
        else if (h !== i) staged.push({ file: name, status: 'modified' });
      }

      const allWorkKeys = new Set([...Object.keys(this.index), ...Object.keys(this.workingTree)]);
      for (const name of [...allWorkKeys].sort()) {
        const iSha = this.index[name];
        const wContent = this.workingTree[name];
        if (iSha === undefined && wContent !== undefined) {
          untracked.push({ file: name, status: 'untracked' });
        } else if (iSha !== undefined && wContent === undefined) {
          unstaged.push({ file: name, status: 'deleted' });
        } else if (iSha !== undefined && wContent !== undefined) {
          const wSha = sha1(`blob ${wContent.length}\0${wContent}`);
          if (wSha !== iSha) unstaged.push({ file: name, status: 'modified' });
        }
      }

      return {
        branch: this.HEAD.type === 'branch' ? this.HEAD.name : null,
        detached: this.HEAD.type === 'detached',
        headSha,
        staged,
        unstaged,
        untracked,
        clean: staged.length === 0 && unstaged.length === 0 && untracked.length === 0,
      };
    }

    resolveRef(ref) {
      if (!ref) return null;
      const r = ref.trim();

      // @{n} reflog syntax
      const rlMatch = r.match(/^(?:HEAD)?@\{(\d+)\}$/i);
      if (rlMatch) {
        const idx = parseInt(rlMatch[1], 10);
        return this.reflog[idx] ? this.reflog[idx].sha : null;
      }

      // Parse base + modifiers (~N, ^N)
      const modMatch = r.match(/^([^~^]+)((?:~\d*|\^\d*)*)$/);
      if (!modMatch) return null;
      let base = modMatch[1];
      const mods = modMatch[2] || '';

      let sha = null;
      if (base === 'HEAD' || base === '@') {
        sha = this.getHeadSha();
      } else if (this.branches[base]) {
        sha = this.branches[base];
      } else if (base.startsWith('origin/')) {
        const b = base.slice(7);
        sha = this.remote.branches[b] || null;
      } else if (this.tags[base]) {
        sha = this.tags[base].target;
      } else {
        // SHA prefix lookup
        const lower = base.toLowerCase();
        for (const [k, obj] of this.objects.entries()) {
          if (k.startsWith(lower)) {
            sha = obj.type === 'tag' ? obj.meta.object : k;
            break;
          }
        }
      }
      if (!sha) return null;

      // Apply ~N and ^N modifiers
      const tokens = mods.match(/~\d*|\^\d*/g) || [];
      for (const tok of tokens) {
        if (tok[0] === '~') {
          const n = tok.length > 1 ? parseInt(tok.slice(1), 10) : 1;
          for (let i = 0; i < n; i++) {
            const c = this.objects.get(sha);
            if (!c || c.type !== 'commit' || !c.meta.parents.length) return null;
            sha = c.meta.parents[0];
          }
        } else if (tok[0] === '^') {
          const n = tok.length > 1 ? parseInt(tok.slice(1), 10) : 1;
          if (n === 0) continue;
          const c = this.objects.get(sha);
          if (!c || c.type !== 'commit' || !c.meta.parents[n - 1]) return null;
          sha = c.meta.parents[n - 1];
        }
      }
      return sha;
    }

    isAncestor(ancestorSha, descendantSha) {
      if (!ancestorSha || !descendantSha) return false;
      if (ancestorSha === descendantSha) return true;
      const seen = new Set();
      const stack = [descendantSha];
      while (stack.length) {
        const cur = stack.pop();
        if (seen.has(cur)) continue;
        seen.add(cur);
        if (cur === ancestorSha) return true;
        const c = this.objects.get(cur);
        if (c && c.type === 'commit') {
          for (const p of c.meta.parents) stack.push(p);
        }
      }
      return false;
    }

    getAllReachableCommits(includeReflog = false) {
      const seen = new Set();
      const stack = [];
      for (const sha of Object.values(this.branches)) stack.push(sha);
      for (const sha of Object.values(this.remote.branches)) stack.push(sha);
      for (const t of Object.values(this.tags)) stack.push(t.target);
      if (this.getHeadSha()) stack.push(this.getHeadSha());
      if (includeReflog) {
        for (const r of this.reflog) if (r.sha) stack.push(r.sha);
      }

      while (stack.length) {
        const sha = stack.pop();
        if (!sha || seen.has(sha)) continue;
        const c = this.objects.get(sha);
        if (!c || c.type !== 'commit') continue;
        seen.add(sha);
        for (const p of c.meta.parents) stack.push(p);
      }

      return [...seen]
        .map((sha) => this.objects.get(sha))
        .sort((a, b) => (b.meta.seq || 0) - (a.meta.seq || 0));
    }

    getAllCommitsUnfiltered() {
      const list = [];
      for (const obj of this.objects.values()) {
        if (obj.type === 'commit') list.push(obj);
      }
      return list.sort((a, b) => (b.meta.seq || 0) - (a.meta.seq || 0));
    }

    getRefLabelsForCommit(sha) {
      const labels = [];
      const headSha = this.getHeadSha();
      if (this.HEAD.type === 'detached' && headSha === sha) {
        labels.push({ text: 'HEAD', kind: 'head' });
      }
      for (const [b, bSha] of Object.entries(this.branches)) {
        if (bSha === sha) {
          const isHead = this.HEAD.type === 'branch' && this.HEAD.name === b;
          labels.push({ text: isHead ? `HEAD → ${b}` : b, kind: isHead ? 'head' : 'branch' });
        }
      }
      for (const [b, bSha] of Object.entries(this.remote.branches)) {
        if (bSha === sha) {
          labels.push({ text: `origin/${b}`, kind: 'remote' });
        }
      }
      for (const [t, info] of Object.entries(this.tags)) {
        if (info.target === sha) {
          labels.push({ text: `tag: ${t}`, kind: 'tag' });
        }
      }
      return labels;
    }

    computeDagLayout(includeAll = true) {
      const commits = includeAll ? this.getAllReachableCommits(false) : this.getLogCommits(this.getHeadSha());
      if (!commits.length) return { nodes: [], edges: [], lanes: 1, width: 760, height: 180 };

      // Topological-ish order: newest first
      const bySha = new Map(commits.map((c) => [c.sha, c]));
      const activeLanes = [];
      const shaLane = new Map();
      const nodes = [];
      const edges = [];

      for (let i = 0; i < commits.length; i++) {
        const c = commits[i];
        let lane = activeLanes.indexOf(c.sha);
        if (lane === -1) {
          lane = activeLanes.indexOf(null);
          if (lane === -1) {
            lane = activeLanes.length;
            activeLanes.push(c.sha);
          } else {
            activeLanes[lane] = c.sha;
          }
        }
        shaLane.set(c.sha, lane);

        // Free any duplicate slots pointing to this commit
        for (let l = 0; l < activeLanes.length; l++) {
          if (l !== lane && activeLanes[l] === c.sha) activeLanes[l] = null;
        }

        const parents = c.meta.parents.filter((p) => bySha.has(p));
        if (parents.length > 0) {
          activeLanes[lane] = parents[0];
          for (let pIdx = 1; pIdx < parents.length; pIdx++) {
            const p = parents[pIdx];
            if (!activeLanes.includes(p)) {
              const empty = activeLanes.indexOf(null);
              if (empty !== -1) activeLanes[empty] = p;
              else activeLanes.push(p);
            }
          }
        } else {
          activeLanes[lane] = null;
        }

        nodes.push({
          sha: c.sha,
          shortSha: shortSha(c.sha),
          message: c.meta.message,
          author: c.meta.author,
          date: c.meta.date,
          parents: c.meta.parents,
          tree: c.meta.tree,
          row: i,
          lane,
          refs: this.getRefLabelsForCommit(c.sha),
          isMerge: c.meta.parents.length > 1,
          isHead: c.sha === this.getHeadSha(),
        });
      }

      const maxLane = nodes.reduce((m, n) => Math.max(m, n.lane), 0);
      const rowMap = new Map(nodes.map((n) => [n.sha, n]));
      for (const n of nodes) {
        for (let pIdx = 0; pIdx < n.parents.length; pIdx++) {
          const pn = rowMap.get(n.parents[pIdx]);
          if (pn) {
            edges.push({
              from: n,
              to: pn,
              lane: pIdx === 0 ? n.lane : pn.lane,
              isMergeEdge: pIdx > 0,
            });
          }
        }
      }

      return {
        nodes,
        edges,
        lanes: maxLane + 1,
        laneColors: ['#38bdf8', '#34d399', '#c084fc', '#fbbf24', '#fb7185', '#fb923c', '#818cf8'],
      };
    }

    getLogCommits(startSha, limit = 50) {
      const seen = new Set();
      const out = [];
      const queue = startSha ? [startSha] : [];
      while (queue.length && out.length < limit) {
        const sha = queue.shift();
        if (!sha || seen.has(sha)) continue;
        const c = this.objects.get(sha);
        if (!c || c.type !== 'commit') continue;
        seen.add(sha);
        out.push(c);
        for (const p of c.meta.parents) queue.push(p);
      }
      return out.sort((a, b) => (b.meta.seq || 0) - (a.meta.seq || 0));
    }

    // ---------- High-level Repo Operations (used by UI + CLI) ----------
    stageFile(name) {
      if (this.workingTree[name] !== undefined) {
        this.index[name] = this._hashBlob(this.workingTree[name]);
        return { ok: true, msg: `Staged '${name}'` };
      }
      if (this.index[name] !== undefined) {
        delete this.index[name];
        return { ok: true, msg: `Staged deletion of '${name}'` };
      }
      return { ok: false, msg: `pathspec '${name}' did not match any files` };
    }

    stageAll() {
      let count = 0;
      for (const [k, v] of Object.entries(this.workingTree)) {
        const sha = this._hashBlob(v);
        if (this.index[k] !== sha) { this.index[k] = sha; count++; }
      }
      for (const k of Object.keys(this.index)) {
        if (this.workingTree[k] === undefined) { delete this.index[k]; count++; }
      }
      return { ok: true, msg: count ? `Staged ${count} change(s)` : 'Nothing new to stage' };
    }

    unstageFile(name) {
      const headIdx = this.getCommitIndex(this.getHeadSha());
      if (headIdx[name] !== undefined) {
        this.index[name] = headIdx[name];
      } else {
        delete this.index[name];
      }
      return { ok: true, msg: `Unstaged '${name}'` };
    }

    discardFile(name) {
      const idxSha = this.index[name];
      if (idxSha !== undefined) {
        const blob = this.objects.get(idxSha);
        this.workingTree[name] = blob ? blob.content : '';
        return { ok: true, msg: `Restored '${name}' from staging index` };
      }
      if (this.workingTree[name] !== undefined) {
        delete this.workingTree[name];
        return { ok: true, msg: `Removed untracked file '${name}'` };
      }
      return { ok: false, msg: `No changes for '${name}'` };
    }

    commit(message, opts = {}) {
      const headSha = this.getHeadSha();
      const headIdx = this.getCommitIndex(headSha);
      const sameTree =
        JSON.stringify(Object.entries(headIdx).sort()) ===
        JSON.stringify(Object.entries(this.index).sort());

      if (opts.amend) {
        if (!headSha) return { ok: false, msg: 'fatal: nothing to amend' };
        const prev = this.objects.get(headSha);
        const treeSha = this._hashTree(this.index);
        const newMsg = message || prev.meta.message;
        const sha = this._createCommit(treeSha, prev.meta.parents, newMsg);
        if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = sha;
        else this.HEAD = { type: 'detached', sha };
        this._pushReflog(sha, 'commit (amend)', newMsg);
        return { ok: true, sha, msg: `[${this.getHeadLabel()} ${shortSha(sha)}] ${newMsg} (amended)` };
      }

      if (sameTree && !opts.allowEmpty) {
        return { ok: false, msg: 'nothing to commit (use "git add" or edit a file first)' };
      }

      const treeSha = this._hashTree(this.index);
      const parents = headSha ? [headSha] : [];
      const sha = this._createCommit(treeSha, parents, message || 'update');
      if (this.HEAD.type === 'branch') {
        this.branches[this.HEAD.name] = sha;
      } else {
        this.HEAD = { type: 'detached', sha };
      }
      this._pushReflog(sha, 'commit', message || 'update');
      return { ok: true, sha, msg: `[${this.getHeadLabel()} ${shortSha(sha)}] ${message || 'update'}` };
    }

    createBranch(name, ref) {
      if (!name || /[\s~^:?*\[\\]/.test(name)) {
        return { ok: false, msg: `fatal: '${name}' is not a valid branch name` };
      }
      if (this.branches[name]) {
        return { ok: false, msg: `fatal: a branch named '${name}' already exists` };
      }
      const targetSha = ref ? this.resolveRef(ref) : this.getHeadSha();
      if (!targetSha) return { ok: false, msg: `fatal: not a valid object name: '${ref}'` };
      this.branches[name] = targetSha;
      return { ok: true, msg: `Created branch '${name}' at ${shortSha(targetSha)}` };
    }

    deleteBranch(name) {
      if (!this.branches[name]) return { ok: false, msg: `error: branch '${name}' not found` };
      if (this.HEAD.type === 'branch' && this.HEAD.name === name) {
        return { ok: false, msg: `error: cannot delete branch '${name}' checked out at HEAD` };
      }
      const oldSha = shortSha(this.branches[name]);
      delete this.branches[name];
      return { ok: true, msg: `Deleted branch ${name} (was ${oldSha}).` };
    }

    checkout(target) {
      if (this.branches[target]) {
        const sha = this.branches[target];
        const prev = this.getHeadLabel();
        this.HEAD = { type: 'branch', name: target };
        this.workingTree = this.getCommitFiles(sha);
        this.index = this.getCommitIndex(sha);
        this._pushReflog(sha, 'checkout', `moving from ${prev} to ${target}`);
        return { ok: true, msg: `Switched to branch '${target}'` };
      }
      const sha = this.resolveRef(target);
      if (sha) {
        const prev = this.getHeadLabel();
        this.HEAD = { type: 'detached', sha };
        this.workingTree = this.getCommitFiles(sha);
        this.index = this.getCommitIndex(sha);
        this._pushReflog(sha, 'checkout', `moving from ${prev} to ${shortSha(sha)}`);
        return {
          ok: true,
          msg: `Note: switching to '${target}'.\nYou are in 'detached HEAD' state at ${shortSha(sha)}.`,
        };
      }
      return { ok: false, msg: `error: pathspec '${target}' did not match any branch, tag, or commit` };
    }

    merge(targetBranch, mode = 'auto') {
      const targetSha = this.resolveRef(targetBranch);
      if (!targetSha) return { ok: false, msg: `merge: ${targetBranch} - not something we can merge` };
      const headSha = this.getHeadSha();
      if (targetSha === headSha || this.isAncestor(targetSha, headSha)) {
        return { ok: true, msg: 'Already up to date.' };
      }

      const canFF = this.isAncestor(headSha, targetSha);
      if (mode === 'ff-only' && !canFF) {
        return { ok: false, msg: 'fatal: Not possible to fast-forward, aborting.' };
      }

      if (mode === 'squash') {
        const mergedFiles = { ...this.getCommitFiles(headSha), ...this.getCommitFiles(targetSha) };
        this.workingTree = mergedFiles;
        this.index = {};
        for (const [k, v] of Object.entries(mergedFiles)) this.index[k] = this._hashBlob(v);
        return {
          ok: true,
          msg: `Squash commit -- not updating HEAD\nAutomatic merge went well; run 'git commit -m "..."' to complete the squash.`,
        };
      }

      if (canFF && mode !== 'no-ff') {
        if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = targetSha;
        else this.HEAD = { type: 'detached', sha: targetSha };
        this.workingTree = this.getCommitFiles(targetSha);
        this.index = this.getCommitIndex(targetSha);
        this._pushReflog(targetSha, 'merge', `${targetBranch}: Fast-forward`);
        return { ok: true, msg: `Updating ${shortSha(headSha)}..${shortSha(targetSha)}\nFast-forward` };
      }

      // 3-way merge commit
      const mergedFiles = { ...this.getCommitFiles(headSha), ...this.getCommitFiles(targetSha) };
      this.workingTree = mergedFiles;
      this.index = {};
      for (const [k, v] of Object.entries(mergedFiles)) this.index[k] = this._hashBlob(v);
      const treeSha = this._hashTree(this.index);
      const msg = `Merge branch '${targetBranch}' into ${this.getHeadLabel()}`;
      const sha = this._createCommit(treeSha, [headSha, targetSha], msg);
      if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = sha;
      else this.HEAD = { type: 'detached', sha };
      this._pushReflog(sha, 'merge', msg);
      return { ok: true, sha, msg: `Merge made by the 'ort' strategy.\n[${shortSha(sha)}] ${msg}` };
    }

    rebase(ontoRef) {
      const ontoSha = this.resolveRef(ontoRef);
      if (!ontoSha) return { ok: false, msg: `fatal: invalid upstream '${ontoRef}'` };
      const headSha = this.getHeadSha();
      if (this.isAncestor(headSha, ontoSha)) {
        if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = ontoSha;
        else this.HEAD = { type: 'detached', sha: ontoSha };
        this.workingTree = this.getCommitFiles(ontoSha);
        this.index = this.getCommitIndex(ontoSha);
        return { ok: true, msg: `Fast-forwarded ${this.getHeadLabel()} to ${ontoRef}.` };
      }
      if (this.isAncestor(ontoSha, headSha)) {
        return { ok: true, msg: `Current branch ${this.getHeadLabel()} is up to date.` };
      }

      // Collect commits reachable from headSha but not ontoSha (oldest first)
      const ontoAncestors = new Set();
      const s1 = [ontoSha];
      while (s1.length) {
        const cur = s1.pop();
        if (ontoAncestors.has(cur)) continue;
        ontoAncestors.add(cur);
        const c = this.objects.get(cur);
        if (c && c.type === 'commit') s1.push(...c.meta.parents);
      }

      const toReplay = [];
      const visited = new Set();
      let cur = headSha;
      while (cur && !ontoAncestors.has(cur) && !visited.has(cur)) {
        visited.add(cur);
        const c = this.objects.get(cur);
        if (!c || c.type !== 'commit') break;
        toReplay.unshift(c);
        cur = c.meta.parents[0];
      }

      let baseSha = ontoSha;
      let baseFiles = this.getCommitFiles(ontoSha);
      for (const c of toReplay) {
        const cFiles = this.getCommitFiles(c.sha);
        baseFiles = { ...baseFiles, ...cFiles };
        const idx = {};
        for (const [k, v] of Object.entries(baseFiles)) idx[k] = this._hashBlob(v);
        const treeSha = this._hashTree(idx);
        baseSha = this._createCommit(treeSha, [baseSha], c.meta.message);
      }

      if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = baseSha;
      else this.HEAD = { type: 'detached', sha: baseSha };
      this.workingTree = baseFiles;
      this.index = this.getCommitIndex(baseSha);
      this._pushReflog(baseSha, 'rebase (finish)', `returning to ${this.getHeadLabel()}`);
      return {
        ok: true,
        msg: `Successfully rebased ${toReplay.length} commit(s) onto ${ontoRef} (${shortSha(ontoSha)}).\nNew HEAD: ${shortSha(baseSha)}`,
      };
    }

    cherryPick(ref) {
      const srcSha = this.resolveRef(ref);
      if (!srcSha) return { ok: false, msg: `fatal: bad revision '${ref}'` };
      const src = this.objects.get(srcSha);
      if (!src || src.type !== 'commit') return { ok: false, msg: `fatal: '${ref}' is not a commit` };

      const parentSha = src.meta.parents[0];
      const parentFiles = parentSha ? this.getCommitFiles(parentSha) : {};
      const srcFiles = this.getCommitFiles(srcSha);
      const nextFiles = { ...this.getCommitFiles(this.getHeadSha()) };

      for (const [k, v] of Object.entries(srcFiles)) {
        if (parentFiles[k] !== v) nextFiles[k] = v;
      }
      this.workingTree = nextFiles;
      this.index = {};
      for (const [k, v] of Object.entries(nextFiles)) this.index[k] = this._hashBlob(v);
      const treeSha = this._hashTree(this.index);
      const newSha = this._createCommit(treeSha, [this.getHeadSha()], src.meta.message);
      if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = newSha;
      else this.HEAD = { type: 'detached', sha: newSha };
      this._pushReflog(newSha, 'cherry-pick', src.meta.message);
      return { ok: true, msg: `[${this.getHeadLabel()} ${shortSha(newSha)}] ${src.meta.message}` };
    }

    revert(ref) {
      const targetSha = this.resolveRef(ref);
      if (!targetSha) return { ok: false, msg: `fatal: bad revision '${ref}'` };
      const target = this.objects.get(targetSha);
      if (!target || target.type !== 'commit') return { ok: false, msg: `fatal: '${ref}' is not a commit` };

      const parentSha = target.meta.parents[0];
      const parentFiles = parentSha ? this.getCommitFiles(parentSha) : {};
      const targetFiles = this.getCommitFiles(targetSha);
      const nextFiles = { ...this.getCommitFiles(this.getHeadSha()) };

      for (const k of new Set([...Object.keys(parentFiles), ...Object.keys(targetFiles)])) {
        if (parentFiles[k] !== targetFiles[k]) {
          if (parentFiles[k] === undefined) delete nextFiles[k];
          else nextFiles[k] = parentFiles[k];
        }
      }
      this.workingTree = nextFiles;
      this.index = {};
      for (const [k, v] of Object.entries(nextFiles)) this.index[k] = this._hashBlob(v);
      const treeSha = this._hashTree(this.index);
      const msg = `Revert "${target.meta.message}"`;
      const newSha = this._createCommit(treeSha, [this.getHeadSha()], msg);
      if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = newSha;
      else this.HEAD = { type: 'detached', sha: newSha };
      this._pushReflog(newSha, 'revert', msg);
      return { ok: true, msg: `[${this.getHeadLabel()} ${shortSha(newSha)}] ${msg}` };
    }

    resetMode(mode, targetRef) {
      const sha = this.resolveRef(targetRef || 'HEAD');
      if (!sha) return { ok: false, msg: `fatal: ambiguous argument '${targetRef}': unknown revision` };

      if (this.HEAD.type === 'branch') this.branches[this.HEAD.name] = sha;
      else this.HEAD = { type: 'detached', sha };

      if (mode === '--mixed' || mode === '--hard') {
        this.index = this.getCommitIndex(sha);
      }
      if (mode === '--hard') {
        this.workingTree = this.getCommitFiles(sha);
      }
      this._pushReflog(sha, 'reset', `moving to ${targetRef || 'HEAD'}`);
      const c = this.objects.get(sha);
      return {
        ok: true,
        msg: `HEAD is now at ${shortSha(sha)} ${c ? c.meta.message : ''} (${mode})`,
      };
    }

    push() {
      if (this.HEAD.type !== 'branch') {
        return { ok: false, msg: 'fatal: You are not currently on a branch (detached HEAD).' };
      }
      const b = this.HEAD.name;
      const localSha = this.branches[b];
      const remoteSha = this.remote.branches[b];
      if (remoteSha && !this.isAncestor(remoteSha, localSha)) {
        return {
          ok: false,
          msg: `! [rejected] ${b} -> ${b} (non-fast-forward)\nhint: Run 'git pull' to integrate remote changes.`,
        };
      }
      if (remoteSha === localSha) return { ok: true, msg: 'Everything up-to-date' };
      this._syncRemoteFromLocal(b);
      return {
        ok: true,
        msg: `To ${this.remote.url}\n   ${remoteSha ? shortSha(remoteSha) + '..' : '[new branch] '}${shortSha(localSha)}  ${b} -> ${b}`,
      };
    }

    fetch() {
      // Simulate upstream check (no-op unless remote has commits)
      return {
        ok: true,
        msg: `From ${this.remote.url}\n * branch refs checked: ${Object.keys(this.remote.branches).map((b) => `origin/${b}`).join(', ') || 'none'}`,
      };
    }

    pull() {
      if (this.HEAD.type !== 'branch') {
        return { ok: false, msg: 'fatal: You are not currently on a branch.' };
      }
      const b = this.HEAD.name;
      const remoteSha = this.remote.branches[b];
      if (!remoteSha) return { ok: true, msg: `No remote tracking branch origin/${b} yet.` };
      if (this.branches[b] === remoteSha) return { ok: true, msg: 'Already up to date.' };
      return this.merge(`origin/${b}`, 'auto');
    }

    simulateRemoteCommit(branchName = 'main', msg = 'chore(remote): teammate hotfix') {
      const baseSha = this.remote.branches[branchName] || this.branches[branchName];
      if (!baseSha) return { ok: false, msg: `Remote branch '${branchName}' not found.` };
      const files = this.getCommitFiles(baseSha);
      files['CHANGELOG.md'] = (files['CHANGELOG.md'] || '# Changelog\n') + `- ${msg}\n`;
      const idx = {};
      for (const [k, v] of Object.entries(files)) idx[k] = this._hashBlob(v);
      const treeSha = this._hashTree(idx);
      const newSha = this._createCommit(treeSha, [baseSha], msg);
      this.remote.branches[branchName] = newSha;
      this.remote.objects.set(newSha, cloneObj(this.objects.get(newSha)));
      return { ok: true, sha: newSha, msg: `origin/${branchName} updated to ${shortSha(newSha)}: ${msg}` };
    }

    // ---------- Scenario Setup Helpers (Lab 5 Undo) ----------
    setupLostCommitScenario() {
      this.reset();
      this.workingTree['secret-fix.js'] = 'export const criticalFix = true;\n';
      this.stageFile('secret-fix.js');
      const res = this.commit('fix(core): critical payment rounding bug');
      const lostSha = shortSha(res.sha);
      this.resetMode('--hard', 'HEAD~1');
      return {
        lostSha,
        msg: `Simulated disaster! Committed ${lostSha} then ran "git reset --hard HEAD~1". Run "git reflog" to find ${lostSha} and recover it!`,
      };
    }

    setupDetachedHeadScenario() {
      this.reset();
      this.checkout('HEAD~1');
      this.workingTree['hotfix.js'] = 'export const hotfix = "saved!";\n';
      this.stageFile('hotfix.js');
      const res = this.commit('fix: urgent change made on detached HEAD');
      return {
        sha: shortSha(res.sha),
        msg: `You committed ${shortSha(res.sha)} on a detached HEAD! Run "git switch -c rescue" (or "git branch rescue") before checking out main.`,
      };
    }

    // ---------- CLI Executor ----------
    exec(rawLine) {
      const line = rawLine.trim();
      if (!line) return { kind: 'info', out: '' };

      // Redirect: echo "text" > file  or  >> file
      const echoRedir = line.match(/^echo\s+(.+?)\s*(>>|>)\s*(\S+)$/);
      if (echoRedir) {
        let text = echoRedir[1].trim();
        if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
          text = text.slice(1, -1);
        }
        text = text.replace(/\\n/g, '\n');
        const op = echoRedir[2];
        const file = echoRedir[3];
        if (op === '>>') {
          this.workingTree[file] = (this.workingTree[file] || '') + text + '\n';
        } else {
          this.workingTree[file] = text + '\n';
        }
        return { kind: 'ok', out: `Wrote ${text.length + 1} byte(s) to ${file}` };
      }

      const tokens = tokenizeArgs(line);
      const cmd = tokens[0];
      const args = tokens.slice(1);

      if (cmd === 'clear') return { kind: 'clear', out: '' };

      if (cmd === 'help') {
        return {
          kind: 'info',
          out: [
            'Available commands:',
            '  Shell:   help, clear, ls, cat <file>, touch <file>, rm <file>, echo "txt" > file',
            '  Status:  git status, git diff [--staged], git log [--oneline --all --graph], git reflog',
            '  Stage:   git add <file|.>, git reset [file|--soft|--mixed|--hard] [ref], git restore [--staged] <file>',
            '  Commit:  git commit -m "msg", git commit --amend -m "msg", git commit -am "msg"',
            '  Branch:  git branch [-d] [name], git checkout [-b] <target>, git switch [-c] <target>',
            '  History: git merge [--no-ff|--squash] <br>, git rebase <br>, git cherry-pick <ref>, git revert <ref>',
            '  Tags:    git tag [-a <name> -m "msg" | -d <name>], git show <ref>',
            '  Stash:   git stash [push [-m "msg"]|pop|list|drop]',
            '  Remote:  git remote -v, git fetch, git push, git pull',
            '  Objects: git cat-file <-p|-t|-s> <sha>',
          ].join('\n'),
        };
      }

      if (cmd === 'ls') {
        const files = Object.keys(this.workingTree).sort();
        return { kind: 'info', out: files.length ? files.join('  ') : '(empty working directory)' };
      }

      if (cmd === 'cat') {
        const f = args[0];
        if (!f) return { kind: 'err', out: 'usage: cat <file>' };
        if (this.workingTree[f] === undefined) return { kind: 'err', out: `cat: ${f}: No such file` };
        return { kind: 'info', out: this.workingTree[f].replace(/\n$/, '') };
      }

      if (cmd === 'touch') {
        const f = args[0];
        if (!f) return { kind: 'err', out: 'usage: touch <file>' };
        if (this.workingTree[f] === undefined) this.workingTree[f] = '';
        return { kind: 'ok', out: `Created ${f}` };
      }

      if (cmd === 'rm') {
        const f = args[0];
        if (!f || this.workingTree[f] === undefined) return { kind: 'err', out: `rm: ${f || ''}: No such file` };
        delete this.workingTree[f];
        return { kind: 'ok', out: `Removed ${f}` };
      }

      if (cmd !== 'git') {
        return { kind: 'err', out: `command not found: ${cmd} (type 'help' for commands)` };
      }

      const sub = args[0];
      const rest = args.slice(1);
      if (!sub) return { kind: 'err', out: 'usage: git <command> [args] (type "help")' };

      switch (sub) {
        case 'init': {
          this.reset();
          return { kind: 'ok', out: 'Reinitialized Git repository in .git/' };
        }
        case 'status': {
          const st = this.getStatus();
          const lines = [];
          lines.push(st.detached ? `HEAD detached at ${shortSha(st.headSha)}` : `On branch ${st.branch}`);
          if (st.staged.length) {
            lines.push('Changes to be committed:');
            st.staged.forEach((x) => lines.push(`  ${x.status.padEnd(10)} ${x.file}`));
          }
          if (st.unstaged.length) {
            lines.push('Changes not staged for commit:');
            st.unstaged.forEach((x) => lines.push(`  ${x.status.padEnd(10)} ${x.file}`));
          }
          if (st.untracked.length) {
            lines.push('Untracked files:');
            st.untracked.forEach((x) => lines.push(`  ${x.file}`));
          }
          if (st.clean) lines.push('nothing to commit, working tree clean');
          return { kind: 'info', out: lines.join('\n') };
        }
        case 'add': {
          if (!rest.length) return { kind: 'err', out: 'Nothing specified, nothing added.' };
          if (rest[0] === '.' || rest[0] === '-A' || rest[0] === '--all') {
            const r = this.stageAll();
            return { kind: r.ok ? 'ok' : 'err', out: r.msg };
          }
          const msgs = [];
          for (const f of rest) {
            const r = this.stageFile(f);
            msgs.push(r.msg);
            if (!r.ok) return { kind: 'err', out: r.msg };
          }
          return { kind: 'ok', out: msgs.join('\n') };
        }
        case 'commit': {
          const amend = rest.includes('--amend');
          const allowEmpty = rest.includes('--allow-empty');
          if (rest.includes('-am') || (rest.includes('-a') && rest.includes('-m'))) {
            this.stageAll();
          }
          let msg = '';
          const mIdx = rest.findIndex((x) => x === '-m' || x === '-am');
          if (mIdx !== -1 && rest[mIdx + 1] !== undefined) msg = rest[mIdx + 1];
          else if (!amend) return { kind: 'err', out: 'Please supply a message with -m "your message"' };
          const r = this.commit(msg, { amend, allowEmpty });
          return { kind: r.ok ? 'ok' : 'warn', out: r.msg };
        }
        case 'reset': {
          const mode = rest.find((x) => x === '--soft' || x === '--mixed' || x === '--hard');
          const others = rest.filter((x) => x !== mode);
          if (!mode && others.length && this.index[others[0]] !== undefined && !this.resolveRef(others[0])) {
            const r = this.unstageFile(others[0]);
            return { kind: 'ok', out: r.msg };
          }
          if (!mode && others.length === 0) {
            this.index = this.getCommitIndex(this.getHeadSha());
            return { kind: 'ok', out: 'Unstaged all staged changes (mixed reset to HEAD).' };
          }
          const r = this.resetMode(mode || '--mixed', others[0] || 'HEAD');
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'restore': {
          const staged = rest.includes('--staged');
          const files = rest.filter((x) => x !== '--staged' && x !== '--worktree');
          if (!files.length) return { kind: 'err', out: 'usage: git restore [--staged] <file|.>' };
          const targetFiles = files[0] === '.' ? Object.keys({ ...this.workingTree, ...this.index }) : files;
          const out = [];
          for (const f of targetFiles) {
            const r = staged ? this.unstageFile(f) : this.discardFile(f);
            out.push(r.msg);
          }
          return { kind: 'ok', out: out.join('\n') };
        }
        case 'branch': {
          if (!rest.length || (rest.length === 1 && rest[0] === '-a')) {
            const lines = Object.keys(this.branches).sort().map((b) => {
              const cur = this.HEAD.type === 'branch' && this.HEAD.name === b ? '* ' : '  ';
              return `${cur}${b} (${shortSha(this.branches[b])})`;
            });
            if (rest.includes('-a')) {
              for (const b of Object.keys(this.remote.branches).sort()) {
                lines.push(`  remotes/origin/${b} (${shortSha(this.remote.branches[b])})`);
              }
            }
            return { kind: 'info', out: lines.join('\n') };
          }
          if (rest[0] === '-d' || rest[0] === '-D') {
            const r = this.deleteBranch(rest[1]);
            return { kind: r.ok ? 'ok' : 'err', out: r.msg };
          }
          const r = this.createBranch(rest[0], rest[1]);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'checkout': {
          if (rest[0] === '-b') {
            const b = rest[1];
            const cr = this.createBranch(b, rest[2]);
            if (!cr.ok) return { kind: 'err', out: cr.msg };
            const co = this.checkout(b);
            return { kind: 'ok', out: `Switched to a new branch '${b}'` };
          }
          if (rest[0] === '--' && rest[1]) {
            const r = this.discardFile(rest[1]);
            return { kind: r.ok ? 'ok' : 'err', out: r.msg };
          }
          if (!rest[0]) return { kind: 'err', out: 'usage: git checkout [-b] <branch|commit>' };
          const r = this.checkout(rest[0]);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'switch': {
          if (rest[0] === '-c' || rest[0] === '--create') {
            const b = rest[1];
            const cr = this.createBranch(b, rest[2]);
            if (!cr.ok) return { kind: 'err', out: cr.msg };
            this.checkout(b);
            return { kind: 'ok', out: `Switched to a new branch '${b}'` };
          }
          if (!rest[0]) return { kind: 'err', out: 'usage: git switch [-c] <branch>' };
          if (!this.branches[rest[0]]) {
            return { kind: 'err', out: `fatal: invalid reference: '${rest[0]}' (use 'git switch -c ${rest[0]}' to create)` };
          }
          const r = this.checkout(rest[0]);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'merge': {
          let mode = 'auto';
          if (rest.includes('--no-ff')) mode = 'no-ff';
          else if (rest.includes('--squash')) mode = 'squash';
          else if (rest.includes('--ff-only')) mode = 'ff-only';
          const target = rest.find((x) => !x.startsWith('-'));
          if (!target) return { kind: 'err', out: 'usage: git merge [--no-ff|--squash] <branch>' };
          const r = this.merge(target, mode);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'rebase': {
          const target = rest.find((x) => !x.startsWith('-'));
          if (!target) return { kind: 'err', out: 'usage: git rebase <branch>' };
          const r = this.rebase(target);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'cherry-pick': {
          if (!rest[0]) return { kind: 'err', out: 'usage: git cherry-pick <commit>' };
          const r = this.cherryPick(rest[0]);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'revert': {
          if (!rest[0]) return { kind: 'err', out: 'usage: git revert <commit>' };
          const r = this.revert(rest[0]);
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'tag': {
          if (!rest.length) {
            const list = Object.keys(this.tags).sort();
            return { kind: 'info', out: list.length ? list.join('\n') : '(no tags)' };
          }
          if (rest[0] === '-d') {
            if (!this.tags[rest[1]]) return { kind: 'err', out: `error: tag '${rest[1]}' not found.` };
            delete this.tags[rest[1]];
            return { kind: 'ok', out: `Deleted tag '${rest[1]}'` };
          }
          const annotated = rest.includes('-a');
          const mIdx = rest.indexOf('-m');
          const msg = mIdx !== -1 ? rest[mIdx + 1] || '' : '';
          const name = rest.find((x, i) => !x.startsWith('-') && i !== mIdx + 1);
          if (!name) return { kind: 'err', out: 'usage: git tag [-a] <name> [-m "msg"] [ref]' };
          const target = this.getHeadSha();
          if (annotated) {
            const content = `object ${target}\ntype commit\ntag ${name}\ntagger ${this.author}\n\n${msg || name}`;
            const tagSha = this._storeObject('tag', content, {
              object: target, type: 'commit', tag: name, tagger: this.author, message: msg || name,
            });
            this.tags[name] = { sha: tagSha, target, annotated: true, message: msg || name };
          } else {
            this.tags[name] = { sha: target, target, annotated: false, message: '' };
          }
          return { kind: 'ok', out: `Created ${annotated ? 'annotated ' : 'lightweight '}tag '${name}' -> ${shortSha(target)}` };
        }
        case 'stash': {
          const action = rest[0] || 'push';
          if (action === 'list') {
            if (!this.stash.length) return { kind: 'info', out: '(stash is empty)' };
            return {
              kind: 'info',
              out: this.stash.map((s, i) => `stash@{${i}}: ${s.message}`).join('\n'),
            };
          }
          if (action === 'drop') {
            const idx = rest[1] ? parseInt(rest[1].replace(/\D/g, ''), 10) : 0;
            if (!this.stash[idx]) return { kind: 'err', out: `stash@{${idx}} is not a valid reference` };
            this.stash.splice(idx, 1);
            return { kind: 'ok', out: `Dropped stash@{${idx}}` };
          }
          if (action === 'pop' || action === 'apply') {
            if (!this.stash.length) return { kind: 'warn', out: 'No stash entries found.' };
            const entry = action === 'pop' ? this.stash.shift() : this.stash[0];
            this.workingTree = cloneObj(entry.workingTree);
            this.index = cloneObj(entry.index);
            return { kind: 'ok', out: `Applied ${entry.message}${action === 'pop' ? ' (dropped from stash)' : ''}` };
          }
          // push / save
          const st = this.getStatus();
          if (st.clean) return { kind: 'info', out: 'No local changes to save' };
          const mIdx = rest.indexOf('-m');
          const msg = mIdx !== -1 && rest[mIdx + 1]
            ? `On ${this.getHeadLabel()}: ${rest[mIdx + 1]}`
            : `WIP on ${this.getHeadLabel()}: ${shortSha(this.getHeadSha())}`;
          this.stash.unshift({
            message: msg,
            workingTree: cloneObj(this.workingTree),
            index: cloneObj(this.index),
            branch: this.getHeadLabel(),
          });
          this.workingTree = this.getCommitFiles(this.getHeadSha());
          this.index = this.getCommitIndex(this.getHeadSha());
          return { kind: 'ok', out: `Saved working directory and index state ${msg}` };
        }
        case 'log': {
          const oneline = rest.includes('--oneline');
          const all = rest.includes('--all');
          const graph = rest.includes('--graph');
          const commits = all ? this.getAllReachableCommits(false) : this.getLogCommits(this.getHeadSha(), 20);
          if (!commits.length) return { kind: 'info', out: '(no commits yet)' };
          const lines = commits.map((c) => {
            const refs = this.getRefLabelsForCommit(c.sha).map((r) => r.text);
            const refStr = refs.length ? ` (${refs.join(', ')})` : '';
            const prefix = graph ? (c.meta.parents.length > 1 ? '*\\  ' : '*   ') : '';
            if (oneline) return `${prefix}${shortSha(c.sha)}${refStr} ${c.meta.message}`;
            return [
              `${prefix}commit ${c.sha}${refStr}`,
              `Author: ${c.meta.author}`,
              `Date:   ${c.meta.date}`,
              `    ${c.meta.message}`,
              '',
            ].join('\n');
          });
          return { kind: 'info', out: lines.join('\n').trimEnd() };
        }
        case 'reflog': {
          if (!this.reflog.length) return { kind: 'info', out: '(reflog empty)' };
          return {
            kind: 'info',
            out: this.reflog.slice(0, 20).map((r, i) => `${shortSha(r.sha)} HEAD@{${i}}: ${r.action}: ${r.message}`).join('\n'),
          };
        }
        case 'diff': {
          const staged = rest.includes('--staged') || rest.includes('--cached');
          const chunks = [];
          if (staged) {
            const headIdx = this.getCommitIndex(this.getHeadSha());
            const keys = new Set([...Object.keys(headIdx), ...Object.keys(this.index)]);
            for (const f of [...keys].sort()) {
              if (headIdx[f] !== this.index[f]) {
                const a = headIdx[f] ? this.objects.get(headIdx[f]).content : '';
                const b = this.index[f] ? this.objects.get(this.index[f]).content : '';
                chunks.push(simpleLineDiff(a, b, f).map((l) => l.text).join('\n'));
              }
            }
          } else {
            const keys = new Set([...Object.keys(this.index), ...Object.keys(this.workingTree)]);
            for (const f of [...keys].sort()) {
              const iObj = this.index[f] ? this.objects.get(this.index[f]) : null;
              const a = iObj ? iObj.content : null;
              const b = this.workingTree[f] !== undefined ? this.workingTree[f] : null;
              if (a !== b && iObj) {
                chunks.push(simpleLineDiff(a, b || '', f).map((l) => l.text).join('\n'));
              }
            }
          }
          return { kind: 'info', out: chunks.length ? chunks.join('\n\n') : '(no diff)' };
        }
        case 'show': {
          const ref = rest[0] || 'HEAD';
          const sha = this.resolveRef(ref);
          if (!sha) return { kind: 'err', out: `fatal: ambiguous argument '${ref}'` };
          const obj = this.objects.get(sha);
          if (!obj) return { kind: 'err', out: `fatal: object not found: ${sha}` };
          return { kind: 'info', out: `object ${obj.sha} (${obj.type}, ${obj.size} bytes)\n\n${obj.content}` };
        }
        case 'cat-file': {
          const flag = rest[0];
          const ref = rest[1];
          if (!flag || !ref) return { kind: 'err', out: 'usage: git cat-file <-p|-t|-s> <sha|ref>' };
          let obj = null;
          if (this.objects.has(ref)) obj = this.objects.get(ref);
          else {
            const lower = ref.toLowerCase();
            for (const [k, v] of this.objects.entries()) {
              if (k.startsWith(lower)) { obj = v; break; }
            }
            if (!obj) {
              const resolved = this.resolveRef(ref);
              if (resolved) obj = this.objects.get(resolved);
            }
          }
          if (!obj) return { kind: 'err', out: `fatal: Not a valid object name ${ref}` };
          if (flag === '-t') return { kind: 'info', out: obj.type };
          if (flag === '-s') return { kind: 'info', out: String(obj.size) };
          return { kind: 'info', out: obj.content };
        }
        case 'remote': {
          return {
            kind: 'info',
            out: `${this.remote.name}\t${this.remote.url} (fetch)\n${this.remote.name}\t${this.remote.url} (push)`,
          };
        }
        case 'push': {
          const r = this.push();
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'fetch': {
          const r = this.fetch();
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        case 'pull': {
          const r = this.pull();
          return { kind: r.ok ? 'ok' : 'err', out: r.msg };
        }
        default:
          return { kind: 'err', out: `git: '${sub}' is not simulated here. Type 'help' for supported commands.` };
      }
    }

    autocomplete(input) {
      const cmds = [
        'help', 'clear', 'ls', 'cat ', 'touch ', 'rm ', 'echo ',
        'git status', 'git add .', 'git add ', 'git commit -m "', 'git commit --amend -m "',
        'git branch', 'git branch -d ', 'git checkout ', 'git checkout -b ',
        'git switch ', 'git switch -c ', 'git merge ', 'git merge --no-ff ', 'git merge --squash ',
        'git rebase ', 'git cherry-pick ', 'git revert ', 'git tag ', 'git stash push',
        'git stash pop', 'git stash list', 'git stash drop', 'git log --oneline --all --graph',
        'git reflog', 'git diff', 'git diff --staged', 'git show HEAD', 'git cat-file -p ',
        'git reset --soft HEAD~1', 'git reset --mixed HEAD~1', 'git reset --hard HEAD~1',
        'git restore ', 'git restore --staged ', 'git push', 'git pull', 'git fetch', 'git remote -v',
      ];
      const lower = input.toLowerCase();
      const matches = cmds.filter((c) => c.toLowerCase().startsWith(lower));
      if (matches.length === 1) return matches[0];

      // Branch / file completion
      const parts = input.split(' ');
      if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        const candidates = [
          ...Object.keys(this.workingTree),
          ...Object.keys(this.branches),
          ...Object.keys(this.tags),
        ];
        const found = candidates.filter((c) => c.startsWith(last));
        if (found.length === 1) {
          parts[parts.length - 1] = found[0];
          return parts.join(' ');
        }
      }
      return matches[0] || input;
    }
  }

  // ---------- Lab 3: Merge Strategies Data ----------
  const MERGE_STRATEGIES = [
    {
      id: 'ff',
      title: 'Fast-Forward Merge',
      cmd: 'git merge --ff-only feat',
      badge: 'Linear History',
      badgeKind: 'ok',
      summary: 'When main has no new commits since the branch diverged, Git simply moves the main pointer forward to the tip of feat. Zero extra merge commits.',
      pros: ['Clean, strictly linear history', 'Trivial git bisect & blame', 'Zero empty merge commits'],
      cons: ['Loses explicit grouping of feature commits', 'Fails if main diverged (unless rebased first)'],
      svg: `<svg viewBox="0 0 420 110" class="svg-box">
        <line x1="50" y1="55" x2="360" y2="55" stroke="#38bdf8" stroke-width="3"/>
        <circle cx="60" cy="55" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="60" y="59" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C1</text>
        <circle cx="155" cy="55" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="155" y="59" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C2</text>
        <circle cx="250" cy="55" r="11" fill="#141b27" stroke="#34d399" stroke-width="2.5"/><text x="250" y="59" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="10">F1</text>
        <circle cx="345" cy="55" r="11" fill="#141b27" stroke="#34d399" stroke-width="2.5"/><text x="345" y="59" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="10">F2</text>
        <rect x="307" y="18" width="76" height="19" rx="4" fill="rgba(56,189,248,.18)" stroke="#38bdf8"/><text x="345" y="31" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="9.5">main, feat</text>
        <text x="155" y="88" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">(main pointer slides right)</text>
      </svg>`,
    },
    {
      id: 'noff',
      title: '3-Way Merge (--no-ff)',
      cmd: 'git merge --no-ff feat',
      badge: 'Preserves Context',
      badgeKind: 'accent',
      summary: 'Creates a new merge commit M with two parents (first parent = main, second parent = feat). Git computes a 3-way diff against their common ancestor (merge-base).',
      pros: ['Preserves exact branch topology & PR boundaries', 'Easy to revert an entire feature (git revert -m 1 M)', 'Never rewrites shared commit SHAs'],
      cons: ['History graph gets noisy with many branches', 'git log requires --first-parent for clarity'],
      svg: `<svg viewBox="0 0 420 120" class="svg-box">
        <path d="M55 72 L355 72" stroke="#38bdf8" stroke-width="3" fill="none"/>
        <path d="M135 72 C165 72, 165 32, 195 32 L265 32 C295 32, 315 72, 355 72" stroke="#34d399" stroke-width="2.5" fill="none"/>
        <circle cx="55" cy="72" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="55" y="76" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C1</text>
        <circle cx="135" cy="72" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="135" y="76" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C2</text>
        <circle cx="245" cy="72" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="245" y="76" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C3</text>
        <circle cx="195" cy="32" r="11" fill="#141b27" stroke="#34d399" stroke-width="2.5"/><text x="195" y="36" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="10">F1</text>
        <circle cx="265" cy="32" r="11" fill="#141b27" stroke="#34d399" stroke-width="2.5"/><text x="265" y="36" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="10">F2</text>
        <circle cx="355" cy="72" r="12" fill="#141b27" stroke="#c084fc" stroke-width="3"/><text x="355" y="76" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="10" font-weight="700">M</text>
        <text x="355" y="102" text-anchor="middle" fill="#c084fc" font-family="monospace" font-size="9.5">2 parents (C3, F2)</text>
      </svg>`,
    },
    {
      id: 'squash',
      title: 'Squash Merge',
      cmd: 'git merge --squash feat && git commit',
      badge: '1 PR = 1 Commit',
      badgeKind: 'warn',
      summary: 'Collapses every commit on feat into a single staged diff on main. Produces one crisp commit per pull request without recording feat as a parent.',
      pros: ['Extremely readable main branch changelog', 'Hides messy WIP/typo commits', 'Simple single-commit revert'],
      cons: ['Loses fine-grained commit history & blame context', 'Delete feat branch after merging (no ancestor link)'],
      svg: `<svg viewBox="0 0 420 120" class="svg-box">
        <line x1="55" y1="74" x2="345" y2="74" stroke="#38bdf8" stroke-width="3"/>
        <path d="M135 74 C160 74, 160 32, 190 32 L255 32" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
        <path d="M255 32 C290 32, 305 60, 340 68" stroke="#fbbf24" stroke-width="2" stroke-dasharray="4 3" fill="none"/>
        <circle cx="55" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="55" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C1</text>
        <circle cx="135" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="135" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C2</text>
        <circle cx="240" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="240" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C3</text>
        <circle cx="190" cy="32" r="10" fill="#141b27" stroke="#94a3b8" stroke-width="1.8"/><text x="190" y="36" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">F1</text>
        <circle cx="255" cy="32" r="10" fill="#141b27" stroke="#94a3b8" stroke-width="1.8"/><text x="255" y="36" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">F2</text>
        <circle cx="345" cy="74" r="13" fill="#141b27" stroke="#fbbf24" stroke-width="3"/><text x="345" y="78" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="10" font-weight="700">S</text>
        <text x="345" y="102" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="9.5">F1+F2 squashed</text>
      </svg>`,
    },
    {
      id: 'rebase',
      title: 'Rebase (Replay)',
      cmd: 'git switch feat && git rebase main',
      badge: 'Rewrites SHAs',
      badgeKind: 'purple',
      summary: 'Detaches feat commits (F1, F2) and replays them one by one on top of the latest main (C3), creating brand-new commits F1′, F2′ with new SHA hashes.',
      pros: ['Clean linear history that keeps individual commits', 'Makes subsequent merge a fast-forward', 'Great for syncing private feature branches'],
      cons: ['Golden Rule: NEVER rebase shared/public branches', 'Can hit conflicts once per replayed commit'],
      svg: `<svg viewBox="0 0 420 120" class="svg-box">
        <line x1="50" y1="74" x2="365" y2="74" stroke="#38bdf8" stroke-width="3"/>
        <path d="M125 74 C148 74, 150 32, 178 32 L235 32" stroke="#64748b" stroke-width="1.8" stroke-dasharray="4 3" fill="none"/>
        <circle cx="50" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="50" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C1</text>
        <circle cx="125" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="125" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C2</text>
        <circle cx="205" cy="74" r="11" fill="#141b27" stroke="#38bdf8" stroke-width="2.5"/><text x="205" y="78" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="10">C3</text>
        <circle cx="178" cy="32" r="9" fill="#0f141d" stroke="#64748b" stroke-width="1.5"/><text x="178" y="35" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="8.5">F1</text>
        <circle cx="235" cy="32" r="9" fill="#0f141d" stroke="#64748b" stroke-width="1.5"/><text x="235" y="35" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="8.5">F2</text>
        <circle cx="285" cy="74" r="11" fill="#141b27" stroke="#c084fc" stroke-width="2.5"/><text x="285" y="78" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="9.5">F1'</text>
        <circle cx="360" cy="74" r="11" fill="#141b27" stroke="#c084fc" stroke-width="2.5"/><text x="360" y="78" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="9.5">F2'</text>
        <text x="322" y="102" text-anchor="middle" fill="#c084fc" font-family="monospace" font-size="9.5">new SHAs on C3</text>
      </svg>`,
    },
  ];

  // ---------- Lab 3: Interactive Conflict Scenarios ----------
  const CONFLICT_SCENARIOS = [
    {
      id: 'appjs',
      file: 'app.js',
      title: 'app.js — API Endpoint Conflict',
      branch: 'feat/v2-api',
      desc: 'Both main and feat/v2-api edited the API base URL and timeout on the same lines.',
      before: 'export function createClient() {\n  return {',
      current: '    baseUrl: "https://api.example.com/v1",\n    timeoutMs: 5000,',
      incoming: '    baseUrl: "https://api.example.com/v2",\n    timeoutMs: 12000,\n    retries: 3,',
      after: '  };\n}',
    },
    {
      id: 'config',
      file: 'config.json',
      title: 'config.json — Environment Flags',
      branch: 'feat/observability',
      desc: 'main enabled strict caching while feat/observability added telemetry settings inside the same block.',
      before: '{\n  "service": "checkout",',
      current: '  "cacheTtlSec": 300,\n  "strictMode": true',
      incoming: '  "telemetry": true,\n  "sampleRate": 0.25',
      after: '}',
    },
    {
      id: 'authpy',
      file: 'auth.py',
      title: 'auth.py — Session Validation',
      branch: 'feat/jwt-expiry',
      desc: 'Security patch on main changed token check while feature branch enforced issuer validation.',
      before: 'def verify_token(token):',
      current: '    if not token or len(token) < 32:\n        return False\n    return check_signature(token)',
      incoming: '    claims = decode_jwt(token)\n    if claims.get("iss") != "git-studio":\n        raise ValueError("Invalid issuer")\n    return claims',
      after: '\n# end of module',
    },
  ];

  // ---------- Lab 5: Undo Decision Wizard ----------
  const UNDO_WIZARD_OPTIONS = [
    {
      id: 'unstaged',
      q: 'I edited a file (not staged yet) and want to throw away my changes.',
      cmd: 'git restore app.js',
      oldCmd: 'git checkout -- app.js',
      danger: 'high',
      note: 'Uncommitted working-tree edits are permanently discarded. Commit or stash if unsure.',
    },
    {
      id: 'unstage',
      q: 'I ran git add by mistake and want to unstage without losing edits.',
      cmd: 'git restore --staged app.js',
      oldCmd: 'git reset HEAD app.js',
      danger: 'safe',
      note: 'Moves file back to unstaged. Working Directory edits remain completely untouched.',
    },
    {
      id: 'lastmsg',
      q: 'I made a typo in my last commit message (or forgot one file).',
      cmd: 'git add forgotten.js && git commit --amend -m "fix: accurate message"',
      oldCmd: 'git commit --amend',
      danger: 'warn',
      note: 'Creates a NEW commit SHA replacing HEAD. Safe on local branches; avoid after pushing to shared branches.',
    },
    {
      id: 'undo-local',
      q: 'I want to undo my last local commit but keep all files staged.',
      cmd: 'git reset --soft HEAD~1',
      oldCmd: 'git reset --soft HEAD@{1}',
      danger: 'safe',
      note: 'Moves HEAD back 1 commit. Both Staging Area and Working Directory keep every change.',
    },
    {
      id: 'undo-public',
      q: 'I already pushed a bad commit to main and must undo it safely.',
      cmd: 'git revert <bad-sha>',
      oldCmd: 'git revert --no-commit <bad-sha>',
      danger: 'safe',
      note: 'Adds a NEW inverse commit. Preserves shared history — teammates never face force-push chaos.',
    },
    {
      id: 'lost-commit',
      q: 'I ran git reset --hard and lost a commit I actually needed!',
      cmd: 'git reflog  # then: git branch rescue <lost-sha>',
      oldCmd: 'git cherry-pick <lost-sha>',
      danger: 'safe',
      note: 'Commits stay in .git/objects until GC (~30–90 days). Reflog shows every place HEAD pointed.',
    },
  ];

  // ---------- Lab 6: Workflows & Conventional Commits ----------
  const WORKFLOW_MODELS = [
    {
      id: 'trunk',
      title: 'Trunk-Based Development',
      cadence: 'Multiple deploys / day',
      branches: 'main + short-lived branches (<24h)',
      bestFor: 'High-velocity SaaS, strong CI/CD & feature flags',
      tradeoff: 'Requires automated tests & disciplined small PRs',
      svg: `<svg viewBox="0 0 360 95" class="svg-box">
        <line x1="25" y1="54" x2="335" y2="54" stroke="#38bdf8" stroke-width="3"/>
        <path d="M70 54 C85 54, 85 24, 105 24 C125 24, 125 54, 140 54" stroke="#34d399" stroke-width="2" fill="none"/>
        <path d="M195 54 C210 54, 210 24, 230 24 C250 24, 250 54, 265 54" stroke="#c084fc" stroke-width="2" fill="none"/>
        <circle cx="45" cy="54" r="6" fill="#38bdf8"/><circle cx="140" cy="54" r="6" fill="#38bdf8"/>
        <circle cx="170" cy="54" r="6" fill="#38bdf8"/><circle cx="265" cy="54" r="6" fill="#38bdf8"/>
        <circle cx="315" cy="54" r="6" fill="#fbbf24"/>
        <text x="105" y="16" text-anchor="middle" fill="#34d399" font-family="monospace" font-size="8.5">&lt;1d branch</text>
        <text x="230" y="16" text-anchor="middle" fill="#c084fc" font-family="monospace" font-size="8.5">feature flag</text>
        <text x="315" y="76" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="8.5">deploy</text>
      </svg>`,
    },
    {
      id: 'github',
      title: 'GitHub Flow',
      cadence: 'Continuous via PRs',
      branches: 'main + feature/* PR branches',
      bestFor: 'Web apps, open-source, small-to-medium teams',
      tradeoff: 'Simple & fast; assumes main is always deployable',
      svg: `<svg viewBox="0 0 360 95" class="svg-box">
        <line x1="25" y1="58" x2="335" y2="58" stroke="#38bdf8" stroke-width="3"/>
        <path d="M60 58 C80 58, 80 24, 110 24 L210 24 C235 24, 240 58, 260 58" stroke="#34d399" stroke-width="2.4" fill="none"/>
        <circle cx="110" cy="24" r="5" fill="#34d399"/><circle cx="160" cy="24" r="5" fill="#34d399"/><circle cx="210" cy="24" r="5" fill="#34d399"/>
        <circle cx="60" cy="58" r="6" fill="#38bdf8"/><circle cx="260" cy="58" r="7" fill="#c084fc"/><circle cx="310" cy="58" r="6" fill="#fbbf24"/>
        <text x="160" y="14" text-anchor="middle" fill="#34d399" font-family="monospace" font-size="8.5">PR + review + CI</text>
        <text x="260" y="78" text-anchor="middle" fill="#c084fc" font-family="monospace" font-size="8.5">merge</text>
      </svg>`,
    },
    {
      id: 'gitflow',
      title: 'GitFlow',
      cadence: 'Scheduled versioned releases',
      branches: 'main, develop, feature/*, release/*, hotfix/*',
      bestFor: 'Desktop/enterprise software supporting strict QA cycles',
      tradeoff: 'High ceremony & frequent merge conflicts on long branches',
      svg: `<svg viewBox="0 0 360 98" class="svg-box">
        <line x1="20" y1="22" x2="340" y2="22" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="20" y1="54" x2="340" y2="54" stroke="#818cf8" stroke-width="2.5"/>
        <path d="M55 54 L80 78 L155 78 L180 54" stroke="#34d399" stroke-width="2" fill="none"/>
        <path d="M210 54 L235 36 L275 36 L295 22" stroke="#fbbf24" stroke-width="2" fill="none"/>
        <path d="M120 22 L135 12 L170 12 L185 22" stroke="#fb7185" stroke-width="1.8" fill="none"/>
        <text x="26" y="16" fill="#38bdf8" font-family="monospace" font-size="8">main</text>
        <text x="26" y="48" fill="#818cf8" font-family="monospace" font-size="8">develop</text>
        <text x="118" y="90" text-anchor="middle" fill="#34d399" font-family="monospace" font-size="8">feature</text>
        <text x="255" y="48" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="8">release</text>
      </svg>`,
    },
    {
      id: 'release',
      title: 'Release Branches',
      cadence: 'Multi-version LTS maintenance',
      branches: 'main + release/1.x, release/2.x + cherry-pick fixes',
      bestFor: 'SDKs, databases, OS & libraries with active LTS lines',
      tradeoff: 'Requires disciplined cherry-picking of security patches',
      svg: `<svg viewBox="0 0 360 95" class="svg-box">
        <line x1="25" y1="30" x2="335" y2="30" stroke="#38bdf8" stroke-width="2.5"/>
        <path d="M90 30 C110 30, 110 64, 130 64 L320 64" stroke="#fbbf24" stroke-width="2.3" fill="none"/>
        <path d="M225 30 L245 64" stroke="#fb7185" stroke-width="1.8" stroke-dasharray="3 2" fill="none"/>
        <circle cx="90" cy="30" r="5" fill="#38bdf8"/><circle cx="225" cy="30" r="5" fill="#fb7185"/>
        <circle cx="245" cy="64" r="5" fill="#fb7185"/><circle cx="305" cy="64" r="5" fill="#fbbf24"/>
        <text x="30" y="22" fill="#38bdf8" font-family="monospace" font-size="8.5">main (v2-dev)</text>
        <text x="140" y="80" fill="#fbbf24" font-family="monospace" font-size="8.5">release/1.x (LTS)</text>
        <text x="255" y="48" fill="#fb7185" font-family="monospace" font-size="8">cherry-pick</text>
      </svg>`,
    },
  ];

  const CONVENTIONAL_TYPES = [
    { type: 'feat', bump: 'MINOR', desc: 'A new feature for the user' },
    { type: 'fix', bump: 'PATCH', desc: 'A bug fix' },
    { type: 'perf', bump: 'PATCH', desc: 'Performance improvement' },
    { type: 'refactor', bump: 'NONE', desc: 'Code change without bug fix or feature' },
    { type: 'docs', bump: 'NONE', desc: 'Documentation only changes' },
    { type: 'style', bump: 'NONE', desc: 'Formatting, whitespace, semicolons' },
    { type: 'test', bump: 'NONE', desc: 'Adding or updating tests' },
    { type: 'build', bump: 'NONE', desc: 'Build system or dependency updates' },
    { type: 'ci', bump: 'NONE', desc: 'CI/CD config or workflow scripts' },
    { type: 'chore', bump: 'NONE', desc: 'Routine maintenance tasks' },
    { type: 'revert', bump: 'PATCH', desc: 'Reverts a previous commit' },
  ];

  function lintConventionalCommit(header, body, footer, isBreakingFlag) {
    const issues = [];
    const match = header.match(/^(feat|fix|perf|refactor|docs|style|test|build|ci|chore|revert)(\([a-z0-9._-]+\))?(!)?:\s(.+)$/);
    let type = null, scope = null, bang = false, subject = '';
    if (!match) {
      issues.push('Header must match: <type>(<optional-scope>)<!>: <description>');
    } else {
      type = match[1];
      scope = match[2] ? match[2].slice(1, -1) : null;
      bang = Boolean(match[3]);
      subject = match[4];
      if (subject.length < 4) issues.push('Subject description is too short (< 4 chars).');
      if (subject.endsWith('.')) issues.push('Avoid trailing period in commit subject.');
      if (/^[A-Z][a-z]/.test(subject)) issues.push('Convention prefers lowercase start for imperative subject.');
    }
    if (header.length > 72) issues.push(`Header is ${header.length} chars (recommended <= 72).`);
    const hasBreakingFooter = /BREAKING[ -]CHANGE:/m.test(footer || '');
    const breaking = bang || hasBreakingFooter || isBreakingFlag;

    let bump = 'NONE';
    if (breaking) bump = 'MAJOR';
    else if (type) {
      const info = CONVENTIONAL_TYPES.find((t) => t.type === type);
      bump = info ? info.bump : 'NONE';
    }
    return {
      valid: issues.length === 0,
      issues,
      type,
      scope,
      breaking,
      bump,
    };
  }

  // ---------- Lab 7: git bisect Bug Hunter ----------
  const BISECT_MESSAGES = [
    'chore: initialize repo',
    'feat: add router module',
    'feat: build auth middleware',
    'style: apply prettier rules',
    'feat: add invoice calculator',
    'refactor: extract currency utils',
    'perf: memoize tax rate lookup',
    'fix: align table borders',
    'feat: support multi-currency checkout',
    'docs: update API schema guide',
    'test: add snapshot fixtures',
    'chore: bump lockfile versions',
  ];

  function createBisectState(forcedCulprit) {
    const culprit = typeof forcedCulprit === 'number'
      ? forcedCulprit
      : 3 + Math.floor(Math.random() * 7); // between index 3 and 9
    const commits = BISECT_MESSAGES.map((msg, idx) => ({
      idx,
      sha: sha1(`bisect-commit-${idx}-${msg}`).slice(0, 7),
      msg,
      isBuggy: idx >= culprit,
      mark: null, // 'good' | 'bad' | null
    }));
    commits[0].mark = 'good';
    commits[commits.length - 1].mark = 'bad';
    return {
      culprit,
      commits,
      low: 0,
      high: commits.length - 1,
      mid: Math.floor((0 + commits.length - 1) / 2),
      steps: 0,
      found: false,
      log: [
        `git bisect start`,
        `git bisect good ${commits[0].sha}  (#0 ${commits[0].msg})`,
        `git bisect bad ${commits[commits.length - 1].sha}  (#11 ${commits[commits.length - 1].msg})`,
      ],
    };
  }

  function stepBisect(state, verdict) {
    if (state.found) return state;
    const c = state.commits[state.mid];
    c.mark = verdict;
    state.steps++;
    const truth = c.isBuggy ? 'bad' : 'good';
    const mismatch = verdict !== truth;
    state.log.push(
      `Step ${state.steps}: git bisect ${verdict} ${c.sha}${mismatch ? '  [!] Hint: actual test result is ' + truth.toUpperCase() : ''}`
    );
    if (mismatch) return { ...state, lastWarning: `Commit #${c.idx} (${c.sha}) is actually ${truth.toUpperCase()}! Undo or mark ${truth}.` };

    if (verdict === 'good') state.low = state.mid;
    else state.high = state.mid;

    if (state.high - state.low <= 1) {
      state.found = true;
      state.mid = state.high;
      state.log.push(`DONE! ${state.commits[state.high].sha} is the first bad commit: "${state.commits[state.high].msg}"`);
    } else {
      state.mid = Math.floor((state.low + state.high) / 2);
    }
    return { ...state, lastWarning: null };
  }

  // ---------- Lab 7: Interactive Rebase Planner ----------
  const DEFAULT_REBASE_COMMITS = [
    { id: 1, sha: 'a1b2c3d', action: 'pick', msg: 'feat(search): add fuzzy matcher core', rewordMsg: '' },
    { id: 2, sha: 'e4f5a6b', action: 'fixup', msg: 'typo in variable name', rewordMsg: '' },
    { id: 3, sha: 'c7d8e9f', action: 'squash', msg: 'wip: tune scoring weights', rewordMsg: '' },
    { id: 4, sha: '1122334', action: 'drop', msg: 'debug console.log everywhere', rewordMsg: '' },
    { id: 5, sha: '5566778', action: 'reword', msg: 'docs: add search usage', rewordMsg: 'docs(search): document fuzzy ranking options' },
  ];

  function computeRebasePreview(items) {
    const output = [];
    const warnings = [];
    let counter = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.action === 'drop') {
        continue;
      }
      if ((it.action === 'squash' || it.action === 'fixup') && output.length === 0) {
        warnings.push(`Cannot ${it.action} "${it.sha}" because there is no previous kept commit — treating as pick.`);
        counter++;
        output.push({
          newSha: sha1(`rebase-${counter}-${it.sha}-${it.msg}`).slice(0, 7),
          msg: it.msg,
          mergedFrom: [it.sha],
          actions: ['pick'],
        });
        continue;
      }
      if (it.action === 'squash') {
        const prev = output[output.length - 1];
        prev.msg = `${prev.msg} / ${it.msg}`;
        prev.mergedFrom.push(it.sha);
        prev.actions.push('squash');
        prev.newSha = sha1(`rebase-sq-${prev.mergedFrom.join('-')}`).slice(0, 7);
      } else if (it.action === 'fixup') {
        const prev = output[output.length - 1];
        prev.mergedFrom.push(it.sha);
        prev.actions.push('fixup');
        prev.newSha = sha1(`rebase-fx-${prev.mergedFrom.join('-')}`).slice(0, 7);
      } else {
        counter++;
        const finalMsg = it.action === 'reword' && it.rewordMsg.trim() ? it.rewordMsg.trim() : it.msg;
        output.push({
          newSha: sha1(`rebase-${counter}-${it.sha}-${finalMsg}`).slice(0, 7),
          msg: finalMsg,
          mergedFrom: [it.sha],
          actions: [it.action],
        });
      }
    }
    return { output, warnings };
  }

  // ---------- Lab 7: Git Hooks Reference ----------
  const GIT_HOOKS = [
    { name: 'pre-commit', side: 'Client', trigger: 'Before commit message editor', abort: 'Yes (exit ≠ 0)', use: 'Run linters, formatters, secret scanners, fast unit tests' },
    { name: 'prepare-commit-msg', side: 'Client', trigger: 'After default message created', abort: 'Yes', use: 'Inject ticket ID from branch name (e.g. JIRA-123)' },
    { name: 'commit-msg', side: 'Client', trigger: 'After user writes message', abort: 'Yes', use: 'Enforce Conventional Commits / commitlint rules' },
    { name: 'post-commit', side: 'Client', trigger: 'After commit completes', abort: 'No', use: 'Desktop notifications, local metadata logs' },
    { name: 'pre-push', side: 'Client', trigger: 'Before sending refs to remote', abort: 'Yes', use: 'Full test suite, block pushes to protected main' },
    { name: 'post-merge', side: 'Client', trigger: 'After git merge / pull finishes', abort: 'No', use: 'Auto-install dependencies when lockfile changes' },
    { name: 'post-checkout', side: 'Client', trigger: 'After switching branches', abort: 'No', use: 'Warn about environment drift or rebuild caches' },
    { name: 'pre-receive', side: 'Server', trigger: 'Before updating any pushed ref', abort: 'Yes', use: 'Enforce signed commits, block secrets, policy gates' },
    { name: 'update', side: 'Server', trigger: 'Once per branch being pushed', abort: 'Yes', use: 'Per-branch ACLs and naming conventions' },
    { name: 'post-receive', side: 'Server', trigger: 'After refs updated on server', abort: 'No', use: 'Trigger CI/CD webhooks, Slack alerts, deploys' },
  ];

  global.GitEngines = {
    sha1,
    shortSha,
    simpleLineDiff,
    GitRepo,
    MERGE_STRATEGIES,
    CONFLICT_SCENARIOS,
    UNDO_WIZARD_OPTIONS,
    WORKFLOW_MODELS,
    CONVENTIONAL_TYPES,
    lintConventionalCommit,
    createBisectState,
    stepBisect,
    DEFAULT_REBASE_COMMITS,
    computeRebasePreview,
    GIT_HOOKS,
  };
})(window);
