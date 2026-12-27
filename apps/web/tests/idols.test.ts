import { describe, expect, it } from "vitest";
import { PUBLIC_RULES } from "@champions/db";
import { changeLimitNote, newAccountNote, tooSoonMessage } from "../lib/idol-messages";
import { IDOL_RULES } from "../lib/idols";

describe("idol rules", () => {
  it("are the public ones on the site", () => {
    expect(IDOL_RULES).toBe(PUBLIC_RULES);
  });
});

describe("idol messages", () => {
  it("state the limits", () => {
    expect(newAccountNote(24)).toBe("New accounts count after 24 hours.");
    expect(changeLimitNote(3)).toBe("You can change your idol once every 3 days.");
    expect(changeLimitNote(1)).toBe("You can change your idol once every day.");
  });

  it("say nothing about a rule that is off", () => {
    expect(newAccountNote(0)).toBeNull();
    expect(changeLimitNote(0)).toBeNull();
  });

  it("give the date and time of the next change", () => {
    expect(tooSoonMessage(new Date("2026-06-04T14:30:00Z"), "Europe/London")).toBe(
      "You can change your idol again on 4 June 2026 at 15:30.",
    );
  });
});
