from sklearn.feature_selection import SelectKBest, f_regression
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import MinMaxScaler, StandardScaler

SCALER_CHOICES = {"standard": StandardScaler, "minmax": MinMaxScaler}


def numeric_preprocessing_steps(scaled: bool, select_features: bool = False, scaler: str = "standard") -> list:
    steps = [("imputer", SimpleImputer(strategy="median").set_output(transform="pandas"))]
    if scaled:
        steps.append(("scaler", SCALER_CHOICES[scaler]().set_output(transform="pandas")))
    if select_features:
        steps.append(("selector", SelectKBest(score_func=f_regression, k="all")))
    return steps


def assemble_pipeline(model, scaled: bool, select_features: bool = False) -> Pipeline:
    return Pipeline(numeric_preprocessing_steps(scaled, select_features) + [("model", model)])
