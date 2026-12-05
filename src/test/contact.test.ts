import { describe, expect, it } from "vitest";
import { HELPLINE_DISPLAY, HELPLINE_TEL, HELPLINE_WHATSAPP_URL } from "@/lib/contact";

describe("helpline contact details", () => {
  it("uses the supplied phone number for display, calls, and WhatsApp", () => {
    expect(HELPLINE_DISPLAY).toBe("+91 87676 03094");
    expect(HELPLINE_TEL).toBe("+918767603094");
    expect(HELPLINE_WHATSAPP_URL).toBe("https://wa.me/918767603094");
  });
});