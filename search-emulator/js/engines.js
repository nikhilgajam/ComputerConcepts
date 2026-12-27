/* ============================================================================
   Search Engines & Information Retrieval Studio — Core Algorithmic Engines
   Exposes window.SearchEngines (zero dependencies, 100% offline, Node-safe)
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. Default Multi-Document CS Corpus (8 realistic documents)
     -------------------------------------------------------------------------- */
  var DEFAULT_CORPUS = [
    {
      id: 1,
      title: 'Inverted Index & Postings Compression',
      tag: 'IR Core',
      code: 'DOC-IR1',
      text: 'An inverted index maps every normalized term to a sorted postings list containing document IDs, term frequencies, and word positions. Phrase queries intersect postings using position offsets and skip pointers. Delta-encoding gaps between sorted doc IDs with variable-byte integers dramatically compresses index storage on disk and in memory.'
    },
    {
      id: 2,
      title: 'Okapi BM25 Ranking & Term Saturation',
      tag: 'Ranking',
      code: 'DOC-BM25',
      text: 'Okapi BM25 improves upon raw TF-IDF ranking through term frequency saturation controlled by parameter k1 and document length normalization controlled by b. Repeating a single keyword ten times inside a document yields diminishing score gains under BM25, whereas naive TF grows linearly. Short focused documents beat sprawling noisy pages for the same query match.'
    },
    {
      id: 3,
      title: 'Hybrid Search: Dense Vectors & HNSW',
      tag: 'Vectors',
      code: 'DOC-VEC3',
      text: 'Dense neural embeddings map queries and documents into a shared semantic vector space so synonyms and paraphrases retrieve accurately even without exact keyword overlap. HNSW builds a hierarchical navigable small world graph for approximate nearest neighbor lookup in milliseconds. Reciprocal Rank Fusion merges sparse lexical signals with dense semantic cosine similarity.'
    },
    {
      id: 4,
      title: 'Distributed Search Shards & Replication',
      tag: 'Systems',
      code: 'DOC-SYS4',
      text: 'Large-scale search engines partition documents across horizontal shards replicated for high availability and fault tolerance. A scatter-gather coordinator fans each query out to every shard in parallel, merges top-K priority queues, and returns ranked results inside a strict tail-latency budget. Near-real-time refresh periodically merges immutable Lucene segments.'
    },
    {
      id: 5,
      title: 'Raft Consensus & Replicated Cluster State',
      tag: 'Distributed',
      code: 'DOC-RAFT',
      text: 'Raft provides understandable distributed consensus for replicated cluster metadata and configuration logs. Nodes elect a single leader via quorum voting, replicate write-ahead log entries safely across follower replicas, and recover deterministically from network partitions or sudden node crashes without split-brain inconsistency.'
    },
    {
      id: 6,
      title: 'HTTP/3, QUIC & Low-Latency Networking',
      tag: 'Networking',
      code: 'RFC-9114',
      text: 'HTTP/3 runs over QUIC and UDP to eliminate TCP head-of-line blocking across multiplexed packet streams. Built-in TLS 1.3 reduces handshake round trips to 1-RTT or 0-RTT connection resumption, cutting web page load latency dramatically on lossy mobile networks. Connection migration preserves active sessions across Wi-Fi and cellular switches.'
    },
    {
      id: 7,
      title: 'Database ACID Transactions & MVCC',
      tag: 'Databases',
      code: 'DOC-DB7',
      text: 'Relational databases guarantee ACID transactions using write-ahead logging for durability and multi-version concurrency control (MVCC) for snapshot isolation. Readers never block writers because each query reads a consistent historical version. B-tree indexes accelerate ordered range scans while LSM-trees optimize heavy sequential write throughput.'
    },
    {
      id: 8,
      title: 'Search Keyword Stuffing Stress Doc',
      tag: 'Benchmark',
      code: 'DOC-STUFF',
      text: 'Search search search index index index ranking ranking bm25 ranking search! This intentionally repetitive document tests whether TF-IDF blindly rewards keyword stuffing while BM25 saturates repeated term frequency cleanly. Longer unfocused text with repetitive index terms should not unfairly outrank concise authoritative explanations about BM25 ranking or inverted index design.'
    }
  ];

  var STOP_WORDS = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'but', 'by',
    'can', 'do', 'does', 'did', 'for', 'from', 'had', 'has', 'have', 'he',
    'her', 'hers', 'him', 'his', 'how', 'if', 'in', 'into', 'is', 'it', 'its',
    'may', 'more', 'no', 'not', 'of', 'on', 'or', 'our', 'over', 'she', 'so',
    'some', 'such', 'than', 'that', 'the', 'their', 'them', 'then', 'there',
    'these', 'they', 'this', 'those', 'through', 'to', 'up', 'upon', 'us',
    'via', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while',
    'who', 'why', 'will', 'with', 'would', 'you', 'your'
  ]);

  /* --------------------------------------------------------------------------
     2. Simple Porter-Style Stemmer (deterministic, zero deps)
     -------------------------------------------------------------------------- */
  function hasVowel(s) {
    return /[aeiouy]/.test(s);
  }

  function endsWithDoubleConsonant(s) {
    if (s.length < 2) return false;
    var a = s[s.length - 1];
    var b = s[s.length - 2];
    return a === b && !/[aeiou]/.test(a);
  }

  function porterLiteStem(word) {
    var w = String(word || '').toLowerCase();
    if (w.length <= 2) return w;

    // Step 1a: Plurals
    if (w.length > 4 && w.endsWith('ies')) {
      w = w.slice(0, -3) + 'y';
    } else if (w.endsWith('sses')) {
      w = w.slice(0, -2);
    } else if (w.length > 3 && w.endsWith('es') && /(ch|sh|x|z|s)es$/.test(w)) {
      w = w.slice(0, -2);
    } else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
      w = w.slice(0, -1);
    }

    // Step 1b: -ing / -ed
    var didTrim = false;
    if (w.length > 5 && w.endsWith('ing')) {
      var stem = w.slice(0, -3);
      if (hasVowel(stem)) { w = stem; didTrim = true; }
    } else if (w.length > 4 && w.endsWith('ed')) {
      var stemEd = w.slice(0, -2);
      if (hasVowel(stemEd)) { w = stemEd; didTrim = true; }
    }

    if (didTrim) {
      if (/(at|bl|iz)$/.test(w)) {
        w += 'e';
      } else if (endsWithDoubleConsonant(w) && !/(l|s|z)$/.test(w)) {
        w = w.slice(0, -1);
      } else if (w.length === 2 && !/[aeiou]/.test(w[0]) && /[aeiou]/.test(w[1])) {
        w += 'e';
      }
    }

    // Step 2: Common derivational suffixes
    var rules = [
      ['ization', 'iz'], ['ational', 'at'], ['fulness', 'ful'], ['ousness', 'ous'],
      ['iveness', 'iv'], ['tional', 'tion'], ['bility', 'bl'], ['ication', 'ic'],
      ['ation', 'at'], ['ement', ''], ['ment', ''], ['ness', ''],
      ['able', ''], ['ible', ''], ['ical', 'ic'], ['izer', 'iz'],
      ['ities', 'ity'], ['ity', ''], ['ous', ''], ['ive', ''], ['ize', 'iz']
    ];
    for (var i = 0; i < rules.length; i++) {
      var suf = rules[i][0];
      var rep = rules[i][1];
      if (w.length > suf.length + 2 && w.endsWith(suf)) {
        var base = w.slice(0, -suf.length);
        if (hasVowel(base)) {
          w = base + rep;
          break;
        }
      }
    }

    // Step 3: Normalize trailing -y -> -i for words > 3 chars (queries/query -> queri)
    if (w.length > 3 && w.endsWith('y') && !/[aeiou]/.test(w[w.length - 2])) {
      w = w.slice(0, -1) + 'i';
    }

    // Step 4: Drop silent trailing -e on stems > 4 chars (except common technical short roots)
    if (w.length > 4 && w.endsWith('e') && !w.endsWith('ee') && !w.endsWith('le')) {
      var noE = w.slice(0, -1);
      if (hasVowel(noE)) w = noE;
    }

    return w;
  }

  /* --------------------------------------------------------------------------
     3. Text Analysis Pipeline & Inverted Index Builder
     -------------------------------------------------------------------------- */
  function defaultAnalysisOpts(opts) {
    return {
      lowercase: opts && opts.lowercase !== undefined ? !!opts.lowercase : true,
      stripPunct: opts && opts.stripPunct !== undefined ? !!opts.stripPunct : true,
      stopWords: opts && opts.stopWords !== undefined ? !!opts.stopWords : true,
      stemming: opts && opts.stemming !== undefined ? !!opts.stemming : true
    };
  }

  function analyzeText(text, opts) {
    var o = defaultAnalysisOpts(opts);
    var raw = String(text || '');
    var step1 = o.lowercase ? raw.toLowerCase() : raw;
    var step2 = o.stripPunct
      ? step1.replace(/[^\w\s-]/g, ' ').replace(/-/g, ' ')
      : step1;

    // Extract raw whitespace tokens with char offsets against original text
    var rawMatches = [];
    var rx = o.stripPunct ? /[A-Za-z0-9_]+/g : /\S+/g;
    var m;
    while ((m = rx.exec(raw)) !== null) {
      rawMatches.push({ original: m[0], start: m.index, end: m.index + m[0].length });
    }

    var afterFilter = [];
    var tokens = [];
    var removedStops = [];

    for (var i = 0; i < rawMatches.length; i++) {
      var rm = rawMatches[i];
      var t = rm.original;
      if (o.lowercase) t = t.toLowerCase();
      if (o.stripPunct) t = t.replace(/[^\w]/g, '');
      if (!t) continue;

      if (o.stopWords && STOP_WORDS.has(t.toLowerCase())) {
        removedStops.push(t);
        continue;
      }
      afterFilter.push(t);

      var finalTerm = o.stemming ? porterLiteStem(t) : t;
      tokens.push({
        term: finalTerm,
        preStem: t,
        original: rm.original,
        pos: tokens.length,
        rawPos: i,
        start: rm.start,
        end: rm.end
      });
    }

    return {
      options: o,
      raw: raw,
      lowercased: step1,
      stripped: step2,
      rawCount: rawMatches.length,
      removedStops: removedStops,
      afterFilter: afterFilter,
      tokens: tokens
    };
  }

  function varintBytes(n) {
    var x = Math.max(0, Math.floor(n));
    var b = 1;
    while (x >= 128) {
      x = Math.floor(x / 128);
      b++;
    }
    return b;
  }

  function eliasGammaBits(n) {
    var x = Math.max(1, Math.floor(n));
    var l = Math.floor(Math.log2(x));
    return 2 * l + 1;
  }

  function buildInvertedIndex(docs, opts) {
    var o = defaultAnalysisOpts(opts);
    var docList = (docs || []).map(function (d, idx) {
      var id = Number(d.id !== undefined ? d.id : idx + 1);
      var analyzed = analyzeText(d.text, o);
      return {
        id: id,
        title: d.title || ('Document ' + id),
        tag: d.tag || 'Doc',
        code: d.code || ('DOC-' + id),
        text: String(d.text || ''),
        analyzed: analyzed,
        docLen: analyzed.tokens.length,
        rawLen: analyzed.rawCount
      };
    });

    docList.sort(function (a, b) { return a.id - b.id; });

    var index = Object.create(null);
    var totalRawTokens = 0;
    var totalIndexedTokens = 0;

    for (var i = 0; i < docList.length; i++) {
      var doc = docList[i];
      totalRawTokens += doc.rawLen;
      totalIndexedTokens += doc.docLen;

      var perDoc = Object.create(null);
      for (var j = 0; j < doc.analyzed.tokens.length; j++) {
        var tok = doc.analyzed.tokens[j];
        if (!perDoc[tok.term]) {
          perDoc[tok.term] = { docId: doc.id, tf: 0, positions: [], spans: [] };
        }
        perDoc[tok.term].tf++;
        perDoc[tok.term].positions.push(tok.pos);
        perDoc[tok.term].spans.push({ start: tok.start, end: tok.end, pos: tok.pos });
      }

      var terms = Object.keys(perDoc);
      for (var k = 0; k < terms.length; k++) {
        var term = terms[k];
        if (!index[term]) {
          index[term] = { term: term, df: 0, totalTf: 0, postings: [] };
        }
        var p = perDoc[term];
        index[term].df++;
        index[term].totalTf += p.tf;
        index[term].postings.push(p);
      }
    }

    // Compute delta gaps & compression estimates
    var termKeys = Object.keys(index).sort();
    var totalPostings = 0;
    var rawDocIdBytes = 0;
    var deltaVarintBytes = 0;
    var rawGammaBits = 0;
    var deltaGammaBits = 0;

    for (var t = 0; t < termKeys.length; t++) {
      var entry = index[termKeys[t]];
      entry.postings.sort(function (a, b) { return a.docId - b.docId; });
      var prevDoc = 0;
      for (var m = 0; m < entry.postings.length; m++) {
        var post = entry.postings[m];
        var gap = m === 0 ? post.docId : (post.docId - prevDoc);
        post.gap = gap;
        prevDoc = post.docId;
        totalPostings++;
        rawDocIdBytes += 4; // 32-bit docId
        deltaVarintBytes += varintBytes(gap);
        rawGammaBits += 32;
        deltaGammaBits += eliasGammaBits(Math.max(1, gap));
      }
    }

    var docCount = docList.length;
    var avgdl = docCount > 0 ? totalIndexedTokens / docCount : 0;
    var savingsPct = rawDocIdBytes > 0 ? ((1 - deltaVarintBytes / rawDocIdBytes) * 100) : 0;
    var gammaSavingsPct = rawGammaBits > 0 ? ((1 - deltaGammaBits / rawGammaBits) * 100) : 0;

    return {
      options: o,
      docs: docList,
      docMap: docList.reduce(function (acc, d) { acc[d.id] = d; return acc; }, {}),
      index: index,
      terms: termKeys,
      stats: {
        docCount: docCount,
        totalRawTokens: totalRawTokens,
        totalIndexedTokens: totalIndexedTokens,
        vocabSize: termKeys.length,
        avgdl: avgdl,
        totalPostings: totalPostings,
        rawDocIdBytes: rawDocIdBytes,
        deltaVarintBytes: deltaVarintBytes,
        savingsPct: savingsPct,
        rawGammaBits: rawGammaBits,
        deltaGammaBits: deltaGammaBits,
        gammaSavingsPct: gammaSavingsPct
      }
    };
  }

  /* --------------------------------------------------------------------------
     4. Boolean & Phrase Query Parser + Skip-Pointer Execution Engine
     -------------------------------------------------------------------------- */
  function tokenizeQuery(queryStr) {
    var s = String(queryStr || '');
    var out = [];
    var i = 0;
    while (i < s.length) {
      if (/\s/.test(s[i])) { i++; continue; }
      if (s[i] === '(' || s[i] === ')') {
        out.push({ type: s[i], value: s[i] });
        i++;
        continue;
      }
      if (s[i] === '"') {
        var j = i + 1;
        var phrase = '';
        while (j < s.length && s[j] !== '"') { phrase += s[j]; j++; }
        out.push({ type: 'PHRASE', value: phrase.trim() });
        i = j < s.length ? j + 1 : j;
        continue;
      }
      var k = i;
      while (k < s.length && !/[\s()"]/.test(s[k])) k++;
      var word = s.slice(i, k);
      var upper = word.toUpperCase();
      if (upper === 'AND' || upper === 'OR' || upper === 'NOT') {
        out.push({ type: upper, value: upper });
      } else {
        out.push({ type: 'TERM', value: word });
      }
      i = k;
    }
    return out;
  }

  function parseBooleanQuery(queryStr) {
    var toks = tokenizeQuery(queryStr);
    if (!toks.length) return { ast: null, tokens: toks, error: 'Empty query' };
    var pos = 0;

    function peek() { return toks[pos] || null; }
    function consume() { return toks[pos++]; }

    function parseOr() {
      var left = parseAnd();
      while (peek() && peek().type === 'OR') {
        consume();
        var right = parseAnd();
        left = { type: 'OR', left: left, right: right };
      }
      return left;
    }

    function parseAnd() {
      var left = parseUnary();
      while (peek()) {
        var p = peek();
        if (p.type === 'AND') {
          consume();
          left = { type: 'AND', left: left, right: parseUnary() };
        } else if (p.type === 'TERM' || p.type === 'PHRASE' || p.type === 'NOT' || p.type === '(') {
          // Implicit AND between adjacent operands
          left = { type: 'AND', left: left, right: parseUnary(), implicit: true };
        } else {
          break;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === 'NOT') {
        consume();
        return { type: 'NOT', operand: parseUnary() };
      }
      return parsePrimary();
    }

    function parsePrimary() {
      var p = peek();
      if (!p) throw new Error('Unexpected end of query');
      if (p.type === '(') {
        consume();
        var expr = parseOr();
        if (!peek() || peek().type !== ')') throw new Error('Missing closing parenthesis ")"');
        consume();
        return expr;
      }
      if (p.type === 'TERM' || p.type === 'PHRASE') {
        consume();
        return { type: p.type, value: p.value };
      }
      throw new Error('Unexpected token: ' + p.value);
    }

    try {
      var ast = parseOr();
      if (pos < toks.length) throw new Error('Unexpected token: ' + toks[pos].value);
      return { ast: ast, tokens: toks, error: null };
    } catch (err) {
      return { ast: null, tokens: toks, error: err.message };
    }
  }

  function intersectWithSkips(a, b) {
    var i = 0, j = 0;
    var skipA = a.length >= 4 ? Math.floor(Math.sqrt(a.length)) : 0;
    var skipB = b.length >= 4 ? Math.floor(Math.sqrt(b.length)) : 0;
    var result = [];
    var comparisons = 0;
    var skipJumps = 0;
    var steps = [];

    while (i < a.length && j < b.length) {
      comparisons++;
      if (a[i] === b[j]) {
        result.push(a[i]);
        steps.push('MATCH doc ' + a[i]);
        i++; j++;
      } else if (a[i] < b[j]) {
        if (skipA > 0 && i + skipA < a.length && a[i + skipA] <= b[j]) {
          while (i + skipA < a.length && a[i + skipA] <= b[j]) {
            skipJumps++;
            steps.push('SKIP A[' + i + '->' + (i + skipA) + '] (' + a[i] + '->' + a[i + skipA] + ' <= ' + b[j] + ')');
            i += skipA;
          }
        } else {
          i++;
        }
      } else {
        if (skipB > 0 && j + skipB < b.length && b[j + skipB] <= a[i]) {
          while (j + skipB < b.length && b[j + skipB] <= a[i]) {
            skipJumps++;
            steps.push('SKIP B[' + j + '->' + (j + skipB) + '] (' + b[j] + '->' + b[j + skipB] + ' <= ' + a[i] + ')');
            j += skipB;
          }
        } else {
          j++;
        }
      }
    }
    return { docs: result, comparisons: comparisons, skipJumps: skipJumps, steps: steps };
  }

  function unionSorted(a, b) {
    var i = 0, j = 0, out = [], comparisons = 0;
    while (i < a.length && j < b.length) {
      comparisons++;
      if (a[i] === b[j]) { out.push(a[i]); i++; j++; }
      else if (a[i] < b[j]) { out.push(a[i]); i++; }
      else { out.push(b[j]); j++; }
    }
    while (i < a.length) out.push(a[i++]);
    while (j < b.length) out.push(b[j++]);
    return { docs: out, comparisons: comparisons };
  }

  function subtractSorted(universe, excluded) {
    var ex = new Set(excluded);
    return universe.filter(function (id) { return !ex.has(id); });
  }

  function executeBooleanQuery(indexData, queryStr) {
    var parsed = parseBooleanQuery(queryStr);
    if (parsed.error || !parsed.ast) {
      return { error: parsed.error || 'Invalid query', ast: null, docs: [], trace: [], matchedTerms: {}, matchedSpans: {}, totalComparisons: 0, totalSkips: 0 };
    }

    var allDocIds = indexData.docs.map(function (d) { return d.id; }).sort(function (a, b) { return a - b; });
    var trace = [];
    var matchedSpans = Object.create(null); // docId -> [{start, end, label}]
    var matchedTerms = Object.create(null); // term -> true
    var totalComparisons = 0;
    var totalSkips = 0;

    function addSpan(docId, start, end, label) {
      if (!matchedSpans[docId]) matchedSpans[docId] = [];
      matchedSpans[docId].push({ start: start, end: end, label: label });
    }

    function evalNode(node, isNegated) {
      if (node.type === 'TERM') {
        var analyzed = analyzeText(node.value, indexData.options);
        if (!analyzed.tokens.length) {
          trace.push({ op: 'STOP', detail: 'Term "' + node.value + '" removed by analyzer (stop word/punctuation)', input: node.value, output: allDocIds.slice() });
          return { docs: [], spans: {} };
        }
        var term = analyzed.tokens[0].term;
        var entry = indexData.index[term];
        var docs = entry ? entry.postings.map(function (p) { return p.docId; }) : [];
        var spans = {};
        if (entry && !isNegated) {
          matchedTerms[term] = true;
          entry.postings.forEach(function (p) {
            spans[p.docId] = p.spans.map(function (sp) { return { start: sp.start, end: sp.end, label: term }; });
          });
        }
        trace.push({
          op: 'LOOKUP',
          detail: 'term "' + node.value + '" → "' + term + '" (df=' + (entry ? entry.df : 0) + ')',
          output: docs.slice()
        });
        return { docs: docs, spans: spans };
      }

      if (node.type === 'PHRASE') {
        var phOpts = Object.assign({}, indexData.options);
        var phTokens = analyzeText(node.value, phOpts).tokens;
        if (!phTokens.length) {
          trace.push({ op: 'PHRASE', detail: 'Phrase "' + node.value + '" empty after analysis', output: [] });
          return { docs: [], spans: {} };
        }
        var first = phTokens[0];
        var firstEntry = indexData.index[first.term];
        if (!firstEntry) {
          trace.push({ op: 'PHRASE', detail: 'Phrase "' + node.value + '" → first term "' + first.term + '" missing', output: [] });
          return { docs: [], spans: {} };
        }
        var candidateDocs = firstEntry.postings.map(function (p) { return p.docId; });
        for (var pIdx = 1; pIdx < phTokens.length; pIdx++) {
          var nextEntry = indexData.index[phTokens[pIdx].term];
          if (!nextEntry) {
            trace.push({ op: 'PHRASE', detail: 'Phrase "' + node.value + '" → term "' + phTokens[pIdx].term + '" missing', output: [] });
            return { docs: [], spans: {} };
          }
          var merged = intersectWithSkips(candidateDocs, nextEntry.postings.map(function (p) { return p.docId; }));
          totalComparisons += merged.comparisons;
          totalSkips += merged.skipJumps;
          candidateDocs = merged.docs;
        }

        // Exact positional adjacency check
        var phraseMatches = [];
        var spansMap = {};
        for (var cd = 0; cd < candidateDocs.length; cd++) {
          var docId = candidateDocs[cd];
          var postingsByTerm = phTokens.map(function (tok) {
            var e = indexData.index[tok.term];
            return e.postings.find(function (p) { return p.docId === docId; });
          });
          var basePos = postingsByTerm[0].positions;
          var hitSpans = [];
          for (var bp = 0; bp < basePos.length; bp++) {
            var p0 = basePos[bp];
            var allAdjacent = true;
            for (var off = 1; off < phTokens.length; off++) {
              if (postingsByTerm[off].positions.indexOf(p0 + off) === -1) {
                allAdjacent = false;
                break;
              }
            }
            if (allAdjacent) {
              var startSpan = postingsByTerm[0].spans.find(function (s) { return s.pos === p0; });
              var lastP = postingsByTerm[phTokens.length - 1];
              var endSpan = lastP.spans.find(function (s) { return s.pos === p0 + phTokens.length - 1; });
              if (startSpan && endSpan) {
                hitSpans.push({ start: startSpan.start, end: endSpan.end, label: node.value });
              }
            }
          }
          if (hitSpans.length) {
            phraseMatches.push(docId);
            if (!isNegated) {
              spansMap[docId] = hitSpans;
              phTokens.forEach(function (tk) { matchedTerms[tk.term] = true; });
            }
          }
        }
        trace.push({
          op: 'PHRASE',
          detail: 'positional "' + node.value + '" → [' + phTokens.map(function (t) { return t.term; }).join(' → ') + '] checked ' + candidateDocs.length + ' candidate docs',
          output: phraseMatches.slice()
        });
        return { docs: phraseMatches, spans: spansMap };
      }

      if (node.type === 'AND') {
        var lRes = evalNode(node.left, isNegated);
        var rRes = evalNode(node.right, isNegated);
        var inter = intersectWithSkips(lRes.docs, rRes.docs);
        totalComparisons += inter.comparisons;
        totalSkips += inter.skipJumps;
        var mergedSpans = {};
        inter.docs.forEach(function (id) {
          mergedSpans[id] = [].concat(lRes.spans[id] || [], rRes.spans[id] || []);
        });
        trace.push({
          op: 'AND',
          detail: '[' + lRes.docs.join(',') + '] ∩ [' + rRes.docs.join(',') + '] (' + inter.comparisons + ' cmp, ' + inter.skipJumps + ' skips)',
          steps: inter.steps,
          output: inter.docs.slice()
        });
        return { docs: inter.docs, spans: mergedSpans };
      }

      if (node.type === 'OR') {
        var ol = evalNode(node.left, isNegated);
        var or = evalNode(node.right, isNegated);
        var uni = unionSorted(ol.docs, or.docs);
        totalComparisons += uni.comparisons;
        var uSpans = {};
        uni.docs.forEach(function (id) {
          uSpans[id] = [].concat(ol.spans[id] || [], or.spans[id] || []);
        });
        trace.push({
          op: 'OR',
          detail: '[' + ol.docs.join(',') + '] ∪ [' + or.docs.join(',') + '] (' + uni.comparisons + ' cmp)',
          output: uni.docs.slice()
        });
        return { docs: uni.docs, spans: uSpans };
      }

      if (node.type === 'NOT') {
        var sub = evalNode(node.operand, true);
        var comp = subtractSorted(allDocIds, sub.docs);
        trace.push({
          op: 'NOT',
          detail: 'U \\ [' + sub.docs.join(',') + ']',
          output: comp.slice()
        });
        return { docs: comp, spans: {} };
      }

      return { docs: [], spans: {} };
    }

    var finalRes = evalNode(parsed.ast, false);
    Object.keys(finalRes.spans).forEach(function (id) {
      var list = finalRes.spans[id];
      list.forEach(function (sp) { addSpan(Number(id), sp.start, sp.end, sp.label); });
    });

    return {
      error: null,
      ast: parsed.ast,
      docs: finalRes.docs,
      trace: trace,
      matchedTerms: matchedTerms,
      matchedSpans: matchedSpans,
      totalComparisons: totalComparisons,
      totalSkips: totalSkips
    };
  }

  function astToString(node) {
    if (!node) return '';
    if (node.type === 'TERM') return node.value;
    if (node.type === 'PHRASE') return '"' + node.value + '"';
    if (node.type === 'NOT') return '(NOT ' + astToString(node.operand) + ')';
    return '(' + astToString(node.left) + ' ' + node.type + ' ' + astToString(node.right) + ')';
  }

  /* --------------------------------------------------------------------------
     5. TF-IDF vs Okapi BM25 Ranking Comparator
     -------------------------------------------------------------------------- */
  function scoreQueryComparison(indexData, queryStr, opts) {
    var k1 = opts && opts.k1 !== undefined ? Number(opts.k1) : 1.2;
    var b = opts && opts.b !== undefined ? Number(opts.b) : 0.75;
    var sublinearTf = !!(opts && opts.sublinearTf);

    var qAnalyzed = analyzeText(queryStr, indexData.options);
    // Keep unique query terms preserving order
    var seen = new Set();
    var qTerms = [];
    for (var i = 0; i < qAnalyzed.tokens.length; i++) {
      var qt = qAnalyzed.tokens[i].term;
      if (!seen.has(qt)) { seen.add(qt); qTerms.push(qt); }
    }

    var N = indexData.stats.docCount;
    var avgdl = indexData.stats.avgdl || 1;

    var results = indexData.docs.map(function (doc) {
      var docLen = doc.docLen;
      var lenRatio = avgdl > 0 ? (docLen / avgdl) : 1;
      var lenNorm = 1 - b + b * lenRatio;
      var tfidfTotal = 0;
      var bm25Total = 0;
      var breakdown = [];

      for (var t = 0; t < qTerms.length; t++) {
        var term = qTerms[t];
        var entry = indexData.index[term];
        var df = entry ? entry.df : 0;
        var post = entry ? entry.postings.find(function (p) { return p.docId === doc.id; }) : null;
        var tf = post ? post.tf : 0;

        // Standard Lucene / Robertson-Sparck Jones BM25 IDF (non-negative)
        var bm25Idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        // Classic smoothed TF-IDF IDF
        var tfidfIdf = Math.log((N + 1) / (df + 1)) + 1;

        var tfWeight = tf > 0 ? (sublinearTf ? (1 + Math.log(tf)) : tf) : 0;
        var tfidfScore = tfWeight * tfidfIdf;

        var tfNorm = tf > 0 ? ((tf * (k1 + 1)) / (tf + k1 * lenNorm)) : 0;
        var bm25Score = tfNorm * bm25Idf;

        tfidfTotal += tfidfScore;
        bm25Total += bm25Score;

        breakdown.push({
          term: term,
          tf: tf,
          df: df,
          docLen: docLen,
          avgdl: avgdl,
          lenRatio: lenRatio,
          lenNorm: lenNorm,
          tfidfIdf: tfidfIdf,
          tfidfContrib: tfidfScore,
          bm25Idf: bm25Idf,
          tfNorm: tfNorm,
          bm25Contrib: bm25Score
        });
      }

      return {
        docId: doc.id,
        title: doc.title,
        code: doc.code,
        tag: doc.tag,
        docLen: docLen,
        lenRatio: lenRatio,
        tfidf: tfidfTotal,
        bm25: bm25Total,
        breakdown: breakdown
      };
    });

    var byTfidf = results.slice().sort(function (a, b) {
      return (b.tfidf - a.tfidf) || (a.docId - b.docId);
    });
    var byBm25 = results.slice().sort(function (a, b) {
      return (b.bm25 - a.bm25) || (a.docId - b.docId);
    });

    var tfidfRanks = {};
    var bm25Ranks = {};
    byTfidf.forEach(function (r, idx) { tfidfRanks[r.docId] = idx + 1; });
    byBm25.forEach(function (r, idx) { bm25Ranks[r.docId] = idx + 1; });

    results.forEach(function (r) {
      r.tfidfRank = tfidfRanks[r.docId];
      r.bm25Rank = bm25Ranks[r.docId];
      r.rankShift = r.tfidfRank - r.bm25Rank; // positive means BM25 promoted it
    });

    return {
      queryTerms: qTerms,
      k1: k1,
      b: b,
      avgdl: avgdl,
      sublinearTf: sublinearTf,
      byTfidf: byTfidf,
      byBm25: byBm25,
      byDoc: results
    };
  }

  function computeSaturationCurve(k1, b, lenRatio, maxTf) {
    var m = maxTf || 20;
    var r = lenRatio !== undefined ? lenRatio : 1;
    var norm = 1 - b + b * r;
    var points = [];
    for (var tf = 0; tf <= m; tf++) {
      var bm25 = tf === 0 ? 0 : (tf * (k1 + 1)) / (tf + k1 * norm);
      points.push({ tf: tf, bm25: bm25, rawTf: tf, asymptote: k1 + 1 });
    }
    return points;
  }

  /* --------------------------------------------------------------------------
     6. Hybrid Search: BM25 + Dense Concept Vectors + Reciprocal Rank Fusion
     -------------------------------------------------------------------------- */
  var CONCEPT_DIMS = [
    'Lexical/Index',
    'Ranking/BM25',
    'Vectors/ML',
    'Distributed',
    'Consensus',
    'Networking',
    'Database',
    'Compression'
  ];

  // Hand-calibrated semantic vectors for the 8 default docs
  var DOC_CONCEPT_VECTORS = {
    1: [0.95, 0.25, 0.05, 0.10, 0.00, 0.05, 0.35, 0.90],
    2: [0.40, 0.98, 0.15, 0.05, 0.00, 0.00, 0.05, 0.10],
    3: [0.20, 0.55, 0.98, 0.25, 0.00, 0.10, 0.15, 0.15],
    4: [0.35, 0.25, 0.15, 0.95, 0.55, 0.45, 0.20, 0.25],
    5: [0.05, 0.05, 0.05, 0.85, 0.98, 0.30, 0.40, 0.05],
    6: [0.05, 0.05, 0.05, 0.30, 0.10, 0.99, 0.05, 0.15],
    7: [0.35, 0.05, 0.05, 0.25, 0.35, 0.05, 0.98, 0.30],
    8: [0.65, 0.55, 0.02, 0.02, 0.00, 0.00, 0.02, 0.05]
  };

  var CONCEPT_LEXICON = {
    0: ['inverted', 'index', 'posting', 'postings', 'token', 'phrase', 'keyword', 'lexical', 'sparse', 'dictionary', 'skip', 'pointer', 'lucene', 'search', 'lookup', 'doc'],
    1: ['bm25', 'tfidf', 'tf', 'idf', 'rank', 'ranking', 'score', 'scoring', 'saturation', 'length', 'norm', 'relevance', 'okapi', 'stuffing', 'weight', 'keyword'],
    2: ['vector', 'vectors', 'dense', 'embedding', 'embeddings', 'semantic', 'meaning', 'synonym', 'paraphrase', 'hnsw', 'ann', 'cosine', 'neural', 'hybrid', 'rrf', 'fusion', 'similarity', 'concept'],
    3: ['distributed', 'shard', 'shards', 'sharding', 'partition', 'replica', 'replication', 'scatter', 'gather', 'scale', 'horizontal', 'cluster', 'availability', 'parallel', 'tail', 'node'],
    4: ['raft', 'consensus', 'leader', 'election', 'quorum', 'vote', 'fault', 'tolerant', 'tolerance', 'crash', 'split', 'brain', 'failover', 'wal', 'replicated', 'log'],
    5: ['http', 'http3', 'quic', 'udp', 'tcp', 'tls', 'latency', 'fast', 'network', 'networking', 'packet', 'stream', 'handshake', 'rtt', 'web', 'mobile', 'bandwidth', 'lossy'],
    6: ['database', 'acid', 'mvcc', 'transaction', 'transactions', 'sql', 'snapshot', 'isolation', 'durability', 'btree', 'lsm', 'storage', 'relational', 'reader', 'writer', 'consistency'],
    7: ['compress', 'compression', 'delta', 'gap', 'gaps', 'varint', 'variable', 'byte', 'bit', 'elias', 'gamma', 'disk', 'memory', 'compact', 'encode', 'encoding', 'small']
  };

  function vectorNorm(v) {
    var s = 0;
    for (var i = 0; i < v.length; i++) s += v[i] * v[i];
    return Math.sqrt(s);
  }

  function cosineSimilarity(a, b) {
    var dot = 0, na = 0, nb = 0;
    for (var i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    var denom = Math.sqrt(na) * Math.sqrt(nb);
    return denom > 0 ? dot / denom : 0;
  }

  function encodeConceptVector(text) {
    var words = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    var vec = [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02];
    for (var w = 0; w < words.length; w++) {
      var word = words[w];
      var stem = porterLiteStem(word);
      for (var d = 0; d < CONCEPT_DIMS.length; d++) {
        var lex = CONCEPT_LEXICON[d];
        for (var l = 0; l < lex.length; l++) {
          if (lex[l] === word || porterLiteStem(lex[l]) === stem) {
            vec[d] += 1.0;
            break;
          } else if (word.length >= 4 && (lex[l].indexOf(word) === 0 || word.indexOf(lex[l]) === 0)) {
            vec[d] += 0.35;
          }
        }
      }
    }
    var n = vectorNorm(vec);
    return n > 0 ? vec.map(function (x) { return x / n; }) : vec;
  }

  function getDocConceptVector(doc) {
    if (DOC_CONCEPT_VECTORS[doc.id] && doc.code && (
      doc.code === 'DOC-IR1' || doc.code === 'DOC-BM25' || doc.code === 'DOC-VEC3' ||
      doc.code === 'DOC-SYS4' || doc.code === 'DOC-RAFT' || doc.code === 'RFC-9114' ||
      doc.code === 'DOC-DB7' || doc.code === 'DOC-STUFF'
    )) {
      var base = DOC_CONCEPT_VECTORS[doc.id];
      var n = vectorNorm(base);
      return base.map(function (x) { return x / n; });
    }
    return encodeConceptVector((doc.title || '') + ' ' + (doc.text || ''));
  }

  function hybridSearchRRF(indexData, queryStr, opts) {
    var rrfK = opts && opts.k !== undefined ? Math.max(1, Number(opts.k)) : 60;
    var wBm25 = opts && opts.wBm25 !== undefined ? Number(opts.wBm25) : 1.0;
    var wDense = opts && opts.wDense !== undefined ? Number(opts.wDense) : 1.0;

    var lexRes = scoreQueryComparison(indexData, queryStr, { k1: 1.2, b: 0.75 });
    var qVec = encodeConceptVector(queryStr);

    // Build exact-code boost check (simulates exact IDs like RFC-9114 or DOC-BM25)
    var qUpper = String(queryStr || '').toUpperCase();
    var denseList = indexData.docs.map(function (doc) {
      var dVec = getDocConceptVector(doc);
      return { docId: doc.id, title: doc.title, code: doc.code, cosine: cosineSimilarity(qVec, dVec), vec: dVec };
    });

    // Include code match inside lexical BM25 score if query contains doc code token
    var bm25List = lexRes.byBm25.map(function (r) {
      var doc = indexData.docMap[r.docId];
      var codeHit = doc && doc.code && qUpper.indexOf(doc.code.toUpperCase()) !== -1 ? 5.0 : 0;
      return { docId: r.docId, title: r.title, code: r.code, bm25: r.bm25 + codeHit, codeHit: codeHit > 0 };
    }).sort(function (a, b) {
      return (b.bm25 - a.bm25) || (a.docId - b.docId);
    });

    denseList.sort(function (a, b) {
      return (b.cosine - a.cosine) || (a.docId - b.docId);
    });

    var bm25RankMap = {};
    var bm25ScoreMap = {};
    bm25List.forEach(function (r, idx) { bm25RankMap[r.docId] = idx + 1; bm25ScoreMap[r.docId] = r.bm25; });

    var denseRankMap = {};
    var denseScoreMap = {};
    denseList.forEach(function (r, idx) { denseRankMap[r.docId] = idx + 1; denseScoreMap[r.docId] = r.cosine; });

    // Min-max linear blend for comparison
    var maxBm25 = bm25List.length ? Math.max(0.0001, bm25List[0].bm25) : 1;
    var minCos = denseList.length ? denseList[denseList.length - 1].cosine : 0;
    var maxCos = denseList.length ? denseList[0].cosine : 1;
    var cosSpan = Math.max(0.0001, maxCos - minCos);

    var fused = indexData.docs.map(function (doc) {
      var rb = bm25RankMap[doc.id];
      var rd = denseRankMap[doc.id];
      var bm25Rrf = wBm25 / (rrfK + rb);
      var denseRrf = wDense / (rrfK + rd);
      var rrfScore = bm25Rrf + denseRrf;
      var linScore = (wBm25 * (bm25ScoreMap[doc.id] / maxBm25) + wDense * ((denseScoreMap[doc.id] - minCos) / cosSpan)) / Math.max(0.0001, wBm25 + wDense);

      return {
        docId: doc.id,
        title: doc.title,
        code: doc.code,
        tag: doc.tag,
        bm25: bm25ScoreMap[doc.id],
        bm25Rank: rb,
        cosine: denseScoreMap[doc.id],
        denseRank: rd,
        bm25Rrf: bm25Rrf,
        denseRrf: denseRrf,
        rrfScore: rrfScore,
        linearScore: linScore
      };
    });

    fused.sort(function (a, b) {
      return (b.rrfScore - a.rrfScore) || (a.docId - b.docId);
    });
    fused.forEach(function (f, idx) {
      f.hybridRank = idx + 1;
    });

    return {
      k: rrfK,
      wBm25: wBm25,
      wDense: wDense,
      queryVector: qVec,
      dims: CONCEPT_DIMS,
      bm25Ranked: bm25List,
      denseRanked: denseList,
      fused: fused
    };
  }

  /* --------------------------------------------------------------------------
     7. PageRank Iterative Graph Solver
     -------------------------------------------------------------------------- */
  var GRAPH_PRESETS = {
    balanced: {
      name: 'Balanced Web',
      desc: 'Well-connected 7-page web graph with clear authority flow and no traps.',
      nodes: [
        { id: 'A', label: 'Home', x: 300, y: 60 },
        { id: 'B', label: 'Docs', x: 130, y: 145 },
        { id: 'C', label: 'Blog', x: 470, y: 145 },
        { id: 'D', label: 'API', x: 95, y: 270 },
        { id: 'E', label: 'Guide', x: 250, y: 265 },
        { id: 'F', label: 'Bench', x: 400, y: 265 },
        { id: 'G', label: 'About', x: 515, y: 270 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'E'],
        ['B', 'A'], ['B', 'D'], ['B', 'E'],
        ['C', 'A'], ['C', 'F'], ['C', 'G'],
        ['D', 'E'], ['D', 'A'],
        ['E', 'A'], ['E', 'F'],
        ['F', 'C'], ['F', 'E'],
        ['G', 'A'], ['G', 'C']
      ]
    },
    hub_auth: {
      name: 'Hub & Authority',
      desc: 'Two authoritative reference targets receive links from multiple directory hubs.',
      nodes: [
        { id: 'H1', label: 'Hub 1', x: 110, y: 75 },
        { id: 'H2', label: 'Hub 2', x: 300, y: 65 },
        { id: 'H3', label: 'Hub 3', x: 490, y: 75 },
        { id: 'A1', label: 'Spec', x: 195, y: 195 },
        { id: 'A2', label: 'RFC', x: 405, y: 195 },
        { id: 'L1', label: 'News', x: 165, y: 310 },
        { id: 'L2', label: 'Paper', x: 435, y: 310 }
      ],
      edges: [
        ['H1', 'A1'], ['H1', 'A2'],
        ['H2', 'A1'], ['H2', 'A2'],
        ['H3', 'A1'], ['H3', 'A2'],
        ['A1', 'L1'], ['A1', 'A2'],
        ['A2', 'L2'], ['A2', 'A1'],
        ['L1', 'H1'], ['L1', 'A1'],
        ['L2', 'H3'], ['L2', 'A2']
      ]
    },
    spider_trap: {
      name: 'Spider Trap',
      desc: 'Nodes E↔F form a closed cycle with no outgoing links. Lower damping d to watch teleportation escape!',
      nodes: [
        { id: 'A', label: 'Portal', x: 130, y: 90 },
        { id: 'B', label: 'Wiki', x: 300, y: 70 },
        { id: 'C', label: 'Forum', x: 130, y: 240 },
        { id: 'D', label: 'Index', x: 300, y: 240 },
        { id: 'E', label: 'Trap 1', x: 465, y: 110 },
        { id: 'F', label: 'Trap 2', x: 465, y: 245 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'A'], ['B', 'E'],
        ['C', 'D'], ['C', 'A'],
        ['D', 'B'], ['D', 'F'],
        ['E', 'F'], ['F', 'E']
      ]
    },
    dead_end: {
      name: 'Dead End / Dangling Node',
      desc: 'Node F (PDF) has out-degree 0! Standard PageRank redistributes dangling mass uniformly so ΣPR = 1.000.',
      nodes: [
        { id: 'A', label: 'Root', x: 120, y: 100 },
        { id: 'B', label: 'Nav', x: 295, y: 70 },
        { id: 'C', label: 'Docs', x: 120, y: 250 },
        { id: 'D', label: 'API', x: 295, y: 250 },
        { id: 'E', label: 'Guide', x: 455, y: 105 },
        { id: 'F', label: 'PDF*', x: 475, y: 245 }
      ],
      edges: [
        ['A', 'B'], ['A', 'C'],
        ['B', 'A'], ['B', 'E'],
        ['C', 'D'], ['C', 'A'],
        ['D', 'B'], ['D', 'F'],
        ['E', 'F'], ['E', 'B']
      ]
    }
  };

  function initPageRankState(presetKey) {
    var p = GRAPH_PRESETS[presetKey] || GRAPH_PRESETS.balanced;
    var n = p.nodes.length;
    var ranks = {};
    p.nodes.forEach(function (node) { ranks[node.id] = 1 / n; });
    return {
      presetKey: GRAPH_PRESETS[presetKey] ? presetKey : 'balanced',
      name: p.name,
      desc: p.desc,
      nodes: p.nodes.map(function (x) { return Object.assign({}, x); }),
      edges: p.edges.map(function (e) { return [e[0], e[1]]; }),
      ranks: ranks,
      iteration: 0,
      l1Delta: 0,
      danglingMass: 0,
      sum: 1,
      converged: false,
      history: []
    };
  }

  function stepPageRank(state, opts) {
    var d = opts && opts.damping !== undefined ? Number(opts.damping) : 0.85;
    var redistributeDangling = !(opts && opts.allowLeak);
    var nodes = state.nodes;
    var N = nodes.length;

    var outMap = {};
    var inMap = {};
    nodes.forEach(function (nd) { outMap[nd.id] = []; inMap[nd.id] = []; });
    state.edges.forEach(function (e) {
      if (outMap[e[0]] && inMap[e[1]]) {
        outMap[e[0]].push(e[1]);
        inMap[e[1]].push(e[0]);
      }
    });

    var danglingMass = 0;
    nodes.forEach(function (nd) {
      if (outMap[nd.id].length === 0) danglingMass += state.ranks[nd.id];
    });

    var nextRanks = {};
    var l1Delta = 0;
    var sum = 0;
    var teleport = (1 - d) / N;
    var danglingShare = redistributeDangling ? (d * danglingMass / N) : 0;

    nodes.forEach(function (nd) {
      var incoming = inMap[nd.id];
      var linkSum = 0;
      for (var i = 0; i < incoming.length; i++) {
        var src = incoming[i];
        var deg = outMap[src].length;
        if (deg > 0) linkSum += state.ranks[src] / deg;
      }
      var val = teleport + danglingShare + d * linkSum;
      nextRanks[nd.id] = val;
      l1Delta += Math.abs(val - state.ranks[nd.id]);
      sum += val;
    });

    var nextIter = state.iteration + 1;
    var history = state.history.concat([{ iter: nextIter, delta: l1Delta, sum: sum }]).slice(-80);

    return {
      presetKey: state.presetKey,
      name: state.name,
      desc: state.desc,
      nodes: state.nodes,
      edges: state.edges,
      ranks: nextRanks,
      iteration: nextIter,
      l1Delta: l1Delta,
      danglingMass: danglingMass,
      sum: sum,
      converged: l1Delta < 1e-6,
      history: history
    };
  }

  function convergePageRank(state, opts) {
    var maxIter = (opts && opts.maxIter) || 200;
    var cur = state;
    for (var i = 0; i < maxIter; i++) {
      cur = stepPageRank(cur, opts);
      if (cur.converged) break;
    }
    return cur;
  }

  /* --------------------------------------------------------------------------
     8. Spelling Correction & Fuzzy Search (Levenshtein, Damerau, Trigrams)
     -------------------------------------------------------------------------- */
  function levenshtein(aRaw, bRaw) {
    var a = String(aRaw || '').toLowerCase();
    var b = String(bRaw || '').toLowerCase();
    var m = a.length, n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1).fill(0);
      dp[i][0] = i;
    }
    for (var j = 0; j <= n; j++) dp[0][j] = j;

    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        var cost = a[r - 1] === b[c - 1] ? 0 : 1;
        dp[r][c] = Math.min(
          dp[r - 1][c] + 1,      // deletion
          dp[r][c - 1] + 1,      // insertion
          dp[r - 1][c - 1] + cost // match/sub
        );
      }
    }

    // Backtrace one optimal path
    var path = {};
    var ops = [];
    var ri = m, ci = n;
    while (ri > 0 || ci > 0) {
      path[ri + ',' + ci] = true;
      if (ri > 0 && ci > 0 && dp[ri][ci] === dp[ri - 1][ci - 1] + (a[ri - 1] === b[ci - 1] ? 0 : 1)) {
        ops.unshift(a[ri - 1] === b[ci - 1] ? ('=' + a[ri - 1]) : (a[ri - 1] + '→' + b[ci - 1]));
        ri--; ci--;
      } else if (ri > 0 && dp[ri][ci] === dp[ri - 1][ci] + 1) {
        ops.unshift('-' + a[ri - 1]);
        ri--;
      } else {
        ops.unshift('+' + b[ci - 1]);
        ci--;
      }
    }
    path['0,0'] = true;

    return { a: a, b: b, distance: dp[m][n], dp: dp, path: path, ops: ops, transpositions: 0 };
  }

  function damerauLevenshtein(aRaw, bRaw) {
    var a = String(aRaw || '').toLowerCase();
    var b = String(bRaw || '').toLowerCase();
    var m = a.length, n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1).fill(0);
      dp[i][0] = i;
    }
    for (var j = 0; j <= n; j++) dp[0][j] = j;

    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        var cost = a[r - 1] === b[c - 1] ? 0 : 1;
        var val = Math.min(
          dp[r - 1][c] + 1,
          dp[r][c - 1] + 1,
          dp[r - 1][c - 1] + cost
        );
        if (r > 1 && c > 1 && a[r - 1] === b[c - 2] && a[r - 2] === b[c - 1]) {
          val = Math.min(val, dp[r - 2][c - 2] + 1);
        }
        dp[r][c] = val;
      }
    }

    var path = {};
    var ops = [];
    var transpositions = 0;
    var ri = m, ci = n;
    while (ri > 0 || ci > 0) {
      path[ri + ',' + ci] = true;
      if (ri > 1 && ci > 1 && a[ri - 1] === b[ci - 2] && a[ri - 2] === b[ci - 1] && dp[ri][ci] === dp[ri - 2][ci - 2] + 1) {
        ops.unshift('⇄' + a[ri - 2] + a[ri - 1]);
        transpositions++;
        ri -= 2; ci -= 2;
      } else if (ri > 0 && ci > 0 && dp[ri][ci] === dp[ri - 1][ci - 1] + (a[ri - 1] === b[ci - 1] ? 0 : 1)) {
        ops.unshift(a[ri - 1] === b[ci - 1] ? ('=' + a[ri - 1]) : (a[ri - 1] + '→' + b[ci - 1]));
        ri--; ci--;
      } else if (ri > 0 && dp[ri][ci] === dp[ri - 1][ci] + 1) {
        ops.unshift('-' + a[ri - 1]);
        ri--;
      } else {
        ops.unshift('+' + b[ci - 1]);
        ci--;
      }
    }
    path['0,0'] = true;

    return { a: a, b: b, distance: dp[m][n], dp: dp, path: path, ops: ops, transpositions: transpositions };
  }

  function extractTrigrams(word) {
    var s = '$' + String(word || '').toLowerCase().trim() + '$';
    var set = new Set();
    if (s.length < 3) { set.add(s); return set; }
    for (var i = 0; i <= s.length - 3; i++) {
      set.add(s.slice(i, i + 3));
    }
    return set;
  }

  function jaccardSimilarity(setA, setB) {
    var inter = 0;
    setA.forEach(function (item) { if (setB.has(item)) inter++; });
    var union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
  }

  function suggestSpelling(typo, vocabEntries, opts) {
    var mode = (opts && opts.mode) || 'damerau';
    var minJaccard = opts && opts.minJaccard !== undefined ? Number(opts.minJaccard) : 0.12;
    var limit = (opts && opts.limit) || 10;
    var qTri = extractTrigrams(typo);
    var distFn = mode === 'levenshtein' ? levenshtein : damerauLevenshtein;

    var candidates = [];
    for (var i = 0; i < vocabEntries.length; i++) {
      var entry = typeof vocabEntries[i] === 'string'
        ? { term: vocabEntries[i], freq: 1 }
        : vocabEntries[i];
      var tTri = extractTrigrams(entry.term);
      var jac = jaccardSimilarity(qTri, tTri);
      var isCandidate = jac >= minJaccard || Math.abs(entry.term.length - typo.length) <= 1;
      if (!isCandidate) continue;
      var res = distFn(typo, entry.term);
      candidates.push({
        term: entry.term,
        freq: entry.freq || 1,
        jaccard: jac,
        distance: res.distance,
        transpositions: res.transpositions,
        sharedTrigrams: Array.from(tTri).filter(function (g) { return qTri.has(g); })
      });
    }

    candidates.sort(function (a, b) {
      return (a.distance - b.distance) || (b.jaccard - a.jaccard) || (b.freq - a.freq) || a.term.localeCompare(b.term);
    });

    return {
      query: typo,
      mode: mode,
      queryTrigrams: Array.from(qTri),
      totalVocab: vocabEntries.length,
      filteredCount: candidates.length,
      suggestions: candidates.slice(0, limit)
    };
  }

  /* --------------------------------------------------------------------------
     9. Evaluation Metrics: P@K, R@K, MRR, AP/MAP, DCG@K, IDCG@K, NDCG@K
     -------------------------------------------------------------------------- */
  var EVAL_PRESETS = {
    near_ideal: {
      name: 'Strong Ranker (Near Ideal)',
      query: 'bm25 ranking saturation',
      totalRelevant: 4,
      docs: [
        { id: 'D2', title: 'Okapi BM25 Ranking & Saturation', rel: 3 },
        { id: 'D1', title: 'Inverted Index & Postings', rel: 2 },
        { id: 'D3', title: 'Hybrid Dense + BM25 RRF', rel: 2 },
        { id: 'D8', title: 'Keyword Stuffing Stress Test', rel: 0 },
        { id: 'D4', title: 'Distributed Search Shards', rel: 1 },
        { id: 'D6', title: 'HTTP/3 & QUIC Networking', rel: 0 },
        { id: 'D7', title: 'Database ACID & MVCC', rel: 0 },
        { id: 'D5', title: 'Raft Consensus Protocol', rel: 0 }
      ]
    },
    swapped: {
      name: 'Swapped Top-1 / Top-5 (Poor Order)',
      query: 'bm25 ranking saturation',
      totalRelevant: 4,
      docs: [
        { id: 'D6', title: 'HTTP/3 & QUIC Networking', rel: 0 },
        { id: 'D8', title: 'Keyword Stuffing Stress Test', rel: 0 },
        { id: 'D4', title: 'Distributed Search Shards', rel: 1 },
        { id: 'D1', title: 'Inverted Index & Postings', rel: 2 },
        { id: 'D2', title: 'Okapi BM25 Ranking & Saturation', rel: 3 },
        { id: 'D3', title: 'Hybrid Dense + BM25 RRF', rel: 2 },
        { id: 'D7', title: 'Database ACID & MVCC', rel: 0 },
        { id: 'D5', title: 'Raft Consensus Protocol', rel: 0 }
      ]
    },
    ideal: {
      name: 'Ideal Ordering (NDCG = 1.000)',
      query: 'hybrid vector search',
      totalRelevant: 4,
      docs: [
        { id: 'D3', title: 'Hybrid Dense Vectors & HNSW', rel: 3 },
        { id: 'D2', title: 'Okapi BM25 Ranking', rel: 2 },
        { id: 'D1', title: 'Inverted Index & Postings', rel: 2 },
        { id: 'D4', title: 'Distributed Search Shards', rel: 1 },
        { id: 'D5', title: 'Raft Consensus', rel: 0 },
        { id: 'D6', title: 'HTTP/3 & QUIC', rel: 0 },
        { id: 'D7', title: 'Database ACID & MVCC', rel: 0 },
        { id: 'D8', title: 'Keyword Stuffing Doc', rel: 0 }
      ]
    },
    high_prec_low_rec: {
      name: 'High Precision / Low Recall',
      query: 'distributed database',
      totalRelevant: 6,
      docs: [
        { id: 'D5', title: 'Raft Consensus Protocol', rel: 3 },
        { id: 'D7', title: 'Database ACID & MVCC', rel: 2 },
        { id: 'D1', title: 'Inverted Index', rel: 0 },
        { id: 'D2', title: 'BM25 Ranking', rel: 0 },
        { id: 'D6', title: 'HTTP/3 & QUIC', rel: 0 },
        { id: 'D8', title: 'Keyword Stuffing Doc', rel: 0 },
        { id: 'D3', title: 'Dense Vectors & HNSW', rel: 0 },
        { id: 'D4', title: 'Distributed Shards', rel: 0 }
      ]
    }
  };

  function computeEvalMetrics(docs, k, opts) {
    var relThreshold = opts && opts.relThreshold !== undefined ? Number(opts.relThreshold) : 1;
    var n = docs.length;
    var K = Math.max(1, Math.min(n || 1, Number(k || n)));
    var relInPool = docs.filter(function (d) { return d.rel >= relThreshold; }).length;
    var totalRelevant = Math.max(relInPool, Number((opts && opts.totalRelevant) || 0));

    var relHits = 0;
    var firstRelRank = null;
    var sumPrecisionAtRel = 0;
    var dcg = 0;
    var rows = [];

    for (var i = 0; i < K; i++) {
      var rank = i + 1;
      var grade = Number(docs[i].rel) || 0;
      var isRel = grade >= relThreshold;
      if (isRel) {
        relHits++;
        if (firstRelRank === null) firstRelRank = rank;
        sumPrecisionAtRel += relHits / rank;
      }
      var gain = Math.pow(2, grade) - 1;
      var disc = Math.log2(rank + 1);
      var termDcg = gain / disc;
      dcg += termDcg;
      rows.push({
        rank: rank,
        id: docs[i].id,
        title: docs[i].title,
        rel: grade,
        isRel: isRel,
        pAtR: relHits / rank,
        gain: gain,
        discount: disc,
        dcgTerm: termDcg,
        cumDcg: dcg
      });
    }

    // IDCG@K from ideal descending sort of all available relevance grades
    var idealGrades = docs.map(function (d) { return Number(d.rel) || 0; }).sort(function (a, b) { return b - a; });
    var idcg = 0;
    for (var j = 0; j < K; j++) {
      idcg += (Math.pow(2, idealGrades[j]) - 1) / Math.log2(j + 2);
    }

    var precisionAtK = relHits / K;
    var recallAtK = totalRelevant > 0 ? (relHits / totalRelevant) : 0;
    var mrr = firstRelRank !== null ? (1 / firstRelRank) : 0;
    var ap = totalRelevant > 0 ? (sumPrecisionAtRel / totalRelevant) : 0;
    var ndcg = idcg > 0 ? (dcg / idcg) : 0;

    return {
      k: K,
      totalRelevant: totalRelevant,
      relHits: relHits,
      firstRelRank: firstRelRank,
      precisionAtK: precisionAtK,
      recallAtK: recallAtK,
      f1AtK: (precisionAtK + recallAtK) > 0 ? (2 * precisionAtK * recallAtK) / (precisionAtK + recallAtK) : 0,
      mrr: mrr,
      ap: ap,
      dcg: dcg,
      idcg: idcg,
      ndcg: ndcg,
      rows: rows
    };
  }

  function computeMAP(queryResults, k, opts) {
    if (!queryResults || !queryResults.length) return 0;
    var sumAp = 0;
    for (var i = 0; i < queryResults.length; i++) {
      sumAp += computeEvalMetrics(queryResults[i].docs, k, {
        relThreshold: opts && opts.relThreshold,
        totalRelevant: queryResults[i].totalRelevant
      }).ap;
    }
    return sumAp / queryResults.length;
  }

  /* --------------------------------------------------------------------------
     10. Autocomplete Prefix Trie & Search Architecture Estimator
     -------------------------------------------------------------------------- */
  var DEFAULT_QUERIES = [
    { q: 'inverted index compression', freq: 940, recencyDays: 1, cat: 'IR Core' },
    { q: 'inverted index java', freq: 410, recencyDays: 14, cat: 'IR Core' },
    { q: 'inverted index python', freq: 620, recencyDays: 5, cat: 'IR Core' },
    { q: 'inverted list skip pointer', freq: 280, recencyDays: 9, cat: 'IR Core' },
    { q: 'bm25 ranking formula', freq: 880, recencyDays: 2, cat: 'Ranking' },
    { q: 'bm25 vs tfidf', freq: 970, recencyDays: 1, cat: 'Ranking' },
    { q: 'bm25 k1 b tuning', freq: 510, recencyDays: 4, cat: 'Ranking' },
    { q: 'bm25 lucene implementation', freq: 430, recencyDays: 8, cat: 'Ranking' },
    { q: 'hybrid search rrf', freq: 760, recencyDays: 1, cat: 'Vectors' },
    { q: 'hybrid bm25 dense vector', freq: 690, recencyDays: 2, cat: 'Vectors' },
    { q: 'hnsw vector index tuning', freq: 580, recencyDays: 3, cat: 'Vectors' },
    { q: 'http3 quic latency', freq: 490, recencyDays: 6, cat: 'Network' },
    { q: 'http2 multiplexing vs http3', freq: 340, recencyDays: 15, cat: 'Network' },
    { q: 'pagerank spider trap', freq: 460, recencyDays: 4, cat: 'Graphs' },
    { q: 'pagerank dangling nodes', freq: 390, recencyDays: 3, cat: 'Graphs' },
    { q: 'pagerank damping factor 0.85', freq: 520, recencyDays: 7, cat: 'Graphs' },
    { q: 'ndcg calculation example', freq: 740, recencyDays: 2, cat: 'Eval' },
    { q: 'ndcg vs map vs mrr', freq: 810, recencyDays: 1, cat: 'Eval' },
    { q: 'precision recall at k', freq: 530, recencyDays: 6, cat: 'Eval' },
    { q: 'levenshtein edit distance', freq: 670, recencyDays: 4, cat: 'Fuzzy' },
    { q: 'damerau levenshtein transposition', freq: 420, recencyDays: 3, cat: 'Fuzzy' },
    { q: 'trigram index fuzzy search', freq: 380, recencyDays: 5, cat: 'Fuzzy' },
    { q: 'raft consensus leader election', freq: 590, recencyDays: 8, cat: 'Systems' },
    { q: 'scatter gather search shards', freq: 470, recencyDays: 2, cat: 'Systems' },
    { q: 'search autocomplete trie', freq: 830, recencyDays: 1, cat: 'Systems' },
    { q: 'search architecture latency budget', freq: 360, recencyDays: 5, cat: 'Systems' },
    { q: 'delta encoding postings varint', freq: 310, recencyDays: 11, cat: 'IR Core' },
    { q: 'acid mvcc snapshot isolation', freq: 540, recencyDays: 9, cat: 'Database' }
  ];

  function createTrieNode() {
    return { children: Object.create(null), entries: [], terminal: null };
  }

  function buildPrefixTrie(queries) {
    var root = createTrieNode();
    var nodeCount = 1;
    var list = queries || DEFAULT_QUERIES;

    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var key = String(item.q || '').toLowerCase().trim();
      if (!key) continue;
      var cur = root;
      for (var c = 0; c < key.length; c++) {
        var ch = key[c];
        if (!cur.children[ch]) {
          cur.children[ch] = createTrieNode();
          nodeCount++;
        }
        cur = cur.children[ch];
        cur.entries.push(item);
      }
      cur.terminal = item;
    }

    return { root: root, nodeCount: nodeCount, totalQueries: list.length, all: list.slice() };
  }

  function searchPrefixTrie(trie, prefix, opts) {
    var p = String(prefix || '').toLowerCase().trim();
    var wFreq = opts && opts.wFreq !== undefined ? Number(opts.wFreq) : 0.65;
    var wRec = opts && opts.wRecency !== undefined ? Number(opts.wRecency) : 0.35;
    var limit = (opts && opts.limit) || 8;

    var maxFreq = trie.all.reduce(function (mx, x) { return Math.max(mx, x.freq || 1); }, 1);
    var cur = trie.root;
    var steps = 0;
    var path = [];

    for (var i = 0; i < p.length; i++) {
      steps++;
      var ch = p[i];
      if (!cur.children[ch]) {
        return { prefix: p, found: false, trieSteps: steps, linearComparisons: trie.totalQueries, path: path, results: [] };
      }
      cur = cur.children[ch];
      path.push({ char: ch, candidates: cur.entries.length });
    }

    var pool = p.length === 0 ? trie.all : cur.entries;
    var scored = pool.map(function (item) {
      var freqNorm = (item.freq || 1) / maxFreq;
      var recBoost = Math.exp(-(item.recencyDays || 0) / 7); // 7-day half-decay
      var score = (wFreq * freqNorm + wRec * recBoost) / Math.max(0.001, wFreq + wRec);
      return {
        q: item.q,
        freq: item.freq,
        recencyDays: item.recencyDays,
        cat: item.cat,
        freqNorm: freqNorm,
        recBoost: recBoost,
        score: score
      };
    });

    scored.sort(function (a, b) { return b.score - a.score; });

    return {
      prefix: p,
      found: true,
      trieSteps: Math.max(1, steps),
      linearComparisons: trie.totalQueries,
      path: path,
      matchedTotal: pool.length,
      results: scored.slice(0, limit)
    };
  }

  function estimatePipelineBudget(opts) {
    var docsMillions = Number((opts && opts.docsMillions) || 50);
    var shards = Math.max(1, Number((opts && opts.shards) || 8));
    var replicas = Math.max(1, Number((opts && opts.replicas) || 2));
    var rerankK = Math.max(10, Number((opts && opts.rerankK) || 50));

    var docsPerShardM = docsMillions / shards;
    var parseMs = 1.8;
    var bm25ShardMs = 4 + docsPerShardM * 0.95;
    var hnswShardMs = 6 + Math.log2(Math.max(2, docsPerShardM * 1e6)) * 0.65;
    var scatterNetMs = 3.2 + Math.log2(shards) * 1.4;
    var rrfMergeMs = 1.5 + (shards * 0.35);
    var rerankMs = 5 + rerankK * 0.42;
    var totalP50 = parseMs + Math.max(bm25ShardMs, hnswShardMs) + scatterNetMs + rrfMergeMs + rerankMs;
    var totalP95 = totalP50 * 1.58 + (shards > 12 ? 8 : 3);
    var indexGb = docsMillions * 0.22; // ~220 MB per 1M docs compressed inverted + metadata
    var vectorGb = docsMillions * 0.38; // ~380 MB per 1M docs (768d int8 HNSW estimate)

    return {
      docsMillions: docsMillions,
      shards: shards,
      replicas: replicas,
      rerankK: rerankK,
      docsPerShardM: docsPerShardM,
      parseMs: parseMs,
      bm25ShardMs: bm25ShardMs,
      hnswShardMs: hnswShardMs,
      scatterNetMs: scatterNetMs,
      rrfMergeMs: rrfMergeMs,
      rerankMs: rerankMs,
      totalP50: totalP50,
      totalP95: totalP95,
      indexGb: indexGb,
      vectorGb: vectorGb,
      clusterRamGb: (indexGb + vectorGb) * replicas * 0.65
    };
  }

  /* --------------------------------------------------------------------------
     Export Public API
     -------------------------------------------------------------------------- */
  global.SearchEngines = {
    DEFAULT_CORPUS: DEFAULT_CORPUS,
    STOP_WORDS: STOP_WORDS,
    CONCEPT_DIMS: CONCEPT_DIMS,
    GRAPH_PRESETS: GRAPH_PRESETS,
    EVAL_PRESETS: EVAL_PRESETS,
    DEFAULT_QUERIES: DEFAULT_QUERIES,

    porterLiteStem: porterLiteStem,
    analyzeText: analyzeText,
    varintBytes: varintBytes,
    eliasGammaBits: eliasGammaBits,
    buildInvertedIndex: buildInvertedIndex,

    tokenizeQuery: tokenizeQuery,
    parseBooleanQuery: parseBooleanQuery,
    intersectWithSkips: intersectWithSkips,
    unionSorted: unionSorted,
    executeBooleanQuery: executeBooleanQuery,
    astToString: astToString,

    scoreQueryComparison: scoreQueryComparison,
    computeSaturationCurve: computeSaturationCurve,

    cosineSimilarity: cosineSimilarity,
    encodeConceptVector: encodeConceptVector,
    hybridSearchRRF: hybridSearchRRF,

    initPageRankState: initPageRankState,
    stepPageRank: stepPageRank,
    convergePageRank: convergePageRank,

    levenshtein: levenshtein,
    damerauLevenshtein: damerauLevenshtein,
    extractTrigrams: extractTrigrams,
    jaccardSimilarity: jaccardSimilarity,
    suggestSpelling: suggestSpelling,

    computeEvalMetrics: computeEvalMetrics,
    computeMAP: computeMAP,

    buildPrefixTrie: buildPrefixTrie,
    searchPrefixTrie: searchPrefixTrie,
    estimatePipelineBudget: estimatePipelineBudget
  };
})(typeof window !== 'undefined' ? window : globalThis);
