import joblib
import pandas as pd
import numpy as np
from pathlib import Path

# Load trained model
BASE_DIR = Path(__file__).resolve().parent

saved_data = joblib.load(
    BASE_DIR / "models" / "xgboost_ids_model.pkl"
)

model = saved_data["model"]
features = saved_data["features"]

print("Trained XGBoost model loaded successfully!")

# Load network traffic data
data = pd.read_csv(
    BASE_DIR / "dataset" / "nids_training_sample.csv"
)

data.columns = data.columns.str.strip()

# Select only required features
X = data[features].copy()

X = X.apply(pd.to_numeric, errors="coerce")
X = X.replace([np.inf, -np.inf], np.nan)

# Predict network traffic
predictions = model.predict(X)
probabilities = model.predict_proba(X)

# Display results
results = pd.DataFrame({
    "Prediction": np.where(
        predictions == 1, "ATTACK", "NORMAL"
    ),
    "Attack_Confidence": (
        probabilities[:, 1] * 100
    ).round(2)
})

print("\nDetection Summary")
print("-----------------")
print("Total records:", len(results))
print("NORMAL:", (predictions == 0).sum())
print("ATTACK:", (predictions == 1).sum())

print("\nFirst 10 Predictions:")
print(results.head(10).to_string(index=False))

# Save results
results.to_csv(
    BASE_DIR / "detection_results.csv",
    index=False
)

print("\nDetection results saved successfully!")