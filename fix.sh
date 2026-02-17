#!/bin/bash
# Terminal Weather Fix Script
# This script forces a clean install in the current directory and starts the app.

# Ensure we are in the project folder
PROJECT_DIR="/home/yashdesai/Desktop/weather"
if [ -d "$PROJECT_DIR" ]; then
  cd "$PROJECT_DIR"
else
  echo "Error: Directory $PROJECT_DIR not found."
  exit 1
fi

echo "Step 1: Cleaning old files..."
rm -rf node_modules package-lock.json

echo "Step 2: Installing dependencies..."
npm install

echo "Step 3: Fixing Linux binary..."
npm install @rollup/rollup-linux-x64-gnu --save-dev

echo "Step 4: Starting App..."
# Use npx to avoid path issues
npx vite
