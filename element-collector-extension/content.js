/**
 * Element Collector Content Script
 * Analyzes and collects page elements for automation and analysis
 */

// Prevent multiple initialization
if (typeof window.elementCollectorInitialized === 'undefined') {
  console.log('🔍 Element Collector initializing...', {
    url: window.location.href,
    timestamp: new Date().toISOString()
  });

  window.elementCollectorInitialized = true;
  window.elementCollectorVersion = '1.0.0';

  class ElementAnalyzer {
    constructor() {
      this.analysisId = 'element-analysis-' + Math.random().toString(36).substr(2, 9);
      this.initTime = Date.now();
      
      console.log('🔍 ElementAnalyzer instance created:', {
        analysisId: this.analysisId,
        url: window.location.href
      });
      
      this.setupMessageHandler();
    }

    // Helper function to safely get className as string
    getClassNameString(element) {
      if (!element || !element.className) {
        return '';
      }
      
      // Handle SVGAnimatedString (for SVG elements)
      if (typeof element.className === 'object' && element.className.baseVal !== undefined) {
        return element.className.baseVal || '';
      }
      
      // Handle regular string className
      if (typeof element.className === 'string') {
        return element.className;
      }
      
      // Fallback: try to convert to string
      try {
        return String(element.className);
      } catch (e) {
        return '';
      }
    }

    setupMessageHandler() {
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === 'PING_COLLECTOR') {
          sendResponse({ type: 'PONG_COLLECTOR', timestamp: Date.now(), ready: true });
          return true;
        }
        
        if (message.type === 'ANALYZE_ELEMENTS') {
          this.analyzeElements(message.options || {})
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'CLASSIFY_ELEMENTS') {
          this.classifyElements(message.options || {})
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'GET_INTERACTIVE_ELEMENTS') {
          this.getInteractiveElements(message.options || {})
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'GENERATE_SELECTORS') {
          this.generateSelectors(message.options || {})
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'TEST_SELECTOR') {
          this.testSelector(message.selector)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'TEST_CLICK') {
          this.testClick(message.selector)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'CLEAR_HIGHLIGHTS') {
          this.clearHighlights()
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'GENERATE_ALTERNATIVES') {
          this.generateAlternativeSelectors(message.elementIndex)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'PREVIEW_ELEMENT') {
          this.previewElement(message.selector)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }

        if (message.type === 'CLEAR_PREVIEW') {
          this.clearPreview()
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;
        }
      });
    }

    async analyzeElements(options = {}) {
      const startTime = Date.now();
      console.log('📊 Starting element analysis...', options);

      try {
        // Get all elements or filter by selector
        let elements;
        if (options.selector) {
          try {
            elements = Array.from(document.querySelectorAll(options.selector));
          } catch (e) {
            console.warn('Invalid selector:', options.selector, e);
            elements = Array.from(document.getElementsByTagName('*'));
          }
        } else {
          elements = Array.from(document.getElementsByTagName('*'));
        }

        const analysis = {
          metadata: {
            analysisId: this.analysisId,
            timestamp: new Date().toISOString(),
            url: window.location.href,
            title: document.title,
            analysisTime: Date.now() - startTime,
            totalElements: elements.length,
            options: options
          },
          statistics: this.generateStatistics(elements),
          elements: this.processElements(elements, options)
        };

        console.log('✅ Element analysis completed:', {
          totalElements: analysis.elements.length,
          analysisTime: analysis.metadata.analysisTime
        });

        return analysis;

      } catch (error) {
        console.error('❌ Element analysis failed:', error);
        throw error;
      }
    }

    processElements(elements, options) {
      const includeHidden = options.includeHidden || false;
      const viewportOnly = options.viewportOnly || false;
      const maxElements = options.maxElements || 1000;
      const includePosition = options.includePosition || false;
      
      return elements
        .filter(el => {
          // First check visibility if not including hidden
          if (!includeHidden && !this.isVisible(el)) {
            return false;
          }
          
          // Then check viewport if viewport only is enabled
          if (viewportOnly && !this.isPartiallyInViewport(el)) {
            return false;
          }
          
          return true;
        })
        .slice(0, maxElements)
        .map((el, index) => {
          const classNameStr = this.getClassNameString(el);
          const elementData = {
            index: index,
            tagName: el.tagName.toLowerCase(),
            id: el.id || null,
            className: classNameStr || null,
            classList: Array.from(el.classList || []),
            textContent: (el.textContent || '').trim().substring(0, 200),
            innerText: (el.innerText || '').trim().substring(0, 200),
            value: el.value || null,
            type: el.type || null,
            href: el.href || null,
            src: el.src || null,
            alt: el.alt || null,
            title: el.title || null,
            role: el.getAttribute('role') || null,
            ariaLabel: el.getAttribute('aria-label') || null,
            dataAttributes: this.getDataAttributes(el),
            customAttributes: this.getCustomAttributes(el),
            isVisible: this.isVisible(el),
            isInViewport: this.isInViewport(el),
            isPartiallyInViewport: this.isPartiallyInViewport(el),
            isInteractive: this.isInteractive(el),
            classification: this.classifyElement(el),
            selector: {
              id: el.id ? `#${el.id}` : null,
              className: classNameStr ? `.${classNameStr.split(' ').filter(c => c.trim()).join('.')}` : null,
              tagName: el.tagName.toLowerCase(),
              generated: this.generateBestSelector(el)
            }
          };

          // Add position information if requested
          if (includePosition && this.isVisible(el)) {
            const rect = el.getBoundingClientRect();
            elementData.position = {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
              top: rect.top,
              left: rect.left,
              right: rect.right,
              bottom: rect.bottom
            };
          }

          return elementData;
        });
    }

    generateStatistics(elements) {
      const stats = {
        totalElements: elements.length,
        visibleElements: 0,
        viewportElements: 0,
        partiallyViewportElements: 0,
        interactiveElements: 0,
        tagCounts: {},
        classCounts: {},
        typeCounts: {}
      };

      elements.forEach(el => {
        // Count by tag
        const tag = el.tagName.toLowerCase();
        stats.tagCounts[tag] = (stats.tagCounts[tag] || 0) + 1;

        // Count visible elements
        if (this.isVisible(el)) {
          stats.visibleElements++;
        }

        // Count viewport elements
        if (this.isInViewport(el)) {
          stats.viewportElements++;
        }

        // Count partially viewport elements
        if (this.isPartiallyInViewport(el)) {
          stats.partiallyViewportElements++;
        }

        // Count interactive elements
        if (this.isInteractive(el)) {
          stats.interactiveElements++;
        }

        // Count by classes
        const classNameStr = this.getClassNameString(el);
        if (classNameStr) {
          classNameStr.split(' ').forEach(cls => {
            if (cls.trim()) {
              stats.classCounts[cls] = (stats.classCounts[cls] || 0) + 1;
            }
          });
        }

        // Count by type (for inputs)
        if (el.type) {
          stats.typeCounts[el.type] = (stats.typeCounts[el.type] || 0) + 1;
        }
      });

      return stats;
    }

    async classifyElements(options = {}) {
      let elements;
      if (options.selector) {
        try {
          elements = Array.from(document.querySelectorAll(options.selector));
        } catch (e) {
          console.warn('Invalid selector in classifyElements:', options.selector, e);
          elements = Array.from(document.getElementsByTagName('*'));
        }
      } else {
        elements = Array.from(document.getElementsByTagName('*'));
      }

      const classifications = {
        navigation: [],
        forms: [],
        buttons: [],
        links: [],
        images: [],
        text: [],
        containers: [],
        interactive: [],
        content: []
      };

      elements.forEach((el, index) => {
        const classification = this.classifyElement(el);
        const elementInfo = {
          index: index,
          element: el.tagName.toLowerCase(),
          id: el.id || null,
          className: this.getClassNameString(el) || null,
          text: (el.textContent || '').trim().substring(0, 100),
          selector: this.generateBestSelector(el)
        };

        // Add to appropriate classification
        classification.forEach(type => {
          if (classifications[type]) {
            classifications[type].push(elementInfo);
          }
        });
      });

      return {
        timestamp: new Date().toISOString(),
        url: window.location.href,
        classifications: classifications,
        summary: Object.keys(classifications).reduce((summary, key) => {
          summary[key] = classifications[key].length;
          return summary;
        }, {})
      };
    }

    async getInteractiveElements(options = {}) {
      const elements = Array.from(document.getElementsByTagName('*'));
      
      const interactive = elements
        .filter(el => {
          // Must be interactive
          if (!this.isInteractive(el)) {
            return false;
          }
          
          // Check visibility if not including hidden
          if (!options.includeHidden && !this.isVisible(el)) {
            return false;
          }
          
          // Check viewport if viewport only is enabled
          if (options.viewportOnly && !this.isPartiallyInViewport(el)) {
            return false;
          }
          
          return true;
        })
        .map((el, index) => ({
          index: index,
          tagName: el.tagName.toLowerCase(),
          id: el.id || null,
          className: this.getClassNameString(el) || null,
          type: el.type || null,
          text: (el.textContent || '').trim().substring(0, 100),
          href: el.href || null,
          role: el.getAttribute('role') || null,
          isVisible: this.isVisible(el),
          selector: this.generateBestSelector(el),
          interactionType: this.getInteractionType(el),
          priority: this.calculateInteractionPriority(el)
        }))
        .sort((a, b) => b.priority - a.priority); // Sort by priority

      return {
        timestamp: new Date().toISOString(),
        url: window.location.href,
        totalInteractive: interactive.length,
        elements: interactive
      };
    }

    async generateSelectors(options = {}) {
      let elements;
      if (options.selector) {
        try {
          elements = Array.from(document.querySelectorAll(options.selector));
        } catch (e) {
          console.warn('Invalid selector in generateSelectors:', options.selector, e);
          elements = Array.from(document.getElementsByTagName('*'));
        }
      } else {
        elements = Array.from(document.getElementsByTagName('*'));
      }

      const selectors = elements
        .filter(el => {
          // Check visibility if not including hidden
          if (!options.includeHidden && !this.isVisible(el)) {
            return false;
          }
          
          // Check viewport if viewport only is enabled
          if (options.viewportOnly && !this.isPartiallyInViewport(el)) {
            return false;
          }
          
          return true;
        })
        .slice(0, options.maxElements || 500)
        .map((el, index) => ({
          index: index,
          element: {
            tagName: el.tagName.toLowerCase(),
            id: el.id || null,
            className: this.getClassNameString(el) || null,
            text: (el.textContent || '').trim().substring(0, 50)
          },
          selectors: {
            id: el.id ? `#${el.id}` : null,
            className: this.getClassNameString(el) ? `.${this.getClassNameString(el).split(' ').filter(c => c.trim()).join('.')}` : null,
            tagName: el.tagName.toLowerCase(),
            xpath: this.generateXPath(el),
            cssBest: this.generateBestSelector(el),
            cssAlternatives: this.generateAlternativeSelectors(el)
          },
          reliability: this.calculateSelectorReliability(el)
        }));

      return {
        timestamp: new Date().toISOString(),
        url: window.location.href,
        totalSelectors: selectors.length,
        selectors: selectors
      };
    }

    // Helper methods
    isVisible(el) {
      if (!el || !el.getBoundingClientRect) return false;
      
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0'
      );
    }

    isInViewport(el) {
      if (!el || !el.getBoundingClientRect) return false;
      
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      const windowWidth = window.innerWidth || document.documentElement.clientWidth;
      
      return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= windowHeight &&
        rect.right <= windowWidth &&
        rect.width > 0 &&
        rect.height > 0
      );
    }

    isPartiallyInViewport(el) {
      if (!el || !el.getBoundingClientRect) return false;
      
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      const windowWidth = window.innerWidth || document.documentElement.clientWidth;
      
      return (
        rect.bottom > 0 &&
        rect.right > 0 &&
        rect.top < windowHeight &&
        rect.left < windowWidth &&
        rect.width > 0 &&
        rect.height > 0
      );
    }

    isInteractive(el) {
      if (!el) return false;
      
      const interactiveTags = ['a', 'button', 'input', 'textarea', 'select', 'option'];
      const interactiveTypes = ['button', 'submit', 'reset', 'checkbox', 'radio'];
      
      // Check tag name
      if (interactiveTags.includes(el.tagName.toLowerCase())) {
        return true;
      }
      
      // Check input types
      if (el.type && interactiveTypes.includes(el.type.toLowerCase())) {
        return true;
      }
      
      // Check for click handlers or role
      const role = el.getAttribute('role');
      if (role && ['button', 'link', 'menuitem', 'tab'].includes(role)) {
        return true;
      }
      
      // Check for event listeners (basic detection)
      const hasOnClick = el.onclick || el.getAttribute('onclick');
      if (hasOnClick) {
        return true;
      }
      
      // Check for contenteditable
      if (el.contentEditable === 'true') {
        return true;
      }
      
      return false;
    }

    classifyElement(el) {
      const classifications = [];
      const tag = el.tagName.toLowerCase();
      const className = this.getClassNameString(el);
      const role = el.getAttribute('role') || '';
      
      // Navigation elements
      if (tag === 'nav' || className.includes('nav') || role === 'navigation') {
        classifications.push('navigation');
      }
      
      // Form elements
      if (['form', 'input', 'textarea', 'select', 'button'].includes(tag)) {
        classifications.push('forms');
      }
      
      // Buttons
      if (tag === 'button' || (tag === 'input' && ['button', 'submit', 'reset'].includes(el.type)) || role === 'button') {
        classifications.push('buttons');
      }
      
      // Links
      if (tag === 'a' || role === 'link') {
        classifications.push('links');
      }
      
      // Images
      if (['img', 'picture', 'svg'].includes(tag)) {
        classifications.push('images');
      }
      
      // Text content
      if (['p', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'text'].includes(tag)) {
        classifications.push('text');
      }
      
      // Containers
      if (['div', 'section', 'article', 'aside', 'header', 'footer', 'main'].includes(tag)) {
        classifications.push('containers');
      }
      
      // Interactive elements
      if (this.isInteractive(el)) {
        classifications.push('interactive');
      }
      
      // Content elements
      if (['p', 'span', 'div', 'article', 'section'].includes(tag) && el.textContent && el.textContent.trim().length > 10) {
        classifications.push('content');
      }
      
      return classifications.length > 0 ? classifications : ['other'];
    }

    getInteractionType(el) {
      const tag = el.tagName.toLowerCase();
      
      if (tag === 'a') return 'link';
      if (tag === 'button') return 'button';
      if (tag === 'input') {
        const type = el.type || 'text';
        if (['button', 'submit', 'reset'].includes(type)) return 'button';
        if (['checkbox', 'radio'].includes(type)) return 'selection';
        return 'input';
      }
      if (tag === 'textarea') return 'input';
      if (tag === 'select') return 'selection';
      
      const role = el.getAttribute('role');
      if (role) return role;
      
      return 'clickable';
    }

    calculateInteractionPriority(el) {
      let priority = 0;
      
      // Higher priority for common interactive elements
      const tag = el.tagName.toLowerCase();
      if (['button', 'a', 'input'].includes(tag)) priority += 10;
      
      // Higher priority for visible elements
      if (this.isVisible(el)) priority += 5;
      
      // Higher priority for elements with IDs
      if (el.id) priority += 3;
      
      // Higher priority for elements with specific classes
      const className = this.getClassNameString(el);
      if (className.includes('btn') || className.includes('button')) priority += 3;
      if (className.includes('link')) priority += 2;
      
      // Higher priority for form elements
      if (['form', 'input', 'textarea', 'select'].includes(tag)) priority += 2;
      
      return priority;
    }

    generateBestSelector(el) {
      // Try ID first (most reliable)
      if (el.id) {
        return `#${el.id}`;
      }
      
      // Try combination of tag and unique class
      const classNameStr = this.getClassNameString(el);
      if (classNameStr) {
        const classes = classNameStr.split(' ').filter(c => c.trim());
        if (classes.length > 0) {
          const selector = `${el.tagName.toLowerCase()}.${classes.join('.')}`;
          // Check if this selector is unique
          try {
            if (document.querySelectorAll(selector).length === 1) {
              return selector;
            }
          } catch (e) {
            console.warn('Invalid selector in generateBestSelector:', selector, e);
          }
        }
      }
      
      // Generate nth-child selector
      const parent = el.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children);
        const index = siblings.indexOf(el);
        return `${parent.tagName.toLowerCase()} > ${el.tagName.toLowerCase()}:nth-child(${index + 1})`;
      }
      
      return el.tagName.toLowerCase();
    }

    generateAlternativeSelectors(el) {
      const alternatives = [];
      
      // By attribute combinations
      const classNameStr = this.getClassNameString(el);
      if (classNameStr) {
        alternatives.push(`.${classNameStr.split(' ').filter(c => c.trim()).join('.')}`);
      }
      
      // By text content (using title attribute if available)
      if (el.textContent && el.textContent.trim().length < 50 && el.textContent.trim().length > 0) {
        const text = el.textContent.trim().replace(/"/g, '\\"');
        // Use title attribute if available, otherwise skip text-based selector
        if (el.title) {
          alternatives.push(`${el.tagName.toLowerCase()}[title*="${el.title}"]`);
        }
        // Note: CSS doesn't support text content selectors natively
      }
      
      // By attributes
      ['name', 'type', 'value', 'href', 'src', 'alt', 'title'].forEach(attr => {
        if (el.getAttribute(attr)) {
          alternatives.push(`${el.tagName.toLowerCase()}[${attr}="${el.getAttribute(attr)}"]`);
        }
      });
      
      return alternatives.slice(0, 5); // Limit to 5 alternatives
    }

    generateXPath(el) {
      if (!el || el.nodeType !== Node.ELEMENT_NODE) return '';
      
      if (el.id) {
        return `//*[@id="${el.id}"]`;
      }
      
      const parts = [];
      let current = el;
      
      while (current && current.nodeType === Node.ELEMENT_NODE) {
        let selector = current.tagName.toLowerCase();
        
        const currentClassName = this.getClassNameString(current);
        if (currentClassName) {
          const classes = currentClassName.split(' ').filter(c => c.trim());
          if (classes.length > 0) {
            selector += `[@class="${currentClassName}"]`;
          }
        }
        
        // Add position if needed
        const siblings = Array.from((current.parentElement || document).children)
          .filter(sibling => sibling.tagName === current.tagName);
        
        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          selector += `[${index}]`;
        }
        
        parts.unshift(selector);
        current = current.parentElement;
      }
      
      return '/' + parts.join('/');
    }

    calculateSelectorReliability(el) {
      let score = 0;
      
      // ID is most reliable
      if (el.id) score += 100;
      
      // Unique class combinations are good
      const classNameStr = this.getClassNameString(el);
      if (classNameStr) {
        const selector = `.${classNameStr.split(' ').filter(c => c.trim()).join('.')}`;
        try {
          if (document.querySelectorAll(selector).length === 1) {
            score += 80;
          } else {
            score += 40;
          }
        } catch (e) {
          console.warn('Invalid selector in calculateSelectorReliability:', selector, e);
          // Still add some score for having classes
          score += 20;
        }
      }
      
      // Attributes add reliability
      ['name', 'type', 'href', 'src'].forEach(attr => {
        if (el.getAttribute(attr)) score += 20;
      });
      
      // Text content can be reliable for unique text
      if (el.textContent && el.textContent.trim().length > 0) {
        const text = el.textContent.trim();
        if (text.length < 100) {
          // Check if text is unique by manually searching elements
          const elementsWithSameText = Array.from(document.querySelectorAll('*'))
            .filter(elem => elem.textContent && elem.textContent.trim() === text);
          if (elementsWithSameText.length === 1) {
            score += 30;
          }
        }
      }
      
      return Math.min(score, 100);
    }

    getDataAttributes(el) {
      const dataAttrs = {};
      for (const attr of el.attributes) {
        if (attr.name.startsWith('data-')) {
          dataAttrs[attr.name] = attr.value;
        }
      }
      return Object.keys(dataAttrs).length > 0 ? dataAttrs : null;
    }

    getCustomAttributes(el) {
      const customAttrs = {};
      const standardAttrs = [
        'id', 'class', 'style', 'title', 'lang', 'dir', 'accesskey', 'contenteditable',
        'contextmenu', 'draggable', 'dropzone', 'hidden', 'spellcheck', 'tabindex',
        'translate', 'role', 'aria-label', 'aria-describedby'
      ];
      
      for (const attr of el.attributes) {
        if (!attr.name.startsWith('data-') && !standardAttrs.includes(attr.name)) {
          customAttrs[attr.name] = attr.value;
        }
      }
      
      return Object.keys(customAttrs).length > 0 ? customAttrs : null;
    }

    // Testing Methods
    async testSelector(selector) {
      try {
        console.log('🧪 Testing selector:', selector);
        
        if (!selector || selector.trim() === '') {
          throw new Error('Selector cannot be empty');
        }

        // Clear previous highlights first
        this.clearHighlights();

        let elements;
        try {
          elements = Array.from(document.querySelectorAll(selector));
        } catch (e) {
          throw new Error(`Invalid CSS selector: ${e.message}`);
        }

        if (elements.length === 0) {
          return {
            success: true,
            count: 0,
            message: 'No elements found matching this selector',
            elements: []
          };
        }

        // Highlight found elements
        elements.forEach((el, index) => {
          this.highlightElement(el, index);
        });

        // Store found elements for alternative generation
        this.lastFoundElements = elements;

        // Prepare element info for popup
        const elementInfo = elements.slice(0, 10).map((el, index) => ({
          index: index,
          tagName: el.tagName.toLowerCase(),
          id: el.id || null,
          className: this.getClassNameString(el) || null,
          text: (el.textContent || '').trim().substring(0, 50),
          selector: this.generateBestSelector(el),
          element: el // Store reference for alternative generation
        }));

        return {
          success: true,
          count: elements.length,
          message: `Found ${elements.length} element${elements.length > 1 ? 's' : ''} (showing first 10)`,
          elements: elementInfo
        };

      } catch (error) {
        console.error('❌ Test selector failed:', error);
        return {
          success: false,
          count: 0,
          message: error.message,
          elements: []
        };
      }
    }

    async testClick(selector) {
      try {
        console.log('🎯 Testing click on selector:', selector);
        
        if (!selector || selector.trim() === '') {
          throw new Error('Selector cannot be empty');
        }

        let element;
        try {
          element = document.querySelector(selector);
        } catch (e) {
          throw new Error(`Invalid CSS selector: ${e.message}`);
        }

        if (!element) {
          return {
            success: false,
            message: 'No element found matching this selector'
          };
        }

        // Check if element is visible and interactive
        const isVisible = this.isVisible(element);
        const isInteractive = this.isInteractive(element);

        if (!isVisible) {
          return {
            success: false,
            message: 'Element found but is not visible (hidden, display:none, etc.)'
          };
        }

        // Scroll element into view if needed
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Wait a bit for scroll
        await new Promise(resolve => setTimeout(resolve, 300));

        // Temporarily highlight the element being clicked
        const originalOutline = element.style.outline;
        element.style.outline = '3px solid #ff6b6b';
        element.style.outlineOffset = '2px';

        try {
          // Try different click methods
          let clickResult = false;

          // Method 1: Native click
          if (typeof element.click === 'function') {
            element.click();
            clickResult = true;
          } else {
            // Method 2: Dispatch click event
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window
            });
            clickResult = element.dispatchEvent(clickEvent);
          }

          // Remove highlight after a delay
          setTimeout(() => {
            element.style.outline = originalOutline;
          }, 1000);

          return {
            success: true,
            message: `Click executed on ${element.tagName.toLowerCase()}${element.id ? '#' + element.id : ''}`,
            elementInfo: {
              tagName: element.tagName.toLowerCase(),
              id: element.id || null,
              className: this.getClassNameString(element) || null,
              text: (element.textContent || '').trim().substring(0, 100),
              isInteractive: isInteractive,
              clickMethod: typeof element.click === 'function' ? 'native' : 'dispatch'
            }
          };

        } catch (clickError) {
          // Restore original outline on error
          element.style.outline = originalOutline;
          throw new Error(`Click failed: ${clickError.message}`);
        }

      } catch (error) {
        console.error('❌ Test click failed:', error);
        return {
          success: false,
          message: error.message
        };
      }
    }

    highlightElement(element, index) {
      if (!element) return;

      // Create unique class name for our highlights
      const highlightClass = 'element-collector-highlight';
      element.classList.add(highlightClass);
      
      // Set highlight style
      const originalOutline = element.style.outline;
      const originalOutlineOffset = element.style.outlineOffset;
      
      // Store original styles so we can restore them
      if (!element.dataset.originalOutline) {
        element.dataset.originalOutline = originalOutline || '';
        element.dataset.originalOutlineOffset = originalOutlineOffset || '';
      }
      
      // Apply highlight
      element.style.outline = '2px solid #3498db';
      element.style.outlineOffset = '2px';
      
      // Add index label for first few elements
      if (index < 5) {
        const label = document.createElement('div');
        label.className = 'element-collector-label';
        label.textContent = index + 1;
        label.style.cssText = `
          position: absolute;
          top: -10px;
          left: -10px;
          background: #3498db;
          color: white;
          padding: 2px 6px;
          border-radius: 10px;
          font-size: 10px;
          font-weight: bold;
          z-index: 10000;
          pointer-events: none;
        `;
        
        // Position the label
        const rect = element.getBoundingClientRect();
        label.style.top = (window.scrollY + rect.top - 15) + 'px';
        label.style.left = (window.scrollX + rect.left - 10) + 'px';
        
        document.body.appendChild(label);
      }
    }

    async clearHighlights() {
      try {
        console.log('🧹 Clearing highlights...');
        
        // Remove highlight class and restore original styles
        const highlightedElements = document.querySelectorAll('.element-collector-highlight');
        highlightedElements.forEach(element => {
          element.classList.remove('element-collector-highlight');
          
          // Restore original outline styles
          if (element.dataset.originalOutline !== undefined) {
            element.style.outline = element.dataset.originalOutline;
            element.style.outlineOffset = element.dataset.originalOutlineOffset;
            
            // Clean up data attributes
            delete element.dataset.originalOutline;
            delete element.dataset.originalOutlineOffset;
          }
        });
        
        // Remove all index labels
        const labels = document.querySelectorAll('.element-collector-label');
        labels.forEach(label => label.remove());
        
        return {
          success: true,
          message: `Cleared ${highlightedElements.length} highlight${highlightedElements.length > 1 ? 's' : ''}`
        };
        
      } catch (error) {
        console.error('❌ Clear highlights failed:', error);
        return {
          success: false,
          message: error.message
        };
      }
    }

    async generateAlternativeSelectors(elementIndex) {
      try {
        console.log('🎯 Generating alternative selectors for element:', elementIndex);
        
        if (!this.lastFoundElements || !this.lastFoundElements[elementIndex]) {
          throw new Error('Element not found. Please test a selector first.');
        }

        const element = this.lastFoundElements[elementIndex];
        const alternatives = [];

        // 1. ID Selector (highest reliability)
        if (element.id) {
          const selector = `#${element.id}`;
          alternatives.push({
            selector: selector,
            type: 'id',
            reliability: this.calculateSelectorReliability(element, selector),
            description: 'ID selector (most reliable)'
          });
        }

        // 2. Class selectors
        const classNameStr = this.getClassNameString(element);
        if (classNameStr) {
          const classes = classNameStr.split(' ').filter(c => c.trim());
          
          // Single class
          if (classes.length > 0) {
            const selector = `.${classes[0]}`;
            alternatives.push({
              selector: selector,
              type: 'single-class',
              reliability: this.calculateSelectorReliability(element, selector),
              description: 'Single class selector'
            });
          }
          
          // Multiple classes
          if (classes.length > 1) {
            const selector = `.${classes.join('.')}`;
            alternatives.push({
              selector: selector,
              type: 'multi-class',
              reliability: this.calculateSelectorReliability(element, selector),
              description: 'Multiple class selector'
            });
          }

          // Tag + class combination
          const selector = `${element.tagName.toLowerCase()}.${classes[0]}`;
          alternatives.push({
            selector: selector,
            type: 'tag-class',
            reliability: this.calculateSelectorReliability(element, selector),
            description: 'Tag with class selector'
          });
        }

        // 3. Attribute selectors
        const importantAttrs = ['name', 'type', 'href', 'src', 'alt', 'title', 'value'];
        importantAttrs.forEach(attr => {
          const value = element.getAttribute(attr);
          if (value) {
            const selector = `${element.tagName.toLowerCase()}[${attr}="${value}"]`;
            alternatives.push({
              selector: selector,
              type: 'attribute',
              reliability: this.calculateSelectorReliability(element, selector),
              description: `${attr} attribute selector`
            });
          }
        });

        // 4. Text-based selector (if unique and short)
        const textContent = (element.textContent || '').trim();
        if (textContent && textContent.length < 50 && textContent.length > 0) {
          // Check if text is unique
          const elementsWithSameText = Array.from(document.querySelectorAll('*'))
            .filter(el => el.textContent && el.textContent.trim() === textContent);
          
          if (elementsWithSameText.length === 1) {
            const selector = `${element.tagName.toLowerCase()}:contains("${textContent.replace(/"/g, '\\"')}")`;
            alternatives.push({
              selector: selector,
              type: 'text',
              reliability: 30, // Text selectors are less reliable
              description: 'Text content selector (may not work in all browsers)'
            });
          }
        }

        // 5. Positional selectors
        const parent = element.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children);
          const index = siblings.indexOf(element);
          
          // nth-child
          const nthChildSelector = `${parent.tagName.toLowerCase()} > ${element.tagName.toLowerCase()}:nth-child(${index + 1})`;
          alternatives.push({
            selector: nthChildSelector,
            type: 'position',
            reliability: 40,
            description: 'Position-based selector (fragile)'
          });

          // nth-of-type
          const sameTagSiblings = siblings.filter(sib => sib.tagName === element.tagName);
          const typeIndex = sameTagSiblings.indexOf(element);
          if (typeIndex >= 0) {
            const nthTypeSelector = `${parent.tagName.toLowerCase()} > ${element.tagName.toLowerCase()}:nth-of-type(${typeIndex + 1})`;
            alternatives.push({
              selector: nthTypeSelector,
              type: 'type-position',
              reliability: 45,
              description: 'Type position selector'
            });
          }
        }

        // 6. XPath selector
        const xpath = this.generateXPath(element);
        if (xpath) {
          alternatives.push({
            selector: xpath,
            type: 'xpath',
            reliability: 60,
            description: 'XPath selector'
          });
        }

        // Sort by reliability (highest first)
        alternatives.sort((a, b) => b.reliability - a.reliability);

        // Remove duplicates and limit to top 8
        const uniqueAlternatives = alternatives
          .filter((alt, index, arr) => arr.findIndex(a => a.selector === alt.selector) === index)
          .slice(0, 8);

        return {
          success: true,
          elementInfo: {
            tagName: element.tagName.toLowerCase(),
            id: element.id || null,
            className: this.getClassNameString(element) || null,
            text: textContent.substring(0, 100)
          },
          alternatives: uniqueAlternatives
        };

      } catch (error) {
        console.error('❌ Generate alternatives failed:', error);
        return {
          success: false,
          message: error.message
        };
      }
    }

    calculateSelectorReliability(element, selector) {
      try {
        // Test if selector is unique
        const matches = document.querySelectorAll(selector);
        if (matches.length === 0) return 0;
        if (matches.length === 1) {
          // Base scores by selector type
          if (selector.includes('#')) return 100; // ID
          if (selector.includes('.') && !selector.includes(' ')) return 85; // Class
          if (selector.includes('[') && selector.includes(']')) return 75; // Attribute
          if (selector.includes(':nth-child')) return 40; // Position
          return 60; // Other
        } else {
          // Non-unique selector, lower score
          if (selector.includes('#')) return 50; // Should not happen with ID
          if (selector.includes('.')) return Math.max(20, 60 - matches.length * 2);
          return Math.max(10, 40 - matches.length);
        }
      } catch (e) {
        return 0;
      }
    }

    // Preview functionality for Test Element Interaction
    async previewElement(selector) {
      try {
        console.log('👁️ Previewing element:', selector);
        
        if (!selector || selector.trim() === '') {
          throw new Error('Selector cannot be empty');
        }

        // Clear any existing preview highlights
        this.clearPreview();

        let element;
        try {
          element = document.querySelector(selector);
        } catch (e) {
          throw new Error(`Invalid CSS selector: ${e.message}`);
        }

        if (!element) {
          return {
            success: false,
            message: 'Element not found with this selector'
          };
        }

        // Add preview highlight
        this.addPreviewHighlight(element);

        // Scroll element into view (smooth)
        element.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center',
          inline: 'center'
        });

        return {
          success: true,
          message: 'Element previewed successfully',
          elementInfo: {
            tagName: element.tagName.toLowerCase(),
            id: element.id || null,
            className: this.getClassNameString(element) || null,
            text: (element.textContent || '').trim().substring(0, 100),
            isVisible: this.isVisible(element),
            isInteractive: this.isInteractive(element)
          }
        };

      } catch (error) {
        console.error('❌ Preview element failed:', error);
        return {
          success: false,
          message: error.message
        };
      }
    }

    addPreviewHighlight(element) {
      if (!element) return;

      // Add preview highlight class
      element.classList.add('element-collector-preview');
      
      // Store original styles
      if (!element.dataset.originalPreviewOutline) {
        element.dataset.originalPreviewOutline = element.style.outline || '';
        element.dataset.originalPreviewOutlineOffset = element.style.outlineOffset || '';
        element.dataset.originalPreviewBackground = element.style.backgroundColor || '';
      }
      
      // Apply preview highlight styles
      element.style.outline = '3px solid #ff6b6b';
      element.style.outlineOffset = '2px';
      element.style.backgroundColor = 'rgba(255, 107, 107, 0.1)';
      element.style.transition = 'all 0.3s ease';
      
      // Add pulse animation
      element.style.animation = 'elementCollectorPulse 2s infinite';
      
      // Inject CSS animation if not already present
      if (!document.getElementById('elementCollectorPreviewStyles')) {
        const style = document.createElement('style');
        style.id = 'elementCollectorPreviewStyles';
        style.textContent = `
          @keyframes elementCollectorPulse {
            0%, 100% { 
              outline-color: #ff6b6b;
              background-color: rgba(255, 107, 107, 0.1);
            }
            50% { 
              outline-color: #ff8e53;
              background-color: rgba(255, 142, 83, 0.15);
            }
          }
        `;
        document.head.appendChild(style);
      }
    }

    async clearPreview() {
      try {
        console.log('🧹 Clearing preview highlights...');
        
        // Remove preview highlights only (keep test query highlights)
        const previewElements = document.querySelectorAll('.element-collector-preview');
        previewElements.forEach(element => {
          element.classList.remove('element-collector-preview');
          
          // Restore original styles
          if (element.dataset.originalPreviewOutline !== undefined) {
            element.style.outline = element.dataset.originalPreviewOutline;
            element.style.outlineOffset = element.dataset.originalPreviewOutlineOffset;
            element.style.backgroundColor = element.dataset.originalPreviewBackground;
            element.style.animation = '';
            
            // Clean up data attributes
            delete element.dataset.originalPreviewOutline;
            delete element.dataset.originalPreviewOutlineOffset;
            delete element.dataset.originalPreviewBackground;
          }
        });
        
        return {
          success: true,
          message: `Cleared ${previewElements.length} preview highlight${previewElements.length > 1 ? 's' : ''}`
        };
        
      } catch (error) {
        console.error('❌ Clear preview failed:', error);
        return {
          success: false,
          message: error.message
        };
      }
    }
  }

  // Initialize analyzer
  window.elementCollectorInstance = new ElementAnalyzer();
  console.log('✅ Element Collector initialized:', window.elementCollectorInstance.analysisId);

} else {
  console.log('⚠️ Element Collector already initialized, skipping re-initialization');
}