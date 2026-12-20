from pydantic import BaseModel, ConfigDict


class ResponseModel(BaseModel):
    model_config = ConfigDict(protected_namespaces=())


class ModelInfo(ResponseModel):
    name: str
    task: str
    selected_model: str
    training_batteries: list[str]
    holdout_battery: str
    holdout_rmse: float
    feature_count: int


class SohResponse(ResponseModel):
    predicted_soh_percent: float
    health_category: str
    category_description: str
    inputs: dict[str, float]
    model_name: str
    holdout_rmse_percentage_points: float
    explanation: list[dict]
    warnings: list[str]


class RulResponse(ResponseModel):
    predicted_remaining_cycles: int
    raw_model_output: float
    current_soh_percent: float
    end_of_life_threshold_percent: float
    degradation_rate_percent_per_cycle: float
    indicative_range_cycles: list[int]
    model_name: str
    holdout_rmse_cycles: float
    limitations: list[str]
    warnings: list[str]


class AnomalyResponse(ResponseModel):
    is_anomalous: bool
    anomaly_score: float
    interpretation: str
    top_deviations: list[dict]
    caveat: str


class ExplainResponse(ResponseModel):
    task: str
    model_name: str
    prediction: float
    base_value: float
    contributions: list[dict]
    method: str
