---
"@quartz-community/short-permalinks": minor
---

Short links only for the notes you choose: with the new `optIn` option, only notes with `shortlink: true` (or an ID of their own) in their frontmatter get a short link; any other value gives a warning and no short link. Without it, `shortlink: false` now leaves a note out (it used to warn and keep the generated ID).
