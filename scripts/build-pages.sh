#!/usr/bin/env bash
# Publish browser runtime only. Never publish the Supabase source, migrations,
# tests, development dependencies, or the repository's internal documentation.
set -euo pipefail
cd "$(dirname "$0")/.."
out="_pages"
rm -rf -- "$out"
mkdir -p "$out"
files=(
  admin/index.html organizer/index.html invite/index.html invite/open.js
  landing/boot.js landing/site.js landing/style.css landing/icon.svg
  landing/hero.jpg landing/poster.jpg landing/scan.jpg landing/capture.jpg landing/relive.jpg
  manage/app.js manage/guest-app.js manage/style.css manage/type.css
  manage/THIRD-PARTY-LICENSES.md
  manage/fonts/Manrope-OFL.txt manage/fonts/manrope-{greek,cyrillic-ext,cyrillic,latin-ext,latin,vietnamese}.woff2
  album/design.js album/magic.js album/cinema.js album/mp4-check.js album/preview.html
  album/cinema-{body,finale,voice-ardit,voice-mira}.mp3 album/sample-voice.mp3
  album/cinema-{portrait,sheet,table}.jpg album/cinema-cassette.webp
  album/magic-sheet.jpg album/wedding-{1,2,3,4}.jpg
)
for file in "${files[@]}"; do
  install -D -m 0644 "$file" "$out/$file"
done
# Cloudflare serves the public homepage. Keep the complete original app at the
# same origin and root-relative depth to preserve credentials, assets and links.
install -m 0644 index.html "$out/experience.html"
install -m 0644 landing/index.html "$out/index.html"
install -m 0644 landing/invite-open.js "$out/invite/open.js"
# Keep HTML fresh to avoid stale frontend bundles; no broad CORS or CSP changes.
cat > "$out/_headers" <<'HEADERS'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), microphone=(self), geolocation=()
/
  Cache-Control: no-cache
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action mailto:; frame-ancestors 'none'
/experience
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/experience.html
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/admin
  X-Robots-Tag: noindex, nofollow
/admin/*
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/organizer
  X-Robots-Tag: noindex, nofollow
/organizer/*
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/invite
  X-Robots-Tag: noindex, nofollow
/invite/*
  Cache-Control: no-cache
  X-Robots-Tag: noindex, nofollow
/album/*
  X-Robots-Tag: noindex, nofollow
/manage/*
  X-Robots-Tag: noindex, nofollow
/landing/*
  X-Robots-Tag: noindex, nofollow
/404*
  X-Robots-Tag: noindex, nofollow
HEADERS
cat > "$out/robots.txt" <<'ROBOTS'
User-agent: *
Allow: /
ROBOTS
cat > "$out/404.html" <<'NOTFOUND'
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Memori — Page not found</title><style>body{background:#151617;color:#f4ecdf;font:18px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}main{padding:24px;text-align:center}h1{font:52px Georgia,serif}a{color:#e2c08a}</style><main><h1>memori.</h1><p>This page could not be found.</p><a href="/">Return to Memori</a></main></html>
NOTFOUND
printf 'Cloudflare Pages: %s runtime files, %s\n' "$(find "$out" -type f | wc -l)" "$(du -sh "$out" | cut -f1)"
# Preview branch only: exercise exact homepage HTML at constrained frame widths.
install -m 0644 landing/index.html "$out/responsive-home.html"
cat > "$out/responsive-test.html" <<'TEST'
<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Memori responsive QA</title><style>body{background:#282828;color:#eee;font:14px system-ui;margin:16px}.row{display:flex;gap:24px;align-items:start;flex-wrap:wrap}iframe{display:block;border:1px solid #aaa;background:#131416}h2{font-size:15px}section{margin:8px 0 20px}</style></head><body><h1>Memori preview · responsive QA</h1><div class="row"><section><h2>320 × 568 · Albanian</h2><iframe id="small" title="320px Albanian mobile" src="/responsive-home?lang=sq" width="320" height="568"></iframe></section><section><h2>390 × 844 · English</h2><iframe id="phone" title="390px English mobile" src="/responsive-home?lang=en" width="390" height="844"></iframe></section><section><h2>414 × 896 · Macedonian</h2><iframe id="wide" title="414px Macedonian mobile" src="/responsive-home?lang=mk" width="414" height="896"></iframe></section><section><h2>768 × 1024 · Turkish</h2><iframe id="tablet" title="768px Turkish tablet" src="/responsive-home?lang=tr" width="768" height="1024"></iframe></section></div></body></html>
TEST
