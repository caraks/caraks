import { useCallback, useEffect, useState } from "react";
import { Bot, Check, Copy, ExternalLink, Loader2, Play, Plus, Save, Square, User, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useUserRole } from "@/hooks/useUserRole";
import { adminAction, guessCorrect, MAX_BOT_CONTEXT_LENGTH, MAX_MESSAGE_LIMIT, MIN_MESSAGE_LIMIT, partnerOf, testLink, validMessageLimit, validTestId, type TuringTest } from "@/lib/turing";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";

const TuringTestSection = () => {
  const { isAdmin, loading } = useUserRole();
  const [tests, setTests] = useState<TuringTest[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");
  const [contextDraft, setContextDraft] = useState("");
  const [limitDraft, setLimitDraft] = useState("");
  const refresh = useCallback(async () => {
    try {
      const data = await adminAction("list");
      setTests(data.tests);
      setSelected((id) => id ?? data.tests[0]?.id ?? null);
      setError("");
    } catch { setError("Tests konnten nicht geladen werden."); }
  }, []);
  useEffect(() => {
    if (loading || !isAdmin) return;
    void refresh();
    const interval = setInterval(() => void refresh(), 3000);
    return () => clearInterval(interval);
  }, [loading, isAdmin, refresh]);
  const act = async (action: "create" | "start" | "stop" | "save_context" | "save_limit") => {
    setBusy(true);
    try {
      const data = await adminAction(action, selected ?? undefined, contextDraft, Number(limitDraft));
      setTests(data.tests);
      if (data.created_id) setSelected(data.created_id);
      toast.success(action === "create" ? "Test erstellt" : action === "start" ? "Test gestartet" : action === "stop" ? "Test beendet" : action === "save_limit" ? "Nachrichtenlimit gespeichert" : "Kontext gespeichert");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Aktion fehlgeschlagen"); }
    finally { setBusy(false); }
  };
  const test = tests.find((t) => t.id === selected);
  useEffect(() => { setContextDraft(test?.bot_context ?? ""); }, [test?.id, test?.bot_context]);
  useEffect(() => { setLimitDraft(test ? String(test.message_limit) : ""); }, [test?.id, test?.message_limit]);
  const started = !!test && test.status !== "registration";
  const answered = test?.participants.filter((p) => p.guess) ?? [];
  const correct = answered.filter((p) => guessCorrect(p)).length;
  if (loading) return <Loader2 className="animate-spin text-primary" />;
  if (!isAdmin) return <form className="space-y-4" onSubmit={(e) => {
    e.preventDefault();
    const id = invite.trim().split("/turing/").pop()?.split(/[?#]/)[0] ?? "";
    if (validTestId(id)) window.location.assign(`/turing/${id}`);
    else toast.error("Bitte einen gültigen Test-Link oder eine Test-ID eingeben.");
  }}>
    <h2 className="text-xl font-semibold">Turing Test</h2>
    <label htmlFor="turing-invite" className="block text-sm">Test-Link oder Test-ID</label>
    <Input id="turing-invite" value={invite} onChange={(e) => setInvite(e.target.value)} />
    <Button type="submit" disabled={!invite.trim()}><Users className="w-4 h-4 mr-2" />Teilnehmen</Button>
  </form>;
  return <div className="space-y-6">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <h2 className="text-xl font-semibold">Turing Test</h2>
      <Button disabled={busy} onClick={() => void act("create")}><Plus className="w-4 h-4 mr-2" />Test erstellen</Button>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {tests.length > 0 && <div className="space-y-2">
      <label htmlFor="turing-select" className="text-sm">Test</label>
      <select id="turing-select" value={selected ?? ""} onChange={(e) => setSelected(e.target.value)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
        {tests.map((t) => <option key={t.id} value={t.id}>{new Date(t.created_at).toLocaleString("de-DE")} · {t.id.slice(0, 8)} · {t.status === "registration" ? "Anmeldung offen" : t.status === "running" ? "Läuft" : "Beendet"}</option>)}
      </select>
    </div>}
    {test ? <>
      <div className="space-y-2">
        <label htmlFor="test-link" className="text-sm">Teilnahme-Link</label>
        <div className="flex gap-2">
          <Input id="test-link" value={testLink(test.id)} readOnly className="min-w-0" />
          <Button size="icon" variant="outline" className="shrink-0" aria-label="Link kopieren" title="Link kopieren" onClick={async () => {
            try { await navigator.clipboard.writeText(testLink(test.id)); toast.success("Link kopiert"); }
            catch { toast.error("Bitte den Link im Feld auswählen und kopieren."); }
          }}><Copy className="w-4 h-4" /></Button>
          <Button size="icon" variant="outline" className="shrink-0" asChild><a href={testLink(test.id)} target="_blank" rel="noopener noreferrer" aria-label="Test öffnen" title="Test öffnen"><ExternalLink className="w-4 h-4" /></a></Button>
        </div>
        <div className="flex justify-center pt-4">
          <QRCodeSVG
            value={testLink(test.id)}
            size={360}
            level="M"
            marginSize={4}
            bgColor="transparent"
            fgColor="currentColor"
            role="img"
            aria-label="QR-Code zum Turing Test"
            className="test-qr w-full max-w-[360px] h-auto aspect-square rounded-lg"
          />
        </div>
      </div>
      <section className="border-t border-border pt-5 space-y-3">
        <div>
          <label htmlFor="turing-bot-context" className="text-sm font-medium">Chatbot-Kontext</label>
          <p className="text-sm text-muted-foreground mt-1">Aktuelle Informationen für den Chatbot, z. B. Wetter oder Anzahl der anwesenden Personen. Menschliche Gesprächspartner erhalten diesen Kontext nicht.</p>
        </div>
        <Textarea
          id="turing-bot-context"
          value={contextDraft}
          onChange={(e) => setContextDraft(e.target.value)}
          maxLength={MAX_BOT_CONTEXT_LENGTH}
          placeholder={"Aktuelles Wetter in Frankfurt: 8 °C und Regen\nAnwesende Schüler: 24"}
          className="min-h-[140px] resize-y"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">{contextDraft.length} / {MAX_BOT_CONTEXT_LENGTH} Zeichen</span>
          <Button size="sm" disabled={busy || contextDraft === test.bot_context} onClick={() => void act("save_context")}><Save className="w-4 h-4 mr-2" />Kontext speichern</Button>
        </div>
      </section>
      <section className="border-t border-border pt-5 space-y-3">
        <div>
          <label htmlFor="turing-limit" className="text-sm font-medium">Nachrichtenlimit</label>
          <p className="text-sm text-muted-foreground mt-1">Anzahl der Nachrichten, die jeder Teilnehmer senden darf (Antworten der Gegenseite zählen nicht mit). Danach endet der Chat und die Teilnehmer werden gefragt, ob sie mit einem Chatbot gesprochen haben.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Input id="turing-limit" type="number" inputMode="numeric" min={MIN_MESSAGE_LIMIT} max={MAX_MESSAGE_LIMIT} step={1} value={limitDraft} disabled={test.status === "ended"} onChange={(e) => setLimitDraft(e.target.value)} className="w-28" />
          <Button size="sm" disabled={busy || test.status === "ended" || !validMessageLimit(Number(limitDraft)) || Number(limitDraft) === test.message_limit} onClick={() => void act("save_limit")}><Save className="w-4 h-4 mr-2" />Limit speichern</Button>
        </div>
      </section>
      <section className="border-t border-border pt-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h3 className="font-semibold flex gap-2 items-center"><Users className="w-4 h-4 text-primary" />Angemeldet: {test.participants.length}</h3>
          {test.status === "registration" && <Button size="sm" disabled={busy || test.participants.length === 0} onClick={() => void act("start")}><Play className="w-4 h-4 mr-2" />Start</Button>}
          {test.status === "running" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void act("stop")}><Square className="w-4 h-4 mr-2" />Beenden</Button>}
        </div>
        {test.participants.length === 0 ? <p className="text-sm text-muted-foreground">Noch keine Anmeldungen.</p> : <ul className="divide-y divide-border">
          {test.participants.map((p) => {
            const partner = partnerOf(p, test.participants);
            const right = guessCorrect(p);
            return <li key={p.id} className="py-3 grid gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-4 text-sm">
              <span className="break-words min-w-0 font-medium">{p.name}</span>
              {started && p.grp && <span className="flex items-center gap-2 text-muted-foreground min-w-0">
                {p.grp === "A" ? <Bot className="w-4 h-4 shrink-0 text-primary" /> : <User className="w-4 h-4 shrink-0 text-primary" />}
                <span className="break-words min-w-0">{p.grp === "A" ? "spricht mit dem Chatbot" : `spricht mit ${partner?.name ?? "einem Menschen"}`}</span>
              </span>}
              {started && p.grp && <span className="flex items-center gap-2 min-w-0 sm:justify-end">
                {p.guess == null ? <span className="text-muted-foreground">Noch keine Antwort</span> : <>
                  {right ? <Check className="w-4 h-4 shrink-0 text-primary" /> : <X className="w-4 h-4 shrink-0 text-destructive" />}
                  <span>Vermutung: {p.guess === "bot" ? "Chatbot" : "Mensch"} ({right ? "richtig" : "falsch"})</span>
                </>}
              </span>}
            </li>;
          })}
        </ul>}
        {started && <p className="text-sm text-muted-foreground">Antworten: {answered.length} von {test.participants.length}{answered.length > 0 ? ` · richtig: ${correct}` : ""}</p>}
      </section>
    </> : !error && <p className="text-sm text-muted-foreground">Noch keine Tests.</p>}
  </div>;
};
export default TuringTestSection;
