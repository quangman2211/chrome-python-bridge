#!/usr/bin/env python3
"""
Demo script for Chrome-Python Bridge
Shows how to use the automation API
"""

import time
import sys
import os

# Add current directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from server import ChromeAutomationClient

def main():
    print("🌉 Chrome-Python Bridge Demo")
    print("=" * 40)
    
    # Initialize client
    try:
        client = ChromeAutomationClient()
        print("✅ Connected to bridge server")
    except Exception as e:
        print(f"❌ Cannot connect to server: {e}")
        print("Make sure server is running: python server.py")
        return
    
    print("\nMake sure Chrome extension is installed and you have a webpage open")
    input("Press Enter to start demo...")
    
    # Demo 1: Click
    print("\n1️⃣ Demo: Click first link or button")
    try:
        result = client.click("a, button")
        print(f"✅ Clicked: {result}")
    except Exception as e:
        print(f"❌ Click failed: {e}")
    
    time.sleep(2)
    
    # Demo 2: Type text
    print("\n2️⃣ Demo: Type text in first input field")
    try:
        result = client.type_text('input[type="text"], input[type="search"]', 
                                 "Hello from Python!")
        print(f"✅ Typed text: {result}")
    except Exception as e:
        print(f"❌ Type failed: {e}")
    
    time.sleep(2)
    
    # Demo 3: Get text
    print("\n3️⃣ Demo: Get text from first heading")
    try:
        text = client.get_text("h1, h2")
        print(f"✅ Got text: {text}")
    except Exception as e:
        print(f"❌ Get text failed: {e}")
    
    time.sleep(1)
    
    # Demo 4: Execute JavaScript
    print("\n4️⃣ Demo: Execute JavaScript")
    try:
        result = client.execute_script("""
            document.body.style.transition = 'background-color 0.5s';
            document.body.style.backgroundColor = '#ffe6e6';
            return { 
                title: document.title,
                url: window.location.href,
                timestamp: new Date().toISOString()
            };
        """)
        print(f"✅ Script result: {result}")
    except Exception as e:
        print(f"❌ Script failed: {e}")
    
    time.sleep(2)
    
    # Demo 5: Custom event
    print("\n5️⃣ Demo: Dispatch custom event")
    try:
        result = client.dispatch_event("body", "demo-event", {
            "detail": {"message": "Hello from Python!", "timestamp": time.time()}
        })
        print(f"✅ Event dispatched: {result}")
    except Exception as e:
        print(f"❌ Event dispatch failed: {e}")
    
    print("\n✨ Demo completed!")

if __name__ == "__main__":
    main()