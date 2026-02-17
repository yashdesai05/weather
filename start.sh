#!/bin/bash
# Force cleanup and reinstall in current directory
cd "$(dirname "$0")" || exit 1
echo "Cleaning up..."
rm -rf node_modules package-lock.json

echo "Installing dependencies..."
npm install

echo "Installing missing rollup binary..."
npm install @rollup/rollup-linux-x64-gnu --save-dev --force

echo "Starting Weather Terminal..."
./node_modules/.bin/vite
