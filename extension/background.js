/**
 * Background Service Worker for Chrome-Python Bridge
 */

const BRIDGE_URL = 'http://127.0.0.1:8000';
const POLL_INTERVAL = 200; // Poll for commands every 200ms (more aggressive)
const KEEP_ALIVE_INTERVAL = 15000; // Keep service worker alive every 15s
const HEARTBEAT_INTERVAL = 10000; // Send heartbeat every 10s

class ChromePythonBridge {
  constructor() {
    this.isPolling = false;
    this.connectionHealth = {
      lastSuccess: Date.now(),
      failureCount: 0,
      isHealthy: true
    };
    
    // Content script management
    this.contentScriptRegistry = new Map(); // tabId -> {injected: boolean, lastCheck: timestamp}
    this.injectionInProgress = new Set(); // Track ongoing injections
    
    this.setupMessageHandlers();
    this.setupNavigationListeners();
    this.startPolling();
    this.startKeepAlive();
    this.startHeartbeat();
    
    // Run diagnostic check after 5 seconds
    setTimeout(() => this.diagnosticCheck(), 5000);
  }

  setupMessageHandlers() {
    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep channel open for async response
    });

    // Log when extension is installed/updated
    chrome.runtime.onInstalled.addListener(() => {
      console.log('Chrome-Python Bridge installed/updated');
      this.testConnection();
    });
  }

  setupNavigationListeners() {
    // Listen for navigation completion to manage content scripts
    chrome.webNavigation.onCompleted.addListener(async (details) => {
      // Only handle main frame navigation
      if (details.frameId === 0) {
        console.log(`Navigation completed: ${details.url}`);
        
        // Mark content script as potentially stale (but don't assume it's gone)
        const currentRegistry = this.contentScriptRegistry.get(details.tabId);
        this.contentScriptRegistry.set(details.tabId, {
          injected: currentRegistry?.injected || false, // Keep current status if known
          lastCheck: 0, // Force recheck on next command
          url: details.url,
          navigationTime: Date.now()
        });
        
        // For Google pages, check (but don't automatically inject)
        if (details.url.includes('google.com')) {
          console.log(`Google page detected, will check content script on next command`);
          // Don't proactively inject - let the command execution trigger check
        }
      }
    });

    // Clean up registry when tabs are removed
    chrome.tabs.onRemoved.addListener((tabId) => {
      this.contentScriptRegistry.delete(tabId);
      this.injectionInProgress.delete(tabId);
    });
  }

  async handleMessage(message, sender, sendResponse) {
    const { type, payload } = message;

    try {
      switch (type) {
        case 'EXECUTE_COMMAND':
          const result = await this.executeCommand(payload, sender.tab);
          sendResponse({ success: true, data: result });
          break;

        case 'TEST_CONNECTION':
          const health = await this.testConnection();
          sendResponse({ success: true, data: health });
          break;

        case 'SEND_EVENT':
          await this.sendEvent(payload);
          sendResponse({ success: true });
          break;

        case 'GET_TAB_INFO':
          sendResponse({ 
            success: true, 
            data: {
              tabId: sender.tab?.id,
              url: sender.tab?.url,
              title: sender.tab?.title
            }
          });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async testConnection() {
    try {
      const response = await fetch(`${BRIDGE_URL}/health`);
      const data = await response.json();
      console.log('Bridge connection test:', data);
      return data;
    } catch (error) {
      console.error('Bridge connection failed:', error);
      throw error;
    }
  }

  async diagnosticCheck() {
    console.log('=== Extension Diagnostic Check ===');
    
    // Test server health
    try {
      const healthResponse = await fetch(`${BRIDGE_URL}/health`);
      console.log(`✅ Server health: ${healthResponse.status}`);
    } catch (e) {
      console.error(`❌ Server health failed: ${e.message}`);
    }
    
    // Test heartbeat endpoint
    try {
      const heartbeatResponse = await fetch(`${BRIDGE_URL}/api/heartbeat`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          timestamp: Date.now(),
          status: 'diagnostic',
          health: this.connectionHealth
        })
      });
      console.log(`✅ Heartbeat endpoint: ${heartbeatResponse.status}`);
    } catch (e) {
      console.error(`❌ Heartbeat endpoint failed: ${e.message}`);
    }
    
    // Log connection health
    console.log('Connection health:', this.connectionHealth);
    console.log('=== End Diagnostic ===');
  }

  async executeCommand(command, tab) {
    // Validate command before execution
    const validationResult = this.validateCommand(command);
    if (!validationResult.valid) {
      throw new Error(`Command validation failed: ${validationResult.error}`);
    }

    // For commands that need DOM access, execute in content script
    if (this.isDOMCommand(command.action)) {
      return await this.executeInContentScript(command, tab);
    }
    
    // For other commands, handle directly
    return await this.handleSpecialCommand(command, tab);
  }

  validateCommand(command) {
    if (!command || typeof command !== 'object') {
      return { valid: false, error: 'Command must be an object' };
    }

    if (!command.action || typeof command.action !== 'string') {
      return { valid: false, error: 'Command must have a valid action string' };
    }

    // Define valid actions
    const validDOMActions = [
      'click', 'type', 'get_text', 'get_attribute', 
      'wait_for_element', 'dispatch_event', 'execute_script', 'test'
    ];
    
    const validSpecialActions = [
      'navigate', 'reload', 'close_tab', 'new_tab'
    ];
    
    const allValidActions = [...validDOMActions, ...validSpecialActions];
    
    if (!allValidActions.includes(command.action)) {
      return { 
        valid: false, 
        error: `Unknown action "${command.action}". Valid actions: ${allValidActions.join(', ')}` 
      };
    }

    // Action-specific validation
    switch (command.action) {
      case 'click':
      case 'get_text':
      case 'get_attribute':
      case 'wait_for_element':
      case 'dispatch_event':
        if (!command.selector || typeof command.selector !== 'string') {
          return { valid: false, error: `Action "${command.action}" requires a valid selector string` };
        }
        break;
        
      case 'type':
        if (!command.selector || typeof command.selector !== 'string') {
          return { valid: false, error: 'Type action requires a valid selector string' };
        }
        if (command.value === undefined || command.value === null) {
          return { valid: false, error: 'Type action requires a value to type' };
        }
        break;
        
      case 'execute_script':
        if (!command.value || typeof command.value !== 'string') {
          return { valid: false, error: 'Execute script action requires a valid script string' };
        }
        break;
        
      case 'navigate':
        if (!command.value || typeof command.value !== 'string') {
          return { valid: false, error: 'Navigate action requires a valid URL string' };
        }
        // Basic URL validation
        try {
          new URL(command.value);
        } catch (e) {
          return { valid: false, error: `Navigate action requires a valid URL. "${command.value}" is not valid` };
        }
        break;
    }

    return { valid: true };
  }

  isDOMCommand(action) {
    const domCommands = [
      'click', 'type', 'get_text', 'get_attribute', 
      'wait_for_element', 'dispatch_event', 'execute_script', 'test'
    ];
    return domCommands.includes(action);
  }

  async executeInContentScript(command, tab) {
    if (!tab?.id) {
      throw new Error('No active tab for DOM command');
    }

    try {
      // Ensure content script is available before execution
      await this.ensureContentScriptInjected(tab.id);
      
      // Check content script availability with ping
      const isAvailable = await this.checkContentScriptAvailability(tab.id);
      
      if (!isAvailable) {
        console.log('Content script not responding, attempting re-injection...');
        await this.forceInjectContentScript(tab.id);
      }

      // Execute command with retry logic
      return await this.executeWithRetry(tab.id, command, 2);
      
    } catch (error) {
      console.error(`Content script execution failed for tab ${tab.id}:`, error);
      
      // Try fallback execution through scripting API
      return await this.executeViaScriptingAPI(tab.id, command);
    }
  }

  async handleSpecialCommand(command, tab) {
    const { action, value } = command;

    switch (action) {
      case 'navigate':
        if (tab?.id) {
          await chrome.tabs.update(tab.id, { url: value });
          return { navigated: true, url: value };
        }
        break;

      case 'reload':
        if (tab?.id) {
          await chrome.tabs.reload(tab.id);
          return { reloaded: true };
        }
        break;

      case 'close_tab':
        if (tab?.id) {
          await chrome.tabs.remove(tab.id);
          return { closed: true };
        }
        break;

      case 'new_tab':
        const newTab = await chrome.tabs.create({ url: value || 'about:blank' });
        return { created: true, tabId: newTab.id };

      default:
        throw new Error(`Unknown command action: ${action}`);
    }
  }

  async sendEvent(eventData) {
    try {
      const response = await fetch(`${BRIDGE_URL}/api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to send event:', error);
    }
  }

  async startPolling() {
    if (this.isPolling) return;
    
    this.isPolling = true;
    this.pollForCommands();
  }

  async pollForCommands() {
    while (this.isPolling) {
      try {
        const response = await fetch(`${BRIDGE_URL}/api/commands`);
        const data = await response.json();
        
        // Update connection health
        this.updateConnectionHealth(true);
        
        if (data.commands && data.commands.length > 0) {
          for (const cmd of data.commands) {
            await this.processCommand(cmd);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
        this.updateConnectionHealth(false);
        
        // If too many failures, attempt reconnect
        if (this.connectionHealth.failureCount >= 5) {
          console.log('Too many failures, attempting reconnect...');
          await this.attemptReconnect();
        }
      }

      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }
  }

  updateConnectionHealth(success) {
    if (success) {
      this.connectionHealth.lastSuccess = Date.now();
      this.connectionHealth.failureCount = 0;
      this.connectionHealth.isHealthy = true;
    } else {
      this.connectionHealth.failureCount++;
      this.connectionHealth.isHealthy = false;
    }
  }

  async attemptReconnect() {
    console.log('Attempting to reconnect...');
    try {
      const response = await fetch(`${BRIDGE_URL}/health`);
      if (response.ok) {
        console.log('Reconnection successful');
        this.connectionHealth.failureCount = 0;
        this.connectionHealth.isHealthy = true;
      }
    } catch (error) {
      console.error('Reconnection failed:', error);
    }
  }

  startKeepAlive() {
    // Keep service worker alive by periodic chrome API calls
    setInterval(() => {
      chrome.runtime.getPlatformInfo(() => {
        // No-op operation to keep worker alive
        console.log('Keep-alive ping');
      });
    }, KEEP_ALIVE_INTERVAL);
  }

  startHeartbeat() {
    // Send heartbeat to server to maintain connection
    setInterval(async () => {
      try {
        const response = await fetch(`${BRIDGE_URL}/api/heartbeat`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            timestamp: Date.now(),
            status: 'alive',
            health: this.connectionHealth
          })
        });
        
        if (response.ok) {
          console.debug('Heartbeat sent successfully');
          this.updateConnectionHealth(true);
        } else {
          console.warn(`Heartbeat failed: HTTP ${response.status}`);
          this.updateConnectionHealth(false);
        }
        
      } catch (error) {
        console.error('Heartbeat failed:', error.message || error);
        this.updateConnectionHealth(false);
        
        // Don't let heartbeat failures break the extension
        // Core functionality should continue working
        console.debug('Extension continues without heartbeat');
      }
    }, HEARTBEAT_INTERVAL);
  }

  async processCommand(cmdPackage) {
    const { id, command } = cmdPackage;
    
    try {
      // Get active tab with better error handling
      let tab;
      
      // Try current window first
      let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tabs && tabs.length > 0) {
        tab = tabs[0];
      } else {
        // Try any active tab
        tabs = await chrome.tabs.query({ active: true });
        if (tabs && tabs.length > 0) {
          tab = tabs[0];
        } else {
          // Last resort: get any tab that's not a chrome:// page
          tabs = await chrome.tabs.query({});
          const validTabs = tabs.filter(t => 
            t.url && 
            !t.url.startsWith('chrome://') && 
            !t.url.startsWith('chrome-extension://')
          );
          
          if (validTabs.length > 0) {
            tab = validTabs[0];
          } else {
            throw new Error('No suitable tab found. Please open a regular webpage in Chrome.');
          }
        }
      }
      
      // Debug logging
      console.log('Selected tab:', {
        id: tab?.id,
        url: tab?.url,
        title: tab?.title,
        active: tab?.active
      });
      
      // Validate tab
      if (!tab || !tab.id) {
        throw new Error(`Invalid tab - no tab ID found. Tab object: ${JSON.stringify(tab)}`);
      }
      
      if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://'))) {
        throw new Error(`Cannot execute commands on ${tab.url}. Please navigate to a regular webpage.`);
      }
      
      // Execute command
      const result = await this.executeCommand(command, tab);
      
      // Report result back
      await this.reportResult(id, true, result);
    } catch (error) {
      console.error(`Command ${id} failed:`, error);
      await this.reportResult(id, false, null, error.message);
    }
  }

  async reportResult(commandId, success, data, error) {
    try {
      await fetch(`${BRIDGE_URL}/api/results/${commandId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ success, data, error })
      });
    } catch (err) {
      console.error('Failed to report result:', err);
    }
  }

  // ===== CONTENT SCRIPT MANAGEMENT METHODS =====

  async ensureContentScriptInjected(tabId) {
    if (this.injectionInProgress.has(tabId)) {
      // Wait for ongoing injection
      while (this.injectionInProgress.has(tabId)) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return;
    }

    const registry = this.contentScriptRegistry.get(tabId);
    
    // If recently checked and confirmed injected, skip
    if (registry?.injected && (Date.now() - registry.lastCheck) < 5000) {
      console.log(`Content script already active for tab ${tabId}, skipping injection`);
      return;
    }

    // First check if content script is actually available
    const isAvailable = await this.checkContentScriptAvailability(tabId);
    
    if (isAvailable) {
      console.log(`Content script already available for tab ${tabId}, no injection needed`);
      return;
    }

    // Only inject if really needed
    console.log(`Content script not available for tab ${tabId}, proceeding with injection`);
    await this.forceInjectContentScript(tabId);
  }

  async forceInjectContentScript(tabId) {
    try {
      this.injectionInProgress.add(tabId);
      console.log(`Injecting content script for tab ${tabId}`);

      // Get tab info for validation
      const tab = await chrome.tabs.get(tabId);
      
      if (!tab || !tab.url) {
        throw new Error('Invalid tab or URL');
      }

      // Skip chrome:// and extension pages
      if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        throw new Error(`Cannot inject into ${tab.url}`);
      }

      // Inject content script using scripting API
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content.js']
      });

      // Update registry
      this.contentScriptRegistry.set(tabId, {
        injected: true,
        lastCheck: Date.now(),
        url: tab.url
      });

      console.log(`✅ Content script injected successfully for tab ${tabId}`);
      
    } catch (error) {
      console.error(`❌ Content script injection failed for tab ${tabId}:`, error);
      
      // Update registry with failure
      this.contentScriptRegistry.set(tabId, {
        injected: false,
        lastCheck: Date.now(),
        error: error.message
      });
      
      throw error;
    } finally {
      this.injectionInProgress.delete(tabId);
    }
  }

  async checkContentScriptAvailability(tabId) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, {
        type: 'PING'
      }, { frameId: 0 });
      
      const isAvailable = response?.type === 'PONG';
      
      // Update registry
      this.contentScriptRegistry.set(tabId, {
        injected: isAvailable,
        lastCheck: Date.now()
      });
      
      return isAvailable;
      
    } catch (error) {
      console.log(`Content script not available for tab ${tabId}:`, error.message);
      return false;
    }
  }

  async executeWithRetry(tabId, command, maxRetries = 2) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await chrome.tabs.sendMessage(tabId, {
          type: 'EXECUTE_DOM_COMMAND',
          command: command
        });
        
        return response;
        
      } catch (error) {
        lastError = error;
        console.log(`Attempt ${attempt}/${maxRetries} failed:`, error.message);
        
        if (error.message.includes('Receiving end does not exist') && attempt < maxRetries) {
          // Re-inject content script and try again
          await this.forceInjectContentScript(tabId);
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
    }
    
    throw lastError;
  }

  async executeViaScriptingAPI(tabId, command) {
    console.log(`Attempting fallback execution via scripting API for tab ${tabId}`);
    
    try {
      const { action, selector, value, options } = command;
      
      // Create execution script based on command type
      let scriptCode = '';
      
      switch (action) {
        case 'click':
          scriptCode = `
            const element = document.querySelector('${selector}');
            if (element) {
              element.click();
              return { success: true, message: 'Clicked successfully' };
            } else {
              return { success: false, error: 'Element not found' };
            }
          `;
          break;
          
        case 'type':
          scriptCode = `
            const element = document.querySelector('${selector}');
            if (element) {
              ${options?.clear ? 'element.value = "";' : ''}
              element.value = '${value}';
              element.dispatchEvent(new Event('input', { bubbles: true }));
              return { success: true, message: 'Typed successfully' };
            } else {
              return { success: false, error: 'Element not found' };
            }
          `;
          break;
          
        case 'get_text':
          scriptCode = `
            const element = document.querySelector('${selector}');
            if (element) {
              return { success: true, result: element.textContent };
            } else {
              return { success: false, error: 'Element not found' };
            }
          `;
          break;
          
        case 'execute_script':
          // For safe script execution
          if (value === 'window.location.href') {
            scriptCode = 'return { success: true, result: window.location.href };';
          } else if (value === 'document.title') {
            scriptCode = 'return { success: true, result: document.title };';
          } else if (value === 'document.readyState') {
            scriptCode = 'return { success: true, result: document.readyState };';
          } else {
            return { success: false, error: 'Unsupported script execution' };
          }
          break;
          
        default:
          return { success: false, error: `Unsupported action: ${action}` };
      }
      
      // Execute the script using function injection
      const results = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: () => {
          // This will be replaced with actual script code
          return eval(arguments[0]);
        },
        args: [scriptCode]
      });
      
      if (results && results[0] && results[0].result) {
        return results[0].result;
      }
      
      return { success: false, error: 'No result from script execution' };
      
    } catch (error) {
      console.error('Scripting API fallback failed:', error);
      throw new Error(`Both content script and scripting API failed: ${error.message}`);
    }
  }
}

// Initialize bridge
const bridge = new ChromePythonBridge();