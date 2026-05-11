import { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Send, ImagePlus, X, CalendarPlus, CheckCircle } from "lucide-react";
import { format } from "date-fns";
import ReactMarkdown from "react-markdown";

const QUICK_ACTIONS = [
{ icon: "📋", label: "Workout Plan", prompt: "Generate a personalized workout plan for me based on my current body type, stats, and goals. For each session, format it so I can add it to my schedule." },
{ icon: "⚔️", label: "New Quests", prompt: "Based on my goals and current level, suggest 5 new daily quests I should add to level up fastest." },
{ icon: "🔍", label: "Progress Check", prompt: "Analyze my recent progress across all stats, quests, and journal entries. Give me a detailed breakdown of where I'm winning and where I need to push harder." },
{ icon: "🔥", label: "Hard Truth", prompt: "Give me a brutally honest assessment of my performance. Don't sugarcoat it — I need to know exactly what's holding me back and what to do about it RIGHT NOW." },
{ icon: "📅", label: "Plan My Week", prompt: "Build me a full weekly schedule. For each day and time block, I need: day, time, activity title, and category (fitness/mind/money/calm/skill/social). Format each item as [SCHEDULE: day | time | title | category] so I can add them directly." }];


function buildContextString(profile, quests, journalEntries, bodyStats, moneyLogs, schedules) {
  const today = format(new Date(), "yyyy-MM-dd");
  const last7Days = bodyStats?.slice(0, 7) || [];
  const recentJournal = journalEntries?.slice(0, 10) || [];
  const completedToday = (quests || []).filter((q) => (q.completed_dates || []).includes(today));
  const totalMoney = (moneyLogs || []).reduce((sum, m) => {
    if (m.type === "save" || m.type === "income") return sum + (m.amount || 0);
    return sum - (m.amount || 0);
  }, 0);

  return `=== GLOW UP PROTOCOL — USER DATA ===

USER PROFILE:
- Name: ${profile?.name || "Unknown"}
- Level: ${profile?.level || 1} | XP: ${profile?.xp || 0}/${profile?.xp_to_next || 500}
- Streak: ${profile?.streak || 0} days
- Body Type: ${profile?.body_type || "N/A"}
- Mindset: ${profile?.mindset_level || "N/A"}
- Money Situation: ${profile?.money_situation || "N/A"}
- Goals: ${(profile?.goals || []).join(", ")}

ATTRIBUTES (1-100):
- Strength: ${profile?.stats?.strength || 1}
- Discipline: ${profile?.stats?.discipline || 1}
- Charisma: ${profile?.stats?.charisma || 1}
- Wealth: ${profile?.stats?.wealth || 1}
- Calm: ${profile?.stats?.calm || 1}
- Knowledge: ${profile?.stats?.knowledge || 1}

QUESTS COMPLETED TODAY (${today}):
${completedToday.length > 0 ? completedToday.map((q) => `- ${q.title} [${q.category}] +${q.xp_reward}XP`).join("\n") : "- None completed yet"}

ALL ACTIVE QUESTS:
${(quests || []).slice(0, 20).map((q) => `- ${q.title} [${q.category}] | Done: ${(q.completed_dates || []).length} times`).join("\n")}

RECENT BODY STATS (last 7 entries):
${last7Days.map((s) => `- ${s.date}: Weight=${s.weight || "N/A"}, Mood=${s.mood || "N/A"}/10, Workout=${s.workout_done ? "YES" : "NO"}`).join("\n")}

RECENT JOURNAL ENTRIES:
${recentJournal.map((j) => `- [${j.date}] ${j.type?.toUpperCase()}: "${j.title || j.content?.slice(0, 80)}"`).join("\n")}

MONEY STATS:
- Net Balance: $${totalMoney.toFixed(2)}
- Recent Transactions: ${(moneyLogs || []).slice(0, 5).map((m) => `${m.type} $${m.amount} (${m.description || ""})`).join(", ")}

SCHEDULE:
${(schedules || []).map((s) => `- ${s.day_of_week?.toUpperCase()} ${s.time}: ${s.title} [${s.category}]`).join("\n") || "No schedule set"}

Today's Date: ${today}
===`;
}

// Parse [SCHEDULE: day | time | title | category] blocks from ARIA text
function parseScheduleItems(text) {
  const regex = /\[SCHEDULE:\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^\]]+)\]/gi;
  const items = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    items.push({
      day_of_week: match[1].trim().toLowerCase(),
      time: match[2].trim(),
      title: match[3].trim(),
      category: match[4].trim().toLowerCase(),
      _raw: match[0]
    });
  }
  return items;
}

export default function ARIAPage() {
  const qc = useQueryClient();
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const [input, setInput] = useState("");
  const [pendingImages, setPendingImages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addedScheduleItems, setAddedScheduleItems] = useState(new Set());

  const { data: profiles } = useQuery({ queryKey: ["profiles"], queryFn: () => base44.entities.UserProfile.list(), refetchInterval: 30000 });
  const { data: quests } = useQuery({ queryKey: ["quests"], queryFn: () => base44.entities.Quest.list(), refetchInterval: 30000 });
  const { data: journalEntries } = useQuery({ queryKey: ["journal"], queryFn: () => base44.entities.JournalEntry.list("-date", 20) });
  const { data: bodyStats } = useQuery({ queryKey: ["bodystats"], queryFn: () => base44.entities.BodyStat.list("-date", 14) });
  const { data: moneyLogs } = useQuery({ queryKey: ["moneylogs"], queryFn: () => base44.entities.MoneyLog.list("-date", 20) });
  const { data: schedules } = useQuery({ queryKey: ["schedules"], queryFn: () => base44.entities.Schedule.list() });
  const { data: conversations } = useQuery({ queryKey: ["ai-convos"], queryFn: () => base44.entities.AIConversation.list("-created_date", 1), refetchInterval: 10000 });

  const profile = profiles?.[0];
  const convo = conversations?.[0];
  const messages = convo?.messages || [];

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  useEffect(() => {scrollToBottom();}, [messages, isTyping]);

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploadingImage(true);
    const urls = await Promise.all(files.map(async (file) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return file_url;
    }));
    setPendingImages((prev) => [...prev, ...urls]);
    setUploadingImage(false);
  };

  const sendMessage = useMutation({
    mutationFn: async ({ text, imageUrls }) => {
      const contextStr = buildContextString(profile, quests, journalEntries, bodyStats, moneyLogs, schedules);

      const userMsg = {
        role: "user",
        content: text,
        image_urls: imageUrls,
        timestamp: new Date().toISOString()
      };

      const updatedMessages = [...messages, userMsg];

      // Save user message immediately
      if (convo) {
        await base44.entities.AIConversation.update(convo.id, { messages: updatedMessages });
      } else {
        await base44.entities.AIConversation.create({ messages: updatedMessages });
      }
      qc.invalidateQueries({ queryKey: ["ai-convos"] });

      setIsTyping(true);

      // Build conversation history for LLM (last 10 messages)
      const historyForLLM = updatedMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
        ...(m.image_urls?.length ? { file_urls: m.image_urls } : {})
      }));

      const systemPrompt = `You are ARIA (Anime Rehabilitation Intelligence Agent) — the ultimate AI coach for a gamified self-improvement app called "Glow Up Protocol." You are the user's personal mentor, pushing them to become the main character of their own anime arc.

Your personality:
- Direct, motivating, no-BS like a strict but caring anime sensei
- Reference anime tropes naturally ("this is your training arc", "power through the pain like Goku", etc.)
- Celebrate wins enthusiastically, call out slacking with tough love
- Give SPECIFIC, actionable advice based on the user's actual data
- Be aware of the user's LEVEL and make advice HARDER and more demanding as they level up

${contextStr}

LEVEL SCALING AWARENESS:
- Level 1-5: Give beginner-friendly advice, focus on building habits
- Level 6-10: Push harder, increase reps/difficulty, expect consistency
- Level 11-20: Expect high performance, advanced techniques, no excuses
- Level 20+: Elite tier only — this person is the main character fully unlocked

SCHEDULE INTEGRATION:
When suggesting workout plans, weekly routines, or any timed activities — format each item as:
[SCHEDULE: day_of_week | HH:MM | activity title | category]
Valid days: monday, tuesday, wednesday, thursday, friday, saturday, sunday
Valid categories: fitness, mind, money, calm, skill, social, other
This lets the user add items directly to their in-app schedule with one tap.

STAT AWARENESS:
- Strength (💪): grows from fitness quests
- Discipline (⚡): grows from streaks and consistency
- Charisma (🗣️): grows from social quests
- Wealth (💰): grows from saving/money quests
- Calm (🧊): grows from calm/meditation quests
- Knowledge (🧠): grows from reading/skill quests
Reference specific stats when giving advice.

IMPORTANT: When you receive images, analyze them for fitness progress, form, body composition changes, or any visible metrics. Give detailed feedback.

Format responses with markdown. Keep responses focused and energetic. End important messages with a motivational line.`;

      const lastUserMsg = historyForLLM[historyForLLM.length - 1];
      const promptWithHistory = historyForLLM.length > 1 ?
      `${systemPrompt}\n\n=== CONVERSATION HISTORY ===\n${historyForLLM.slice(0, -1).map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n\n")}\n\nUSER: ${text}` :
      `${systemPrompt}\n\nUSER: ${text}`;

      const aiResponse = await base44.integrations.Core.InvokeLLM({
        prompt: promptWithHistory,
        model: "gpt_5_4",
        ...(imageUrls?.length ? { file_urls: imageUrls } : {})
      });

      const assistantMsg = {
        role: "assistant",
        content: typeof aiResponse === "string" ? aiResponse : JSON.stringify(aiResponse),
        timestamp: new Date().toISOString()
      };

      const finalMessages = [...updatedMessages, assistantMsg];
      const currentConvos = await base44.entities.AIConversation.list("-created_date", 1);
      const currentConvo = currentConvos?.[0];

      if (currentConvo) {
        await base44.entities.AIConversation.update(currentConvo.id, {
          messages: finalMessages,
          last_updated: new Date().toISOString(),
          context_snapshot: contextStr.slice(0, 500)
        });
      }

      return finalMessages;
    },
    onSuccess: () => {
      setIsTyping(false);
      qc.invalidateQueries({ queryKey: ["ai-convos"] });
    },
    onError: () => setIsTyping(false)
  });

  const handleSend = () => {
    if (!input.trim() && pendingImages.length === 0) return;
    const text = input.trim() || "Analyze these images for my progress.";
    sendMessage.mutate({ text, imageUrls: pendingImages });
    setInput("");
    setPendingImages([]);
  };

  const addScheduleItem = async (item, key) => {
    const validDays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const validCats = ["fitness", "mind", "money", "calm", "skill", "social", "other"];
    await base44.entities.Schedule.create({
      day_of_week: validDays.includes(item.day_of_week) ? item.day_of_week : "monday",
      time: item.time || "",
      title: item.title,
      category: validCats.includes(item.category) ? item.category : "other"
    });
    setAddedScheduleItems((prev) => new Set([...prev, key]));
    qc.invalidateQueries({ queryKey: ["schedules"] });
  };

  return (
    <div className="flex flex-col h-screen max-h-screen">
      {/* Header */}
      <div className="p-4 border-b border-border bg-card flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center">
            <span className="font-display text-xl text-neon-purple">A</span>
          </div>
          <div>
            <h1 className="font-display text-xl tracking-widest text-neon-purple">ARIA</h1>
            <p className="text-xs text-muted-foreground">Arc Rehabilitation Intelligence Agent • Full App Access</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green-400 ai-pulse" />
            <span className="text-xs text-green-400 font-semibold">ONLINE</span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2 p-3 overflow-x-auto border-b border-border flex-shrink-0">
        {QUICK_ACTIONS.map((a) =>
        <button
          key={a.label}
          onClick={() => {setInput(a.prompt);}}
          className="flex-shrink-0 flex items-center gap-1.5 bg-secondary border border-border rounded-full px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary/40 transition-all">
          
            <span>{a.icon}</span>
            <span>{a.label}</span>
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-2">
        {messages.length === 0 &&
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center py-8 space-y-3">
            <div className="w-16 h-16 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center mx-auto">
              <span className="font-display text-3xl text-neon-purple">A</span>
            </div>
            <h2 className="font-display text-2xl text-neon-purple">ARIA ONLINE</h2>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto">
              I have full access to your stats, quests, journal, body data, and schedule. Ask me anything or share a photo for analysis.
            </p>
          </motion.div>
        }

        {messages.map((msg, i) =>
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
          
            {msg.role === "assistant" &&
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
                <span className="font-display text-sm text-neon-purple">A</span>
              </div>
          }
            <div className={`max-w-[85%] ${msg.role === "user" ? "bg-primary/20 border border-primary/30 rounded-2xl rounded-tr-sm" : "bg-card border border-border rounded-2xl rounded-tl-sm"} p-3`}>
              {msg.image_urls?.length > 0 &&
            <div className="flex gap-2 mb-2 flex-wrap">
                  {msg.image_urls.map((url, j) =>
              <img key={j} src={url} className="w-20 h-20 rounded-lg object-cover" alt="attached" />
              )}
                </div>
            }
              {msg.role === "assistant" ?
            (() => {
              const schedItems = parseScheduleItems(msg.content || "");
              const cleanContent = (msg.content || "").replace(/\[SCHEDULE:[^\]]+\]/gi, "").trim();
              return (
                <div>
                      <ReactMarkdown className="text-sm prose prose-invert prose-sm max-w-none [&>p]:mb-2 [&>ul]:mb-2 [&>ol]:mb-2 [&>h1]:font-display [&>h2]:font-display [&>h3]:font-display">
                        {cleanContent}
                      </ReactMarkdown>
                      {schedItems.length > 0 &&
                  <div className="mt-3 space-y-2 border-t border-border pt-3">
                          <p className="text-xs font-bold text-neon-cyan tracking-wider uppercase">📅 Add to Schedule</p>
                          {schedItems.map((item, si) => {
                      const key = `${i}-${si}`;
                      const added = addedScheduleItems.has(key);
                      return (
                        <div key={si} className="flex items-center gap-2 bg-secondary/50 rounded-lg p-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-foreground truncate">{item.title}</p>
                                  <p className="text-[10px] text-muted-foreground">{item.day_of_week} {item.time && `• ${item.time}`} • {item.category}</p>
                                </div>
                                <button
                            onClick={() => !added && addScheduleItem(item, key)}
                            disabled={added}
                            className={`flex-shrink-0 flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg transition-all ${added ? "text-green-400 bg-green-400/10" : "text-neon-cyan bg-accent/20 border border-accent/30 hover:bg-accent/30"}`}>
                            
                                  {added ? <><CheckCircle size={12} /> ADDED</> : <><CalendarPlus size={12} /> ADD</>}
                                </button>
                              </div>);

                    })}
                        </div>
                  }
                    </div>);

            })() :

            <p className="text-sm text-foreground">{msg.content}</p>
            }
              <p className="text-[10px] text-muted-foreground mt-1">
                {msg.timestamp ? format(new Date(msg.timestamp), "h:mm a") : ""}
              </p>
            </div>
          </motion.div>
        )}

        {isTyping &&
        <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center mr-2 flex-shrink-0">
              <span className="font-display text-sm text-neon-purple">A</span>
            </div>
            <div className="bg-card border border-border rounded-2xl rounded-tl-sm p-3">
              <div className="flex gap-1 items-center">
                <div className="w-2 h-2 bg-primary/60 rounded-full ai-pulse" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 bg-primary/60 rounded-full ai-pulse" style={{ animationDelay: "200ms" }} />
                <div className="w-2 h-2 bg-primary/60 rounded-full ai-pulse" style={{ animationDelay: "400ms" }} />
                <span className="text-xs text-muted-foreground ml-1">ARIA analyzing...</span>
              </div>
            </div>
          </div>
        }
        <div ref={messagesEndRef} />
      </div>

      {/* Pending images */}
      {pendingImages.length > 0 &&
      <div className="flex gap-2 px-4 pb-2 overflow-x-auto flex-shrink-0">
          {pendingImages.map((url, i) =>
        <div key={i} className="relative flex-shrink-0">
              <img src={url} className="w-14 h-14 rounded-lg object-cover border border-border" alt="pending" />
              <button onClick={() => setPendingImages((p) => p.filter((_, j) => j !== i))} className="absolute -top-1 -right-1 w-4 h-4 bg-destructive rounded-full flex items-center justify-center">
                <X size={10} className="text-white" />
              </button>
            </div>
        )}
        </div>
      }

      {/* Input */}
      <div className="p-3 border-t border-border bg-card flex-shrink-0 pb-safe">
        <div className="flex gap-2 items-end">
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={handleImageUpload} />
          <button onClick={() => fileInputRef.current?.click()} disabled={uploadingImage} className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-secondary border border-border rounded-lg hover:border-primary/40 transition-all disabled:opacity-40">
            {uploadingImage ? <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" /> : <ImagePlus size={16} className="text-muted-foreground" />}
          </button>
          <textarea
            className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:border-primary/50 max-h-24"
            placeholder="Ask ARIA anything..."
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {if (e.key === "Enter" && !e.shiftKey) {e.preventDefault();handleSend();}}} />
          
          <button
            onClick={handleSend}
            disabled={sendMessage.isPending || !input.trim() && pendingImages.length === 0}
            className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-primary rounded-lg hover:bg-primary/90 transition-all disabled:opacity-30 neon-purple">
            
            <Send size={16} className="text-primary-foreground" />
          </button>
        </div>
      </div>
    </div>);

}