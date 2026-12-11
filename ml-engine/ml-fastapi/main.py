import joblib
import pandas as pd
from typing import List
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="ReValuate Clothing Price & Usage API")

# Allow your backend/frontend to call the API without CORS blocks
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load both model + preprocessor bundles once at startup
price_bundle = joblib.load("price_bundle.joblib")
usage_bundle = joblib.load("usage_bundle.joblib")

ORDINAL_COLS = ['stains', 'smell', 'size', 'holes']
MULTILABEL_COLS = ['cut', 'colors']
BINARY_COLS = ['season', 'pattern', 'material', 'trend', 'category', 'brand', 'type']
OTHER_COLS = ['condition', 'pilling', 'styleholes']
NUM_COLS = ['condition', 'pilling', 'stains', 'smell', 'size', 'holes']

# All 16 features from your notebook explicitly required (no silent defaults)
class GarmentInput(BaseModel):
    cut: List[str] = Field(..., min_length=1, example=["Regular", "C-collar"])
    stains: str = Field(..., example="No Stains")
    smell: str = Field(..., example="No Smell")
    season: str = Field(..., example="All")
    condition: int = Field(..., ge=1, le=5, example=4)
    pattern: str = Field(..., example="No Pattern")
    material: str = Field(..., example="100% Cotton")
    pilling: int = Field(..., ge=1, le=5, example=5)
    size: str = Field(..., example="M")
    holes: str = Field(..., example="No Holes")
    colors: List[str] = Field(..., min_length=1, example=["Black", "White"])
    trend: str = Field(..., example="No Trend")
    category: str = Field(..., example="Ladies")
    brand: str = Field(..., example="H&M")
    type: str = Field(..., example="Top")
    styleholes: bool = Field(..., example=False)

def preprocess_input(data: GarmentInput, bundle: dict) -> pd.DataFrame:
    # Normalize text casing to match notebook categories without replacing missing values
    cut_val = sorted([c.strip().title() for c in data.cut])
    colors_val = sorted([c.strip().title() for c in data.colors])

    stains_clean = data.stains.strip().lower()
    stains_val = "No Stains" if stains_clean in ("no", "none", "no stains") else stains_clean.title()

    smell_val = data.smell.strip().title()
    holes_val = data.holes.strip().title()
    season_val = data.season.strip().title()
    size_val = data.size.strip().upper()
    pattern_val = data.pattern.strip().title()
    material_val = data.material.strip().title()
    trend_val = data.trend.strip().title()
    category_val = "Ladies" if data.category.strip().title() == "Ladys" else data.category.strip().title()
    brand_val = data.brand.strip().title()
    type_val = data.type.strip().title()

    row = pd.DataFrame([{
        "condition": data.condition,
        "pilling": data.pilling,
        "styleholes": int(data.styleholes),
        "stains": stains_val,
        "smell": smell_val,
        "size": size_val,
        "holes": holes_val,
        "season": season_val,
        "pattern": pattern_val,
        "material": material_val,
        "trend": trend_val,
        "category": category_val,
        "brand": brand_val,
        "type": type_val,
    }])

    # 1. Ordinal Encoding
    df_ord = pd.DataFrame(
        bundle["ord_enc"].transform(row[ORDINAL_COLS]),
        columns=ORDINAL_COLS,
        index=row.index
    )

    # 2. MultiLabel Binarization
    mlb_dfs = []
    for col, val in [("cut", [cut_val]), ("colors", [colors_val])]:
        mlb = bundle["mlbs"][col]
        known_val = [[item for item in val[0] if item in mlb.classes_]]
        enc = mlb.transform(known_val)
        col_names = [f"{col}_{cls}" for cls in mlb.classes_]
        mlb_dfs.append(pd.DataFrame(enc, columns=col_names, index=row.index))

    # 3. Binary Encoding
    df_bin = bundle["bin_enc"].transform(row[BINARY_COLS])

    # 4. Concatenate & align exact column order
    df_final = pd.concat([row[OTHER_COLS], df_ord, *mlb_dfs, df_bin], axis=1)
    df_final = df_final.reindex(columns=bundle["feature_columns"], fill_value=0)

    # 5. MinMax Scaling on numerical/ordinal columns
    df_final[NUM_COLS] = bundle["scaler"].transform(df_final[NUM_COLS])

    return df_final

@app.get("/")
def health_check():
    return {"status": "API is running", "models": ["rf_model_price", "rf_model_usage"]}

@app.post("/predict/price")
def predict_price(garment: GarmentInput):
    features = preprocess_input(garment, price_bundle)
    model = price_bundle["model"]
    prediction = model.predict(features)[0]
    probabilities = dict(zip(model.classes_, model.predict_proba(features)[0].round(4).tolist()))
    return {
        "predicted_price_range": prediction,
        "probabilities": probabilities
    }

@app.post("/predict/usage")
def predict_usage(garment: GarmentInput):
    features = preprocess_input(garment, usage_bundle)
    model = usage_bundle["model"]
    prediction = model.predict(features)[0]
    probabilities = dict(zip(model.classes_, model.predict_proba(features)[0].round(4).tolist()))
    return {
        "predicted_usage": prediction,
        "probabilities": probabilities
    }