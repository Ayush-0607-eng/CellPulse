from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

MAX_CYCLE_NUMBER = 5000


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", protected_namespaces=())


class SohRequest(StrictModel):
    cycle_number: int = Field(ge=1, le=MAX_CYCLE_NUMBER)
    discharge_duration_s: float = Field(gt=0, le=20000)
    mean_voltage: float = Field(gt=2.0, lt=4.5)
    min_voltage: float = Field(gt=0.5, lt=4.5)
    voltage_std: float = Field(ge=0, le=2.0)
    mean_current: float = Field(ge=-10, le=10)
    mean_temperature: float = Field(ge=-20, le=80)
    max_temperature: float = Field(ge=-20, le=100)
    temperature_rise: float = Field(ge=-10, le=60)
    charge_duration_s: float = Field(gt=0, le=100000)
    charge_mean_temperature: float = Field(ge=-20, le=80)
    charge_max_temperature: float = Field(ge=-20, le=100)

    @model_validator(mode="after")
    def check_consistency(self):
        if self.min_voltage > self.mean_voltage:
            raise ValueError("min_voltage cannot exceed mean_voltage")
        if self.max_temperature < self.mean_temperature:
            raise ValueError("max_temperature cannot be lower than mean_temperature")
        if self.charge_max_temperature < self.charge_mean_temperature:
            raise ValueError("charge_max_temperature cannot be lower than charge_mean_temperature")
        return self


class RulRequest(StrictModel):
    cycle_number: int = Field(ge=6, le=MAX_CYCLE_NUMBER)
    current_capacity_ah: float = Field(gt=0, le=10)
    reference_capacity_ah: float = Field(gt=0, le=10)
    previous_capacity_ah: float = Field(gt=0, le=10)
    rolling_mean_capacity_ah: float = Field(gt=0, le=10)
    capacity_five_cycles_ago_ah: float = Field(gt=0, le=10)
    mean_temperature: float = Field(ge=-20, le=80)
    max_temperature: float = Field(ge=-20, le=100)
    discharge_duration_s: float = Field(gt=0, le=20000)

    @model_validator(mode="after")
    def check_consistency(self):
        if self.max_temperature < self.mean_temperature:
            raise ValueError("max_temperature cannot be lower than mean_temperature")
        if self.current_capacity_ah > 1.5 * self.reference_capacity_ah:
            raise ValueError("current_capacity_ah is implausibly large compared with reference_capacity_ah")
        return self


class AnomalyRequest(StrictModel):
    mean_voltage: float = Field(gt=2.0, lt=4.5)
    min_voltage: float = Field(gt=0.5, lt=4.5)
    voltage_std: float = Field(ge=0, le=2.0)
    mean_temperature: float = Field(ge=-20, le=80)
    max_temperature: float = Field(ge=-20, le=100)
    temperature_rise: float = Field(ge=-10, le=60)
    discharge_duration_s: float = Field(gt=0, le=20000)
    charge_duration_s: float = Field(gt=0, le=100000)


class ExplainRequest(StrictModel):
    task: Literal["SOH", "RUL"]
    soh_input: SohRequest | None = None
    rul_input: RulRequest | None = None

    @model_validator(mode="after")
    def check_matching_input(self):
        if self.task == "SOH" and self.soh_input is None:
            raise ValueError("soh_input is required when task is SOH")
        if self.task == "RUL" and self.rul_input is None:
            raise ValueError("rul_input is required when task is RUL")
        return self
