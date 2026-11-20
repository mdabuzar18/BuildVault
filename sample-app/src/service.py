"""
BuildVault Sample Service — Microservice Example for CI/CD Provenance Pipeline
"""

def process_transaction(transaction_id: str, amount: float) -> dict:
    if amount <= 0:
        raise ValueError("Transaction amount must be positive")
    return {
        "status": "APPROVED",
        "transaction_id": transaction_id,
        "amount": amount,
        "fee": round(amount * 0.015, 2)
    }

if __name__ == "__main__":
    print("BuildVault Sample Service v1.0.0 initialized.")
    result = process_transaction("tx_998822", 150.00)
    print(f"Sample run: {result}")
