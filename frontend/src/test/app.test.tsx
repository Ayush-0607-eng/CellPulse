import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fixtures, mockApi, overviewRoutes, renderApp } from "./helpers";

describe("application shell", () => {
  it("renders the overview with statistics read from the API", async () => {
    mockApi(overviewRoutes());
    renderApp("/");
    expect(screen.getByRole("heading", { level: 1, name: "EV Battery Intelligence" })).toBeInTheDocument();
    expect(await screen.findByText("Battery cells evaluated")).toBeInTheDocument();
    expect(screen.getByText("336")).toBeInTheDocument();
    expect(screen.getAllByText("Ridge Regression").length).toBeGreaterThan(0);
    expect(screen.getByText(/not acquired/)).toBeInTheDocument();
  });

  it("shows a loading skeleton before data arrives", () => {
    mockApi({
      "/api/datasets": () => ({ body: fixtures.datasets }),
      "/api/metrics": () => ({ body: fixtures.metrics }),
      "/api/datasets/trends": () => ({ body: fixtures.trends }),
      "/api/models": () => ({ body: fixtures.models }),
    });
    renderApp("/");
    expect(screen.getAllByRole("status", { name: /loading/i }).length).toBeGreaterThan(0);
  });

  it("shows an honest error state when results are unavailable", async () => {
    mockApi({
      "/api/datasets": () => ({ status: 503, body: { error: { code: "models_unavailable", message: "Report not available." } } }),
      "/api/metrics": () => ({ status: 503, body: { error: { code: "models_unavailable", message: "Report not available." } } }),
      "/api/datasets/trends": () => ({ status: 503, body: { error: { code: "models_unavailable", message: "Report not available." } } }),
      "/api/models": () => ({ status: 503, body: { error: { code: "models_unavailable", message: "Report not available." } } }),
    });
    renderApp("/");
    expect((await screen.findAllByText("Trained results are not available")).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /try again/i }).length).toBeGreaterThan(0);
  });

  it("navigates between pages from the sidebar", async () => {
    mockApi({ ...overviewRoutes(), "/api/examples": () => ({ body: { examples: [fixtures.example] } }) });
    renderApp("/");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    await userEvent.click(within(nav).getByRole("link", { name: /battery health/i }));
    expect(await screen.findByRole("heading", { name: "Battery Health Prediction" }, { timeout: 4000 })).toBeInTheDocument();
    await userEvent.click(within(nav).getByRole("link", { name: /about/i }));
    expect(await screen.findByRole("heading", { name: "About the project" }, { timeout: 4000 })).toBeInTheDocument();
  });

  it("switches between dark and light themes", async () => {
    mockApi(overviewRoutes());
    renderApp("/");
    const toggles = screen.getAllByRole("switch");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    await userEvent.click(toggles[0]);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(toggles[0]).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggles[0]);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("opens and closes the mobile navigation menu", async () => {
    mockApi(overviewRoutes());
    renderApp("/");
    await userEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const menu = await screen.findByRole("navigation", { name: "Mobile navigation" });
    expect(within(menu).getAllByRole("link")).toHaveLength(7);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "Mobile navigation" })).not.toBeInTheDocument());
  });

  it("shows a not-found state for unknown routes", () => {
    mockApi({});
    renderApp("/nope");
    expect(screen.getByText("Page not found")).toBeInTheDocument();
  });
});
