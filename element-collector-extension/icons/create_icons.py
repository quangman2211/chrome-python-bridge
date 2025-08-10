#!/usr/bin/env python3
"""
Create icons for Element Collector Extension
"""

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Installing Pillow...")
    import subprocess
    subprocess.run(["pip", "install", "Pillow"])
    from PIL import Image, ImageDraw, ImageFont

def create_icon(size, filename):
    # Create image with blue background
    img = Image.new('RGBA', (size, size), (41, 128, 185, 255))
    draw = ImageDraw.Draw(img)
    
    # Draw magnifying glass symbol for analysis
    center_x, center_y = size // 2, size // 2 - size // 8
    radius = size // 3
    
    # Draw magnifying glass circle
    draw.ellipse([
        center_x - radius, center_y - radius,
        center_x + radius, center_y + radius
    ], outline='white', width=max(2, size//16))
    
    # Draw handle
    handle_start_x = center_x + radius - size//16
    handle_start_y = center_y + radius - size//16
    handle_end_x = center_x + radius + size//6
    handle_end_y = center_y + radius + size//6
    
    draw.line([
        (handle_start_x, handle_start_y),
        (handle_end_x, handle_end_y)
    ], fill='white', width=max(2, size//16))
    
    # Add small squares inside to represent elements
    square_size = size // 12
    for i in range(3):
        for j in range(2):
            x = center_x - radius//2 + i * square_size
            y = center_y - radius//3 + j * square_size
            draw.rectangle([
                x, y, x + square_size//2, y + square_size//2
            ], fill='white')
    
    img.save(filename, 'PNG')
    print(f"Created {filename}")

# Create all icon sizes
sizes = [16, 32, 48, 128]
for size in sizes:
    create_icon(size, f'icon{size}.png')

print("All icons created successfully!")