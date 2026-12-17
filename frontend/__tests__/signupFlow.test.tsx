import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignupFlow, type SignupFlowProps } from "@/components/SignupFlow";
import { ApiError } from "@/lib/apiClient";

afterEach(cleanup);

function setup(overrides: Partial<SignupFlowProps> = {}) {
  const confirm = vi.fn().mockResolvedValue("id-token");
  const props: SignupFlowProps = {
    countryCode: "+91",
    pinMinLength: 4,
    pinMaxLength: 6,
    sendOtp: vi.fn().mockResolvedValue(confirm),
    register: vi.fn().mockResolvedValue(undefined),
    onDone: vi.fn(),
    ...overrides,
  };
  render(<SignupFlow {...props} />);
  return { props, confirm };
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = async (name: RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

async function reachDetails() {
  type("Mobile number", "9000000001");
  await click(/send code/i);
  type("One-time code", "123456");
  await click(/verify/i);
}

describe("SignupFlow", () => {
  it("goes phone → OTP → details and registers with the verified token", async () => {
    const { props, confirm } = setup();
    await reachDetails();
    expect(props.sendOtp).toHaveBeenCalledWith("+919000000001", "recaptcha-container");
    expect(confirm).toHaveBeenCalledWith("123456");

    type("Your name", "Sabitri");
    type("Choose a 4–6 digit PIN", "1234");
    type("Repeat PIN", "1234");
    type("Family name", "Behera");
    type("District", "Puri");
    await click(/create account/i);

    expect(props.register).toHaveBeenCalledWith({
      firebase_id_token: "id-token",
      name: "Sabitri",
      pin: "1234",
      family: { name: "Behera", district: "Puri", preferred_language: "hi" },
    });
    expect(props.onDone).toHaveBeenCalled();
  });

  it("keeps create disabled while the PINs differ", async () => {
    setup();
    await reachDetails();
    type("Your name", "Sabitri");
    type("Choose a 4–6 digit PIN", "1234");
    type("Repeat PIN", "1235");
    type("Family name", "Behera");
    type("District", "Puri");
    expect(screen.getByRole("button", { name: /create account/i }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/don.t match/)).toBeTruthy();
  });

  it("shows a friendly message for a wrong OTP", async () => {
    const confirm = vi.fn().mockRejectedValue({ code: "auth/invalid-verification-code" });
    setup({ sendOtp: vi.fn().mockResolvedValue(confirm) });
    await reachDetails();
    expect(screen.getByRole("alert").textContent).toMatch(/code is wrong/);
  });

  it("shows the backend message when the phone is taken", async () => {
    setup({ register: vi.fn().mockRejectedValue(new ApiError("AUTH_PHONE_TAKEN", 409, "r")) });
    await reachDetails();
    type("Your name", "Sabitri");
    type("Choose a 4–6 digit PIN", "1234");
    type("Repeat PIN", "1234");
    type("Family name", "Behera");
    type("District", "Puri");
    await click(/create account/i);
    expect(screen.getByRole("alert").textContent).toMatch(/already registered/i);
  });
});
