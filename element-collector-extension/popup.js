/**
 * Element Collector Extension Popup Script
 */

class ElementCollectorPopup {
  constructor() {
    this.currentTab = null;
    this.analysisData = null;
    
    this.init();
  }

  async init() {
    try {
      // Get current tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tabs[0];
      
      // Update UI with current page info
      this.updatePageInfo();
      
      // Check collector status
      await this.checkCollectorStatus();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Check for existing analysis data
      await this.loadExistingData();
      
    } catch (error) {
      console.error('Popup initialization failed:', error);
      this.showError('Failed to initialize popup');
    }
  }

  updatePageInfo() {
    if (!this.currentTab) return;
    
    const url = new URL(this.currentTab.url);
    document.getElementById('currentUrl').textContent = url.hostname;
    document.getElementById('currentTitle').textContent = this.currentTab.title || 'Untitled';
  }

  async checkCollectorStatus() {
    try {
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'PING_COLLECTOR'
      });
      
      if (response?.type === 'PONG_COLLECTOR') {
        document.getElementById('collectorStatus').textContent = 'Ready ✅';
      } else {
        document.getElementById('collectorStatus').textContent = 'Not Ready ❌';
      }
    } catch (error) {
      document.getElementById('collectorStatus').textContent = 'Not Loaded ⚠️';
      // Try to inject content script silently
      try {
        await chrome.scripting.executeScript({
          target: { tabId: this.currentTab.id },
          files: ['content.js']
        });
        // Re-check status after injection
        setTimeout(() => this.checkCollectorStatus(), 1000);
      } catch (injectError) {
        console.log('Cannot inject into this page:', injectError);
      }
    }
  }

  setupEventListeners() {
    // Analysis buttons
    document.getElementById('analyzeBtn').addEventListener('click', () => {
      this.performAnalysis('ANALYZE_ELEMENTS');
    });

    // Export buttons
    document.getElementById('exportJson').addEventListener('click', () => {
      this.exportData('json');
    });

    document.getElementById('exportCsv').addEventListener('click', () => {
      this.exportData('csv');
    });

    document.getElementById('exportHtml').addEventListener('click', () => {
      this.exportData('html');
    });

    // Testing actions
    document.getElementById('testQueryBtn').addEventListener('click', () => {
      this.testSelector();
    });

    document.getElementById('testClickBtn').addEventListener('click', () => {
      this.testClick();
    });

    document.getElementById('clearHighlightsBtn').addEventListener('click', () => {
      this.clearHighlights();
    });

    // Enable/disable buttons and auto-preview based on element selection
    document.getElementById('elementList').addEventListener('change', () => {
      const selectElement = document.getElementById('elementList');
      const previewBtn = document.getElementById('previewBtn');
      const testClickBtn = document.getElementById('testClickBtn');
      const copyBtn = document.getElementById('copySelectedBtn');
      
      const hasValue = !!selectElement.value;
      previewBtn.disabled = !hasValue;
      testClickBtn.disabled = !hasValue;
      copyBtn.disabled = !hasValue;
      
      // Auto-preview selected element
      if (hasValue) {
        this.previewSelectedElement(selectElement.value);
      } else {
        this.clearPreview();
      }
    });

    // Preview button
    document.getElementById('previewBtn').addEventListener('click', () => {
      const elementList = document.getElementById('elementList');
      if (elementList.value) {
        this.previewSelectedElement(elementList.value);
      }
    });

    // Copy selected element
    document.getElementById('copySelectedBtn').addEventListener('click', () => {
      this.copySelectedElement();
    });

    // Results actions
    document.getElementById('viewDetailsBtn').addEventListener('click', () => {
      this.viewDetailsInNewTab();
    });

    document.getElementById('clearResultsBtn').addEventListener('click', () => {
      this.clearResults();
    });
  }

  async loadExistingData() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_STORED_ANALYSIS',
        options: { tabId: this.currentTab.id }
      });

      if (response.success && response.data) {
        this.analysisData = response.data;
        this.showResults(response.data);
      }
    } catch (error) {
      console.log('No existing data found');
    }
  }

  async performAnalysis(analysisType) {
    if (!this.currentTab) return;

    this.showLoading(this.getLoadingText(analysisType));
    this.disableButtons();

    try {
      // First ensure content script is injected
      await this.ensureContentScriptInjected();
      
      // Get analysis options from UI
      const options = this.getAnalysisOptions();
      
      // Send message to content script
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: analysisType,
        options: options
      });

      if (response.success) {
        this.analysisData = response.data;
        this.showResults(response.data);
        this.showExportSection();
        
        // Populate element list for testing
        this.populateElementList(response.data);
        
        // Store data in background
        chrome.runtime.sendMessage({
          type: 'STORE_ANALYSIS',
          options: { tabId: this.currentTab.id, data: response.data }
        });
      } else {
        throw new Error(response.error || 'Analysis failed');
      }
    } catch (error) {
      console.error('Analysis failed:', error);
      this.showError(`Analysis failed: ${error.message}`);
    } finally {
      this.hideLoading();
      this.enableButtons();
    }
  }

  async ensureContentScriptInjected() {
    try {
      // Try to ping content script
      await chrome.tabs.sendMessage(this.currentTab.id, { type: 'PING_COLLECTOR' });
    } catch (error) {
      // Content script not ready, inject it
      console.log('Injecting content script...');
      await chrome.scripting.executeScript({
        target: { tabId: this.currentTab.id },
        files: ['content.js']
      });
      // Wait a bit for initialization
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  getAnalysisOptions() {
    return {
      includeHidden: document.getElementById('includeHidden').checked,
      includePosition: document.getElementById('includePosition').checked,
      viewportOnly: document.getElementById('viewportOnly').checked,
      maxElements: parseInt(document.getElementById('maxElements').value) || 1000
    };
  }

  getLoadingText(analysisType) {
    const texts = {
      'ANALYZE_ELEMENTS': 'Analyzing all elements...',
      'GET_INTERACTIVE_ELEMENTS': 'Finding interactive elements...',
      'GENERATE_SELECTORS': 'Generating selectors...',
      'CLASSIFY_ELEMENTS': 'Classifying elements...'
    };
    return texts[analysisType] || 'Processing...';
  }

  showLoading(text) {
    document.getElementById('loadingText').textContent = text;
    document.getElementById('loading').classList.add('show');
    document.getElementById('results').classList.remove('show');
  }

  hideLoading() {
    document.getElementById('loading').classList.remove('show');
  }

  disableButtons() {
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(btn => btn.disabled = true);
  }

  enableButtons() {
    const buttons = document.querySelectorAll('.btn');
    buttons.forEach(btn => btn.disabled = false);
  }

  showResults(data) {
    const resultsDiv = document.getElementById('results');
    const statsDiv = document.getElementById('resultStats');
    
    // Clear existing stats
    statsDiv.innerHTML = '';
    
    // Generate stats based on data type
    if (data.elements) {
      // Full analysis data
      this.createStatCard(statsDiv, data.elements.length, 'Total Elements');
      this.createStatCard(statsDiv, data.statistics?.visibleElements || 0, 'Visible');
      this.createStatCard(statsDiv, data.statistics?.interactiveElements || 0, 'Interactive');
      this.createStatCard(statsDiv, Object.keys(data.statistics?.tagCounts || {}).length, 'Tag Types');
    } else if (data.totalInteractive !== undefined) {
      // Interactive elements data
      this.createStatCard(statsDiv, data.totalInteractive, 'Interactive');
      this.createStatCard(statsDiv, data.elements?.length || 0, 'Found');
    } else if (data.classifications) {
      // Classification data
      const total = Object.values(data.summary || {}).reduce((sum, count) => sum + count, 0);
      this.createStatCard(statsDiv, total, 'Classified');
      this.createStatCard(statsDiv, Object.keys(data.classifications).length, 'Categories');
    } else if (data.selectors) {
      // Selector data
      this.createStatCard(statsDiv, data.totalSelectors, 'Selectors');
      this.createStatCard(statsDiv, data.selectors?.length || 0, 'Generated');
    }
    
    resultsDiv.classList.add('show');
  }

  createStatCard(container, number, label) {
    const card = document.createElement('div');
    card.className = 'stat-card';
    card.innerHTML = `
      <div class="stat-number">${number}</div>
      <div class="stat-label">${label}</div>
    `;
    container.appendChild(card);
  }

  showExportSection() {
    document.getElementById('exportSection').style.display = 'block';
  }

  async exportData(format) {
    if (!this.analysisData) {
      this.showError('No data to export');
      return;
    }

    try {
      await chrome.runtime.sendMessage({
        type: 'EXPORT_ANALYSIS',
        options: { data: this.analysisData, format: format }
      });
    } catch (error) {
      console.error('Export failed:', error);
      this.showError(`Export failed: ${error.message}`);
    }
  }

  viewDetailsInNewTab() {
    if (!this.analysisData) return;

    // Create a detailed view in a new tab
    const htmlContent = this.generateDetailedHTML();
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    
    chrome.tabs.create({ url: url });
  }

  generateDetailedHTML() {
    if (!this.analysisData) return '';

    const data = this.analysisData;
    const timestamp = new Date().toLocaleString();
    
    return `
<!DOCTYPE html>
<html>
<head>
    <title>Element Analysis Details</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .section { margin-bottom: 30px; }
        .element-card { background: white; border: 1px solid #ddd; border-radius: 6px; padding: 15px; margin-bottom: 10px; }
        .element-header { font-weight: bold; color: #2980b9; margin-bottom: 8px; }
        .element-details { font-size: 14px; color: #666; }
        .tag { background: #007cba; color: white; padding: 2px 6px; border-radius: 3px; font-size: 12px; margin-right: 5px; }
        .interactive { background: #28a745; }
        .selector-code { background: #f8f9fa; padding: 4px 8px; border-radius: 4px; font-family: monospace; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; margin-top: 15px; }
        th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
        th { background-color: #f2f2f2; font-weight: bold; }
        .json-view { background: #f8f9fa; padding: 15px; border-radius: 6px; overflow-x: auto; }
        .json-view pre { margin: 0; font-size: 12px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔍 Element Analysis Details</h1>
        <p><strong>URL:</strong> ${data.metadata?.url || 'Unknown'}</p>
        <p><strong>Analysis Time:</strong> ${timestamp}</p>
        <p><strong>Total Elements:</strong> ${data.elements?.length || data.totalInteractive || 0}</p>
    </div>

    <div class="section">
        <h2>📊 Summary Statistics</h2>
        ${this.generateStatisticsHTML(data)}
    </div>

    <div class="section">
        <h2>📋 Element Details</h2>
        ${this.generateElementsHTML(data)}
    </div>

    <div class="section">
        <h2>🔧 Raw Data</h2>
        <div class="json-view">
            <pre>${JSON.stringify(data, null, 2)}</pre>
        </div>
    </div>
</body>
</html>`;
  }

  generateStatisticsHTML(data) {
    if (data.statistics) {
      return `
        <table>
          <tr><td>Total Elements</td><td>${data.statistics.totalElements}</td></tr>
          <tr><td>Visible Elements</td><td>${data.statistics.visibleElements}</td></tr>
          <tr><td>Interactive Elements</td><td>${data.statistics.interactiveElements}</td></tr>
          <tr><td>Unique Tags</td><td>${Object.keys(data.statistics.tagCounts).length}</td></tr>
        </table>
      `;
    } else if (data.summary) {
      return `
        <table>
          ${Object.entries(data.summary).map(([key, value]) => 
            `<tr><td>${key.charAt(0).toUpperCase() + key.slice(1)}</td><td>${value}</td></tr>`
          ).join('')}
        </table>
      `;
    }
    return '<p>No statistics available</p>';
  }

  generateElementsHTML(data) {
    const elements = data.elements || [];
    if (elements.length === 0) return '<p>No elements found</p>';

    return elements.slice(0, 50).map((el, index) => `
      <div class="element-card">
        <div class="element-header">
          <span class="tag">${el.tagName || 'unknown'}</span>
          ${el.isInteractive ? '<span class="tag interactive">Interactive</span>' : ''}
          ${el.id ? `ID: ${el.id}` : ''}
        </div>
        <div class="element-details">
          ${el.textContent ? `<p><strong>Text:</strong> ${el.textContent.substring(0, 100)}...</p>` : ''}
          ${el.className ? `<p><strong>Classes:</strong> ${el.className}</p>` : ''}
          ${el.selector?.generated ? `<p><strong>Selector:</strong> <span class="selector-code">${el.selector.generated}</span></p>` : ''}
        </div>
      </div>
    `).join('') + (elements.length > 50 ? `<p><em>... and ${elements.length - 50} more elements</em></p>` : '');
  }

  clearResults() {
    document.getElementById('results').classList.remove('show');
    document.getElementById('exportSection').style.display = 'none';
    this.analysisData = null;
    
    // Clear test elements dropdown
    const elementList = document.getElementById('elementList');
    elementList.innerHTML = '<option value="">Select element to test...</option>';
    elementList.disabled = true;
    document.getElementById('previewBtn').disabled = true;
    document.getElementById('testClickBtn').disabled = true;
    document.getElementById('copySelectedBtn').disabled = true;
    
    // Clear any preview highlights
    this.clearPreview();
    
    // Clear stored data
    chrome.runtime.sendMessage({
      type: 'CLEAR_STORED_DATA'
    });
  }

  // Testing Methods
  async testSelector() {
    const selectorInput = document.getElementById('testSelector');
    const queryResult = document.getElementById('queryResult');
    const selector = selectorInput.value.trim();

    if (!selector) {
      this.showTestResult('queryResult', 'Please enter a CSS selector', 'error');
      return;
    }

    try {
      // First ensure content script is injected
      await this.ensureContentScriptInjected();
      
      // Send test selector message
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'TEST_SELECTOR',
        selector: selector
      });

      if (response.success) {
        const result = response.data;
        if (result.success) {
          this.showTestResult('queryResult', result.message, 'success');
          
          // Populate element list with found elements
          this.populateElementListFromTest(result.elements, selector);
          
          // Show found elements buttons for alternative generation
          this.showFoundElementsButtons(result.elements);
          
          // Enable clear highlights button
          document.getElementById('clearHighlightsBtn').disabled = false;
        } else {
          this.showTestResult('queryResult', result.message, 'error');
          this.hideFoundElementsUI();
        }
      } else {
        this.showTestResult('queryResult', response.error || 'Test failed', 'error');
      }
    } catch (error) {
      console.error('Test selector error:', error);
      this.showTestResult('queryResult', `Error: ${error.message}`, 'error');
    }
  }

  async testClick() {
    const elementList = document.getElementById('elementList');
    const selector = elementList.value;

    if (!selector) {
      this.showTestResult('clickResult', 'Please select an element to test', 'error');
      return;
    }

    try {
      // First ensure content script is injected
      await this.ensureContentScriptInjected();
      
      // Send test click message
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'TEST_CLICK',
        selector: selector
      });

      if (response.success) {
        const result = response.data;
        if (result.success) {
          // Auto-copy selector to clipboard on successful click
          this.copyToClipboard(selector);
          this.showTestResult('clickResult', `${result.message} (Selector copied to clipboard!)`, 'success');
        } else {
          this.showTestResult('clickResult', result.message, 'error');
        }
      } else {
        this.showTestResult('clickResult', response.error || 'Click test failed', 'error');
      }
    } catch (error) {
      console.error('Test click error:', error);
      this.showTestResult('clickResult', `Error: ${error.message}`, 'error');
    }
  }

  async clearHighlights() {
    try {
      // First ensure content script is injected
      await this.ensureContentScriptInjected();
      
      // Send clear highlights message
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'CLEAR_HIGHLIGHTS'
      });

      if (response.success) {
        const result = response.data;
        if (result.success) {
          this.showTestResult('queryResult', result.message, 'info');
          // Disable clear highlights button
          document.getElementById('clearHighlightsBtn').disabled = true;
        }
      }
    } catch (error) {
      console.error('Clear highlights error:', error);
      this.showTestResult('queryResult', `Error: ${error.message}`, 'error');
    }
  }

  showTestResult(elementId, message, type) {
    const resultElement = document.getElementById(elementId);
    resultElement.textContent = message;
    resultElement.className = `test-result ${type}`;
    
    // Clear result after 5 seconds for success/info messages
    if (type === 'success' || type === 'info') {
      setTimeout(() => {
        resultElement.textContent = '';
        resultElement.className = 'test-result';
      }, 5000);
    }
  }

  populateElementList(analysisData) {
    const elementList = document.getElementById('elementList');
    elementList.innerHTML = '<option value="">Select element to test...</option>';
    
    if (analysisData && analysisData.elements) {
      // Get ALL interactive or visible elements (removed 20 limit)
      const testableElements = analysisData.elements
        .filter(el => el.isVisible && (el.isInteractive || el.tagName === 'a' || el.tagName === 'button'));
      
      // Group elements by category
      const groupedElements = this.categorizeElements(testableElements);
      
      // Create optgroups for each category
      Object.entries(groupedElements).forEach(([category, elements]) => {
        if (elements.length > 0) {
          const optgroup = document.createElement('optgroup');
          optgroup.label = `${this.getCategoryIcon(category)} ${this.getCategoryLabel(category)} (${elements.length})`;
          
          elements.forEach(element => {
            const option = document.createElement('option');
            option.value = element.selector.generated;
            
            // Create shorter, cleaner display text
            let displayText = `${element.tagName.toUpperCase()}`;
            if (element.id) {
              displayText += `#${element.id}`;
            } else if (element.className) {
              const firstClass = element.className.split(' ')[0];
              displayText += `.${firstClass}`;
            }
            
            if (element.textContent && element.textContent.length > 0) {
              const cleanText = element.textContent.replace(/\s+/g, ' ').trim();
              const shortText = cleanText.substring(0, 20);
              displayText += ` - "${shortText}${cleanText.length > 20 ? '...' : ''}"`;
            }
            
            // Limit total display text to 60 characters
            if (displayText.length > 60) {
              displayText = displayText.substring(0, 57) + '...';
            }
            
            option.textContent = displayText;
            option.title = element.selector.generated; // Show full selector on hover
            optgroup.appendChild(option);
          });
          
          elementList.appendChild(optgroup);
        }
      });
      
      if (testableElements.length > 0) {
        elementList.disabled = false;
      }
    }
  }

  categorizeElements(elements) {
    const categories = {
      buttons: [],
      links: [],
      formControls: [],
      interactive: [],
      media: [],
      others: []
    };

    elements.forEach(element => {
      const tag = element.tagName.toLowerCase();
      const type = element.type ? element.type.toLowerCase() : '';
      const role = element.role || '';
      
      // Categorize elements
      if (tag === 'button' || (tag === 'input' && ['button', 'submit', 'reset'].includes(type))) {
        categories.buttons.push(element);
      } else if (tag === 'a' && element.href) {
        categories.links.push(element);
      } else if (['input', 'textarea', 'select'].includes(tag) && !['button', 'submit', 'reset'].includes(type)) {
        categories.formControls.push(element);
      } else if (tag === 'img' || tag === 'video' || tag === 'audio') {
        categories.media.push(element);
      } else if (element.isInteractive || role === 'button' || role === 'link' || element.onclick) {
        categories.interactive.push(element);
      } else {
        categories.others.push(element);
      }
    });

    // Sort elements within each category by priority (ID > class > text)
    Object.keys(categories).forEach(category => {
      categories[category].sort((a, b) => {
        // Priority: ID > class > text content
        if (a.id && !b.id) return -1;
        if (!a.id && b.id) return 1;
        if (a.className && !b.className) return -1;
        if (!a.className && b.className) return 1;
        return 0;
      });
    });

    return categories;
  }

  getCategoryIcon(category) {
    const icons = {
      buttons: '🔘',
      links: '🔗',
      formControls: '📝',
      interactive: '🎯',
      media: '🖼️',
      others: '📋'
    };
    return icons[category] || '📋';
  }

  getCategoryLabel(category) {
    const labels = {
      buttons: 'Buttons',
      links: 'Links', 
      formControls: 'Form Controls',
      interactive: 'Interactive',
      media: 'Media',
      others: 'Others'
    };
    return labels[category] || 'Others';
  }

  populateElementListFromTest(elements, originalSelector) {
    const elementList = document.getElementById('elementList');
    elementList.innerHTML = '<option value="">Select element to test...</option>';
    
    if (elements && elements.length > 0) {
      // Add original selector as first option
      const originalOption = document.createElement('option');
      originalOption.value = originalSelector;
      originalOption.textContent = `Original: ${originalSelector}`;
      elementList.appendChild(originalOption);
      
      // Add individual element selectors
      elements.slice(0, 10).forEach((element, index) => {
        const option = document.createElement('option');
        option.value = element.selector;
        
        // Create shorter, cleaner display text for test results
        let displayText = `${index + 1}. ${element.tagName.toUpperCase()}`;
        if (element.id) {
          displayText += `#${element.id}`;
        } else if (element.className) {
          const firstClass = element.className.split(' ')[0];
          displayText += `.${firstClass}`;
        }
        
        if (element.text && element.text.length > 0) {
          const cleanText = element.text.replace(/\s+/g, ' ').trim();
          const shortText = cleanText.substring(0, 15);
          displayText += ` - "${shortText}${cleanText.length > 15 ? '...' : ''}"`;
        }
        
        // Limit total display text to 55 characters
        if (displayText.length > 55) {
          displayText = displayText.substring(0, 52) + '...';
        }
        
        option.textContent = displayText;
        option.title = element.selector; // Show full selector on hover
        elementList.appendChild(option);
      });
      
      elementList.disabled = false;
    }
  }

  // Found Elements UI for Alternative Generation
  showFoundElementsButtons(elements) {
    if (!elements || elements.length === 0) {
      this.hideFoundElementsUI();
      return;
    }

    const foundSection = document.getElementById('foundElementsSection');
    const buttonsContainer = document.getElementById('foundElementButtons');
    
    // Clear previous buttons
    buttonsContainer.innerHTML = '';
    
    // Create buttons for first 10 elements
    elements.slice(0, 10).forEach((element, index) => {
      const button = document.createElement('button');
      button.className = 'element-btn';
      button.dataset.index = index;
      
      let displayText = `${index + 1}. ${element.tagName.toUpperCase()}`;
      if (element.id) {
        displayText += `#${element.id}`;
      } else if (element.className) {
        const firstClass = element.className.split(' ')[0];
        displayText += `.${firstClass}`;
      }
      if (element.text && element.text.length > 0) {
        const shortText = element.text.substring(0, 15);
        displayText += ` - "${shortText}..."`;
      }
      
      button.textContent = displayText;
      button.title = `Click to generate alternative selectors`;
      
      // Add click handler for generating alternatives
      button.addEventListener('click', () => {
        this.generateAlternatives(index);
        
        // Update button states
        document.querySelectorAll('.element-btn').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
      });
      
      buttonsContainer.appendChild(button);
    });
    
    // Show the section
    foundSection.style.display = 'block';
  }

  hideFoundElementsUI() {
    document.getElementById('foundElementsSection').style.display = 'none';
    document.getElementById('selectorAlternatives').style.display = 'none';
  }

  async generateAlternatives(elementIndex) {
    try {
      // Show loading state
      this.showAlternativesLoading();
      
      // Request alternatives from content script
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'GENERATE_ALTERNATIVES',
        elementIndex: elementIndex
      });

      if (response.success) {
        const result = response.data;
        if (result.success) {
          this.showAlternatives(result.elementInfo, result.alternatives);
        } else {
          this.showTestResult('queryResult', result.message, 'error');
        }
      } else {
        this.showTestResult('queryResult', response.error || 'Failed to generate alternatives', 'error');
      }
    } catch (error) {
      console.error('Generate alternatives error:', error);
      this.showTestResult('queryResult', `Error: ${error.message}`, 'error');
    }
  }

  showAlternativesLoading() {
    const alternativesSection = document.getElementById('selectorAlternatives');
    const alternativesList = document.getElementById('alternativesList');
    
    alternativesList.innerHTML = '<div style="text-align: center; padding: 10px; color: #666;">Generating alternatives...</div>';
    alternativesSection.style.display = 'block';
  }

  showAlternatives(elementInfo, alternatives) {
    const alternativesSection = document.getElementById('selectorAlternatives');
    const alternativesList = document.getElementById('alternativesList');
    
    // Clear previous content
    alternativesList.innerHTML = '';
    
    // Add element info header
    const header = document.createElement('div');
    header.style.cssText = 'margin-bottom: 8px; padding: 6px; background: #ecf0f1; border-radius: 4px; font-size: 11px; color: #2c3e50;';
    header.innerHTML = `
      <strong>Element:</strong> ${elementInfo.tagName.toUpperCase()}${elementInfo.id ? '#' + elementInfo.id : ''}${elementInfo.className ? '.' + elementInfo.className.split(' ')[0] : ''}
      ${elementInfo.text ? '<br><strong>Text:</strong> "' + elementInfo.text + '"' : ''}
    `;
    alternativesList.appendChild(header);
    
    // Add each alternative
    alternatives.forEach((alt, index) => {
      const option = document.createElement('div');
      option.className = 'selector-option';
      
      // Generate star rating based on reliability
      const stars = this.generateStarRating(alt.reliability);
      
      option.innerHTML = `
        <span class="reliability" title="Reliability: ${alt.reliability}/100">${stars}</span>
        <code title="${alt.description}">${alt.selector}</code>
        <button class="copy-selector" data-selector="${alt.selector.replace(/"/g, '&quot;')}" title="Copy selector">📋</button>
      `;
      
      // Add copy functionality
      const copyBtn = option.querySelector('.copy-selector');
      copyBtn.addEventListener('click', () => {
        const selector = copyBtn.dataset.selector;
        this.copyToClipboard(selector);
        
        // Visual feedback
        copyBtn.textContent = '✓';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = '📋';
          copyBtn.classList.remove('copied');
        }, 1500);
      });
      
      alternativesList.appendChild(option);
    });
    
    // Show the section
    alternativesSection.style.display = 'block';
  }

  generateStarRating(reliability) {
    const stars = Math.round(reliability / 20); // Convert 0-100 to 0-5 stars
    const fullStars = '★'.repeat(stars);
    const emptyStars = '☆'.repeat(5 - stars);
    return fullStars + emptyStars;
  }

  // Preview functionality
  async previewSelectedElement(selector) {
    if (!selector) return;

    try {
      // First ensure content script is injected
      await this.ensureContentScriptInjected();
      
      // Send preview message
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'PREVIEW_ELEMENT',
        selector: selector
      });

      if (response.success) {
        const result = response.data;
        if (result.success) {
          // Optional: show brief success feedback
          console.log('✅ Element previewed:', result.elementInfo);
        }
      }
    } catch (error) {
      console.error('Preview error:', error);
    }
  }

  async clearPreview() {
    if (!this.currentTab) return;
    
    try {
      await this.ensureContentScriptInjected();
      
      await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'CLEAR_PREVIEW'
      });
    } catch (error) {
      console.error('Clear preview error:', error);
    }
  }

  // Copy functionality
  async copySelectedElement() {
    const elementList = document.getElementById('elementList');
    const selector = elementList.value;

    if (!selector) {
      this.showTestResult('clickResult', 'No element selected to copy', 'error');
      return;
    }

    this.copyToClipboard(selector);
  }

  async copyToClipboard(text) {
    try {
      // Try the modern clipboard API first
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for older browsers or non-secure contexts
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      
      // Show visual feedback
      this.showCopySuccess();
      
    } catch (error) {
      console.error('Copy failed:', error);
      this.showTestResult('clickResult', 'Failed to copy to clipboard', 'error');
    }
  }

  showCopySuccess() {
    const copyBtn = document.getElementById('copySelectedBtn');
    copyBtn.classList.add('copied');
    copyBtn.textContent = '✓ Copied';
    
    // Reset after 1.5 seconds
    setTimeout(() => {
      copyBtn.classList.remove('copied');
      copyBtn.textContent = '📋 Copy';
    }, 1500);
  }

  showError(message) {
    // Simple error display - could be enhanced with proper UI
    alert(`Error: ${message}`);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new ElementCollectorPopup();
});