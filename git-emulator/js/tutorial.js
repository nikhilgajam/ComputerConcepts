/* ============================================================================
   Git Studio — 18-Lesson Beginner-to-Expert Interactive Curriculum
   ============================================================================ */
(function (global) {
  'use strict';

  const LESSONS = [
    {
      id: 1, level: 'Beginner', readTime: '4 min', labView: 'dag', labLabel: 'Live CLI & DAG',
      title: '1. Why Version Control & Git\'s Philosophy',
      body: `
        <p>Before Git, teams emailed <code>report_final_v2_REAL.zip</code> or relied on centralized servers (SVN) that locked files and stalled offline work. Linus Torvalds built Git in 2005 for the Linux kernel with three core principles:</p>
        <ul>
          <li><strong>Distributed:</strong> Every clone contains the <em>entire</em> project history — commits, diffs, branches, and tags work completely offline at local SSD speed.</li>
          <li><strong>Snapshots, not patch deltas:</strong> Conceptually, each commit stores a full snapshot of your repository tree. Unchanged files simply reuse the same SHA pointer!</li>
          <li><strong>Cryptographic integrity:</strong> Everything inside <code>.git/objects</code> is content-addressed by its SHA-1 (or SHA-256) hash. Silent corruption or tampering is mathematically detectable.</li>
        </ul>
        <pre>git --version
git init my-app && cd my-app
git log --oneline --graph --all</pre>
      `,
    },
    {
      id: 2, level: 'Beginner', readTime: '4 min', labView: 'areas', labLabel: 'Three Areas',
      title: '2. Setup & The Three Areas of Git',
      body: `
        <p>Every local Git workflow revolves around three distinct zones plus an optional remote:</p>
        <ol>
          <li><strong>Working Directory:</strong> The ordinary files on disk you edit with your IDE.</li>
          <li><strong>Staging Area (Index):</strong> A draft area inside <code>.git/index</code> where you curate the exact snapshot for your next commit.</li>
          <li><strong>Local Repository (<code>.git</code>):</strong> Permanent immutable commit graph referenced by <code>HEAD</code>.</li>
          <li><strong>Remote (<code>origin</code>):</strong> A shared copy hosted on GitHub, GitLab, or your own server.</li>
        </ol>
        <pre>git config --global user.name "Ada Lovelace"
git config --global user.email "ada@example.com"
git config --global init.defaultBranch main</pre>
        <p>Open the <strong>Three Areas &amp; Remote</strong> lab to watch files move between all four zones with one click.</p>
      `,
    },
    {
      id: 3, level: 'Beginner', readTime: '5 min', labView: 'areas', labLabel: 'Three Areas',
      title: '3. Commits, Staging & Reading diffs',
      body: `
        <p>Separating <code>git add</code> from <code>git commit</code> lets you split messy multi-file edits into crisp, atomic commits — one logical change per commit.</p>
        <pre>git status                  # overview of all 3 areas
git diff                    # Working Dir vs Staging Area
git add app.js              # snapshot app.js into index
git diff --staged           # Staging Area vs HEAD commit
git commit -m "fix(api): handle 429 retry"</pre>
        <ul>
          <li>If <code>git diff</code> looks empty after editing, check whether you already staged the file — run <code>git diff --staged</code>!</li>
          <li>Write commit subjects in the imperative mood: <em>"add retry logic"</em>, not <em>"added retry logic"</em>.</li>
        </ul>
      `,
    },
    {
      id: 4, level: 'Beginner', readTime: '5 min', labView: 'dag', labLabel: 'Live CLI & DAG',
      title: '4. Branching Mechanics (41-Byte Pointers!)',
      body: `
        <p>Unlike older VCS tools that copied entire folders, a Git branch is literally a <strong>41-byte text file</strong> inside <code>.git/refs/heads/</code> containing a 40-character commit SHA plus a newline.</p>
        <p><code>HEAD</code> is a symbolic pointer saying which branch you are currently on (<code>ref: refs/heads/main</code>). When you commit, Git writes a new commit pointing to the old tip as its parent and moves the current branch file forward.</p>
        <pre>git switch -c feat/search   # create + switch (modern)
git checkout -b feat/search # classic equivalent
git branch -a               # list local & remote branches
git branch -d feat/search   # delete after merging</pre>
      `,
    },
    {
      id: 5, level: 'Intermediate', readTime: '5 min', labView: 'merge', labLabel: 'Merge Lab',
      title: '5. Merging (Fast-Forward vs 3-Way Merge)',
      body: `
        <p>Git picks between two merge behaviors depending on whether the branches diverged:</p>
        <ul>
          <li><strong>Fast-Forward:</strong> If <code>main</code> has no new commits since <code>feat</code> branched off, Git simply slides the <code>main</code> pointer forward. Linear history, zero extra commit.</li>
          <li><strong>3-Way Merge:</strong> If both branches have new commits, Git finds their common ancestor (<em>merge-base</em>), combines both sides' changes relative to that base, and records a new <strong>merge commit with two parents</strong>.</li>
        </ul>
        <pre>git merge --ff-only feat    # fail unless linear FF possible
git merge --no-ff feat      # always create merge commit
git merge --squash feat     # collapse branch into 1 staged diff</pre>
      `,
    },
    {
      id: 6, level: 'Intermediate', readTime: '5 min', labView: 'merge', labLabel: 'Conflict Resolver',
      title: '6. Merge Conflicts & Clean Resolution',
      body: `
        <p>A conflict happens only when two branches edit the <strong>same lines</strong> of the same file (or one deletes a file the other modifies). Git pauses the merge and writes conflict markers directly into the file:</p>
        <pre>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD
const timeout = 5000;
=======
const timeout = 12000;
&gt;&gt;&gt;&gt;&gt;&gt;&gt; feat/v2-api</pre>
        <ol>
          <li>Inspect the markers (enable <code>git config --global merge.conflictstyle zdiff3</code> to also see the original common ancestor!).</li>
          <li>Edit the file to keep the right combined code and remove all marker lines.</li>
          <li>Run <code>git add &lt;file&gt;</code> and <code>git commit</code> (or <code>git merge --abort</code> to cancel cleanly).</li>
        </ol>
      `,
    },
    {
      id: 7, level: 'Intermediate', readTime: '4 min', labView: 'dag', labLabel: 'Live CLI & DAG',
      title: '7. Stashing & Interactive Patching (add -p)',
      body: `
        <p>Need to switch branches for an urgent hotfix when your working tree is half-finished? Use <code>git stash</code> to push dirty changes onto a stack and restore a clean working directory.</p>
        <pre>git stash push -m "wip: checkout form"
git stash list              # inspect stack entries
git stash pop               # re-apply & remove stash@{0}
git stash apply             # re-apply & keep in stack</pre>
        <p><strong>Pro tip — Patch Staging:</strong> Run <code>git add -p</code> in real Git to step through each hunk of a file and type <code>y</code> (stage), <code>n</code> (skip), or <code>s</code> (split smaller).</p>
      `,
    },
    {
      id: 8, level: 'Intermediate', readTime: '5 min', labView: 'areas', labLabel: 'Three Areas',
      title: '8. Remotes, Tracking, fetch vs pull vs push',
      body: `
        <p>Remote-tracking branches like <code>origin/main</code> are local read-only bookmarks showing where the remote branch was the last time you synced.</p>
        <ul>
          <li><code>git fetch</code>: Downloads new commits and updates <code>origin/*</code>. <strong>Never touches</strong> your working tree or local branches!</li>
          <li><code>git pull</code>: Shorthand for <code>git fetch</code> + <code>git merge</code> (or <code>git rebase</code> with <code>pull --rebase</code>).</li>
          <li><code>git push -u origin feat</code>: Uploads commits and links local <code>feat</code> to track <code>origin/feat</code>.</li>
        </ul>
        <p>If someone pushed first, your push is rejected as <em>non-fast-forward</em>. Pull/rebase first, never blindly <code>--force</code> on shared branches!</p>
      `,
    },
    {
      id: 9, level: 'Intermediate', readTime: '6 min', labView: 'undo', labLabel: 'Undo & Recovery',
      title: '9. Undoing Safely: restore, revert & reset',
      body: `
        <p>Choose your undo tool based on whether the commit is local or already pushed:</p>
        <ul>
          <li><strong><code>git restore</code>:</strong> Discards unstaged file edits (or unstages with <code>--staged</code>).</li>
          <li><strong><code>git revert &lt;sha&gt;</code>:</strong> Adds a <em>new inverse commit</em>. Always safe for shared/pushed history.</li>
          <li><strong><code>git reset</code>:</strong> Moves <code>HEAD</code> backward in three modes:
            <ul>
              <li><code>--soft</code>: Keeps Index + Working Dir intact.</li>
              <li><code>--mixed</code> (default): Resets Index, keeps Working Dir.</li>
              <li><code>--hard</code>: Overwrites Index AND Working Dir!</li>
            </ul>
          </li>
        </ul>
      `,
    },
    {
      id: 10, level: 'Intermediate', readTime: '5 min', labView: 'undo', labLabel: 'Undo & Recovery',
      title: '10. reflog & Recovering Lost Work',
      body: `
        <p>Ran <code>git reset --hard</code> and panicked? Relax — Git almost never deletes commits immediately. Every movement of your local <code>HEAD</code> is recorded in <code>.git/logs/HEAD</code> (the <strong>reflog</strong>) for 30–90 days.</p>
        <pre>git reflog                      # find the lost SHA!
git branch rescue a1b2c3d       # attach a branch pointer
# or: git cherry-pick a1b2c3d</pre>
        <p>Same safety net applies to <strong>Detached HEAD</strong>: if you commit while detached and switch back to <code>main</code>, those commits stay reachable via <code>reflog</code> until garbage collection runs.</p>
      `,
    },
    {
      id: 11, level: 'Advanced', readTime: '5 min', labView: 'merge', labLabel: 'Merge Lab',
      title: '11. Rebasing & The Golden Rule',
      body: `
        <p><code>git rebase main</code> lifts your branch's unique commits off their old base and replays them one by one atop the tip of <code>main</code>. Each replayed commit receives a brand-new SHA hash.</p>
        <p><strong>The Golden Rule of Rebasing:</strong> <em>Never rebase commits that exist outside your repository and that others may have based work on.</em></p>
        <ul>
          <li>Safe: Rebasing your private <code>feat/*</code> branch onto updated <code>main</code> before opening a PR.</li>
          <li>If you rebase your own PR branch, push with <code>git push --force-with-lease</code> (aborts safely if a teammate pushed new work).</li>
        </ul>
      `,
    },
    {
      id: 12, level: 'Advanced', readTime: '5 min', labView: 'advanced', labLabel: 'rebase -i Planner',
      title: '12. Interactive Rebase (squash, fixup, reword)',
      body: `
        <p>Before asking teammates to review your branch, polish its history into logical commits using <code>git rebase -i HEAD~5</code>:</p>
        <ul>
          <li><code>pick</code>: Keep commit unchanged.</li>
          <li><code>reword</code>: Keep changes, edit the commit message.</li>
          <li><code>squash</code>: Fold into previous commit and combine messages.</li>
          <li><code>fixup</code>: Fold into previous commit and discard this message.</li>
          <li><code>drop</code>: Delete the commit completely (great for leftover debug prints!).</li>
        </ul>
        <p>Try reordering and combining commits inside the <strong>Advanced Git → rebase -i Planner</strong> lab.</p>
      `,
    },
    {
      id: 13, level: 'Advanced', readTime: '4 min', labView: 'dag', labLabel: 'Live CLI & DAG',
      title: '13. cherry-pick & Tags (Lightweight vs Annotated)',
      body: `
        <p><code>git cherry-pick &lt;sha&gt;</code> copies the diff of a single commit from another branch and commits it onto <code>HEAD</code> — ideal for backporting a hotfix to an LTS release branch.</p>
        <p><strong>Tags</strong> freeze a moment in history for releases:</p>
        <ul>
          <li><strong>Lightweight tag:</strong> Just a named pointer to a commit SHA (<code>git tag v1.0.0</code>).</li>
          <li><strong>Annotated tag:</strong> A full Git object storing tagger name, email, date, message, and optional GPG signature (<code>git tag -a v1.0.0 -m "First release"</code>). Always prefer annotated tags for public releases!</li>
        </ul>
      `,
    },
    {
      id: 14, level: 'Advanced', readTime: '6 min', labView: 'objects', labLabel: '.git/objects',
      title: '14. Git Internals: blob, tree, commit & Packfiles',
      body: `
        <p>Git is fundamentally a content-addressable filesystem wrapped in a VCS UI. Every object is compressed with <strong>zlib</strong> and stored at <code>.git/objects/XX/YYYY...</code> where <code>XX</code> is the first 2 hex chars of its SHA:</p>
        <pre>blob &lt;size&gt;\\0&lt;raw file bytes&gt;      # no filename!
tree &lt;size&gt;\\0&lt;mode type sha name&gt;  # directory entries
commit &lt;size&gt;\\0tree, parent(s), author, message
tag &lt;size&gt;\\0object, type, tag, tagger, message</pre>
        <p>Because identical file content always yields the exact same hash, Git deduplicates automatically. Later, <code>git gc</code> bundles loose objects into <strong>packfiles</strong> (<code>.pack</code> + <code>.idx</code>) using binary delta compression.</p>
      `,
    },
    {
      id: 15, level: 'Advanced', readTime: '4 min', labView: 'objects', labLabel: '.git/objects',
      title: '15. Revision Selection & Commit Ranges',
      body: `
        <p>Git offers a crisp mini-language to address commits without copying 40-char hashes:</p>
        <ul>
          <li><code>HEAD~2</code> — walk 2 steps back along the <em>first</em> parent.</li>
          <li><code>HEAD^2</code> — pick the <em>second</em> parent of a merge commit.</li>
          <li><code>main..feat</code> — commits reachable from <code>feat</code> but not <code>main</code>.</li>
          <li><code>main...feat</code> — symmetric difference (commits unique to either side).</li>
          <li><code>git log -S "authenticate" -p</code> — pickaxe search finding the exact commit that added or removed a string.</li>
        </ul>
      `,
    },
    {
      id: 16, level: 'Expert', readTime: '5 min', labView: 'advanced', labLabel: 'bisect Hunter',
      title: '16. git bisect, blame & Debugging History',
      body: `
        <p>When a test fails today but passed 1,000 commits ago, linear checking takes hours. <code>git bisect</code> performs binary search in <strong>O(log₂ n)</strong> — just <strong>10 steps</strong> for 1,000 commits!</p>
        <pre>git bisect start
git bisect bad HEAD         # broken now
git bisect good v1.0.0      # known working
# or fully automated:
git bisect run npm test</pre>
        <p>Pair it with <code>git blame -L 20,40 app.js</code> to discover why specific lines exist and which commit introduced them.</p>
      `,
    },
    {
      id: 17, level: 'Expert', readTime: '5 min', labView: 'workflows', labLabel: 'Workflows Lab',
      title: '17. Workflows: Trunk-Based, GitHub Flow & GitFlow',
      body: `
        <p>Branching strategies align Git mechanics with team deployment cadence:</p>
        <ul>
          <li><strong>Trunk-Based Development:</strong> Tiny branches (&lt;24h) merged into <code>main</code> continuously behind feature flags. Gold standard for elite CI/CD.</li>
          <li><strong>GitHub Flow:</strong> Single permanent <code>main</code> + PR branches + deploy on merge. Simple and effective for SaaS and OSS.</li>
          <li><strong>GitFlow:</strong> Parallel <code>main</code>/<code>develop</code>/<code>release/*</code>/<code>hotfix/*</code>. Best for scheduled enterprise/desktop releases.</li>
          <li><strong>Release Branches:</strong> Keep <code>release/1.x</code> alive for LTS security cherry-picks while <code>main</code> moves to v2.</li>
        </ul>
      `,
    },
    {
      id: 18, level: 'Expert', readTime: '6 min', labView: 'advanced', labLabel: 'Hooks Lifecycle',
      title: '18. Hooks, Worktrees, Submodules, LFS & Monorepos',
      body: `
        <p>At scale, senior engineers reach beyond basic branching:</p>
        <ul>
          <li><strong>Git Hooks:</strong> Scripts in <code>.git/hooks/</code> (<code>pre-commit</code>, <code>commit-msg</code>, <code>pre-push</code>) automate linting, secrets scanning, and commit standards.</li>
          <li><strong>Worktrees:</strong> <code>git worktree add ../hotfix main</code> lets you work on two branches side by side without stashing!</li>
          <li><strong>Submodules &amp; Subtrees:</strong> Embed external repos pinned to an exact commit SHA.</li>
          <li><strong>Git LFS:</strong> Stores large binaries (models, videos, assets) outside packfiles via tiny pointer text files.</li>
          <li><strong>Monorepo scale:</strong> Combine <em>sparse-checkout</em>, <em>partial clone</em> (<code>--filter=blob:none</code>), and <em>fsmonitor</em> for multi-gigabyte repos.</li>
        </ul>
      `,
    },
  ];

  global.GitTutorial = { LESSONS };
})(window);
