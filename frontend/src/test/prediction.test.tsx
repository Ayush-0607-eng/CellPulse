import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fixtures, mockApi, renderApp } from "./helpers";

const examplesRoute = { "/api/examples": () => ({ body: { examples: [fixtures.example] } }) };

describe("health prediction form", () => {
  it("prefills a real example and displays the prediction returned by the API", async () => {
    const { calls } = mockApi({
      ...examplesRoute,
      "/api/predict/soh": () => ({ body: fixtures.sohPrediction }),
      "/api/predict/anomaly": () => ({ body: { is_anomalous: false, anomaly_score: 0.05, interpretation: "Typical.", top_deviations: [], caveat: "Not proof of failure." } }),
    });
    renderApp("/health");
    await waitFor(() => expect(screen.getByLabelText(/discharge cycle number/i)).toHaveValue(90));
    await userEvent.click(screen.getByRole("button", { name: /predict soh/i }));
    const result = await screen.findByTestId("soh-result");
    expect(result).toHaveTextContent("84.0%");
    expect(result).toHaveTextContent("Good");
    expect(screen.getByText("Voltage lies outside the training range.")).toBeInTheDocument();
    const post = calls.find((call) => call.path === "/api/predict/soh");
    expect(JSON.parse(String(post?.init?.body)).cycle_number).toBe(90);
  });

  it("blocks submission and marks fields when values are missing or out of range", async () => {
    const { calls } = mockApi(examplesRoute);
    renderApp("/health");
    const voltage = await screen.findByLabelText(/^mean voltage/i);
    await userEvent.clear(voltage);
    await userEvent.type(voltage, "9");
    await userEvent.click(screen.getByRole("button", { name: /predict soh/i }));
    expect(await screen.findByText(/must be between 2.01 and 4.49/i)).toBeInTheDocument();
    expect(voltage).toHaveAttribute("aria-invalid", "true");
    expect(calls.some((call) => call.path === "/api/predict/soh")).toBe(false);
  });

  it("maps server validation errors to fields and shows a toast", async () => {
    mockApi({
      ...examplesRoute,
      "/api/predict/soh": () => ({ status: 422, body: { error: { code: "validation_error", message: "Invalid", details: [{ field: "min_voltage", message: "min_voltage cannot exceed mean_voltage" }] } } }),
    });
    renderApp("/health");
    await screen.findByDisplayValue("90");
    await userEvent.click(screen.getByRole("button", { name: /predict soh/i }));
    expect(await screen.findByText("min_voltage cannot exceed mean_voltage")).toBeInTheDocument();
    expect(await screen.findByText("Invalid")).toBeInTheDocument();
  });

  it("reports a network failure without crashing", async () => {
    mockApi({ ...examplesRoute });
    renderApp("/health");
    await screen.findByDisplayValue("90");
    await userEvent.click(screen.getByRole("button", { name: /predict soh/i }));
    expect(await screen.findByText(/Unmocked route/)).toBeInTheDocument();
  });

  it("clears the form only after the hold-to-confirm gesture completes", async () => {
    mockApi(examplesRoute);
    renderApp("/health");
    await screen.findByDisplayValue("90");
    const clear = screen.getByRole("button", { name: /clear form/i });
    await userEvent.pointer({ keys: "[MouseLeft>]", target: clear });
    await userEvent.pointer({ keys: "[/MouseLeft]" });
    expect(screen.getByDisplayValue("90")).toBeInTheDocument();
    await userEvent.pointer({ keys: "[MouseLeft>]", target: clear });
    await waitFor(() => expect(screen.getByLabelText(/discharge cycle number/i)).toHaveValue(null), { timeout: 2500 });
  });
});

describe("remaining useful life form", () => {
  it("shows estimate, range and limitations", async () => {
    mockApi({ ...examplesRoute, "/api/predict/rul": () => ({ body: fixtures.rulPrediction }) });
    renderApp("/rul");
    await screen.findByDisplayValue("1.7");
    await userEvent.click(screen.getByRole("button", { name: /estimate rul/i }));
    const result = await screen.findByTestId("rul-result");
    expect(result).toHaveTextContent("18");
    expect(result).toHaveTextContent("0–40 cycles");
    expect(result).toHaveTextContent("not a failure date");
    expect(result).toHaveTextContent("An estimate, not a failure date.");
    expect(result).toHaveTextContent("Actual remaining cycles for this real cell: 35");
  });
});

describe("explainability page", () => {
  it("requests and renders an individual explanation", async () => {
    const { calls } = mockApi({
      ...examplesRoute,
      "/api/metrics": () => ({ body: fixtures.metrics }),
      "/api/explain": () => ({ body: { task: "SOH", model_name: "Ridge Regression", prediction: 84, base_value: 80, method: "SHAP Permutation explainer", contributions: [{ feature: "mean_voltage", label: "Mean discharge voltage (V)", value: 3.5, shap_value: 3.2 }] } }),
    });
    renderApp("/explain");
    expect(await screen.findByTestId("explanation-result")).toHaveTextContent("SHAP Permutation explainer");
    const body = JSON.parse(String(calls.find((call) => call.path === "/api/explain")?.init?.body));
    expect(body.task).toBe("SOH");
    expect(body.soh_input.cycle_number).toBe(90);
  });
});
