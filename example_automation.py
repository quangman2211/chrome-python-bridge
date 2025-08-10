#!/usr/bin/env python3
"""
Example automation scripts using Chrome-Python Bridge
"""

import time
from server import ChromeAutomationClient

class GoogleSearchAutomation:
    """Example: Automate Google search"""
    
    def __init__(self):
        self.client = ChromeAutomationClient()
    
    def search(self, query):
        """Perform a Google search"""
        print(f"🔍 Searching Google for: {query}")
        
        # Navigate to Google
        self.client.navigate("https://www.google.com")
        time.sleep(2)
        
        # Wait for search box
        if self.client.wait_for_element('input[name="q"]', timeout=5):
            # Type search query
            self.client.type_text('input[name="q"]', query)
            time.sleep(0.5)
            
            # Press Enter by dispatching event
            self.client.dispatch_event('input[name="q"]', 'keydown', {
                'key': 'Enter',
                'code': 'Enter',
                'keyCode': 13
            })
            
            print("✅ Search submitted")
            time.sleep(2)
            
            # Get search results
            results = self._get_search_results()
            return results
        else:
            print("❌ Search box not found")
            return []
    
    def _get_search_results(self):
        """Extract search results"""
        results = []
        
        # Wait for results to load
        if self.client.wait_for_element('div.g', timeout=5):
            # Execute script to get results
            script = """
                const results = [];
                document.querySelectorAll('div.g').forEach((result, index) => {
                    if (index < 5) {  // Get first 5 results
                        const titleEl = result.querySelector('h3');
                        const linkEl = result.querySelector('a');
                        const snippetEl = result.querySelector('span:not(.f)');
                        
                        if (titleEl && linkEl) {
                            results.push({
                                title: titleEl.textContent,
                                url: linkEl.href,
                                snippet: snippetEl ? snippetEl.textContent : ''
                            });
                        }
                    }
                });
                return results;
            """
            
            result = self.client.execute_script(script)
            if result and 'result' in result:
                results = result['result']
                print(f"✅ Found {len(results)} results")
        
        return results


class FormAutomation:
    """Example: Automate form filling"""
    
    def __init__(self):
        self.client = ChromeAutomationClient()
    
    def fill_form(self, form_data):
        """Fill a form with provided data"""
        print("📝 Filling form...")
        
        for field_name, value in form_data.items():
            try:
                # Try different selector strategies
                selectors = [
                    f'input[name="{field_name}"]',
                    f'input[id="{field_name}"]',
                    f'textarea[name="{field_name}"]',
                    f'select[name="{field_name}"]'
                ]
                
                filled = False
                for selector in selectors:
                    try:
                        # Check if element exists
                        element_info = self.client.get_attribute(selector, 'type')
                        if element_info.get('success'):
                            self.client.type_text(selector, value)
                            print(f"✅ Filled {field_name}: {value}")
                            filled = True
                            break
                    except:
                        continue
                
                if not filled:
                    print(f"⚠️  Could not find field: {field_name}")
                    
            except Exception as e:
                print(f"❌ Error filling {field_name}: {e}")
        
        print("📝 Form filling completed")


class WebScrapingAutomation:
    """Example: Web scraping with Chrome automation"""
    
    def __init__(self):
        self.client = ChromeAutomationClient()
    
    def scrape_page(self, url, selectors):
        """Scrape data from a webpage"""
        print(f"🕷️ Scraping: {url}")
        
        # Navigate to page
        self.client.navigate(url)
        time.sleep(2)
        
        # Wait for page to load
        if selectors.get('wait_for'):
            self.client.wait_for_element(selectors['wait_for'])
        
        # Extract data
        data = {}
        
        for key, selector in selectors.items():
            if key == 'wait_for':
                continue
                
            try:
                # Get text content
                result = self.client.get_text(selector)
                data[key] = result
                print(f"✅ Extracted {key}")
            except Exception as e:
                print(f"⚠️  Could not extract {key}: {e}")
                data[key] = None
        
        return data
    
    def scrape_table(self, table_selector):
        """Scrape table data"""
        script = f"""
            const table = document.querySelector('{table_selector}');
            if (!table) return null;
            
            const data = [];
            const headers = [];
            
            // Get headers
            table.querySelectorAll('thead th').forEach(th => {{
                headers.push(th.textContent.trim());
            }});
            
            // Get rows
            table.querySelectorAll('tbody tr').forEach(tr => {{
                const row = {{}};
                tr.querySelectorAll('td').forEach((td, index) => {{
                    const header = headers[index] || `col_${{index}}`;
                    row[header] = td.textContent.trim();
                }});
                data.push(row);
            }});
            
            return {{ headers, data }};
        """
        
        result = self.client.execute_script(script)
        return result.get('result') if result else None


# Example usage
if __name__ == "__main__":
    print("🚀 Chrome Automation Examples")
    print("=" * 40)
    
    # Example 1: Google Search
    print("\n📌 Example 1: Google Search")
    try:
        google = GoogleSearchAutomation()
        results = google.search("Python automation")
        
        print("\nSearch Results:")
        for i, result in enumerate(results, 1):
            print(f"{i}. {result.get('title', 'No title')}")
            print(f"   URL: {result.get('url', '')[:50]}...")
            print(f"   {result.get('snippet', '')[:100]}...")
            print()
    except Exception as e:
        print(f"Error: {e}")
    
    # Example 2: Form Filling
    print("\n📌 Example 2: Form Filling (demo data)")
    try:
        form_auto = FormAutomation()
        demo_data = {
            "username": "demo_user",
            "email": "demo@example.com",
            "message": "This is an automated message from Python!"
        }
        # Note: This will only work if you're on a page with these form fields
        # form_auto.fill_form(demo_data)
        print("(Skipped - navigate to a form page to test)")
    except Exception as e:
        print(f"Error: {e}")
    
    print("\n✨ Examples completed!")