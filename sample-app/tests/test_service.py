import unittest
from src.service import process_transaction

class TestService(unittest.TestCase):
    def test_process_transaction_valid(self):
        res = process_transaction("tx_123", 200.0)
        self.assertEqual(res["status"], "APPROVED")
        self.assertEqual(res["amount"], 200.0)
        self.assertEqual(res["fee"], 3.0)

    def test_process_transaction_invalid(self):
        with self.assertRaises(ValueError):
            process_transaction("tx_inv", -10.0)

if __name__ == "__main__":
    unittest.main()
