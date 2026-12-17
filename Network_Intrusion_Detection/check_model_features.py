
import joblib

model_path = r"models\xgboost_ids_model.pkl"

saved_data = joblib.load(model_path)

features = saved_data["features"]

print("Total Features Expected:", len(features))

print("\nFeatures Required by XGBoost:")

for i, feature in enumerate(features, start=1):
    print(f"{i}. {feature}")