import { describe, expect, it } from "vitest";
import { chatbotSystemPrompt, MAX_BOT_CONTEXT_LENGTH, validGuestName, validTestId } from "@/lib/turing";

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