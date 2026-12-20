import numpy as np

from ml.data_collection.nasa_loader import signals_frame


def extract_battery_metadata(battery_id: str, cycles: list[dict]) -> dict:
    discharges = [c for c in cycles if c["cycle_type"] == "discharge"]
    capacities = np.array([float(np.squeeze(c["data"]["Capacity"])) for c in discharges])
    start_times = [c["start_time"] for c in cycles]
    sample_rates = [signals_frame(c)["Time"].diff().median() for c in discharges[:5]]
    cutoff_voltages = [float(signals_frame(c)["Voltage_measured"].min()) for c in discharges]
    return {
        "battery_id": battery_id,
        "total_records": len(cycles),
        "charge_cycles": sum(c["cycle_type"] == "charge" for c in cycles),
        "discharge_cycles": len(discharges),
        "impedance_cycles": sum(c["cycle_type"] == "impedance" for c in cycles),
        "ambient_temperature_c": sorted({c["ambient_temperature"] for c in cycles}),
        "first_record": min(start_times).isoformat(),
        "last_record": max(start_times).isoformat(),
        "initial_capacity_ah": float(capacities[0]),
        "final_capacity_ah": float(capacities[-1]),
        "min_capacity_ah": float(capacities.min()),
        "max_capacity_ah": float(capacities.max()),
        "median_sampling_interval_s": float(np.nanmedian(sample_rates)),
        "typical_discharge_cutoff_voltage_v": float(np.median(cutoff_voltages)),
    }
