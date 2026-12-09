"""The categories a quote is described by, and the made-up market behind the synthetic data.

The model never reads the market constants below: it only sees the quote history generated from
them, the way a real model only sees past quotes and whether each was won.
"""

CLIENT_TYPES = ["Major bank", "Regional bank", "Non-bank lender", "Mortgage broker", "Private client"]
PROPERTY_TYPES = ["House", "Unit", "Townhouse", "Vacant land", "Rural lifestyle"]
REGIONS = ["Metro", "Regional", "Remote"]
STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"]

BASE_FEE = {
    "House": 380.0,
    "Unit": 320.0,
    "Townhouse": 350.0,
    "Vacant land": 300.0,
    "Rural lifestyle": 720.0,
}
TYPICAL_VALUE = {
    "House": 950_000,
    "Unit": 620_000,
    "Townhouse": 780_000,
    "Vacant land": 450_000,
    "Rural lifestyle": 1_100_000,
}
REGION_FACTOR = {"Metro": 1.0, "Regional": 1.2, "Remote": 1.65}
STATE_FACTOR = {
    "NSW": 1.05,
    "VIC": 1.0,
    "QLD": 0.98,
    "WA": 1.02,
    "SA": 0.95,
    "TAS": 0.97,
    "ACT": 1.04,
    "NT": 1.12,
}

# How likely each client is to accept a fairly priced quote (logit at the fair fee), and how
# sharply acceptance falls as the price rises above it. Banks negotiate panel rates and walk
# away quickly; private clients care less about the exact fee.
CLIENT_BASE_LOGIT = {
    "Major bank": 1.4,
    "Regional bank": 1.2,
    "Non-bank lender": 1.0,
    "Mortgage broker": 0.9,
    "Private client": 0.7,
}
CLIENT_PRICE_SENSITIVITY = {
    "Major bank": 11.0,
    "Regional bank": 9.0,
    "Non-bank lender": 7.5,
    "Mortgage broker": 8.5,
    "Private client": 5.0,
}

PRICE_STEP = 5.0
