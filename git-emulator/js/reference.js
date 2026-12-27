/* ============================================================================
   Git Studio — Searchable Reference Cheat Sheet Data
   Commands, Revision Syntax, .git/ Directory Map & .gitconfig Tips
   ============================================================================ */
(function (global) {
  'use strict';

  const COMMANDS = [
    // Beginner
    { tier: 'Beginner', cmd: 'git init', desc: 'Initialize a new .git/ repository in current folder.' },
    { tier: 'Beginner', cmd: 'git clone <url>', desc: 'Download a remote repository with full commit history.' },
    { tier: 'Beginner', cmd: 'git status', desc: 'Show staged, unstaged, and untracked files.' },
    { tier: 'Beginner', cmd: 'git add <file|.>', desc: 'Stage changes into the index (next commit snapshot).' },
    { tier: 'Beginner', cmd: 'git commit -m "msg"', desc: 'Record staged snapshot as an immutable commit object.' },
    { tier: 'Beginner', cmd: 'git diff', desc: 'Compare Working Directory against Staging Area.' },
    { tier: 'Beginner', cmd: 'git diff --staged', desc: 'Compare Staging Area against HEAD commit.' },
    { tier: 'Beginner', cmd: 'git log --oneline --graph --all', desc: 'Compact visual ASCII DAG of all branches.' },
    { tier: 'Beginner', cmd: 'git restore <file>', desc: 'Discard unstaged working-directory edits.' },
    { tier: 'Beginner', cmd: 'git restore --staged <file>', desc: 'Unstage a file without deleting your edits.' },

    // Intermediate
    { tier: 'Intermediate', cmd: 'git switch -c <branch>', desc: 'Create and switch to a new branch (modern checkout -b).' },
    { tier: 'Intermediate', cmd: 'git branch -d <branch>', desc: 'Delete a merged branch pointer safely.' },
    { tier: 'Intermediate', cmd: 'git merge --no-ff <branch>', desc: '3-way merge always creating a merge commit.' },
    { tier: 'Intermediate', cmd: 'git merge --squash <branch>', desc: 'Collapse all branch commits into one staged diff.' },
    { tier: 'Intermediate', cmd: 'git fetch origin', desc: 'Download remote commits without changing local branches.' },
    { tier: 'Intermediate', cmd: 'git pull --rebase', desc: 'Fetch + replay local commits atop upstream branch.' },
    { tier: 'Intermediate', cmd: 'git push -u origin <branch>', desc: 'Push branch and set upstream tracking ref.' },
    { tier: 'Intermediate', cmd: 'git stash push -m "wip"', desc: 'Save dirty working tree & index onto stash stack.' },
    { tier: 'Intermediate', cmd: 'git stash pop', desc: 'Re-apply top stash entry and remove it from stack.' },
    { tier: 'Intermediate', cmd: 'git tag -a v1.2.0 -m "Release"', desc: 'Create an annotated tag object with tagger metadata.' },

    // Advanced
    { tier: 'Advanced', cmd: 'git commit --amend', desc: 'Replace HEAD commit with updated snapshot or message.' },
    { tier: 'Advanced', cmd: 'git reset --soft HEAD~1', desc: 'Move HEAD back 1 commit; keep index & working tree.' },
    { tier: 'Advanced', cmd: 'git reset --mixed HEAD~1', desc: 'Move HEAD back 1 commit; unstage but keep files.' },
    { tier: 'Advanced', cmd: 'git reset --hard HEAD~1', desc: 'Move HEAD, reset index, and overwrite working tree.' },
    { tier: 'Advanced', cmd: 'git revert <sha>', desc: 'Create an inverse commit (safe on shared branches).' },
    { tier: 'Advanced', cmd: 'git rebase -i HEAD~5', desc: 'Interactively reorder, reword, squash, fixup, or drop.' },
    { tier: 'Advanced', cmd: 'git cherry-pick <sha>', desc: 'Apply the diff of one specific commit onto HEAD.' },
    { tier: 'Advanced', cmd: 'git reflog', desc: 'Inspect local log of every HEAD movement (recovery net).' },
    { tier: 'Advanced', cmd: 'git add -p', desc: 'Interactively stage individual hunks of a file.' },
    { tier: 'Advanced', cmd: 'git push --force-with-lease', desc: 'Safer force push; aborts if remote has unseen commits.' },

    // Expert
    { tier: 'Expert', cmd: 'git bisect start / good / bad', desc: 'Binary search commit history in O(log n) to find bugs.' },
    { tier: 'Expert', cmd: 'git blame -L 10,30 <file>', desc: 'Show last commit & author for each line range.' },
    { tier: 'Expert', cmd: 'git cat-file -p <sha>', desc: 'Pretty-print raw blob, tree, commit, or tag object.' },
    { tier: 'Expert', cmd: 'git worktree add ../fix hotfix', desc: 'Check out a second branch in a separate directory.' },
    { tier: 'Expert', cmd: 'git gc --aggressive', desc: 'Pack loose objects into delta-compressed packfiles.' },
    { tier: 'Expert', cmd: 'git rev-list --count HEAD', desc: 'Count total commits reachable from HEAD.' },
    { tier: 'Expert', cmd: 'git log -S "fnName" -p', desc: 'Pickaxe search: find commits adding/removing a string.' },
    { tier: 'Expert', cmd: 'git rerere', desc: 'Reuse recorded resolution for repeating rebase conflicts.' },
  ];

  const REVISIONS = [
    { syntax: 'HEAD', meaning: 'Currently checked-out branch tip or detached commit SHA.' },
    { syntax: 'HEAD~2', meaning: 'Grandparent following the FIRST parent chain (2 steps back).' },
    { syntax: 'HEAD^2', meaning: 'SECOND parent of a merge commit (the merged-in branch tip).' },
    { syntax: 'HEAD@{1}', meaning: 'Where HEAD pointed 1 reflog entry ago (even after reset --hard!).' },
    { syntax: 'main..feat', meaning: 'Commits reachable from feat but NOT from main (unique to feat).' },
    { syntax: 'main...feat', meaning: 'Symmetric diff: commits in either main or feat, not both.' },
    { syntax: 'v1.0.0^{commit}', meaning: 'Dereference an annotated tag object to its target commit.' },
    { syntax: ':/fix login', meaning: 'Most recent commit whose message matches regex "fix login".' },
  ];

  const DOT_GIT_MAP = [
    { path: '.git/HEAD', desc: 'Text pointer: "ref: refs/heads/main" (or raw 40-char SHA when detached).' },
    { path: '.git/objects/', desc: 'Content-addressable store (blobs, trees, commits, tags) + pack/.' },
    { path: '.git/refs/heads/', desc: 'Local branch files — each is literally a 41-byte SHA file!' },
    { path: '.git/refs/remotes/', desc: 'Remote-tracking pointers (origin/main) updated by git fetch.' },
    { path: '.git/refs/tags/', desc: 'Tag pointers (lightweight commit SHAs or annotated tag SHAs).' },
    { path: '.git/index', desc: 'Binary staging area mapping tracked paths → blob SHAs + stat cache.' },
    { path: '.git/logs/HEAD', desc: 'Reflog history recording every local movement of HEAD.' },
    { path: '.git/hooks/', desc: 'Executable scripts fired on pre-commit, commit-msg, pre-push, etc.' },
    { path: '.git/config', desc: 'Repo-local settings (remotes, aliases, branch upstreams, user).' },
  ];

  const GITCONFIG_TIPS = [
    { key: 'pull.rebase = true', desc: 'Keep history linear when pulling instead of accidental merge bubbles.' },
    { key: 'push.autoSetupRemote = true', desc: 'Automatically set upstream on first git push for new branches.' },
    { key: 'merge.conflictstyle = zdiff3', desc: 'Show common base ancestor inside conflict markers (huge clarity win).' },
    { key: 'rerere.enabled = true', desc: 'Remember how you resolved conflicts and auto-apply next time.' },
    { key: 'init.defaultBranch = main', desc: 'Use "main" as the initial branch for new git init repos.' },
    { key: 'alias.lg = log --oneline --graph --all --decorate', desc: 'Instant visual commit graph via `git lg`.' },
  ];

  global.GitReference = { COMMANDS, REVISIONS, DOT_GIT_MAP, GITCONFIG_TIPS };
})(window);
