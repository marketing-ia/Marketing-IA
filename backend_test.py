#!/usr/bin/env python3
"""
Backend API Testing for Call Assistant
Tests all API endpoints with proper authentication
"""

import requests
import sys
import json
from datetime import datetime, timezone, timedelta
import uuid
import subprocess
import os

class CallAssistantAPITester:
    def __init__(self, base_url="https://call-assistant-44.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        # Use both Authorization header and cookies for session token
        cookies = {}
        if self.session_token:
            test_headers['Authorization'] = f'Bearer {self.session_token}'
            cookies['session_token'] = self.session_token
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, cookies=cookies, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, cookies=cookies, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, cookies=cookies, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, cookies=cookies, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f", Expected: {expected_status}"
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:200]}"

            self.log_test(name, success, details)
            
            if success:
                try:
                    return response.json()
                except:
                    return {}
            return None

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return None

    def create_test_user_session(self):
        """Create test user and session in MongoDB"""
        print("\n🔧 Using existing test user and session...")
        
        # Use the session token we created manually that works
        self.user_id = "test-user-1775769263520"
        self.session_token = "test_session_1775769263520"
        
        print(f"✅ Using test user: {self.user_id}")
        print(f"✅ Using session token: {self.session_token}")
        return True

    def cleanup_test_data(self):
        """Clean up test data from MongoDB"""
        print("\n🧹 Cleaning up test data...")
        
        try:
            mongo_commands = f"""
use test_database;
db.users.deleteOne({{user_id: "{self.user_id}"}});
db.user_sessions.deleteOne({{session_token: "{self.session_token}"}});
db.contacts.deleteMany({{created_by: "{self.user_id}"}});
db.ai_agents.deleteMany({{created_by: "{self.user_id}"}});
db.calls.deleteMany({{created_by: "{self.user_id}"}});
"""
            
            result = subprocess.run(
                ['mongosh', 'test_database', '--eval', mongo_commands],
                capture_output=True,
                text=True,
                timeout=30
            )
            
            if result.returncode == 0:
                print("✅ Test data cleaned up")
            else:
                print(f"⚠️ Cleanup warning: {result.stderr}")
                
        except Exception as e:
            print(f"⚠️ Cleanup error: {str(e)}")

    def test_health_endpoints(self):
        """Test health and root endpoints"""
        print("\n📊 Testing Health Endpoints...")
        
        # Test root endpoint
        self.run_test("Root endpoint", "GET", "api/", 200)
        
        # Test health endpoint
        self.run_test("Health check", "GET", "api/health", 200)

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Auth Endpoints...")
        
        # Test /auth/me with valid session
        self.run_test("Get current user", "GET", "api/auth/me", 200)
        
        # Skip logout test to preserve session for other tests
        # self.run_test("Logout", "POST", "api/auth/logout", 200)

    def test_contacts_endpoints(self):
        """Test contacts CRUD operations"""
        print("\n👥 Testing Contacts Endpoints...")
        
        # List contacts
        self.run_test("List contacts", "GET", "api/contacts", 200)
        
        # Create contact
        contact_data = {
            "name": "Test Contact",
            "phone": "+1234567890",
            "email": "test@example.com",
            "notes": "Test contact for API testing"
        }
        response = self.run_test("Create contact", "POST", "api/contacts", 201, contact_data)
        
        if response and 'contact_id' in response:
            contact_id = response['contact_id']
            
            # Get specific contact
            self.run_test("Get contact", "GET", f"api/contacts/{contact_id}", 200)
            
            # Update contact
            update_data = {
                "name": "Updated Test Contact",
                "phone": "+1234567890",
                "email": "updated@example.com",
                "notes": "Updated notes"
            }
            self.run_test("Update contact", "PUT", f"api/contacts/{contact_id}", 200, update_data)
            
            # Delete contact
            self.run_test("Delete contact", "DELETE", f"api/contacts/{contact_id}", 200)
        
        # Test search
        self.run_test("Search contacts", "GET", "api/contacts?search=test", 200)

    def test_agents_endpoints(self):
        """Test AI agents CRUD operations"""
        print("\n🤖 Testing AI Agents Endpoints...")
        
        # List agents
        self.run_test("List agents", "GET", "api/agents", 200)
        
        # List voices
        self.run_test("List voices", "GET", "api/agents/voices/list", 200)
        
        # Create agent (admin required)
        agent_data = {
            "name": "Test Agent",
            "voice_id": "eleven_multilingual_v2",
            "purpose": "Test agent for API testing",
            "description": "This is a test agent"
        }
        response = self.run_test("Create agent", "POST", "api/agents", 201, agent_data)
        
        if response and 'agent_id' in response:
            agent_id = response['agent_id']
            
            # Get specific agent
            self.run_test("Get agent", "GET", f"api/agents/{agent_id}", 200)
            
            # Update agent
            update_data = {
                "name": "Updated Test Agent",
                "voice_id": "eleven_multilingual_v2",
                "purpose": "Updated purpose",
                "description": "Updated description"
            }
            self.run_test("Update agent", "PUT", f"api/agents/{agent_id}", 200, update_data)
            
            # Delete agent
            self.run_test("Delete agent", "DELETE", f"api/agents/{agent_id}", 200)

    def test_calls_endpoints(self):
        """Test calls endpoints"""
        print("\n📞 Testing Calls Endpoints...")
        
        # List calls
        self.run_test("List calls", "GET", "api/calls", 200)
        
        # Test with filters
        self.run_test("List calls with status filter", "GET", "api/calls?status=pending", 200)
        self.run_test("List calls with limit", "GET", "api/calls?limit=5", 200)

    def test_dashboard_endpoints(self):
        """Test dashboard endpoints"""
        print("\n📈 Testing Dashboard Endpoints...")
        
        # Get dashboard stats
        self.run_test("Get dashboard stats", "GET", "api/dashboard/stats", 200)
        
        # Test with date filters
        start_date = (datetime.now() - timedelta(days=7)).isoformat()
        end_date = datetime.now().isoformat()
        self.run_test("Get dashboard stats with date filter", "GET", 
                     f"api/dashboard/stats?start_date={start_date}&end_date={end_date}", 200)

    def test_users_endpoints(self):
        """Test users endpoints (admin only)"""
        print("\n👤 Testing Users Endpoints...")
        
        # List users
        self.run_test("List users", "GET", "api/users", 200)

    def test_settings_endpoints(self):
        """Test settings endpoints"""
        print("\n⚙️ Testing Settings Endpoints...")
        
        # Get settings (admin required)
        self.run_test("Get settings", "GET", "api/settings", 200)
        
        # List phone numbers
        self.run_test("List phone numbers", "GET", "api/settings/phone-numbers", 200)

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Call Assistant API Tests")
        print(f"🌐 Base URL: {self.base_url}")
        
        # Create test user and session
        if not self.create_test_user_session():
            print("❌ Failed to create test user. Exiting.")
            return False
        
        try:
            # Run all test suites
            self.test_health_endpoints()
            self.test_auth_endpoints()
            self.test_contacts_endpoints()
            self.test_agents_endpoints()
            self.test_calls_endpoints()
            self.test_dashboard_endpoints()
            self.test_users_endpoints()
            self.test_settings_endpoints()
            
        finally:
            # Always cleanup
            self.cleanup_test_data()
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"Tests run: {self.tests_run}")
        print(f"Tests passed: {self.tests_passed}")
        print(f"Tests failed: {self.tests_run - self.tests_passed}")
        print(f"Success rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test runner"""
    tester = CallAssistantAPITester()
    success = tester.run_all_tests()
    
    # Save test results
    with open('/app/test_reports/backend_test_results.json', 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'total_tests': tester.tests_run,
            'passed_tests': tester.tests_passed,
            'success_rate': (tester.tests_passed/tester.tests_run)*100 if tester.tests_run > 0 else 0,
            'results': tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())