# Element Collector Extension

A powerful Chrome extension for analyzing and collecting webpage elements for automation and testing purposes.

## Features

### 🔍 Element Analysis
- **Complete DOM Analysis**: Scan and analyze all elements on any webpage
- **Visual Properties**: Collect element positions, dimensions, and visibility status
- **Smart Classification**: Automatically categorize elements by type and function
- **Interactive Detection**: Identify clickable and interactive elements

### 🎯 Element Classification
- **Navigation Elements**: Detect menus, navigation bars, and links
- **Form Elements**: Find inputs, buttons, dropdowns, and form controls  
- **Content Elements**: Identify text content, images, and media
- **Container Elements**: Locate divs, sections, and layout containers
- **Interactive Elements**: Discover clickable, hoverable, and focusable elements

### 🎨 Selector Generation
- **CSS Selectors**: Generate optimal CSS selectors for each element
- **XPath Support**: Create XPath expressions for complex selections
- **Fallback Strategies**: Provide alternative selectors for reliability
- **Uniqueness Scoring**: Rate selector reliability and uniqueness

### 💾 Export Options
- **JSON Export**: Complete element data in structured JSON format
- **CSV Export**: Tabular data for spreadsheet analysis
- **HTML Reports**: Beautiful formatted reports with interactive elements
- **Custom Filtering**: Export only specific element types or properties

## Installation

1. **Download the Extension**
   ```bash
   # Clone or download the element-collector-extension folder
   ```

2. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" in the top right
   - Click "Load unpacked" 
   - Select the `element-collector-extension` folder

3. **Verify Installation**
   - Look for the 🔍 Element Collector icon in your Chrome toolbar
   - The extension should show as enabled in chrome://extensions/

## Usage

### Basic Analysis

1. **Navigate to any webpage** you want to analyze
2. **Click the Element Collector icon** in the Chrome toolbar
3. **Choose an analysis option**:
   - **Analyze All Elements**: Complete element inventory
   - **Find Interactive Elements**: Focus on clickable/interactive items
   - **Generate Selectors**: Create CSS/XPath selectors
   - **Classify Elements**: Categorize by type and function

### Advanced Options

- **Include Hidden Elements**: Analyze elements not visible on screen
- **Include Positions**: Collect element coordinates and dimensions  
- **Max Elements**: Limit analysis to prevent performance issues
- **Custom Selectors**: Filter analysis to specific element types

### Export Results

1. **Perform an analysis** on your target page
2. **Click Export** when results are shown
3. **Choose format**:
   - **JSON**: For programmatic processing
   - **CSV**: For spreadsheet analysis
   - **HTML**: For readable reports

## API Reference

### Content Script Messages

The extension listens for these message types:

```javascript
// Ping content script
chrome.tabs.sendMessage(tabId, {
  type: 'PING_COLLECTOR'
});

// Analyze all elements
chrome.tabs.sendMessage(tabId, {
  type: 'ANALYZE_ELEMENTS',
  options: {
    includeHidden: false,
    includePosition: true,
    maxElements: 1000,
    selector: 'div' // Optional: filter by selector
  }
});

// Get interactive elements only
chrome.tabs.sendMessage(tabId, {
  type: 'GET_INTERACTIVE_ELEMENTS',
  options: {
    includeHidden: false
  }
});

// Classify elements by type
chrome.tabs.sendMessage(tabId, {
  type: 'CLASSIFY_ELEMENTS',
  options: {}
});

// Generate selectors for elements
chrome.tabs.sendMessage(tabId, {
  type: 'GENERATE_SELECTORS',
  options: {
    maxElements: 500
  }
});
```

### Response Format

All responses follow this structure:

```javascript
{
  success: true,
  data: {
    // Analysis results
  }
}
```

## Element Data Structure

Each analyzed element includes:

```javascript
{
  index: 0,
  tagName: 'div',
  id: 'main-content',
  className: 'container fluid',
  classList: ['container', 'fluid'],
  textContent: 'Element text content...',
  value: null, // For form elements
  href: null, // For links
  src: null, // For images/media
  isVisible: true,
  isInteractive: false,
  classification: ['container', 'content'],
  position: { // If includePosition: true
    x: 100,
    y: 200,
    width: 300,
    height: 150
  },
  selector: {
    id: '#main-content',
    className: '.container.fluid',
    generated: '#main-content',
    xpath: '//*[@id="main-content"]'
  }
}
```

## Use Cases

### 🤖 Test Automation
- Generate element selectors for Selenium/Playwright tests
- Identify interactive elements for user journey testing
- Create element inventories for test coverage analysis

### 📊 Website Analysis  
- Audit page structure and accessibility
- Analyze competitor website layouts
- Document UI components and patterns

### 🔧 Development Tools
- Debug element selection issues
- Optimize selector strategies
- Understand page DOM structure

## Browser Compatibility

- **Chrome**: Fully supported (Manifest V3)
- **Edge**: Compatible with Chromium-based Edge
- **Firefox**: Not supported (requires Manifest V2 adaptation)

## Privacy & Security

- **No Data Collection**: All analysis happens locally in your browser
- **No External Requests**: Extension doesn't send data to external servers
- **Page Access Only**: Only analyzes currently active tabs when requested

## Troubleshooting

### Extension Not Working
1. Check if extension is enabled in chrome://extensions/
2. Refresh the page you want to analyze
3. Try reloading the extension

### No Elements Found
1. Ensure page has fully loaded
2. Check if page has Content Security Policy restrictions
3. Try enabling "Include Hidden Elements" option

### Performance Issues
1. Reduce "Max Elements" setting for large pages
2. Use specific selectors to limit analysis scope
3. Disable "Include Positions" for faster analysis

## Development

### File Structure
```
element-collector-extension/
├── manifest.json          # Extension configuration
├── background.js          # Service worker for background tasks
├── content.js            # Main element analysis logic
├── popup.html            # Extension popup interface
├── popup.js              # Popup interaction logic
├── icons/                # Extension icons
└── README.md             # This file
```

### Key Classes
- **ElementAnalyzer**: Main content script class for DOM analysis
- **ElementCollectorBackground**: Background script for data management
- **ElementCollectorPopup**: Popup interface controller

## Contributing

This extension is part of a larger Chrome-Python automation toolkit. For contributions or issues:

1. Test thoroughly on different websites
2. Ensure compatibility with various DOM structures
3. Maintain performance for large pages
4. Follow Chrome extension best practices

## License

Part of the Chrome-Python Bridge automation toolkit.

---

**Version**: 1.0.0  
**Manifest Version**: 3  
**Last Updated**: August 2025