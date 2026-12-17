
import pandas as pd

file_path = r"C:\Users\Siddhi\OneDrive\Desktop\Network_Intrusion_Detection\dataset\UNSW_NB15\UNSW-NB15_1.csv"

df = pd.read_csv(file_path, header=None, low_memory=False)

print("Dataset Shape:", df.shape)

print("\nFirst 5 Records:")
print(df.head())

print("\nColumn Names:")
print(df.columns.tolist())

print("\nData Types:")
print(df.dtypes)

print("\nMissing Values:")
print(df.isnull().sum())

print("\nLast 5 Columns:")
print(df.iloc[:, -5:].head())
