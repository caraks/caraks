import { supabase } from "@/integrations/supabase/client";

export type TestStatus = "registration" | "running" | "ended";
export type Guess = "bot" | "human";
export type Participant = { id: string; name: string; grp: "A" | "B" | null; pair_id: string | null; guess: Guess | null };
export type TuringTest = { id: string; status: TestStatus; created_at: string; bot_context: string; message_limit: number; participants: Participant[] };
export type GuestState = { status: TestStatus; name?: string; kind?: "bot" | "peer" | null; message_limit?: number; guess?: Guess | null; all_finished?: boolean; server_now?: string; reveal_at?: string | null; actual_partner?: Guess | null; my_turn?: boolean | null; bot_context?: string | null; messages?: { id: string; mine: boolean; content: string }[] };

/** All guests use the same database-selected reveal time, including after reloading. */
export const serverClockNow = (anchor: { serverMs: number; receivedMs: number }, monotonicMs: number) =>
  anchor.serverMs + Math.max(0, monotonicMs - anchor.receivedMs);

export const revealReady = (state: GuestState, now: number) =>
  !!state.guess && state.all_finished === true && !!state.actual_partner &&
  !!state.reveal_at && now >= Date.parse(state.reveal_at);

export const MAX_BOT_CONTEXT_LENGTH = 8000;
export const MIN_MESSAGE_LIMIT = 1;
export const MAX_MESSAGE_LIMIT = 200;
export const validMessageLimit = (limit: number) => Number.isInteger(limit) && limit >= MIN_MESSAGE_LIMIT && limit <= MAX_MESSAGE_LIMIT;
/** The limit is per participant: each side may send `limit` messages. */
export const limitReached = (sent: number, limit?: number) => limit != null && sent >= limit;
/** A participant's chat is over, and the bot/human question is asked, right after their own last message. */
export const chatFinished = (status: TestStatus, sentByMe: number, limit?: number) =>
  status === "ended" || (status === "running" && limitReached(sentByMe, limit));
/** Every sent message shows a sending animation this long; the message itself goes out at once. */
export const SENDING_MS = 3000;
/** A chatbot reply is never shown sooner than this after pressing send (sending animation + 4 s pause). */
export const MIN_BOT_REPLY_MS = 7000;
/** After a participant's last message (and its sending animation) the bot/human question waits a random 3–8 s. */
export const MIN_QUESTION_WAIT_MS = 3000;
export const MAX_QUESTION_WAIT_MS = 8000;
export const questionWait = (random = Math.random()) => Math.round(MIN_QUESTION_WAIT_MS + random * (MAX_QUESTION_WAIT_MS - MIN_QUESTION_WAIT_MS));
/** Against cheating only the newest message is readable; once the participant starts typing, that one is hidden too. */
export const HIDDEN_MESSAGE = "******";
export const messageHidden = (index: number, total: number, typing: boolean) => typing || index < total - 1;
export const botReplyWait = (elapsedMs: number) => Math.max(0, MIN_BOT_REPLY_MS - elapsedMs);
/** Group A talks to the chatbot, group B to another person. */
export const guessCorrect = (p: Pick<Participant, "grp" | "guess">) =>
  p.guess == null || p.grp == null ? null : (p.guess === "bot") === (p.grp === "A");
export const partnerOf = (p: Participant, all: Participant[]) =>
  p.pair_id ? all.find((x) => x.pair_id === p.pair_id && x.id !== p.id) ?? null : null;
export const validTestId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export const chatbotSystemPrompt = (basePrompt: string, context?: string | null) => {
  const currentInformation = context?.trim();
  return currentInformation
    ? `${basePrompt}\n\nAKTUELLE INFORMATIONEN VOM LEHRER:\n${currentInformation}\n\nBerücksichtige diese aktuellen Informationen, wenn sie zum Gespräch passen. Erfinde keine fehlenden Details.`
    : basePrompt;
};
export const validGuestName = (name: string) => name.trim().length >= 1 && name.trim().length <= 80;
export const testLink = (id: string) => `${window.location.origin}/turing/${id}`;

export async function adminAction(action: "list" | "create" | "start" | "stop" | "save_context" | "save_limit", testId?: string, context?: string, limit?: number) {
  if ((action === "save_context" || action === "save_limit") && !testId) throw new Error("Test not found");
  const { data, error } = action === "save_context"
    ? await supabase.rpc("turing_set_context", { p_test: testId!, p_context: context ?? "" })
    : action === "save_limit"
    ? await supabase.rpc("turing_set_limit", { p_test: testId!, p_limit: limit ?? 0 })
    : await supabase.rpc("turing_admin", { p_action: action, p_test: testId });
  if (error) throw new Error(error.message);
  return data as unknown as { created_id: string | null; tests: TuringTest[] };
}

export async function guestAction(action: "info" | "register" | "state" | "send" | "guess", testId: string, token?: string, name?: string, content?: string) {
  const { data, error } = await supabase.rpc("turing_guest", { p_action: action, p_test: testId, p_token: token, p_name: name, p_content: content });
  if (error) throw new Error(error.message);
  return data as unknown as GuestState;
}