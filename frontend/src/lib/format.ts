const aud = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
const compactAud = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  notation: "compact",
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat("en-AU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Australia/Sydney",
});

export const money = (value: number) => aud.format(value);
export const compactMoney = (value: number) => compactAud.format(value);
export const percent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`;
export const when = (iso: string) => dateTime.format(new Date(iso));
