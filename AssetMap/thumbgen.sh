#!/bin/bash

# --- ImageMagick Thumbnail Generator ---
# This script iterates over all .jpg images in the current directory
# and creates a proportional thumbnail sized to fit within 256x256 pixels.
# It only processes a file if a corresponding *_thumb.jpg does NOT exist,
# making it safe to run multiple times.

THUMB_SIZE="256x256"

# Loop through all files ending in .jpg in the current directory
for file in *.jpg; do
    # Check if the file is a regular file (to skip directories/symlinks)
    if [ -f "$file" ]; then
        
        # Extract the base filename without the extension (e.g., "contact")
        BASE_NAME="${file%.*}"
        
        # Define the target thumbnail filename (e.g., "contact_thumb.jpg")
        THUMB_FILE="${BASE_NAME}_thumb.jpg"

        # Check if the thumbnail already exists
        if [ ! -f "$THUMB_FILE" ]; then
            echo "Generating thumbnail for: $file -> $THUMB_FILE"
            
            # Use ImageMagick 'convert' to resize the image.
            # -resize 256x256 ensures the aspect ratio is maintained, 
            # fitting the image inside the 256x256 bounds.
            convert "$file" -resize "$THUMB_SIZE" "$THUMB_FILE"
        else
            echo "Thumbnail already exists for: $file. Skipping."
        fi
    fi
done

echo "Thumbnail generation complete."
