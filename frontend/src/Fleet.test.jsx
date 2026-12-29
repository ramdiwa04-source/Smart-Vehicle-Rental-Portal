import React from "react";
import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Quote } from "./Fleet";
it("caps a partial day and blocks a conflicting interval", () => {
  const v = {
    daily: 900,
    hourly: 120,
    calendar: [{ pickup: "2030-01-02T00:00", dropoff: "2030-01-03T00:00" }],
  };
  const { rerender } = render(
    <Quote v={v} start="2030-01-01T13:00" end="2030-01-02T00:00" />,
  );
  expect(screen.getByText(/₹900/)).toBeTruthy();
  rerender(<Quote v={v} start="2030-01-01T13:00" end="2030-01-02T00:01" />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(/Already booked/)).toBeTruthy();
});
