import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { options } from "@/test/fixtures";
import { DEFAULT_QUOTE, QuoteForm } from "./QuoteForm";

test("submits the quote details the user picked", async () => {
  const onSubmit = jest.fn();
  render(<QuoteForm options={options} loading={false} onSubmit={onSubmit} />);

  await userEvent.selectOptions(screen.getByLabelText("Client"), "Private client");
  await userEvent.selectOptions(screen.getByLabelText("Region"), "Remote");
  const value = screen.getByLabelText("Estimated value ($)");
  await userEvent.clear(value);
  await userEvent.type(value, "500000");
  await userEvent.click(screen.getByRole("button", { name: "Recommend a price" }));

  expect(onSubmit).toHaveBeenCalledWith({
    ...DEFAULT_QUOTE,
    client_type: "Private client",
    region: "Remote",
    property_value: 500000,
  });
});

test("shows the target win rate as a percentage", () => {
  render(<QuoteForm options={options} loading={false} onSubmit={jest.fn()} />);
  expect(screen.getByText("70%")).toBeInTheDocument();
});

test("an emptied number field blocks submitting", async () => {
  const consoleError = jest.spyOn(console, "error");
  const onSubmit = jest.fn();
  render(<QuoteForm options={options} loading={false} onSubmit={onSubmit} />);

  await userEvent.clear(screen.getByLabelText("Turnaround (days)"));
  await userEvent.click(screen.getByRole("button", { name: "Recommend a price" }));

  expect(screen.getByLabelText("Turnaround (days)")).toHaveValue(null);
  expect(onSubmit).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});
