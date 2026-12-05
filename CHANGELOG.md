# Changelog

## 1.0.0

### Major Changes

- 56a040b: First release: a short link (`/s/<id>`) for every note. The ID is a hash of the note's source path in lowercase letters and digits, or set in its frontmatter (`shortlink:`). The redirects are written by alias-redirects. Each page gets a "Copy short link" button, a `<link rel="shortlink">` and a `shortPermalink` field in the content index. The build warns about colliding IDs, and while serving, redirects a note no longer has are removed.
