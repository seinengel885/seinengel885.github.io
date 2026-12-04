#!/bin/bash
# Stop-Hook: läuft `npm run check`, wenn es ungesicherte Änderungen gibt. Rot -> Exit 2 (Claude arbeitet weiter).
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -z "$(git status --porcelain)" ] && exit 0

sitzung=$(cat | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).session_id||"")}catch{console.log("")}})')
zaehler_datei="${TMPDIR:-/tmp}/check-stop-${sitzung:-ohne}"

if ausgabe=$(npm run -s check 2>&1); then
  rm -f "$zaehler_datei"
  exit 0
fi

zaehler=$(( $(cat "$zaehler_datei" 2>/dev/null || echo 0) + 1 ))
if [ "$zaehler" -gt 3 ]; then
  rm -f "$zaehler_datei"
  echo "check weiter rot – dem Nutzer melden" >&2
  exit 0
fi
echo "$zaehler" > "$zaehler_datei"
echo "$ausgabe" | tail -n 40 >&2
exit 2
