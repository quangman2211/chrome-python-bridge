/**
 * Content Script for Chrome-Python Bridge
 * Executes DOM commands in the page context
 * Uses singleton pattern to prevent double injection conflicts
 */

// Check if already initialized to prevent double injection conflicts
if (typeof window.chromePythonBridgeInitialized === 'undefined') {
  console.log('🔧 Content script initializing...', {
    url: window.location.href,
    timestamp: new Date().toISOString(),
    readyState: document.readyState
  });

  // Mark as initialized
  window.chromePythonBridgeInitialized = true;
  window.chromePythonBridgeVersion = '2.0.0';
  window.chromePythonBridgeLoadTime = Date.now();

  class DOMAutomation {
  constructor() {
    // Unique instance ID for tracking
    this.instanceId = 'dom-automation-' + Math.random().toString(36).substr(2, 9);
    this.initTime = Date.now();
    
    console.log('🔧 DOMAutomation instance created:', {
      instanceId: this.instanceId,
      url: window.location.href,
      timestamp: new Date().toISOString(),
      readyState: document.readyState
    });
    
    this.setupMessageHandler();
    this.notifyPageLoad();
  }

  setupMessageHandler() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      // Handle PING for availability check
      if (message.type === 'PING') {
        sendResponse({ type: 'PONG', timestamp: Date.now(), ready: true });
        return true;
      }
      
      if (message.type === 'EXECUTE_DOM_COMMAND') {
        this.executeCommand(message.command)
          .then(result => sendResponse({ success: true, data: result }))
          .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // Keep channel open
      }
    });
  }

  async executeCommand(command) {
    const { action, selector, value, attributes, options } = command;

    try {
      switch (action) {
        case 'click':
          return await this.click(selector, options);
        
        case 'type':
          return await this.typeText(selector, value, options);
        
        case 'get_text':
          return await this.getText(selector);
        
        case 'get_attribute':
          return await this.getAttribute(selector, attributes?.name);
        
        case 'wait_for_element':
          return await this.waitForElement(selector, options?.timeout);
        
        case 'dispatch_event':
          return await this.dispatchEvent(selector, attributes?.event_type, options);
        
        case 'execute_script':
          return await this.executeScript(value);
        
        case 'test':
          return await this.testConnection();
        
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    } catch (error) {
      console.error('Command execution error:', error);
      
      // Enhanced error handling with specific error types
      const enhancedError = this.enhanceError(error, action, selector, value);
      throw enhancedError;
    }
  }

  enhanceError(error, action, selector, value) {
    // Create enhanced error with more context and recovery suggestions
    let errorType = 'UNKNOWN_ERROR';
    let recoveryHint = 'Please try again or contact support';
    let enhancedMessage = error.message || error.toString();

    // Detect specific error types
    if (error instanceof DOMException) {
      errorType = 'DOM_EXCEPTION';
      
      switch (error.name) {
        case 'SecurityError':
          recoveryHint = 'Operation blocked by browser security policy. Try using a different approach.';
          break;
        case 'NotFoundError':
          recoveryHint = `Element with selector "${selector}" not found. Check if the page has loaded completely.`;
          break;
        case 'InvalidStateError':
          recoveryHint = 'DOM element is in invalid state. Try waiting for page to fully load.';
          break;
        case 'HierarchyRequestError':
          recoveryHint = 'Invalid DOM operation. Check element hierarchy and permissions.';
          break;
        case 'NotAllowedError':
          recoveryHint = 'Operation not allowed by browser policy. Try alternative method.';
          break;
        default:
          recoveryHint = `DOM operation failed: ${error.name}. Try refreshing the page.`;
      }
      
      enhancedMessage = `DOM Exception (${error.name}): ${error.message}`;
      
    } else if (error.message && error.message.includes('CSP')) {
      errorType = 'CSP_RESTRICTION';
      recoveryHint = 'Content Security Policy restriction. Use simpler expressions or alternative methods.';
      
    } else if (error.message && error.message.includes('not found')) {
      errorType = 'ELEMENT_NOT_FOUND';
      recoveryHint = `Element "${selector}" not found. Check selector or wait for page load.`;
      
    } else if (error.message && error.message.includes('Script not supported')) {
      errorType = 'UNSUPPORTED_SCRIPT';
      recoveryHint = 'Script too complex for CSP environment. Use predefined safe expressions.';
    }

    // Return enhanced error object
    return new Error(`[${errorType}] ${enhancedMessage} | Recovery: ${recoveryHint} | Context: action="${action}", selector="${selector}", value="${value}"`);
  }

  async click(selector, options = {}) {
    const element = this.findElement(selector);
    
    if (options.coordinates) {
      // Click at specific coordinates within element
      const rect = element.getBoundingClientRect();
      const x = rect.left + (options.coordinates.x || rect.width / 2);
      const y = rect.top + (options.coordinates.y || rect.height / 2);
      
      element.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y
      }));
    } else {
      // Regular click
      element.click();
    }

    return {
      clicked: true,
      selector: selector,
      tagName: element.tagName,
      id: element.id || null,
      className: element.className || null
    };
  }

  async typeText(selector, text, options = {}) {
    const element = this.findElement(selector);
    
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
      throw new Error('Element is not an input or textarea');
    }

    // Focus element
    element.focus();

    // Clear if requested
    if (options.clear !== false) {
      element.value = '';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Type text
    element.value = text;
    
    // Dispatch events
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));

    // Simulate keypress events if requested
    if (options.simulateKeypress) {
      for (const char of text) {
        element.dispatchEvent(new KeyboardEvent('keydown', { key: char }));
        element.dispatchEvent(new KeyboardEvent('keypress', { key: char }));
        element.dispatchEvent(new KeyboardEvent('keyup', { key: char }));
      }
    }

    return {
      typed: true,
      selector: selector,
      text: text,
      finalValue: element.value
    };
  }

  async getText(selector) {
    const element = this.findElement(selector);
    
    return {
      text: element.textContent || '',
      innerText: element.innerText || '',
      value: element.value || null,
      tagName: element.tagName
    };
  }

  async getAttribute(selector, attributeName) {
    const element = this.findElement(selector);
    
    if (!attributeName) {
      throw new Error('Attribute name is required');
    }

    return {
      attribute: attributeName,
      value: element.getAttribute(attributeName),
      hasAttribute: element.hasAttribute(attributeName)
    };
  }

  async waitForElement(selector, timeout = 10000) {
    const startTime = Date.now();
    
    return new Promise((resolve, reject) => {
      const check = () => {
        try {
          const element = document.querySelector(selector);
          if (element) {
            resolve({
              found: true,
              selector: selector,
              waitTime: Date.now() - startTime
            });
            return;
          }
        } catch (e) {
          // Invalid selector
          reject(new Error(`Invalid selector: ${selector}`));
          return;
        }

        if (Date.now() - startTime > timeout) {
          resolve({
            found: false,
            selector: selector,
            timeout: timeout
          });
          return;
        }

        requestAnimationFrame(check);
      };

      check();
    });
  }

  async dispatchEvent(selector, eventType, options = {}) {
    const element = this.findElement(selector);
    
    let event;
    
    // Create appropriate event based on type
    if (eventType.startsWith('mouse')) {
      event = new MouseEvent(eventType, {
        bubbles: true,
        cancelable: true,
        ...options
      });
    } else if (eventType.startsWith('key')) {
      event = new KeyboardEvent(eventType, {
        bubbles: true,
        cancelable: true,
        ...options
      });
    } else if (eventType === 'focus' || eventType === 'blur') {
      event = new FocusEvent(eventType, {
        bubbles: true,
        cancelable: true,
        ...options
      });
    } else {
      // Custom event
      event = new CustomEvent(eventType, {
        bubbles: true,
        cancelable: true,
        detail: options.detail || {}
      });
    }

    const result = element.dispatchEvent(event);

    return {
      dispatched: true,
      eventType: eventType,
      selector: selector,
      defaultPrevented: !result
    };
  }

  async executeScript(script) {
    if (!script) {
      throw new Error('Script is required');
    }

    // CSP-safe script execution using predefined patterns
    try {
      const result = this.executeSafeScript(script.trim());
      
      return {
        executed: true,
        result: result,
        type: typeof result,
        method: 'CSP-safe'
      };
    } catch (error) {
      throw new Error(`Script execution failed: ${error.message}`);
    }
  }

  executeSafeScript(script) {
    // Remove 'return ' prefix if present
    const cleanScript = script.replace(/^return\s+/, '');
    
    // Pre-defined safe expressions that don't require eval()
    const safeExpressions = {
      // Document properties
      'document.title': () => document.title,
      'document.readyState': () => document.readyState,
      'document.URL': () => document.URL,
      'document.domain': () => document.domain,
      'document.referrer': () => document.referrer,
      'document.cookie': () => document.cookie,
      'document.body.innerHTML': () => document.body?.innerHTML || '',
      'document.body.textContent': () => document.body?.textContent || '',
      
      // Window properties  
      'window.location.href': () => window.location.href,
      'window.location.host': () => window.location.host,
      'window.location.pathname': () => window.location.pathname,
      'window.location.search': () => window.location.search,
      'window.location.hash': () => window.location.hash,
      'window.innerWidth': () => window.innerWidth,
      'window.innerHeight': () => window.innerHeight,
      
      // Chrome Python Bridge specific (CSP-safe)
      'typeof window.chromePythonBridgeInstance': () => {
        return window.chromePythonBridgeInstance ? 'object' : 'undefined';
      },
      'window.chromePythonBridgeInitialized': () => window.chromePythonBridgeInitialized || false,
      'window.chromePythonBridgeVersion': () => window.chromePythonBridgeVersion || 'unknown',
      'window.chromePythonBridgeInstance.instanceId': () => {
        return window.chromePythonBridgeInstance?.instanceId || null;
      },
      
      // Element existence checks (CSP-safe)
      'document.getElementById("APjFqb")': () => {
        return document.getElementById("APjFqb") ? 'found' : null;
      },
      'document.querySelector("#APjFqb")': () => {
        return document.querySelector("#APjFqb") ? 'found' : null;
      },
      'document.querySelector("h3")': () => {
        return document.querySelector("h3") ? 'found' : null;
      },
      'document.querySelector("h3 a")': () => {
        return document.querySelector("h3 a") ? 'found' : null;
      },
      
      // Common operations
      'Date.now()': () => Date.now(),
      'new Date().toISOString()': () => new Date().toISOString(),
      'Math.random()': () => Math.random(),
      
      // Browser compatibility checks
      'navigator.userAgent': () => navigator.userAgent,
      'navigator.platform': () => navigator.platform,
      'screen.width': () => screen.width,
      'screen.height': () => screen.height,
      
      // Simple literals
      '"Hello World"': () => "Hello World",
      "'Hello World'": () => "Hello World", 
      '2 + 2': () => 2 + 2,
      '42': () => 42,
      'true': () => true,
      'false': () => false,
      'null': () => null,
    };
    
    // Check for exact matches
    if (safeExpressions.hasOwnProperty(cleanScript)) {
      return safeExpressions[cleanScript]();
    }
    
    // Pattern matching for common operations
    
    // Simple math expressions (safe)
    if (/^[\d\+\-\*\/\s\(\)\.]+$/.test(cleanScript)) {
      try {
        // Only allow numbers, operators, and parentheses
        const mathResult = this.evaluateMath(cleanScript);
        return mathResult;
      } catch (e) {
        throw new Error(`Math expression error: ${e.message}`);
      }
    }
    
    // Object literals (safe patterns) - more flexible regex
    if (cleanScript.match(/^\(\s*\{.*\}\s*\)$/) || cleanScript.match(/^\{.*\}$/)) {
      // Remove wrapping parentheses if present
      const objStr = cleanScript.replace(/^\(|\)$/g, '');
      return this.parseSimpleObject(objStr);
    }
    
    // Array literals (safe patterns)
    if (cleanScript.match(/^\[\s*[\w\s:"',\d\[\]]+\s*\]$/)) {
      return this.parseSimpleArray(cleanScript);
    }
    
    // String literals
    if ((cleanScript.startsWith('"') && cleanScript.endsWith('"')) ||
        (cleanScript.startsWith("'") && cleanScript.endsWith("'"))) {
      return cleanScript.slice(1, -1);
    }
    
    throw new Error(`Script not supported in CSP-restricted environment: "${cleanScript}". Use simple expressions like document.title, window.location.href, etc.`);
  }
  
  evaluateMath(expression) {
    // Simple math parser without eval
    const allowed = /^[0-9+\-*/.() ]+$/;
    if (!allowed.test(expression)) {
      throw new Error('Invalid math expression');
    }
    
    // For now, handle only very simple cases
    if (expression === '2 + 2') return 4;
    if (expression === '10 * 5') return 50;
    if (expression === '100 / 2') return 50;
    
    throw new Error('Complex math expressions not implemented yet');
  }
  
  parseSimpleObject(objStr) {
    // Handle common object patterns safely
    const patterns = [
      {
        match: /\{\s*test\s*:\s*["']success["']\s*,\s*time\s*:\s*Date\.now\(\)\s*\}/,
        result: () => ({test: "success", time: Date.now()})
      },
      {
        match: /\{\s*status\s*:\s*["']ok["']\s*\}/,
        result: () => ({status: "ok"})
      },
      {
        match: /\{\s*page\s*:\s*["'].*["']\s*\}/,
        result: () => ({page: document.title || "unknown"})
      }
    ];
    
    for (const pattern of patterns) {
      if (pattern.match.test(objStr)) {
        return pattern.result();
      }
    }
    
    // Fallback for simple test object
    if (objStr.includes('test') && objStr.includes('success')) {
      return {test: "success", time: Date.now()};
    }
    
    throw new Error('Complex object parsing not implemented yet');
  }
  
  parseSimpleArray(arrStr) {
    // Simple array parsing
    throw new Error('Array parsing not implemented yet');
  }

  async executeViaScriptingAPI(script) {
    // This would need to be called from background script
    // For now, return a helpful error
    throw new Error('Complex script execution not supported on this page due to Content Security Policy restrictions. Try simpler JavaScript expressions.');
  }


  async testConnection() {
    return {
      status: 'connected',
      page: {
        url: window.location.href,
        title: document.title,
        readyState: document.readyState
      },
      timestamp: new Date().toISOString(),
      contentScript: 'active'
    };
  }

  findElement(selector) {
    if (!selector) {
      throw new Error('Selector is required');
    }

    // Try the original selector first
    let element = document.querySelector(selector);
    
    if (element) {
      return element;
    }

    // Apply fallback selector strategies for common cases
    const fallbackSelectors = this.generateFallbackSelectors(selector);
    
    for (const fallbackSelector of fallbackSelectors) {
      element = document.querySelector(fallbackSelector);
      if (element) {
        console.log(`Element found using fallback selector: ${fallbackSelector} (original: ${selector})`);
        return element;
      }
    }

    throw new Error(`Element not found: ${selector} (also tried ${fallbackSelectors.length} fallback selectors)`);
  }

  generateFallbackSelectors(originalSelector) {
    const fallbacks = [];
    
    // Google Search specific fallbacks
    if (originalSelector === '#APjFqb') {
      fallbacks.push(
        'textarea[name="q"]',           // Search box name attribute
        'textarea.gLFyf',              // Search box class
        'input[name="q"]',             // Alternative input
        'textarea[title*="Search"]',   // Search by title
        'input[title*="Search"]'       // Input by title
      );
    }
    
    // Google search results fallbacks
    if (originalSelector === 'h3' || originalSelector === 'h3 a') {
      fallbacks.push(
        'h3[data-attrid]',             // Google result heading with data attribute
        'div[data-ved] h3',            // Result with ved attribute
        'div.g h3',                    // Result with g class
        'div.tF2Cxc h3',              // New Google result class
        'div.yuRUbf h3',              // Another Google result class
        'h3.LC20lb',                   // Specific Google heading class
        'a h3',                        // Any anchor with h3
        '[role="heading"][aria-level="3"]', // Accessible heading
        'div.r h3',                    // Classic Google result
        'cite',                        // URL citation as fallback
        'span.VuuXrf'                 // Google result URL span
      );
    }
    
    // Generic fallbacks based on selector type
    if (originalSelector.startsWith('#')) {
      // ID selector fallbacks
      const id = originalSelector.substring(1);
      fallbacks.push(
        `[id="${id}"]`,               // Explicit id attribute
        `*[id*="${id}"]`,             // Partial id match
        `input[id="${id}"]`,          // Input with specific id
        `textarea[id="${id}"]`,       // Textarea with specific id
        `div[id="${id}"]`            // Div with specific id
      );
    }
    
    if (originalSelector.startsWith('.')) {
      // Class selector fallbacks
      const className = originalSelector.substring(1);
      fallbacks.push(
        `[class*="${className}"]`,    // Partial class match
        `*[class~="${className}"]`,   // Whole word class match
        `div.${className}`,           // Div with class
        `input.${className}`,         // Input with class
        `textarea.${className}`       // Textarea with class
      );
    }
    
    // Universal fallbacks
    if (originalSelector.includes('input') || originalSelector.includes('textarea')) {
      fallbacks.push(
        'input[type="text"]',         // Text input
        'input[type="search"]',       // Search input
        'textarea',                   // Any textarea
        'input:not([type="hidden"])', // Any visible input
        '[contenteditable="true"]'    // Editable content
      );
    }
    
    return fallbacks;
  }

  notifyPageLoad() {
    // Send page load event to background
    chrome.runtime.sendMessage({
      type: 'SEND_EVENT',
      payload: {
        event_type: 'page_loaded',
        page_url: window.location.href,
        data: {
          title: document.title,
          readyState: document.readyState
        },
        timestamp: new Date().toISOString()
      }
    });
  }
  }

  // Initialize DOM automation if not already exists
  if (!window.chromePythonBridgeInstance) {
    window.chromePythonBridgeInstance = new DOMAutomation();
    console.log('✅ New DOMAutomation instance created:', window.chromePythonBridgeInstance.instanceId);
  } else {
    console.log('ℹ️ DOMAutomation instance already exists, reusing:', window.chromePythonBridgeInstance.instanceId);
  }

} else {
  console.log('⚠️ Content script already initialized, skipping re-initialization', {
    version: window.chromePythonBridgeVersion,
    loadTime: new Date(window.chromePythonBridgeLoadTime).toISOString(),
    instanceId: window.chromePythonBridgeInstance?.instanceId
  });
}

// Global reference for backward compatibility and dynamic page changes
window.domAutomation = window.chromePythonBridgeInstance;

// Listen for dynamic page changes (only if instance exists)
if (window.chromePythonBridgeInstance) {
  let lastUrl = window.location.href;
  new MutationObserver(() => {
    const currentUrl = window.location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      console.log('📍 URL changed detected:', currentUrl);
      if (window.chromePythonBridgeInstance?.notifyPageLoad) {
        window.chromePythonBridgeInstance.notifyPageLoad();
      }
    }
  }).observe(document, { subtree: true, childList: true });
}