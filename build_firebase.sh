#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

# Variables
OUTPUT_DIR="dist"
CSS_INPUT="./public/css/tailwind.css"
CSS_OUTPUT="./public/css/tailwind.output.css"

echo "Starting production build process for Firebase Hosting..."

# Step 1: Clean previous builds
echo "Cleaning previous build artifacts..."
rm -rf $OUTPUT_DIR
mkdir $OUTPUT_DIR

# Step 2: Build Tailwind CSS for production
echo "Building Tailwind CSS for production..."
npx tailwindcss -i $CSS_INPUT -o $CSS_OUTPUT --minify

# Step 3: Copy static files to the build directory
echo "Copying static files to $OUTPUT_DIR..."
mkdir -p $OUTPUT_DIR/css $OUTPUT_DIR/images $OUTPUT_DIR/js
cp -r public/images/* $OUTPUT_DIR/images/
cp $CSS_OUTPUT $OUTPUT_DIR/css/
cp -r public/js/* $OUTPUT_DIR/js/

# Step 4: Copy HTML files to the root of the build directory
echo "Copying HTML files to the root of $OUTPUT_DIR..."
cp views/*.html $OUTPUT_DIR/

# Step 5: Final message
echo "Firebase Hosting build complete!"
echo "Your app is ready for deployment in the $OUTPUT_DIR directory."
