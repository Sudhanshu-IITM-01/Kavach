import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QuoteCard } from "@/components/QuoteCard";
import { RedFlagList } from "@/components/RedFlagList";
import { VerdictCard } from "@/components/VerdictCard";
import { SAMPLE_QUOTE, SAMPLE_REFUSAL } from "@/app/media-kit/samples";

describe("VerdictCard", () => {
  it.each([
    ["scam", "Scam", "border-danger-500"],
    ["suspicious", "Suspicious", "border-warn-500"],
    ["safe", "Safe", "border-safe-500"],
  ] as const)("%s shows its word and colour", (verdict, word, border) => {
    render(<VerdictCard verdict={verdict} scamProbability={0.42} scamType="DIGITAL_ARREST" />);
    const card = screen.getByTestId("verdict");
    expect(card).toHaveTextContent(word);
    expect(card).toHaveClass(border);
    expect(card).toHaveTextContent("42% scam risk");
  });

  it("names the scam type except when safe", () => {
    const { rerender } = render(<VerdictCard verdict="scam" scamProbability={0.9} scamType="DIGITAL_ARREST" />);
    expect(screen.getByText("Looks like: digital arrest")).toBeInTheDocument();
    rerender(<VerdictCard verdict="safe" scamProbability={0.1} scamType="DIGITAL_ARREST" />);
    expect(screen.queryByText(/Looks like/)).toBeNull();
  });
});

describe("RedFlagList", () => {
  it("highlights each quote with its reason", () => {
    render(<RedFlagList flags={[{ quote: "OTP बता दीजिए", reason: "Never share an OTP." }]} />);
    expect(screen.getByText("“OTP बता दीजिए”").tagName).toBe("MARK");
    expect(screen.getByText("Never share an OTP.")).toBeInTheDocument();
  });

  it("says when there are none", () => {
    render(<RedFlagList flags={[]} />);
    expect(screen.getByText("No red flags found.")).toBeInTheDocument();
  });
});

describe("QuoteCard", () => {
  it("shows price, cover, discount and trigger for a quote", () => {
    render(<QuoteCard policy={SAMPLE_QUOTE} playAudio={false} />);
    const card = screen.getByTestId("quote");
    expect(card).toHaveTextContent("₹151");
    expect(card).toHaveTextContent("₹10,000");
    expect(card).toHaveTextContent("6%");
    expect(card).toHaveTextContent("≥ 85 km/h");
    expect(card).toHaveTextContent(SAMPLE_QUOTE.quote_text);
  });

  it("shows the refusal in plain words instead of a price", () => {
    render(<QuoteCard policy={SAMPLE_REFUSAL} playAudio={false} />);
    const card = screen.getByTestId("quote");
    expect(card).toHaveTextContent("The premium would be too large a share of weekly income.");
    expect(card).not.toHaveTextContent("Weekly premium");
  });
});
