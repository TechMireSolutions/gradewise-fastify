#!/usr/bin/env bash
# Puts the new frontend build (.next-build) in place of the live one (.next).
# Run it in the frontend folder while the frontend is stopped.
set -euo pipefail

[ -f .next-build/BUILD_ID ] || { echo "❌ ERROR: no finished build in .next-build"; exit 1; }

# Pages that are already open still ask for the scripts and styles of the earlier
# build. Their names never repeat, so those of the last week stay beside the new ones.
if [ -d .next/static ]; then
  rm -rf .next-static
  cp -Rp .next/static .next-static
  find .next-static -type f -mtime +7 -delete
  # The new files go on top, with their own dates, so that files in use never expire.
  cp -Rp .next-build/static/. .next-static/
  rm -rf .next-build/static
  mv .next-static .next-build/static
fi

rm -rf .next-old
[ ! -d .next ] || mv .next .next-old
mv .next-build .next
rm -rf .next-old
