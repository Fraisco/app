#!/usr/bin/env python3
"""
Backend API Testing for MegaBus Recargas
Tests all endpoints with proper flow simulation
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class MegaBusAPITester:
    def __init__(self, base_url="https://easy-tapnpay.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.user_data = {}
        self.card_data = {}
        self.topup_data = {}
        self.pse_data = {}

    def log(self, message: str, level: str = "INFO"):
        """Log test messages"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")

    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, 
                 data: Optional[Dict] = None, headers: Optional[Dict] = None) -> tuple[bool, Dict]:
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        self.log(f"Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}", "PASS")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}", "FAIL")
                try:
                    error_data = response.json()
                    self.log(f"   Error: {error_data}", "FAIL")
                except:
                    self.log(f"   Response: {response.text[:200]}", "FAIL")
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Exception: {str(e)}", "FAIL")
            return False, {}

    def test_health_check(self):
        """Test API health"""
        success, response = self.run_test("API Health Check", "GET", "", 200)
        return success

    def test_register(self):
        """Test user registration"""
        timestamp = datetime.now().strftime("%H%M%S")
        self.user_data = {
            "email": f"test_{timestamp}@megabus.test",
            "password": "TestPass123!",
            "full_name": f"Test User {timestamp}",
            "accept_privacy": True
        }
        
        success, response = self.run_test(
            "User Registration", 
            "POST", 
            "auth/register", 
            200,
            data=self.user_data
        )
        
        if success:
            self.log(f"   Registered user: {response.get('email')}")
        
        return success

    def test_login(self):
        """Test user login"""
        login_data = {
            "email": self.user_data["email"],
            "password": self.user_data["password"]
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.log(f"   Token obtained: {self.token[:20]}...")
            return True
        
        return False

    def test_auth_me(self):
        """Test /auth/me endpoint"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        
        if success:
            self.log(f"   User: {response.get('full_name')} ({response.get('email')})")
        
        return success

    def test_create_card(self):
        """Test card creation"""
        timestamp = datetime.now().strftime("%H%M%S")
        card_data = {
            "card_number": f"123456789{timestamp}",
            "alias": f"Test Card {timestamp}"
        }
        
        success, response = self.run_test(
            "Create Card",
            "POST",
            "cards",
            200,
            data=card_data
        )
        
        if success:
            self.card_data = response
            self.log(f"   Card created: {response.get('id')} - ****{response.get('card_number', '')[-4:]}")
        
        return success

    def test_list_cards(self):
        """Test listing cards"""
        success, response = self.run_test(
            "List Cards",
            "GET",
            "cards",
            200
        )
        
        if success:
            self.log(f"   Found {len(response)} cards")
        
        return success

    def test_get_balance(self):
        """Test getting card balance"""
        if not self.card_data.get('id'):
            self.log("❌ No card available for balance test", "FAIL")
            return False
            
        success, response = self.run_test(
            "Get Card Balance",
            "GET",
            f"balance/{self.card_data['id']}",
            200
        )
        
        if success:
            self.log(f"   Balance: ${response.get('balance_cop', 0):,} COP")
        
        return success

    def test_initiate_topup(self):
        """Test topup initiation"""
        if not self.card_data.get('id'):
            self.log("❌ No card available for topup test", "FAIL")
            return False
            
        topup_data = {
            "card_id": self.card_data['id'],
            "amount_cop": 10000,
            "bank": "Bancolombia"
        }
        
        success, response = self.run_test(
            "Initiate Topup",
            "POST",
            "topups/initiate",
            200,
            data=topup_data
        )
        
        if success:
            self.topup_data = response.get('topup', {})
            self.pse_data = response.get('pse', {})
            self.log(f"   Topup ID: {self.topup_data.get('id')}")
            self.log(f"   PSE Reference: {self.pse_data.get('reference')}")
            self.log(f"   Status: {self.topup_data.get('status')}")
        
        return success

    def test_pse_mock_approve(self):
        """Test PSE mock approval"""
        if not self.pse_data.get('id'):
            self.log("❌ No PSE transaction available for approval test", "FAIL")
            return False
            
        approve_data = {
            "pse_transaction_id": self.pse_data['id'],
            "approve": True
        }
        
        success, response = self.run_test(
            "PSE Mock Approve",
            "POST",
            "pse/mock/approve",
            200,
            data=approve_data
        )
        
        if success:
            self.topup_data = response
            self.log(f"   New status: {response.get('status')}")
        
        return success

    def test_send_to_operator(self):
        """Test sending topup to operator (mock)"""
        if not self.topup_data.get('id'):
            self.log("❌ No topup available for operator test", "FAIL")
            return False
            
        success, response = self.run_test(
            "Send to Operator (Mock)",
            "POST",
            f"topups/{self.topup_data['id']}/send-to-operator",
            200
        )
        
        if success:
            self.topup_data = response
            operator_ref = response.get('operator_payload', {}).get('mock_operator_reference')
            self.log(f"   Status: {response.get('status')}")
            self.log(f"   Operator Ref: {operator_ref}")
        
        return success

    def test_mark_applied(self):
        """Test marking topup as applied (mock)"""
        if not self.topup_data.get('id'):
            self.log("❌ No topup available for applied test", "FAIL")
            return False
            
        success, response = self.run_test(
            "Mark Applied (Mock)",
            "POST",
            f"topups/{self.topup_data['id']}/mark-applied",
            200
        )
        
        if success:
            self.topup_data = response
            self.log(f"   Final status: {response.get('status')}")
        
        return success

    def test_list_topups(self):
        """Test listing topups (history)"""
        success, response = self.run_test(
            "List Topups (History)",
            "GET",
            "topups",
            200
        )
        
        if success:
            self.log(f"   Found {len(response)} topups")
            for topup in response[:3]:  # Show first 3
                self.log(f"     - {topup.get('status')} | ${topup.get('amount_cop'):,} COP | {topup.get('pse', {}).get('reference', 'No PSE')}")
        
        return success

    def test_balance_after_topup(self):
        """Test balance after topup is applied"""
        if not self.card_data.get('id'):
            self.log("❌ No card available for final balance test", "FAIL")
            return False
            
        success, response = self.run_test(
            "Final Balance Check",
            "GET",
            f"balance/{self.card_data['id']}",
            200
        )
        
        if success:
            final_balance = response.get('balance_cop', 0)
            self.log(f"   Final balance: ${final_balance:,} COP")
            if final_balance >= 10000:  # Should have at least the topup amount
                self.log("   ✅ Balance increased correctly")
            else:
                self.log("   ⚠️  Balance may not have increased as expected")
        
        return success

    def run_full_test_suite(self):
        """Run complete test suite"""
        self.log("🚀 Starting MegaBus API Test Suite")
        self.log(f"   Base URL: {self.base_url}")
        
        # Test sequence
        tests = [
            ("API Health", self.test_health_check),
            ("User Registration", self.test_register),
            ("User Login", self.test_login),
            ("Auth Me", self.test_auth_me),
            ("Create Card", self.test_create_card),
            ("List Cards", self.test_list_cards),
            ("Get Balance", self.test_get_balance),
            ("Initiate Topup", self.test_initiate_topup),
            ("PSE Mock Approve", self.test_pse_mock_approve),
            ("Send to Operator", self.test_send_to_operator),
            ("Mark Applied", self.test_mark_applied),
            ("List Topups", self.test_list_topups),
            ("Final Balance", self.test_balance_after_topup),
        ]
        
        failed_tests = []
        
        for test_name, test_func in tests:
            try:
                if not test_func():
                    failed_tests.append(test_name)
                    # Continue with other tests even if one fails
            except Exception as e:
                self.log(f"❌ {test_name} - Exception: {str(e)}", "FAIL")
                failed_tests.append(test_name)
        
        # Summary
        self.log("\n" + "="*60)
        self.log("📊 TEST SUMMARY")
        self.log(f"   Tests run: {self.tests_run}")
        self.log(f"   Tests passed: {self.tests_passed}")
        self.log(f"   Success rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if failed_tests:
            self.log(f"   Failed tests: {', '.join(failed_tests)}")
        else:
            self.log("   🎉 All tests passed!")
        
        return len(failed_tests) == 0

def main():
    """Main test execution"""
    tester = MegaBusAPITester()
    
    try:
        success = tester.run_full_test_suite()
        return 0 if success else 1
    except KeyboardInterrupt:
        print("\n⚠️  Tests interrupted by user")
        return 1
    except Exception as e:
        print(f"\n❌ Test suite failed with exception: {e}")
        return 1

if __name__ == "__main__":
    sys.exit(main())