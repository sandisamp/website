#!/bin/bash
# Builds the static site into dist/, ready for `firebase deploy --only hosting`.
set -e
npm install --no-audit --no-fund
npm test
npm run build
