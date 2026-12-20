from sklearn.preprocessing import MinMaxScaler, StandardScaler

SCALER_OPTIONS = [StandardScaler(), MinMaxScaler()]
SELECTOR_K_OPTIONS = [6, "all"]

SEARCH_SPACES = {
    "Linear Regression": ("grid", {"scaler": SCALER_OPTIONS, "selector__k": SELECTOR_K_OPTIONS}),
    "Ridge Regression": (
        "grid",
        {"scaler": SCALER_OPTIONS, "selector__k": SELECTOR_K_OPTIONS, "model__alpha": [0.01, 0.1, 1.0, 10.0, 100.0]},
    ),
    "Lasso Regression": (
        "grid",
        {"scaler": SCALER_OPTIONS, "selector__k": SELECTOR_K_OPTIONS, "model__alpha": [0.0001, 0.001, 0.01, 0.1, 1.0]},
    ),
    "Support Vector Regression": (
        "grid",
        {
            "scaler": SCALER_OPTIONS,
            "model__regressor__kernel": ["rbf", "linear"],
            "model__regressor__C": [0.1, 1.0, 10.0, 100.0],
            "model__regressor__epsilon": [0.01, 0.1],
        },
    ),
    "Random Forest": (
        "random",
        {
            "model__n_estimators": [100, 200, 400],
            "model__max_depth": [3, 5, 8, None],
            "model__min_samples_leaf": [1, 3, 5],
            "model__max_features": [0.5, 1.0],
        },
    ),
    "XGBoost": (
        "random",
        {
            "model__n_estimators": [100, 200, 400],
            "model__max_depth": [2, 3, 4, 6],
            "model__learning_rate": [0.01, 0.05, 0.1, 0.2],
            "model__subsample": [0.7, 1.0],
            "model__colsample_bytree": [0.7, 1.0],
            "model__reg_lambda": [1.0, 5.0, 10.0],
        },
    ),
}
RANDOM_SEARCH_ITERATIONS = 20
