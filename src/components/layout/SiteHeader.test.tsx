import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LiveIndicator } from "./LiveIndicator";
import { SiteHeader } from "./SiteHeader";

afterEach(cleanup);

describe("SiteHeader", () => {
  it("shows the site name as the main heading", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Noticias Interactivas");
  });

  it("offers a theme toggle button", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("button", { name: /modo (claro|oscuro)/i })).toBeTruthy();
  });
});

describe("LiveIndicator", () => {
  it("does not claim to be live until there is a live connection", () => {
    render(<LiveIndicator />);
    expect(screen.getByRole("status").textContent).toBe("Conectando…");
  });

  it("says 'En vivo' when connected", () => {
    render(<LiveIndicator status="live" />);
    expect(screen.getByRole("status").textContent).toBe("En vivo");
  });

  it("says 'Reconectando…' while the channel is down", () => {
    render(<LiveIndicator status="reconnecting" />);
    expect(screen.getByRole("status").textContent).toBe("Reconectando…");
  });
});
