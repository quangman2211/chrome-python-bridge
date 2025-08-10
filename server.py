#!/usr/bin/env python3
"""
Chrome-Python Bridge Server
Simple HTTP server for communication between Chrome Extension and Python
"""

import json
import time
import uuid
import logging
from datetime import datetime
from typing import Dict, List, Optional, Any
from queue import Queue, Empty
import asyncio

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Pydantic models
class DOMCommand(BaseModel):
    """Command to execute in browser DOM"""
    action: str
    selector: Optional[str] = None
    value: Optional[str] = None
    attributes: Optional[Dict[str, Any]] = None
    options: Optional[Dict[str, Any]] = None

class CommandResponse(BaseModel):
    """Response from command execution"""
    command_id: str
    success: bool
    result: Optional[Any] = None
    error: Optional[str] = None
    timestamp: str

class PageEvent(BaseModel):
    """Event from browser page"""
    event_type: str
    page_url: str
    data: Optional[Dict[str, Any]] = None
    timestamp: str

class ExtensionMessage(BaseModel):
    """Message from Chrome Extension"""
    message_type: str
    payload: Dict[str, Any]
    tab_id: Optional[int] = None
    timestamp: Optional[str] = None

class HeartbeatData(BaseModel):
    """Heartbeat data from extension"""
    timestamp: int
    status: str
    health: Optional[Dict[str, Any]] = None

# Main application
class ChromePythonBridge:
    def __init__(self):
        self.app = FastAPI(
            title="Chrome-Python Bridge",
            description="Bridge for Chrome Extension and Python communication",
            version="1.0.0"
        )
        
        # Command queue for extension to fetch
        self.command_queue = Queue()
        self.pending_commands = {}
        self.command_results = {}
        
        # Event storage
        self.page_events = []
        
        # Extension connection tracking
        self.extension_connections = {}
        self.last_heartbeat = None
        self.connection_stats = {
            'total_commands': 0,
            'successful_commands': 0,
            'failed_commands': 0,
            'uptime_start': datetime.now(),
            'last_activity': None
        }
        
        self._setup_cors()
        self._setup_routes()
        
    def _setup_cors(self):
        """Configure CORS for Chrome Extension"""
        self.app.add_middleware(
            CORSMiddleware,
            allow_origins=["*"],  # Chrome extensions have unique origins
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    
    def _setup_routes(self):
        """Setup API routes"""
        
        @self.app.get("/")
        async def root():
            """Root endpoint"""
            return {
                "name": "Chrome-Python Bridge",
                "status": "running",
                "endpoints": [
                    "/health",
                    "/api/execute",
                    "/api/commands",
                    "/api/events",
                    "/api/results/{command_id}",
                    "/docs"
                ]
            }
        
        @self.app.get("/health")
        async def health():
            """Health check"""
            return {
                "status": "healthy",
                "timestamp": datetime.now().isoformat(),
                "queue_size": self.command_queue.qsize(),
                "pending_commands": len(self.pending_commands)
            }
        
        @self.app.post("/api/execute")
        async def execute_command(command: DOMCommand):
            """Execute a DOM command"""
            command_id = str(uuid.uuid4())
            
            # Create command package
            cmd_package = {
                "id": command_id,
                "command": command.dict(),
                "timestamp": datetime.now().isoformat()
            }
            
            # Add to queue and tracking
            self.command_queue.put(cmd_package)
            self.pending_commands[command_id] = cmd_package
            
            logger.info(f"Command queued: {command_id} - {command.action}")
            
            # Wait for result (with timeout)
            result = await self._wait_for_result(command_id, timeout=30)
            
            return CommandResponse(
                command_id=command_id,
                success=result.get("success", False),
                result=result.get("data"),
                error=result.get("error"),
                timestamp=datetime.now().isoformat()
            )
        
        @self.app.get("/api/commands")
        async def get_commands():
            """Get pending commands for extension"""
            commands = []
            
            # Get up to 10 commands
            for _ in range(10):
                try:
                    cmd = self.command_queue.get_nowait()
                    commands.append(cmd)
                except Empty:
                    break
            
            return {"commands": commands}
        
        @self.app.post("/api/results/{command_id}")
        async def report_result(command_id: str, result: Dict[str, Any]):
            """Report command execution result"""
            if command_id in self.pending_commands:
                self.command_results[command_id] = {
                    "success": result.get("success", False),
                    "data": result.get("data"),
                    "error": result.get("error"),
                    "timestamp": datetime.now().isoformat()
                }
                
                # Clean up
                del self.pending_commands[command_id]
                
                logger.info(f"Result received for command: {command_id}")
                return {"status": "received"}
            
            raise HTTPException(status_code=404, detail="Command not found")
        
        @self.app.post("/api/events")
        async def receive_event(event: PageEvent):
            """Receive events from extension"""
            self.page_events.append(event.dict())
            
            # Keep only last 100 events
            if len(self.page_events) > 100:
                self.page_events = self.page_events[-100:]
            
            logger.info(f"Event received: {event.event_type} from {event.page_url}")
            return {"status": "received"}
        
        @self.app.get("/api/events")
        async def get_events(limit: int = 10):
            """Get recent events"""
            return {"events": self.page_events[-limit:]}
        
        @self.app.post("/api/heartbeat")
        async def receive_heartbeat(heartbeat: HeartbeatData):
            """Receive heartbeat from extension"""
            self.last_heartbeat = {
                'timestamp': heartbeat.timestamp,
                'status': heartbeat.status,
                'health': heartbeat.health,
                'received_at': datetime.now().isoformat()
            }
            self.connection_stats['last_activity'] = datetime.now()
            
            logger.debug(f"Heartbeat received: {heartbeat.status}")
            return {"status": "heartbeat_received", "server_time": time.time()}
        
        @self.app.get("/api/connection/status")
        async def get_connection_status():
            """Get extension connection status"""
            current_time = datetime.now()
            is_connected = False
            
            if self.last_heartbeat:
                # Extension is connected if last heartbeat was within 30 seconds
                last_beat_time = datetime.fromisoformat(self.last_heartbeat['received_at'])
                time_diff = (current_time - last_beat_time).total_seconds()
                is_connected = time_diff < 30
            
            return {
                "connected": is_connected,
                "last_heartbeat": self.last_heartbeat,
                "connection_stats": {
                    **self.connection_stats,
                    'uptime_seconds': (current_time - self.connection_stats['uptime_start']).total_seconds()
                },
                "queue_size": self.command_queue.qsize(),
                "pending_commands": len(self.pending_commands)
            }
        
        @self.app.post("/api/message")
        async def receive_message(message: ExtensionMessage):
            """Receive general message from extension"""
            logger.info(f"Message received: {message.message_type}")
            
            # Process different message types
            if message.message_type == "page_loaded":
                return {"action": "acknowledged"}
            elif message.message_type == "element_found":
                return {"action": "proceed"}
            elif message.message_type == "error":
                logger.error(f"Extension error: {message.payload}")
                return {"action": "logged"}
            else:
                return {"action": "unknown"}
        
        @self.app.delete("/api/clear")
        async def clear_data():
            """Clear all queues and data"""
            while not self.command_queue.empty():
                self.command_queue.get()
            
            self.pending_commands.clear()
            self.command_results.clear()
            self.page_events.clear()
            
            return {"status": "cleared"}
    
    async def _wait_for_result(self, command_id: str, timeout: int = 30):
        """Wait for command result with timeout"""
        start_time = time.time()
        
        while time.time() - start_time < timeout:
            if command_id in self.command_results:
                return self.command_results.pop(command_id)
            
            await asyncio.sleep(0.1)
        
        # Timeout - remove from pending
        if command_id in self.pending_commands:
            del self.pending_commands[command_id]
        
        return {
            "success": False,
            "error": "Command execution timeout"
        }

# Python API Client
class ChromeAutomationClient:
    """Client for interacting with Chrome through the bridge"""
    
    def __init__(self, base_url: str = "http://127.0.0.1:8000"):
        self.base_url = base_url
        self._check_connection()
    
    def _check_connection(self):
        """Check if server is running"""
        import requests
        try:
            response = requests.get(f"{self.base_url}/health")
            if response.status_code != 200:
                raise Exception("Server not healthy")
            logger.info("Connected to Chrome-Python Bridge")
        except Exception as e:
            logger.error(f"Cannot connect to server: {e}")
            raise
    
    def click(self, selector: str, options: Dict[str, Any] = None) -> Dict[str, Any]:
        """Click an element"""
        return self._execute_command("click", selector=selector, options=options)
    
    def type_text(self, selector: str, text: str, clear: bool = True) -> Dict[str, Any]:
        """Type text into an element"""
        options = {"clear": clear}
        return self._execute_command("type", selector=selector, value=text, options=options)
    
    def get_text(self, selector: str) -> str:
        """Get text from an element"""
        result = self._execute_command("get_text", selector=selector)
        return result.get("result", {}).get("text", "")
    
    def get_attribute(self, selector: str, attribute: str) -> str:
        """Get attribute value from an element"""
        result = self._execute_command("get_attribute", selector=selector, 
                                     attributes={"name": attribute})
        return result.get("result", {}).get("value", "")
    
    def execute_script(self, script: str) -> Any:
        """Execute JavaScript in the page"""
        result = self._execute_command("execute_script", value=script)
        
        # Handle different response structures
        if result is None:
            return None
            
        # If result has 'result' key, try to get the actual data
        if isinstance(result, dict):
            # Try nested result structure: result.data.result
            if 'data' in result and isinstance(result['data'], dict):
                return result['data'].get('result')
            # Try direct result structure: result.result  
            elif 'result' in result:
                return result['result']
            # Return the whole result if no nested structure
            else:
                return result
        
        return result
    
    def navigate(self, url: str) -> Dict[str, Any]:
        """Navigate to a URL"""
        return self._execute_command("navigate", value=url)
    
    def wait_for_element(self, selector: str, timeout: int = 10) -> bool:
        """Wait for element to appear"""
        result = self._execute_command("wait_for_element", 
                                     selector=selector,
                                     options={"timeout": timeout})
        return result.get("success", False)
    
    def dispatch_event(self, selector: str, event_type: str, 
                      event_options: Dict[str, Any] = None) -> Dict[str, Any]:
        """Dispatch custom event on element"""
        return self._execute_command("dispatch_event",
                                   selector=selector,
                                   attributes={"event_type": event_type},
                                   options=event_options or {})
    
    def _execute_command(self, action: str, **kwargs) -> Dict[str, Any]:
        """Execute a command through the bridge"""
        import requests
        
        command = {
            "action": action,
            "selector": kwargs.get("selector"),
            "value": kwargs.get("value"),
            "attributes": kwargs.get("attributes"),
            "options": kwargs.get("options")
        }
        
        response = requests.post(f"{self.base_url}/api/execute", json=command)
        
        if response.status_code == 200:
            return response.json()
        else:
            raise Exception(f"Command failed: {response.text}")

def create_app() -> FastAPI:
    """Create FastAPI application"""
    bridge = ChromePythonBridge()
    return bridge.app

if __name__ == "__main__":
    print("🌉 Chrome-Python Bridge Server")
    print("=" * 40)
    print("🚀 Starting server at http://127.0.0.1:8000")
    print("📚 API docs at http://127.0.0.1:8000/docs")
    print("=" * 40)
    
    app = create_app()
    uvicorn.run(app, host="127.0.0.1", port=8000)