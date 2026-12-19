import { describe, expect, it } from "vitest";
import { serverClockNow, revealReady, messageHidden, HIDDEN_MESSAGE, questionWait, botReplyWait, SENDING_MS, chatFinished, limitReached, guessCorrect, partnerOf, validMessageLimit, chatbotSystemPrompt, MAX_BOT_CONTEXT_LENGTH, validGuestName, validTestId } from "@/lib/turing";

describe("Turing shared reveal", () => {
  const completed = { status: "running" as const, guess: "bot" as const, actual_partner: "bot" as const, all_finished: true, reveal_at: "2026-12-19T07:00:00.000Z" };
  const revealTime = Date.parse(completed.reveal_at);
  it("uses elapsed monotonic time instead of fast or slow device clocks", () => {
    const anchor = { serverMs: revealTime - 5000, receivedMs: 1234 };
    expect(revealReady(completed, serverClockNow(anchor, 6233))).toBe(false);
    expect(revealReady(completed, serverClockNow(anchor, 6234))).toBe(true);
  });
  it("waits until every participant has answered", () => {
    expect(revealReady({ ...completed, all_finished: false }, revealTime)).toBe(false);
    expect(revealReady(completed, revealTime)).toBe(true);
  });
  it("reveals at the same timestamp for human and chatbot participants", () => {
    for (const actual_partner of ["bot", "human"] as const) {
      expect(revealReady({ ...completed, actual_partner }, revealTime - 1)).toBe(false);
      expect(revealReady({ ...completed, actual_partner }, revealTime)).toBe(true);
    }
  });
  it("requires a saved decision and truth even if the test was ended", () => {
    expect(revealReady({ ...completed, status: "ended", guess: null }, revealTime)).toBe(false);
    expect(revealReady({ ...completed, actual_partner: null }, revealTime)).toBe(false);
    expect(revealReady({ ...completed, reveal_at: null }, revealTime)).toBe(false);
  });
  it("reveals immediately after a reload past the shared timestamp", () => {
    expect(revealReady(JSON.parse(JSON.stringify(completed)), revealTime + 60000)).toBe(true);
  });
});

describe("Turing guest registration", () => {
  it("requires a participant name", () => {
    expect(validGuestName("   ")).toBe(false);
    expect(validGuestName("Yury Slynko")).toBe(true);
  });
  it("accepts a unique test ID rather than arbitrary links", () => {
    expect(validTestId("357aa84e-66f1-4513-85b2-e1530911475b")).toBe(true);
    expect(validTestId("turing_test")).toBe(false);
  });
});

describe("Turing chatbot context", () => {
  it("adds the admin's current information to the chatbot prompt", () => {
    const result = chatbotSystemPrompt("BASE PROMPT", "Weather in Frankfurt: 8 °C, rain. Students present: 24.");
    expect(result).toContain("BASE PROMPT");
    expect(result).toContain("AKTUELLE INFORMATIONEN VOM LEHRER:\nWeather in Frankfurt: 8 °C, rain. Students present: 24.");
  });

  it("leaves the prompt unchanged when no context was entered", () => {
    expect(chatbotSystemPrompt("BASE PROMPT", "   ")).toBe("BASE PROMPT");
  });

  it("limits admin context to 8000 characters", () => {
    expect(MAX_BOT_CONTEXT_LENGTH).toBe(8000);
  });
});

describe("Turing message limit", () => {
  it("lets each participant send exactly the admin's limit of messages", () => {
    expect(limitReached(9, 10)).toBe(false);
    expect(limitReached(10, 10)).toBe(true);
  });
  it("asks the question right after the participant's own last message", () => {
    expect(chatFinished("running", 9, 10)).toBe(false);
    expect(chatFinished("running", 10, 10)).toBe(true);
  });
  it("stops the chat when the admin ends the test", () => {
    expect(chatFinished("ended", 0, 10)).toBe(true);
    expect(chatFinished("registration", 50, 10)).toBe(false);
  });
  it("accepts only whole limits from 1 to 200", () => {
    expect(validMessageLimit(0)).toBe(false);
    expect(validMessageLimit(2.5)).toBe(false);
    expect(validMessageLimit(200)).toBe(true);
    expect(validMessageLimit(201)).toBe(false);
  });
});

describe("Turing chat pauses", () => {
  it("shows the sending animation for 3 seconds", () => {
    expect(SENDING_MS).toBe(3000);
  });
  it("waits a random 3 to 8 seconds before asking whether it was a chatbot", () => {
    expect(questionWait(0)).toBe(3000);
    expect(questionWait(0.5)).toBe(5500);
    expect(questionWait(0.999999)).toBeLessThanOrEqual(8000);
    for (let i = 0; i < 50; i++) { const w = questionWait(); expect(w).toBeGreaterThanOrEqual(3000); expect(w).toBeLessThanOrEqual(8000); }
  });
  it("holds a chatbot reply until 7 seconds after pressing send", () => {
    expect(botReplyWait(1500)).toBe(5500);
    expect(botReplyWait(7000)).toBe(0);
    expect(botReplyWait(12000)).toBe(0);
  });
});

describe("Turing chat hides earlier messages", () => {
  it("replaces every message except the last one with ******", () => {
    expect(HIDDEN_MESSAGE).toBe("******");
    expect(messageHidden(0, 3, false)).toBe(true);
    expect(messageHidden(1, 3, false)).toBe(true);
    expect(messageHidden(2, 3, false)).toBe(false);
  });
  it("hides the last message too once the participant starts typing", () => {
    expect(messageHidden(2, 3, true)).toBe(true);
    expect(messageHidden(0, 1, true)).toBe(true);
  });
});

describe("Turing results for the admin", () => {
  const anna = { id: "1", name: "Anna", grp: "B" as const, pair_id: "p", guess: "bot" as const };
  const ben = { id: "2", name: "Ben", grp: "B" as const, pair_id: "p", guess: "human" as const };
  const cem = { id: "3", name: "Cem", grp: "A" as const, pair_id: null, guess: null };
  it("shows which person each paired participant talks to", () => {
    expect(partnerOf(anna, [anna, ben, cem])?.name).toBe("Ben");
    expect(partnerOf(cem, [anna, ben, cem])).toBeNull();
  });
  it("marks a guess right only when it matches the real partner", () => {
    expect(guessCorrect(anna)).toBe(false);
    expect(guessCorrect(ben)).toBe(true);
    expect(guessCorrect({ grp: "A", guess: "bot" })).toBe(true);
    expect(guessCorrect(cem)).toBeNull();
  });
});
