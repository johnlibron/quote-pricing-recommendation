import { render, screen } from "@testing-library/react";
import { CalibrationChart } from "./CalibrationChart";

test("lists each calibration bin in its table", () => {
  render(
    <CalibrationChart
      points={[
        { predicted: 0.25, actual: 0.22, quotes: 247 },
        { predicted: 0.75, actual: 0.77, quotes: 537 },
      ]}
    />,
  );
  expect(screen.getByRole("img", { name: /Calibration chart/ })).toBeInTheDocument();
  const table = screen.getByRole("table", { hidden: true });
  expect(table).toHaveTextContent("75%");
  expect(table).toHaveTextContent("77%");
  expect(table).toHaveTextContent("537");
});
