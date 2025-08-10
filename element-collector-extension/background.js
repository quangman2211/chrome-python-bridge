/**
 * Background Service Worker for Element Collector Extension
 */

class ElementCollectorBackground {
  constructor() {
    this.collectedData = new Map(); // Store analysis results
    this.setupMessageHandlers();
    this.setupContextMenus();
    
    console.log('🔍 Element Collector Background initialized');
  }

  setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep channel open for async response
    });

    chrome.runtime.onInstalled.addListener(() => {
      console.log('Element Collector Extension installed/updated');
    });
  }

  setupContextMenus() {
    // Check if contextMenus API is available
    if (chrome.contextMenus) {
      chrome.contextMenus.removeAll(() => {
        // Add context menu for quick analysis
        chrome.contextMenus.create({
          id: 'analyze-page-elements',
          title: 'Analyze Page Elements',
          contexts: ['page']
        });

        chrome.contextMenus.create({
          id: 'collect-interactive-elements',
          title: 'Collect Interactive Elements',
          contexts: ['page']
        });
      });

      chrome.contextMenus.onClicked.addListener((info, tab) => {
        this.handleContextMenuClick(info, tab);
      });
    } else {
      console.log('Context menus API not available');
    }
  }

  async handleMessage(message, sender, sendResponse) {
    const { type, options } = message;

    try {
      switch (type) {
        case 'ANALYZE_CURRENT_PAGE':
          const analysisResult = await this.analyzeCurrentPage(options);
          sendResponse({ success: true, data: analysisResult });
          break;

        case 'GET_STORED_ANALYSIS':
          const storedData = await this.getStoredAnalysis(options.tabId);
          sendResponse({ success: true, data: storedData });
          break;

        case 'EXPORT_ANALYSIS':
          await this.exportAnalysis(options.data, options.format);
          sendResponse({ success: true });
          break;

        case 'CLEAR_STORED_DATA':
          this.collectedData.clear();
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async handleContextMenuClick(info, tab) {
    try {
      switch (info.menuItemId) {
        case 'analyze-page-elements':
          await this.analyzeCurrentPage({ includePosition: true });
          break;

        case 'collect-interactive-elements':
          await this.collectInteractiveElements(tab.id);
          break;
      }
    } catch (error) {
      console.error('Context menu action failed:', error);
    }
  }

  async analyzeCurrentPage(options = {}) {
    // Get active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) throw new Error('No active tab found');

    const tab = tabs[0];
    
    // Check if content script is ready
    try {
      const pingResponse = await chrome.tabs.sendMessage(tab.id, { type: 'PING_COLLECTOR' });
      if (pingResponse?.type !== 'PONG_COLLECTOR') {
        throw new Error('Content script not ready');
      }
    } catch (error) {
      // Inject content script if not ready
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      
      // Wait a bit for initialization
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Perform analysis
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'ANALYZE_ELEMENTS',
      options: options
    });

    if (response.success) {
      // Store the analysis result
      this.collectedData.set(tab.id, {
        ...response.data,
        tabInfo: {
          id: tab.id,
          url: tab.url,
          title: tab.title,
          collectionTime: new Date().toISOString()
        }
      });

      // Notify user via notification
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Element Analysis Complete',
        message: `Found ${response.data.elements.length} elements on ${tab.title}`
      });

      return response.data;
    } else {
      throw new Error(response.error || 'Analysis failed');
    }
  }

  async collectInteractiveElements(tabId) {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: 'GET_INTERACTIVE_ELEMENTS',
      options: { includeHidden: false }
    });

    if (response.success) {
      const existingData = this.collectedData.get(tabId) || {};
      existingData.interactiveElements = response.data;
      this.collectedData.set(tabId, existingData);

      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Interactive Elements Collected',
        message: `Found ${response.data.totalInteractive} interactive elements`
      });

      return response.data;
    } else {
      throw new Error(response.error || 'Collection failed');
    }
  }

  async getStoredAnalysis(tabId) {
    return this.collectedData.get(tabId) || null;
  }

  async exportAnalysis(data, format = 'json') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `element-analysis-${timestamp}.${format}`;

    let content = '';
    let mimeType = 'application/json';

    switch (format) {
      case 'json':
        content = JSON.stringify(data, null, 2);
        mimeType = 'application/json';
        break;

      case 'csv':
        content = this.convertToCSV(data.elements);
        mimeType = 'text/csv';
        break;

      case 'html':
        content = this.generateHTMLReport(data);
        mimeType = 'text/html';
        break;

      default:
        throw new Error('Unsupported export format');
    }

    // Create blob and download
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    await chrome.downloads.download({
      url: url,
      filename: filename,
      saveAs: true
    });

    // Clean up
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  convertToCSV(elements) {
    if (!elements || elements.length === 0) return '';

    // Get all unique keys from all elements
    const allKeys = new Set();
    elements.forEach(el => {
      Object.keys(el).forEach(key => allKeys.add(key));
    });

    const headers = Array.from(allKeys);
    const csvRows = [headers.join(',')];

    elements.forEach(el => {
      const row = headers.map(header => {
        const value = el[header];
        if (value === null || value === undefined) return '';
        if (typeof value === 'object') return JSON.stringify(value).replace(/"/g, '""');
        return String(value).replace(/"/g, '""');
      });
      csvRows.push(row.map(val => `"${val}"`).join(','));
    });

    return csvRows.join('\n');
  }

  generateHTMLReport(data) {
    const { metadata, statistics, elements } = data;
    
    return `
<!DOCTYPE html>
<html>
<head>
    <title>Element Analysis Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f0f0f0; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
        .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 20px; }
        .stat-card { background: #fff; border: 1px solid #ddd; padding: 15px; border-radius: 5px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
        .tag { background: #007cba; color: white; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        .interactive { background: #28a745; }
        .hidden { opacity: 0.6; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Element Analysis Report</h1>
        <p><strong>URL:</strong> ${metadata.url}</p>
        <p><strong>Title:</strong> ${metadata.title}</p>
        <p><strong>Analysis Time:</strong> ${metadata.timestamp}</p>
        <p><strong>Total Elements:</strong> ${metadata.totalElements}</p>
    </div>

    <div class="stats">
        <div class="stat-card">
            <h3>Statistics</h3>
            <p>Total Elements: ${statistics.totalElements}</p>
            <p>Visible Elements: ${statistics.visibleElements}</p>
            <p>Interactive Elements: ${statistics.interactiveElements}</p>
        </div>
        <div class="stat-card">
            <h3>Top Tags</h3>
            ${Object.entries(statistics.tagCounts)
              .sort(([,a], [,b]) => b - a)
              .slice(0, 5)
              .map(([tag, count]) => `<p>${tag}: ${count}</p>`)
              .join('')}
        </div>
    </div>

    <h2>Elements (${elements.length})</h2>
    <table>
        <thead>
            <tr>
                <th>Index</th>
                <th>Tag</th>
                <th>ID</th>
                <th>Classes</th>
                <th>Text</th>
                <th>Interactive</th>
                <th>Visible</th>
                <th>Best Selector</th>
            </tr>
        </thead>
        <tbody>
            ${elements.map(el => `
                <tr class="${!el.isVisible ? 'hidden' : ''}">
                    <td>${el.index}</td>
                    <td><span class="tag">${el.tagName}</span></td>
                    <td>${el.id || '-'}</td>
                    <td>${el.classList.join(', ') || '-'}</td>
                    <td>${el.textContent.substring(0, 50) || '-'}</td>
                    <td>${el.isInteractive ? '✅' : '❌'}</td>
                    <td>${el.isVisible ? '👁️' : '🚫'}</td>
                    <td><code>${el.selector.generated}</code></td>
                </tr>
            `).join('')}
        </tbody>
    </table>
</body>
</html>`;
  }
}

// Initialize background service
const elementCollectorBackground = new ElementCollectorBackground();