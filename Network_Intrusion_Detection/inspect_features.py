
import pandas as pd

file_path = r"C:\Users\Siddhi\OneDrive\Desktop\Network_Intrusion_Detection\dataset\UNSW_NB15\NUSW-NB15_features.csv"

features = pd.read_csv(file_path, encoding="cp1252")

print("Feature Description Shape:", features.shape)

print("\nColumn Names:")
print(features.columns.tolist())

print("\nComplete Feature Description:")
print(features.to_string(index=False))
