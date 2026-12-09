import { render, screen } from "@testing-library/react";
import { recommendation } from "@/test/fixtures";
import { RecommendationPanel } from "./RecommendationPanel";

test("shows the price, its win chance and that the target is met", () => {
  render(<RecommendationPanel rec={recommendation()} />);
  expect(screen.getByTestId("recommended-price")).toHaveTextContent("$400");
  expect(screen.getByText("72% chance the client accepts")).toBeInTheDocument();
  expect(screen.getByText(/Meets the 70% target/)).toBeInTheDocument();
});

test("says when no price reaches the target", () => {
  render(<RecommendationPanel rec={recommendation({ target_met: false, target_win_rate: 0.99 })} />);
  expect(screen.getByText(/No price reaches 99%/)).toBeInTheDocument();
});

test("warns when the segment has too little history", () => {
  render(<RecommendationPanel rec={recommendation({ thin_segment: true, segment_size: 42 })} />);
  expect(screen.getByText(/Only 42 past quotes/)).toBeInTheDocument();
  expect(screen.getByText("Typical fee, all segments")).toBeInTheDocument();
});

test("charts carry a table of their values", () => {
  render(<RecommendationPanel rec={recommendation()} />);
  expect(screen.getAllByRole("img")).toHaveLength(2);
  const tables = screen.getAllByRole("table", { hidden: true });
  expect(tables[0]).toHaveTextContent("$450");
  expect(tables[0]).toHaveTextContent("50%");
});
