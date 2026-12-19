import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Atom, Check, Loader2, Send, Sparkles, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { serverClockNow, revealReady, messageHidden, HIDDEN_MESSAGE, questionWait, botReplyWait, SENDING_MS, chatFinished, limitReached, chatbotSystemPrompt, guestAction, type Guess, validGuestName, validTestId, type GuestState } from "@/lib/turing";
import SpeakingAvatar from "./SpeakingAvatar";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { toast } from "sonner";
import prompt from "../../prompts/turing_test_prompt.md?raw";
import "katex/dist/katex.min.css";

type Message = { role: "user" | "assistant"; content: string };
const TuringGuestPage = () => {
  const { testId = "" } = useParams();
  const storageKey = `turing-guest:${testId}`;
  const [token, setToken] = useState<string | undefined>(() => localStorage.getItem(storageKey) ?? undefined);
  const [state, setState] = useState<GuestState | null>(null);
  const [now, setNow] = useState(0);
  const clock = useRef({ serverMs: 0, receivedMs: 0 });
  const applyState = useCallback((next: GuestState) => {
    const serverMs = Date.parse(next.server_now ?? "");
    if (Number.isFinite(serverMs)) {
      clock.current = { serverMs, receivedMs: performance.now() };
      setNow(serverMs);
    }
    setState(next);
  }, []);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>(() => {
    try { return JSON.parse(localStorage.getItem(`${storageKey}:chat`) ?? "[]"); } catch { return []; }
  });
  const [sending, setSending] = useState(false);
  const [pendingText, setPendingText] = useState("");
  const [awaitingBot, setAwaitingBot] = useState(false);
  const sendTimer = useRef<number | undefined>(undefined);
  const [questionHeld, setQuestionHeld] = useState(false);
  const questionTimer = useRef<number | undefined>(undefined);
  const bottom = useRef<HTMLDivElement>(null);
  const messageInput = useRef<HTMLTextAreaElement>(null);
  const scrollToMessageInput = useCallback(() => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const field = messageInput.current;
    if (!field) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const height = viewport?.height ?? window.innerHeight;
    const rect = field.getBoundingClientRect();
    if (rect.top < top + 16 || rect.bottom > top + height - 16) {
      field.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, []);
  const abort = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!validTestId(testId)) { setError("Dieser Test-Link ist ungültig."); return; }
    try {
      const next = await guestAction(token ? "state" : "info", testId, token);
      applyState(next);
      setError("");
    } catch (e) {
      const text = e instanceof Error ? e.message : "Test konnte nicht geladen werden.";
      if (text.includes("Registration required")) {
        localStorage.removeItem(storageKey);
        setToken(undefined);
      } else setError(text.includes("Test not found") ? "Dieser Test wurde nicht gefunden." : "Test konnte nicht geladen werden. Bitte erneut versuchen.");
    }
  }, [testId, token, storageKey, applyState]);
  useEffect(() => {
    void refresh();
    const interval = setInterval(() => void refresh(), state?.guess ? 500 : 3000);
    return () => { clearInterval(interval); };
  }, [refresh, state?.guess]);
  useEffect(() => {
    if (!state?.guess || !state.reveal_at) return;
    setNow(serverClockNow(clock.current, performance.now()));
    const interval = window.setInterval(() => setNow(serverClockNow(clock.current, performance.now())), 100);
    return () => window.clearInterval(interval);
  }, [state?.guess, state?.reveal_at]);
  useEffect(() => () => { abort.current?.abort(); window.clearTimeout(sendTimer.current); window.clearTimeout(questionTimer.current); }, []);
  useEffect(() => { localStorage.setItem(`${storageKey}:chat`, JSON.stringify(messages)); }, [messages, storageKey]);
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      const history = bottom.current?.parentElement;
      if (history) history.scrollTop = history.scrollHeight;
    } else bottom.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, state?.messages?.length, sending, awaitingBot]);

  const register = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validGuestName(name) || busy) return;
    setBusy(true);
    try {
      const nextToken = token ?? crypto.randomUUID();
      const next = await guestAction("register", testId, nextToken, name.trim());
      localStorage.setItem(storageKey, nextToken);
      setToken(nextToken);
      applyState(next);
    } catch { toast.error("Anmeldung fehlgeschlagen. Möglicherweise wurde der Test bereits gestartet."); }
    finally { setBusy(false); }
  };

  const sentByMe = state?.kind === "peer" ? (state.messages ?? []).filter((m) => m.mine).length : messages.filter((m) => m.role === "user").length;
  const outOfMessages = limitReached(sentByMe, state?.message_limit);
  // Strict turns: the database decides for two people; with the chatbot the participant waits for its reply.
  const myTurn = state?.kind === "peer" ? state.my_turn === true : !awaitingBot;
  const running = state?.status === "running";
  const canSend = running && !!token && !busy && !sending && myTurn && !outOfMessages;
  // The question follows the participant's own last message, once its sending animation is over.
  // A random pause follows before asking; ending the test asks at once.
   const finished = !!state && (!!state.guess || (!!state.kind && !sending && (state.status === "ended" || !questionHeld) && chatFinished(state.status, sentByMe, state.message_limit)));
  useEffect(() => {
    if (!running || finished) return;
    const frame = window.requestAnimationFrame(scrollToMessageInput);
    const onResize = () => scrollToMessageInput();
    window.visualViewport?.addEventListener("resize", onResize);
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.removeEventListener("resize", onResize);
    };
  }, [running, finished, messages, state?.messages?.length, sending, awaitingBot, scrollToMessageInput]);
  const answer = async (guess: Guess) => {
    if (!token || busy) return;
    setBusy(true);
    try { applyState(await guestAction("guess", testId, token, undefined, guess)); }
    catch { toast.error("Antwort konnte nicht gespeichert werden. Bitte erneut versuchen."); }
    finally { setBusy(false); }
  };
  const send = async () => {
    const text = input.trim();
    if (!text || !canSend || !state) return;
    const startedAt = Date.now();
    setInput("");
    setSending(true);
    window.clearTimeout(sendTimer.current);
    sendTimer.current = window.setTimeout(() => setSending(false), SENDING_MS);
    if (limitReached(sentByMe + 1, state.message_limit)) {
      setQuestionHeld(true);
      window.clearTimeout(questionTimer.current);
      questionTimer.current = window.setTimeout(() => setQuestionHeld(false), SENDING_MS + questionWait());
    }
    if (state.kind === "peer") {
      // The message goes out at once; only the animation lasts.
      setPendingText(text);
      try { applyState(await guestAction("send", testId, token, undefined, text)); }
      catch (e) {
        window.clearTimeout(sendTimer.current);
        window.clearTimeout(questionTimer.current);
        setSending(false);
        setQuestionHeld(false);
        setInput(text);
        toast.error(e instanceof Error && e.message.includes("Not your turn") ? "Dein Gesprächspartner ist an der Reihe." : "Senden fehlgeschlagen. Bitte erneut versuchen.");
        void refresh();
      }
      finally { setPendingText(""); }
    } else if (state.kind === "bot") {
      const next: Message[] = [...messages, { role: "user", content: text }];
      setMessages(next);
      setAwaitingBot(true);
      const controller = new AbortController();
      abort.current = controller;
      try {
        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/explain-chat`, {
          method: "POST", signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` },
          body: JSON.stringify({ messages: next, systemContext: chatbotSystemPrompt(prompt, state.bot_context) }),
        });
        if (!response.ok || !response.body) throw new Error("Antwort konnte nicht geladen werden. Bitte später erneut versuchen.");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let reply = "";
        while (true) {
          const { value, done } = await reader.read();
          buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") continue;
            try { reply += JSON.parse(payload).choices?.[0]?.delta?.content ?? ""; } catch { /* Ignore non-content stream events. */ }
          }
          if (done) break;
        }
        if (!reply.trim()) throw new Error("Antwort konnte nicht geladen werden. Bitte später erneut versuchen.");
        // Like a person's message, the reply appears whole, and never sooner than 7 s after pressing send.
        await new Promise((resolve) => window.setTimeout(resolve, botReplyWait(Date.now() - startedAt)));
        if (!controller.signal.aborted) setMessages([...next, { role: "assistant", content: reply }]);
      } catch (e) {
        if (!controller.signal.aborted) toast.error(e instanceof Error ? e.message : "Senden fehlgeschlagen.");
      } finally { setAwaitingBot(false); abort.current = null; }
    }
  };
  const chat = state?.kind === "peer" ? [...(state.messages ?? []), ...(pendingText ? [{ id: "pending", mine: true, content: pendingText }] : [])] : messages.map((m, i) => ({ id: String(i), mine: m.role === "user", content: m.content }));
  const lastMine = chat.map((m) => m.mine).lastIndexOf(true);
  const typing = input.length > 0;
  const waitingForPartner = running && !sending && !myTurn && !outOfMessages;
  return (
    <div className="min-h-screen bg-background starry-sky text-foreground">
      <header className="max-w-3xl mx-auto px-4 pt-10 pb-8 flex items-center gap-3">
        <Atom className="w-9 h-9 text-primary" /><div><p className="font-semibold text-xl">LernPhy</p><h1 className="text-sm text-muted-foreground">Turing Test</h1></div>
      </header>
      <main className="max-w-3xl mx-auto px-4 pb-12 space-y-6">
        {error ? <div role="alert" className="space-y-3"><p>{error}</p><Button variant="outline" onClick={() => void refresh()}>Erneut versuchen</Button></div> : !state ? <Loader2 aria-label="Test wird geladen" className="animate-spin text-primary" /> : !state.name ? (
          state.status === "registration" ? <form onSubmit={register} className="max-w-md space-y-4">
            <h2 className="text-2xl font-semibold">Am Test teilnehmen</h2>
            <label htmlFor="guest-name" className="block text-sm">Dein Name</label>
            <Input id="guest-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
            <Button type="submit" disabled={busy || !validGuestName(name)}><Users className="w-4 h-4 mr-2" />{busy ? "Anmeldung…" : "Anmelden"}</Button>
          </form> : <p>Die Anmeldung ist geschlossen.{state.status === "ended" ? " Der Test ist beendet." : " Der Test hat bereits begonnen."}</p>
        ) : <>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">{state.name}</h2><span className="text-sm text-muted-foreground">{state.status === "registration" ? "Angemeldet" : state.status === "running" ? "Test läuft" : "Test beendet"}</span></div>
          {state.status === "registration" ? <div className="flex gap-3 items-center border-t border-border py-8"><Loader2 className="w-5 h-5 animate-spin text-primary" /><p>Angemeldet. Warte auf den Start des Turing Tests…</p></div> : <>
            {finished ? <section aria-labelledby="guess-title" className="min-h-[60vh] flex flex-col items-center justify-center gap-8 text-center">
              {state.guess ? revealReady(state, now) ? <div role="status" className={`turing-result ${state.guess === state.actual_partner ? "turing-result-correct" : "turing-result-wrong"} relative isolate w-full max-w-xl rounded-3xl border px-6 py-10 sm:px-10 space-y-6`}>
                <div aria-hidden="true" className="turing-result-emblem relative mx-auto flex h-24 w-24 items-center justify-center rounded-full border">
                  {state.guess === state.actual_partner ? <Check className="h-12 w-12" strokeWidth={3} /> : <X className="h-12 w-12" strokeWidth={3} />}
                  {state.guess === state.actual_partner && <><Sparkles className="turing-result-spark absolute -right-5 -top-3 h-7 w-7" /><Sparkles className="turing-result-spark absolute -bottom-2 -left-5 h-5 w-5" /></>}
                </div>
                <h3 id="guess-title" className="text-3xl sm:text-4xl font-semibold">Du hast mit {state.actual_partner === "bot" ? "einem Chatbot" : "einem Menschen"} gesprochen.</h3>
                <p className="turing-result-verdict text-xl font-semibold">{state.guess === state.actual_partner ? "Deine Antwort war richtig." : "Deine Antwort war falsch."}</p>
              </div> : <div role="status" className="flex flex-col items-center gap-6">
                <Loader2 aria-hidden="true" className="w-12 h-12 animate-spin text-primary motion-reduce:animate-none" />
                <h3 id="guess-title" className="text-2xl font-semibold">Deine Antwort wird geprüft…</h3>
                <p className="text-muted-foreground">Wir warten, bis alle ihre Antwort abgegeben haben.</p>
              </div> : <>
                <h3 id="guess-title" className="text-3xl sm:text-4xl font-semibold">Ist das Chatbot?</h3>
                <div className="flex gap-4">
                  <Button size="lg" className="min-w-28" disabled={busy} onClick={() => void answer("bot")}>Ja</Button>
                  <Button size="lg" variant="outline" className="min-w-28" disabled={busy} onClick={() => void answer("human")}>Nein</Button>
                </div>
              </>}
            </section> : <>
            <SpeakingAvatar speaking={sending} />
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-semibold">Turing Test</h3>
              <div className="max-h-[420px] min-h-[120px] overflow-y-auto space-y-3">
                {chat.length === 0 && <p className="text-xs text-muted-foreground text-center py-8">{myTurn ? "Schreibe die erste Nachricht." : "Dein Gesprächspartner schreibt die erste Nachricht."}</p>}
                {chat.map((m, i) => <div key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
                  <span className="text-[10px] text-muted-foreground mb-1">{m.mine ? "Sie" : "Gesprächspartner"}</span>
                  <div className={`rounded-lg px-3 py-2 max-w-[85%] min-w-0 break-words text-sm ${sending && i === lastMine ? "animate-pulse opacity-60 " : ""}${m.mine ? "bg-primary text-primary-foreground whitespace-pre-wrap" : "bg-muted text-foreground prose prose-sm dark:prose-invert"}`}>
                    {messageHidden(i, chat.length, typing) ? HIDDEN_MESSAGE : m.mine || state.kind === "peer" ? m.content : <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{m.content}</ReactMarkdown>}
                  </div>
                  {sending && i === lastMine && <span role="status" className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground"><Loader2 className="w-3 h-3 animate-spin" />Wird gesendet…</span>}
                </div>)}
                {waitingForPartner && <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3 h-3 animate-spin" />Dein Gesprächspartner ist an der Reihe…</p>}<div ref={bottom} />
              </div>
              <div className="flex gap-2">
                <Textarea ref={messageInput} aria-label="Nachricht" placeholder="Nachricht schreiben…" className="min-h-[40px] max-h-[80px] resize-none" value={input} maxLength={2000} disabled={!canSend} onFocus={scrollToMessageInput} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
                <Button size="icon" title="Senden" aria-label="Senden" className="shrink-0" disabled={!input.trim() || !canSend} onClick={() => void send()}><Send className="w-4 h-4" /></Button>
              </div>
              {running && state.message_limit != null && <p className="text-xs text-muted-foreground">Deine Nachrichten: {Math.min(sentByMe, state.message_limit)} von {state.message_limit}</p>}
            </div>
            </>}
          </>}
        </>}
      </main>
    </div>
  );
};
export default TuringGuestPage;