import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { AuthFrame, AuthHero, AuthPanel } from "./auth-layout";

describe("Shared authentication layout", () => {
  it("owns the full-width viewport frame and scrollable capped desktop panel", () => {
    render(
      <AuthFrame>
        <AuthPanel label="Authentication">Panel content</AuthPanel>
        <AuthHero label="Campus">Hero content</AuthHero>
      </AuthFrame>,
    );

    const frame = screen.getByRole("main");
    const panel = within(frame).getByRole("region", { name: "Authentication" });
    expect(frame).toHaveClass("flex", "h-dvh", "w-full", "overflow-hidden");
    expect(panel).toHaveClass(
      "h-full",
      "w-full",
      "lg:w-[32%]",
      "lg:min-w-[390px]",
      "lg:max-w-[480px]",
      "lg:shrink-0",
      "px-10",
      "py-8",
      "flex-col",
      "overflow-y-auto",
    );
    expect(panel).toHaveTextContent("Panel content");
    const hero = within(frame).getByRole("region", { name: "Campus" });
    expect(hero).toHaveClass(
      "h-full",
      "min-w-0",
      "flex-1",
      "hidden",
      "lg:block",
      "overflow-hidden",
      "bg-[#172B2A]",
    );
    expect(hero).not.toHaveClass("w-[68%]", "lg:w-[68%]");
    expect(hero).toHaveTextContent("Hero content");
  });

  it("preserves a page-specific hero background without changing its geometry", () => {
    render(
      <AuthHero label="Recovery" background="bg-[#134E4A]">
        Recovery content
      </AuthHero>,
    );
    expect(screen.getByRole("region", { name: "Recovery" })).toHaveClass(
      "bg-[#134E4A]",
      "min-w-0",
      "flex-1",
    );
  });
});
