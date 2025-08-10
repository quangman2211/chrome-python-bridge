# Chrome-Python Bridge & Element Collector

A comprehensive web automation toolkit consisting of:

## 🚀 Two Powerful Tools:

### 1. **Chrome-Python Bridge** 
A clean, simple bridge for communication between Chrome Extension and Python. Control your browser through Python without Chrome DevTools or remote debugging.

### 2. **Element Collector Extension**
Advanced Chrome extension for element analysis, testing, and automation preparation. Analyze any webpage's elements with comprehensive categorization and testing tools.

## 🌟 Chrome-Python Bridge Features

- **Pure DOM Automation**: Click, type, get text, execute JavaScript
- **Event Dispatching**: Dispatch any DOM event (mouse, keyboard, custom)
- **No Dependencies**: No PyAutoGUI, Selenium, or heavy libraries
- **Real-time Communication**: Fast HTTP API between Extension and Python

## 🔍 Element Collector Extension Features

- **🧪 Advanced Testing Tools**: Test CSS selectors with live highlighting and alternative generation
- **📊 Comprehensive Analysis**: Analyze all page elements with smart categorization (Buttons, Links, Forms, etc.)
- **🎯 Element Interaction Testing**: Preview and test click interactions with visual feedback
- **📝 Multiple Export Formats**: Export analysis results as JSON, CSV, or HTML reports
- **⚡ Performance Optimized**: Handle large pages with viewport filtering and smart limits
- **👁️ Visual Feedback**: Preview highlights, numbered elements, and success animations
## 🚀 Quick Start

### Chrome-Python Bridge Setup

### 1. Install Python Dependencies

```bash
cd chrome-python-bridge
pip install -r requirements.txt
```

### 2. Start the Server

```bash
python server.py
```

Server will run at `http://127.0.0.1:8000`

### 3. Install Chrome Extension

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `extension` folder from this project

### 4. Test Connection

Click the extension icon and press "Test Connection". You should see "Connected to Python server".

## 📖 Basic Usage

### Python API

```python
from server import ChromeAutomationClient

# Initialize client
client = ChromeAutomationClient()

# Click an element
client.click("#submit-button")

# Type text
client.type_text("input[name='username']", "myusername")

# Get text content
text = client.get_text("h1")

# Execute JavaScript
result = client.execute_script("return document.title")

# Dispatch custom event
client.dispatch_event("#element", "customEvent", {"detail": {"key": "value"}})
```

### Available Methods

- `click(selector)` - Click an element
- `type_text(selector, text, clear=True)` - Type text into input
- `get_text(selector)` - Get element text content
- `get_attribute(selector, attribute)` - Get attribute value
- `execute_script(script)` - Execute JavaScript and return result
- `navigate(url)` - Navigate to URL
- `wait_for_element(selector, timeout)` - Wait for element to appear
- `dispatch_event(selector, event_type, options)` - Dispatch DOM event

## 🎯 Examples

### Google Search Automation

```python
from server import ChromeAutomationClient
import time

client = ChromeAutomationClient()

# Navigate to Google
client.navigate("https://www.google.com")
time.sleep(2)

# Search for something
client.type_text('input[name="q"]', "Python automation")

# Press Enter
client.dispatch_event('input[name="q"]', 'keydown', {
    'key': 'Enter',
    'keyCode': 13
})
```

### Form Filling

```python
# Fill a form
client.type_text("#username", "john_doe")
client.type_text("#email", "john@example.com")
client.type_text("#message", "Hello from Python!")
client.click("#submit-button")
```

### Web Scraping

```python
# Get page data
title = client.get_text("h1")
price = client.get_text(".price")
description = client.get_text(".description")

# Execute complex extraction
data = client.execute_script("""
    const products = [];
    document.querySelectorAll('.product').forEach(p => {
        products.push({
            name: p.querySelector('.name')?.textContent,
            price: p.querySelector('.price')?.textContent,
            link: p.querySelector('a')?.href
        });
    });
    return products;
""")
```

## 🏗️ Architecture

```
Python Script
     ↓
HTTP API (FastAPI)
     ↓
Chrome Extension Background Script
     ↓
Content Script
     ↓
DOM Events & JavaScript
```

## 🛠️ API Reference

### Server Endpoints

- `GET /health` - Health check
- `POST /api/execute` - Execute a command
- `GET /api/commands` - Get pending commands (used by extension)
- `POST /api/results/{command_id}` - Report command result
- `POST /api/events` - Send page events
- `GET /api/events` - Get recent events

### Command Structure

```json
{
  "action": "click",
  "selector": "#button",
  "value": "optional text",
  "attributes": {"name": "value"},
  "options": {"timeout": 5000}
}
```

## 🔧 Development

### Run Demo

```bash
python demo.py
```

### Run Examples

```bash
python example_automation.py
```

### Server Logs

The server logs all commands and events. Check the console for debugging.

### Element Collector Extension Setup

1. **Load Extension in Chrome:**
   - Open Chrome → `chrome://extensions/`
   - Enable "Developer mode" 
   - Click "Load unpacked"
   - Select `element-collector-extension` folder
   - Pin extension to toolbar for easy access

2. **Usage:**
   - Click extension icon on any webpage
   - Use "Analyze All Elements" for comprehensive analysis
   - Test CSS selectors with live highlighting
   - Generate alternative selectors for any element
   - Preview elements before clicking
   - Export results in JSON/CSV/HTML formats

## 🎯 Use Cases

### For QA Engineers
- **Element Discovery**: Find all interactive elements on a page
- **Selector Testing**: Validate CSS selectors before writing tests
- **Test Automation**: Generate reliable selectors for Selenium/Playwright

### For Web Developers  
- **Accessibility Audit**: Analyze form controls and interactive elements
- **Performance Testing**: Check page element complexity
- **CSS Debugging**: Test and validate selectors

### For Automation Engineers
- **Script Preparation**: Analyze target elements before automation
- **Selector Optimization**: Find the most reliable selectors
- **Cross-browser Testing**: Export element data for test suites

## 📝 Notes

- **Chrome-Python Bridge**: Works on all websites (no remote debugging needed)
- **Element Collector**: Standalone Chrome extension (no external dependencies)
- Commands are queued and processed asynchronously
- Each command has a 30-second timeout
- Extensions work independently or together

## 🤝 Contributing

Feel free to submit issues and enhancement requests!

## 📄 License

MIT License - Use freely in your projects