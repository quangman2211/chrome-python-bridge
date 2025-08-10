/**
 * Popup script for Chrome-Python Bridge
 */

class BridgePopup {
  constructor() {
    this.statusEl = document.getElementById('status');
    this.statusTextEl = document.getElementById('status-text');
    this.logEl = document.getElementById('log');
    this.tabInfoEl = document.getElementById('tab-info');
    
    this.init();
  }

  async init() {
    this.setupEventListeners();
    await this.checkConnection();
    await this.updateTabInfo();
  }

  setupEventListeners() {
    document.getElementById('test-connection').addEventListener('click', () => {
      this.testConnection();
    });

    document.getElementById('test-click').addEventListener('click', () => {
      this.testCommand('click', { selector: 'a, button' });
    });

    document.getElementById('test-type').addEventListener('click', () => {
      this.testCommand('type', { 
        selector: 'input[type="text"], input[type="search"], textarea',
        value: 'Hello from Chrome-Python Bridge!'
      });
    });

    document.getElementById('test-get-text').addEventListener('click', () => {
      this.testCommand('get_text', { selector: 'h1, h2, p' });
    });

    document.getElementById('test-execute-script').addEventListener('click', () => {
      this.testCommand('execute_script', { 
        value: 'document.body.style.backgroundColor = "#f0f0f0"; return "Background changed!";'
      });
    });
  }

  async checkConnection() {
    try {
      const response = await this.sendMessage({
        type: 'TEST_CONNECTION'
      });

      if (response.success) {
        this.setStatus(true, 'Connected to Python server');
        this.log('Connection successful', 'success');
      } else {
        throw new Error('Connection failed');
      }
    } catch (error) {
      this.setStatus(false, 'Python server not available');
      this.log(`Connection error: ${error.message}`, 'error');
    }
  }

  async testConnection() {
    this.log('Testing connection...');
    await this.checkConnection();
  }

  async testCommand(action, params = {}) {
    try {
      this.log(`Testing ${action}...`);
      
      // Get active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        throw new Error('No active tab');
      }

      // Send command to execute
      const response = await this.sendMessage({
        type: 'EXECUTE_COMMAND',
        payload: {
          action,
          ...params
        }
      });

      if (response.success) {
        this.log(`${action} successful: ${JSON.stringify(response.data)}`, 'success');
      } else {
        throw new Error(response.error || 'Command failed');
      }
    } catch (error) {
      this.log(`${action} failed: ${error.message}`, 'error');
    }
  }

  async updateTabInfo() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab) {
        this.tabInfoEl.textContent = `Tab: ${tab.title || 'Untitled'} | ${tab.url}`;
      } else {
        this.tabInfoEl.textContent = 'No active tab';
      }
    } catch (error) {
      this.tabInfoEl.textContent = 'Error getting tab info';
    }
  }

  setStatus(connected, text) {
    this.statusEl.className = `status ${connected ? 'connected' : 'disconnected'}`;
    this.statusTextEl.textContent = text;
  }

  log(message, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    
    this.logEl.appendChild(entry);
    
    // Keep only last 10 entries
    while (this.logEl.children.length > 10) {
      this.logEl.removeChild(this.logEl.firstChild);
    }
    
    // Scroll to bottom
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  async sendMessage(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, resolve);
    });
  }
}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new BridgePopup();
});