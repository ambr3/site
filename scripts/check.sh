#!/usr/bin/env bash
# Lightweight consistency checks for the Seclusa marketing site.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
fail=0

ok() { printf 'ok  %s\n' "$*"; }
bad() { printf 'FAIL %s\n' "$*"; fail=1; }

# Service worker must treat URL.search (which includes "?") as the stamp form.
if grep -qF 'url.search === "" || url.search === "?v=" + V' "$ROOT/sw.js"; then
  ok "sw.js cacheable() matches the exact ?v= stamp"
else
  bad "sw.js cacheable() must allow only an empty query or the exact ?v= stamp"
fi

# Site version stamps must agree.
site_v="$(sed -n 's/^const V = "\([^"]*\)";/\1/p' "$ROOT/sw.js" | head -1)"
if [[ -z "$site_v" ]]; then
  bad "could not read V from sw.js"
else
  for f in "$ROOT/index.html" "$ROOT/offline.html" "$ROOT/about/index.html" "$ROOT/install/index.html" "$ROOT/privacy/index.html" "$ROOT/policy/index.html" "$ROOT/wallpapers/index.html" "$ROOT/tools/index.html" "$ROOT/tools/letter/index.html"; do
    if grep -q "?v=${site_v}" "$f" && grep -qE "data-site-v=\"${site_v}\"|foot-ver\">v${site_v}|theme-boot.js\\?v=${site_v}" "$f"; then
      ok "version ${site_v} in $(basename "$(dirname "$f")")/$(basename "$f")"
    elif grep -q "?v=${site_v}" "$f"; then
      ok "version ${site_v} assets in ${f#"$ROOT"/}"
    else
      bad "${f#"$ROOT"/} missing ?v=${site_v}"
    fi
  done
  if grep -q "seclusa-site-v${site_v}" "$ROOT/sw.js"; then
    ok "CACHE name matches V (${site_v})"
  else
    bad "CACHE name does not match V (${site_v})"
  fi
fi

# Public Pages base must match the GitHub repo name (ambr3/site → /site/).
if grep -R --include='*.html' --include='*.xml' --include='robots.txt' -n 'ambr3.github.io/website/' "$ROOT" >/dev/null; then
  bad "found ambr3.github.io/website/ — use /site/ to match repo ambr3/site"
else
  ok "no stale /website/ Pages URLs"
fi
if ! grep -R --include='*.html' --include='*.xml' --include='robots.txt' -n 'ambr3.github.io/site/' "$ROOT" >/dev/null; then
  bad "expected ambr3.github.io/site/ in canonicals / sitemap / robots"
else
  ok "Pages URLs use /site/"
fi

html="$ROOT/index.html"

if grep -q 'id="cat-daily"' "$html" && grep -q '>Daily apps<' "$html" \
  && grep -q 'id="cat-games"' "$html" && grep -q '>Games<' "$html" \
  && grep -q 'id="cat-live"' "$html" && grep -q 'id="cat-live">Live &amp; network<' "$html" \
  && grep -q 'id="cat-archive"' "$html" && grep -q '>Archive<' "$html"; then
  ok "store has Daily apps, Games, Live & network, and Archive categories"
else
  bad "store missing Daily apps / Games / Live & network / Archive category headings"
fi

if [[ -f "$ROOT/tools/index.html" ]] \
  && [[ -f "$ROOT/tools/letter/index.html" ]] \
  && [[ -f "$ROOT/policy/index.html" ]] \
  && grep -q 'href="tools/"' "$html" \
  && sed -n '/<nav class="site-nav"/,/<\/nav>/p' "$html" | grep -q 'href="tools/"' \
  && ! sed -n '/<nav class="site-nav"/,/<\/nav>/p' "$html" | grep -q 'policy/' \
  && grep -q 'href="../policy/"' "$ROOT/tools/index.html" \
  && grep -q 'href="letter/"' "$ROOT/tools/index.html" \
  && grep -q 'hosted on GitHub' "$ROOT/tools/letter/index.html" \
  && grep -q 'personal letters or sensitive letters' "$ROOT/tools/letter/index.html" \
  && grep -q 'exp-warn' "$ROOT/tools/letter/index.html" \
  && grep -q 'Experimental' "$ROOT/tools/letter/index.html" \
  && grep -q 'Still being trained' "$ROOT/tools/letter/index.html" \
  && grep -q '<dialog class="exp-prompt"' "$ROOT/tools/letter/index.html" \
  && grep -q 'very early experimental stages' "$ROOT/tools/letter/index.html" \
  && grep -q 'Only use it for testing' "$ROOT/tools/letter/index.html" \
  && grep -q 'showModal' "$ROOT/tools/letter/js/page.js" \
  && ! grep -q 'Dave is still training' "$ROOT/tools/letter/index.html"; then
  ok "Tools tab exists, Policy checker lives under Tools, Letter check warns GitHub + experimental + testing-only prompt"
else
  bad "Tools tab should sit in the nav, link Policy checker and Letter check, and warn about GitHub hosting"
fi

if [[ -f "$ROOT/wallpapers/index.html" ]] \
  && grep -q 'href="wallpapers/"' "$html" \
  && ! sed -n '/<nav class="site-nav"/,/<\/nav>/p' "$html" | grep -q 'wallpapers/'; then
  ok "Wallpapers page exists and is linked from footer only"
else
  bad "Wallpapers should exist at wallpapers/ and be linked from footer only"
fi

wall_missing=0
while IFS= read -r ref; do
  if [[ ! -f "$ROOT/wallpapers/$ref" ]]; then
    bad "missing wallpaper asset wallpapers/$ref"
    wall_missing=1
  fi
done < <(grep -oE '(full|thumbs)/[0-9a-zA-Z._-]+' "$ROOT/wallpapers/index.html" | sort -u)
if [[ "$wall_missing" -eq 0 ]]; then
  ok "all wallpaper full/thumb assets exist on disk"
fi

if [[ -f "$ROOT/install/index.html" ]] \
  && grep -q 'href="install/"' "$html" \
  && grep -q 'BASE + "install/"' "$ROOT/sw.js" \
  && grep -q 'ambr3.github.io/site/install/' "$ROOT/sitemap.xml"; then
  ok "install guide exists, linked from install tip, precached and in sitemap"
else
  bad "install/ guide should exist, be linked from index.html, precached in sw.js and listed in sitemap.xml"
fi

if [[ ! -d "$ROOT/check" ]] && ! grep -q 'Privacy check' "$html"; then
  ok "Privacy check purged from site"
else
  bad "Privacy check directory or links still present"
fi

# Store tiles: no app version numbers; every tile links to its GitHub repo.
declare -A repo=(
  [weather]="weather"
  [notes]="notes"
  [calendar]="calendar"
  [bp]="b-pressure"
  [calc]="calc"
  [blocks]="seclusa-blocks"
  [klondike]="seclusa-klondike"
  [munch]="seclusa-munch"
  [word]="seclusa-word-puzzle"
  [tds]="seclusa-tds"
  [pyramid]="seclusa-pyramid"
  [games]="games"
  [transport]="transport"
  [office]="seclusa-wordpad"
)
declare -A label=(
  [weather]="Seclusa Weather"
  [notes]="Seclusa Notes"
  [calendar]="Seclusa Calendar"
  [bp]="Seclusa BP"
  [calc]="Seclusa Calc"
  [blocks]="Seclusa Blocks"
  [klondike]="Seclusa Klondike"
  [munch]="Seclusa Munch"
  [word]="Seclusa Word Puzzle"
  [tds]="Seclusa TDS"
  [pyramid]="Seclusa Pyramid"
  [games]="Seclusa Games"
  [transport]="Seclusa Transport"
  [office]="Seclusa WordPad"
)

for key in weather notes calendar bp calc blocks klondike munch word tds pyramid games transport office; do
  r="${repo[$key]}"
  name="${label[$key]}"
  if grep -A6 "<h2>${name}</h2>" "$html" | grep -q "href=\"https://github.com/ambr3/${r}\"[^>]*>Repo/Source</a>"; then
    ok "store tile ${name} links meta Repo/Source -> ambr3/${r}"
  else
    bad "store tile ${name} missing meta Repo/Source link -> ambr3/${r}"
  fi
done

if grep -E '<div class="meta">.*v[0-9]+\.[0-9]+' "$html" >/dev/null; then
  bad "store tiles should not display app version numbers"
else
  ok "store tiles have no app version numbers"
fi

if sed -n '/id="apps"/,/<\/main>/p' "$html" | grep -q '>Source</a>'; then
  bad "store tiles should not have separate bottom Source buttons"
else
  ok "store tiles have no bottom Source buttons"
fi

daily_html="$(sed -n '/id="cat-daily"/,/id="cat-games"/p' "$html")"
games_html="$(sed -n '/id="cat-games"/,/id="cat-live"/p' "$html")"
live_html="$(sed -n '/id="cat-live"/,/id="cat-archive"/p' "$html")"
archive_html="$(sed -n '/id="cat-archive"/,/<\/main>/p' "$html")"

check_cat_count() {
  local id="$1" block="$2"
  local label_n actual_n
  label_n="$(grep -oE '<p class="app-cat__count">[0-9]+ apps?' <<<"$block" | head -1 | grep -oE '[0-9]+')"
  actual_n="$(grep -c '<article class="app-tile">' <<<"$block" || true)"
  if [[ -n "$label_n" && "$label_n" == "$actual_n" ]]; then
    ok "${id} count (${label_n}) matches tile count"
  else
    bad "${id} count label (${label_n:-missing}) != actual tiles (${actual_n})"
  fi
}

check_cat_count "cat-daily" "$daily_html"
check_cat_count "cat-games" "$games_html"
check_cat_count "cat-live" "$live_html"
check_cat_count "cat-archive" "$archive_html"

if grep -q "<h2>Seclusa Games</h2>" <<<"$archive_html" \
  && grep -q "<h2>Seclusa Pyramid</h2>" <<<"$archive_html" \
  && grep -q "<h2>Seclusa Munch</h2>" <<<"$archive_html" \
  && ! grep -q "<h2>Seclusa Pyramid</h2>" <<<"$games_html" \
  && ! grep -q "<h2>Seclusa Munch</h2>" <<<"$games_html"; then
  ok "Archive lists Seclusa Pyramid, Seclusa Munch and Seclusa Games (not in Games)"
else
  bad "Seclusa Pyramid, Seclusa Munch and Seclusa Games should be in Archive only"
fi

if ! grep -q "<h2>Seclusa Convert</h2>" "$html"; then
  ok "store no longer lists standalone Seclusa Convert"
else
  bad "store should not list standalone Seclusa Convert"
fi

if grep -q "<h2>Seclusa Transport</h2>" <<<"$live_html" \
  && ! grep -q "<h2>Seclusa Transport</h2>" <<<"$daily_html" \
  && ! grep -q "<h2>Seclusa Transport</h2>" <<<"$games_html" \
  && ! grep -q "<h2>Seclusa Transport</h2>" <<<"$archive_html"; then
  ok "Seclusa Transport is in Live & network only"
else
  bad "Seclusa Transport should appear only in Live & network"
fi

if grep -A18 "<h2>Seclusa Transport</h2>" "$html" | grep -q 'href="https://ambr3.github.io/transport/"' \
  && grep -A18 "<h2>Seclusa Transport</h2>" "$html" | grep -q 'href="https://github.com/ambr3/transport"'; then
  ok "store tile Seclusa Transport has Open and Repo/Source links"
else
  bad "store tile Seclusa Transport should link to Pages and GitHub"
fi

if [[ -f "$ROOT/icons/transport-glyph.png" ]]; then
  ok "transport-glyph.png exists"
else
  bad "missing icons/transport-glyph.png"
fi

if grep -A18 "<h2>Seclusa TDS</h2>" "$html" | grep -q 'href="https://ambr3.github.io/seclusa-tds/"' \
  && grep -A18 "<h2>Seclusa TDS</h2>" "$html" | grep -q 'href="https://github.com/ambr3/seclusa-tds"'; then
  ok "store tile Seclusa TDS has Open and Repo/Source links"
else
  bad "store tile Seclusa TDS should link to Pages and GitHub"
fi

# apps/ redirect should carry the same privacy/security meta posture.
if grep -q 'Content-Security-Policy' "$ROOT/apps/index.html" \
  && grep -q 'referrer" content="no-referrer"' "$ROOT/apps/index.html"; then
  ok "apps/ redirect has CSP and no-referrer"
else
  bad "apps/index.html missing CSP or referrer policy"
fi

# Accidental global letter shortcuts should stay gone. Escape only closes the theme sheet.
if grep -qE '"[as]"|'"'"'[as]'"'"'' "$ROOT/js/site.js"; then
  bad "js/site.js still binds a/s shortcuts"
else
  ok "no global a/s shortcuts in site.js"
fi

for f in "$ROOT/index.html" "$ROOT/offline.html" "$ROOT/about/index.html" "$ROOT/install/index.html" "$ROOT/privacy/index.html" "$ROOT/policy/index.html" "$ROOT/wallpapers/index.html" "$ROOT/tools/index.html" "$ROOT/tools/letter/index.html"; do
  if grep -q 'data-theme-opt="system"' "$f" && grep -q 'data-theme-opt="light"' "$f" && grep -q 'data-theme-opt="dark"' "$f"; then
    ok "theme sheet in ${f#"$ROOT"/}"
  else
    bad "${f#"$ROOT"/} missing System / Light / Dark theme sheet"
  fi
done

if [[ "$fail" -ne 0 ]]; then
  echo
  echo "checks failed"
  exit 1
fi
echo
echo "all checks passed"
