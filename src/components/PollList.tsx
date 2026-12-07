import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, BarChart3, MessageSquare, Send, Clock } from "lucide-react";
import { toast } from "sonner";
import { tDe } from "@/hooks/useLang";

interface PollOption {
  id: string;
  option_text: string;
  sort_order: number;
}

interface Poll {
  id: string;
  question: string;
  is_active: boolean;
  created_at: string;
  allow_free_text: boolean;
  deadline: string | null;
}

interface PollVote {
  option_id: string;
  user_id: string;
  free_text: string | null;
  display_name?: string | null;
}

interface PollWithDetails extends Poll {
  options: PollOption[];
  votes: PollVote[];
  userVote: string | null;
}

interface PollListProps {
  refreshKey: number;
  isAdmin: boolean;
}

const PollList = ({ refreshKey, isAdmin }: PollListProps) => {
  const t = tDe;
  const [polls, setPolls] = useState<PollWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [voting, setVoting] = useState<string | null>(null);
  const [freeTexts, setFreeTexts] = useState<Record<string, string>>({});

  const fetchPolls = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: pollsData } = await supabase
      .from("polls")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (!pollsData || pollsData.length === 0) {
      setPolls([]);
      setLoading(false);
      return;
    }

    const pollIds = pollsData.map((p) => p.id);

    // Students get nameless results, and only for polls they have voted in; admins read the votes with names.
    const [{ data: optionsData }, votesData] = await Promise.all([
      supabase.from("poll_options").select("*").in("poll_id", pollIds).order("sort_order"),
      isAdmin
        ? supabase.from("poll_votes").select("option_id, user_id, free_text, poll_id").in("poll_id", pollIds).then((r) => r.data)
        : supabase.rpc("poll_results", { p_poll_ids: pollIds }).then((r) =>
            (r.data ?? []).map((v) => ({ option_id: v.option_id, poll_id: v.poll_id, free_text: v.free_text, user_id: v.mine ? user.id : "" })),
          ),
    ]);

    // Fetch profiles for voter names (admin only)
    let profileMap: Record<string, string> = {};
    if (isAdmin && votesData && votesData.length > 0) {
      const userIds = [...new Set(votesData.map(v => v.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", userIds);
      if (profiles) {
        profiles.forEach(p => { profileMap[p.id] = p.display_name || "—"; });
      }
    }

    const enriched: PollWithDetails[] = pollsData.map((poll) => {
      const options = (optionsData ?? []).filter((o) => o.poll_id === poll.id);
      const votes: PollVote[] = (votesData ?? [])
        .filter((v) => v.poll_id === poll.id)
        .map((v) => ({ ...v, display_name: profileMap[v.user_id] || null }));
      const userVote = votes.find((v) => v.user_id === user.id)?.option_id ?? null;
      return { ...poll, options, votes, userVote };
    });

    setPolls(enriched);
    setLoading(false);
  };

  useEffect(() => {
    fetchPolls();
  }, [refreshKey]);

  const handleVote = async (pollId: string, isFreeText = false) => {
    const optionId = selectedOptions[pollId];
    const freeText = freeTexts[pollId]?.trim();

    if (!isFreeText && !optionId) return;
    if (isFreeText && !freeText) return;

    setVoting(pollId);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setVoting(null); return; }

    const insertData: any = { poll_id: pollId, user_id: user.id };
    if (isFreeText) {
      // For free text, we still need an option_id. Use a dummy or first option.
      // Actually let's use the first option as a placeholder and store free_text
      const poll = polls.find(p => p.id === pollId);
      if (!poll || poll.options.length === 0) { setVoting(null); return; }
      insertData.option_id = poll.options[0].id;
      insertData.free_text = freeText;
    } else {
      insertData.option_id = optionId;
    }

    const { error } = await supabase
      .from("poll_votes")
      .insert(insertData);

    setVoting(null);
    if (error) {
      if (error.code === "23505") {
        toast.error(t("already_voted"));
      } else {
        toast.error(t("vote_error"));
      }
    } else {
      toast.success(t("vote_accepted"));
      fetchPolls();
    }
  };

  const handleDeactivate = async (pollId: string) => {
    const poll = polls.find((p) => p.id === pollId);
    await supabase.from("polls").update({ is_active: false }).eq("id", pollId);
    toast.success(t("poll_closed"));

    // Discord notification with results
    if (poll) {
      const totalVotes = poll.votes.length;
      const counts: Record<string, number> = {};
      poll.votes.forEach((v) => {
        if (v.option_id) counts[v.option_id] = (counts[v.option_id] || 0) + 1;
      });
      const resultsList = poll.options
        .map((o) => {
          const c = counts[o.id] || 0;
          const pct = totalVotes > 0 ? Math.round((c / totalVotes) * 100) : 0;
          return `• ${o.option_text} — ${c} (${pct}%)`;
        })
        .join("\n");
      const siteUrl = "https://caraks.lovable.app";
      const embed = {
        title: "🔒 Umfrage beendet!",
        url: siteUrl,
        description: `**${poll.question}**\n\n📈 Ergebnisse (${totalVotes} Stimmen):\n${resultsList}`,
        color: 0x8b5cf6,
      };
      supabase.functions
        .invoke("send-discord-message", {
          body: { message: `🔒 Umfrage beendet: ${siteUrl}`, embeds: [embed] },
        })
        .catch(() => {});
    }

    fetchPolls();
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (polls.length === 0) {
    if (isAdmin) return null;
    return (
      <p className="text-sm text-muted-foreground text-center py-4">{t("no_active_polls")}</p>
    );
  }

  return (
    <div className="space-y-4">
      {polls.map((poll) => {
        const totalVotes = poll.votes.length;
        const hasVoted = !!poll.userVote;

        return (
          <div key={poll.id} className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h4 className="font-semibold text-foreground">{poll.question}</h4>
                {poll.deadline && (() => {
                  const d = new Date(poll.deadline);
                  const overdue = d.getTime() < Date.now();
                  return (
                    <p className={`text-xs flex items-center gap-1 ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                      <Clock className="w-3 h-3" />
                      {t("deadline_until")}: {d.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  );
                })()}
              </div>
              {isAdmin && (
                <Button variant="ghost" size="sm" onClick={() => handleDeactivate(poll.id)} className="text-xs text-muted-foreground shrink-0">
                  {t("close_poll")}
                </Button>
              )}
            </div>

            {hasVoted || isAdmin ? (
              <div className="space-y-2">
                {poll.options.map((opt) => {
                  const count = poll.votes.filter((v) => v.option_id === opt.id && !v.free_text).length;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const isUserChoice = poll.userVote === opt.id;

                    return (
                      <div key={opt.id} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className={`${isUserChoice ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                            {isUserChoice && <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-primary" />}
                            {opt.option_text}
                          </span>
                          <span className="text-xs text-muted-foreground">{count} ({pct}%)</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary/70 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {isAdmin && count > 0 && (
                          <div className="flex flex-wrap gap-1 ml-1">
                            {poll.votes
                              .filter((v) => v.option_id === opt.id && !v.free_text)
                              .map((v, i) => (
                                <span key={i} className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">
                                  {v.display_name || v.user_id.slice(0, 6)}
                                </span>
                              ))}
                          </div>
                        )}
                      </div>
                    );
                })}
                {poll.allow_free_text && (() => {
                  const freeTextVotes = poll.votes.filter((v) => v.free_text);
                  if (freeTextVotes.length === 0) return null;
                  return (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" /> {t("free_text_answers")}:
                      </p>
                      {freeTextVotes.map((v, i) => (
                        <div key={i} className="text-sm text-foreground bg-muted/40 rounded-lg px-3 py-1.5">
                          {isAdmin && v.display_name && (
                            <span className="text-xs font-medium text-muted-foreground mr-2">{v.display_name}:</span>
                          )}
                          {v.free_text}
                        </div>
                      ))}
                    </div>
                  );
                })()}
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <BarChart3 className="w-3 h-3" /> {t("total_votes")}: {totalVotes}
                </p>
              </div>
            ) : (
              <>
                <RadioGroup
                  value={selectedOptions[poll.id] ?? ""}
                  onValueChange={(val) => {
                    setSelectedOptions((prev) => ({ ...prev, [poll.id]: val }));
                    if (val !== "__free_text__") {
                      setFreeTexts((prev) => ({ ...prev, [poll.id]: "" }));
                    }
                  }}
                >
                  <div className="flex flex-col md:flex-row md:flex-wrap md:gap-x-4 gap-y-2">
                    {poll.options.map((opt) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <RadioGroupItem value={opt.id} id={opt.id} />
                        <label htmlFor={opt.id} className="text-sm text-foreground cursor-pointer">
                          {opt.option_text}
                        </label>
                      </div>
                    ))}
                  </div>
                  {poll.allow_free_text && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="__free_text__" id={`${poll.id}-free`} />
                        <label htmlFor={`${poll.id}-free`} className="text-sm text-foreground cursor-pointer flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" /> {t("free_text_placeholder")}
                        </label>
                      </div>
                      {selectedOptions[poll.id] === "__free_text__" && (
                        <Textarea
                          value={freeTexts[poll.id] ?? ""}
                          onChange={(e) => setFreeTexts((prev) => ({ ...prev, [poll.id]: e.target.value }))}
                          placeholder={t("free_text_placeholder")}
                          className="min-h-[60px] text-sm ml-6"
                          maxLength={500}
                          autoFocus
                        />
                      )}
                    </div>
                  )}
                </RadioGroup>
                <Button
                  size="sm"
                  onClick={() => {
                    if (selectedOptions[poll.id] === "__free_text__") {
                      handleVote(poll.id, true);
                    } else {
                      handleVote(poll.id);
                    }
                  }}
                  disabled={
                    !selectedOptions[poll.id] ||
                    (selectedOptions[poll.id] === "__free_text__" && !freeTexts[poll.id]?.trim()) ||
                    voting === poll.id
                  }
                >
                  {voting === poll.id ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                  {t("vote")}
                </Button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default PollList;
