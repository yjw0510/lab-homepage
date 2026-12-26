#!/bin/bash
# Mechanical anti-slop gate (DESIGN.md "Anti-slop enforcement").
# Searches src/app, src/components and the dictionaries for banned signatures. Exit 1 on hits,
# and also when a search itself fails. Needs only the bash, find, perl and grep that ship with
# macOS.
cd "$(dirname "$0")/.." || exit 1

# Print the TypeScript, TSX and JSON under the given paths as path:line:text with the comments
# blanked out. A note about a dash is not a dash in the copy.
sources() {
  find "$@" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.json' \) ! -name '*.test.*' -print0 |
    xargs -0 perl -0777 -ne '
      BEGIN { $SIG{__WARN__} = sub { die @_ } }
      s{/\*.*?\*/}{$& =~ s/[^\n]//gr}gse;
      s{(^|[^:])//.*}{$1}gm;
      my $line = 0;
      print map { ++$line; "$ARGV:$line:$_\n" } split /\n/;'
}

# The folders that draw the science keep their own palette (DESIGN.md appendix), so the two
# colour and label checks at the end skip them. The other checks cover every folder.
SCIENCE='^src/components/multiscale/(allatom|dft|dna|equations|mlff|molstar|overlays|plots|schematics)/'

set -o pipefail
everything=$(sources src/app src/components) &&
  chrome=$(printf '%s\n' "$everything" | grep -Ev "$SCIENCE") &&
  dictionaries=$(sources messages data/topics.ts) || { echo "ERROR: could not read the sources"; exit 1; }

fail=0
check() {
  local name="$1" pattern="$2" text="$3" hits status
  hits=$(printf '%s\n' "$text" | grep -E -e "$pattern")
  status=$?
  if [ $status -eq 1 ]; then
    echo "pass: $name"
    return
  fi
  fail=1
  if [ $status -eq 0 ]; then
    echo "FAIL: $name"
    echo "$hits" | head -12
  else
    echo "ERROR: $name: grep exited with $status"
  fi
  echo "---"
}

# Alternation, not a bracket: in the C locale a bracket matches single bytes of Korean text.
check "em/en-dash in visible strings" '—|–' "$everything"
check "em/en-dash in dict strings" '—|–' "$dictionaries"
check "rounded corners" "[[:space:]\"'\`:]rounded([[:space:]\"'\`]|-([^n]|n[^o]))" "$everything"
check "backdrop blur / glass" 'backdrop-blur' "$everything"
check "gradient text" 'bg-clip-text' "$everything"
check "side-stripe accents" 'border-l-(2|4|8)[[:space:]"]' "$everything"
check "scroll cue / bounce" 'animate-bounce' "$everything"
check "rainbow tag/category color usage" 'getTagColor|getCategoryColor' "$everything"
check "raw tailwind palette colors in chrome" '(text|bg|border)-(red|blue|green|amber|purple|violet|cyan|teal|emerald|sky|fuchsia|orange|yellow|pink|rose|indigo|lime|slate|gray|zinc|stone|neutral)-[0-9]' "$chrome"
check "uppercase-tracked eyebrows (budget: audit manually if >0)" 'uppercase[^"]*tracking-|tracking-\[[^]]*\][^"]*uppercase' "$chrome"

echo
if [ $fail -eq 0 ]; then echo "SLOP GATE: ALL PASS"; else echo "SLOP GATE: FAILURES ABOVE"; fi
exit $fail
