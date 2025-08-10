#!/bin/bash
# Start script for Chrome-Python Bridge

echo "🌉 Chrome-Python Bridge Startup"
echo "=============================="

# Check if Python 3 is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is required but not installed"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
pip3 install -r requirements.txt

# Kill any existing server on port 8000
echo "🔧 Cleaning up old processes..."
lsof -ti:8000 | xargs kill -9 2>/dev/null || true

# Start server
echo "🚀 Starting server..."
echo "=============================="
python3 server.py