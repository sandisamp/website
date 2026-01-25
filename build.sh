#!/bin/bash

set -e

OUTPUT_DIR="dist"
CSS_INPUT="./public/css/tailwind.css"
CSS_OUTPUT="./public/css/tailwind.output.css"

echo "Starting production build process..."

echo "Cleaning previous build artifacts..."
rm -rf $OUTPUT_DIR
mkdir $OUTPUT_DIR

echo "Building Tailwind CSS for production..."
npx tailwindcss -i $CSS_INPUT -o $CSS_OUTPUT --minify

echo "Copying static files to $OUTPUT_DIR..."
mkdir -p $OUTPUT_DIR/public
cp -r public/images $OUTPUT_DIR/public/
mkdir -p $OUTPUT_DIR/public/css
cp $CSS_OUTPUT $OUTPUT_DIR/public/css/
cp -r public/js $OUTPUT_DIR/public/

echo "Copying HTML files..."
mkdir -p $OUTPUT_DIR/views
cp views/*.html $OUTPUT_DIR/views/

echo "Preparing server for production..."
cp server.js $OUTPUT_DIR/

echo "Copying and customizing package.json for production..."
cp package.json $OUTPUT_DIR/
echo "Installing production dependencies..."
mkdir -p $OUTPUT_DIR/node_modules
npm install --production --prefix $OUTPUT_DIR

echo "Production build complete!"
echo "Your app is ready for deployment in the $OUTPUT_DIR directory."
