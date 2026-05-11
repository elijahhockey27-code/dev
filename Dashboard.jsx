import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, Zap, Trophy, ArrowUp } from "lucide-react";
import XPBar from "@/components/XPBar";
import StatsRing from "@/components/StatsRing";
import { format } from "date-fns";
import { checkLevelUp, calcStatGain, CATEGORY_STAT_MAP, xpRequiredForLevel, scaleQuestXP } from "@/lib/levelSystem";

const MOOD_LABELS = ["", "😵 Awful", "😞 Bad", "😕 Meh", "😐 Okay", "🙂 Good", "😊 Fine", "😄 Good", "😁 Great", "🤩 Amazing", "🔥 LOCKED IN"];

export default function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");

  const [mood, setMood] = useState(null);
  const [showMoodLog, setShowMoodLog] = useState(false);
  const [quickLog, setQuickLog] = useState("");
  const [activeTab, setActiveTab] = useState("fitness");
  const [levelUpNotif, setLevelUpNotif] = useState(null);

  const { data: profiles } = useQuery({
    queryKey: ["profiles"],
    queryFn: () => base44.entities.UserProfile.list(),
    refetchInterval: 30000,
  });

  const profile = profiles?.[0];

  const { data: quests } = useQuery({
    queryKey: ["quests"],
    queryFn: () => base44.entities.Quest.list(),
    refetchInterval: 15000,
  });

  const { data: todayStat } = useQuery({
    queryKey: ["bodystat-today"],
    queryFn: () => base44.entities.BodyStat.filter({ date: today }),
  });

  // Real-time subscriptions
  useEffect(() => {
    const unsub1 = base44.entities.UserProfile.subscribe(() => {
      qc.invalidateQueries({ queryKey: ["profiles"] });
    });
    const unsub2 = base44.entities.Quest.subscribe(() => {
      qc.invalidateQueries({ queryKey: ["quests"] });
    });
    return () => { unsub1(); unsub2(); };
  }, [qc]);

  const updateProfile = useMutation({
    mutationFn: ({ id, data }) => base44.entities.UserProfile.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });

  const createBodyStat = useMutation({
    mutationFn: (data) => base44.entities.BodyStat.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bodystat-today"] }),
  });

  const createJournal = useMutation({
    mutationFn: async (data) => {
      await base44.entities.JournalEntry.create(data);
      if (!profile) return;
      const xpGain = 30;
      const statKey = CATEGORY_STAT_MAP[data.type] || "discipline";
      const currentStats = profile.stats || {};
      const statGain = calcStatGain(currentStats[statKey] || 1, profile.level || 1, 1);
      const newStats = { ...currentStats, [statKey]: (currentStats[statKey] || 1) + statGain };
      const newXP = (profile.xp || 0) + xpGain;
      const levelData = checkLevelUp({ level: profile.level || 1, xp: newXP });
      if (levelData.levelsGained > 0) setLevelUpNotif(levelData.level);
      await base44.entities.UserProfile.update(profile.id, {
        xp: levelData.xp,
        level: levelData.level,
        xp_to_next: levelData.xp_to_next,
        stats: newStats,
      });
      qc.invalidateQueries({ queryKey: ["profiles"] });
    },
    onSuccess: () => setQuickLog(""),
  });

  const todayQuests = (quests || []).filter((q) => q.category === activeTab);
  const completedToday = todayQuests.filter((q) => (q.completed_dates || []).includes(today)).length;

  const completeQuest = useMutation({
    mutationFn: async (quest) => {
      if (!profile) return;
      const dates = quest.completed_dates || [];
      if (dates.includes(today)) return;
      await base44.entities.Quest.update(quest.id, { completed_dates: [...dates, today] });

      const level = profile.level || 1;
      const baseXP = quest.xp_reward || 50;
      const xpGain = scaleQuestXP(baseXP, level);

      // Stat growth
      const statKey = CATEGORY_STAT_MAP[quest.category] || "discipline";
      const currentStats = profile.stats || {};
      const statGain = calcStatGain(currentStats[statKey] || 1, level, 3);
      const newStats = { ...currentStats, [statKey]: (currentStats[statKey] || 1) + statGain };

      // Also grow discipline for every completed quest
      if (statKey !== "discipline") {
        const discGain = calcStatGain(currentStats.discipline || 1, level, 1);
        newStats.discipline = (currentStats.discipline || 1) + discGain;
      }

      const newXP = (profile.xp || 0) + xpGain;
      const levelData = checkLevelUp({ level, xp: newXP });
      if (levelData.levelsGained > 0) setLevelUpNotif(levelData.level);

      await base44.entities.UserProfile.update(profile.id, {
        xp: levelData.xp,
        level: levelData.level,
        xp_to_next: levelData.xp_to_next,
        stats: newStats,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quests"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
    },
  });

  useEffect(() => {
    if (!profile && profiles !== undefined) navigate("/onboarding");
  }, [profile, profiles]);

  if (!profile) return (
    <div className="flex items-center justify-center h-screen">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const tabs = ["fitness", "mind", "money", "calm", "skill", "social"];
  const tabLabels = { fitness: "💪", mind: "🧠", money: "💰", calm: "❄️", skill: "📖", social: "🗣️" };
  const level = profile.level || 1;

  return (
    <div className="p-4 space-y-4">
      {/* Level Up Notification */}
      <AnimatePresence>
        {levelUpNotif && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -20 }}
            className="fixed inset-x-4 top-6 z-50 bg-primary text-primary-foreground rounded-xl p-4 flex items-center gap-3 neon-purple shadow-xl max-w-md mx-auto"
            onClick={() => setLevelUpNotif(null)}
          >
            <ArrowUp size={24} className="text-yellow-300 flex-shrink-0" />
            <div>
              <p className="font-display text-2xl tracking-widest">LEVEL UP!</p>
              <p className="text-sm opacity-90">You are now <strong>Level {levelUpNotif}</strong>. The arc continues.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="font-display text-3xl text-neon-purple">{profile.name?.toUpperCase()}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs font-semibold text-muted-foreground tracking-widest uppercase">
              Level {level}
            </span>
            <span className="flex items-center gap-1 text-xs font-bold text-orange-400">
              <Flame size={12} /> {profile.streak || 0} days
            </span>
          </div>
        </div>
        <div className="anime-card p-2 px-4 flex flex-col items-center neon-purple">
          <Zap size={16} className="text-neon-purple" />
          <span className="font-display text-xl text-neon-purple">{profile.xp || 0}</span>
          <span className="text-[10px] text-muted-foreground tracking-widest">/ {xpRequiredForLevel(level)} XP</span>
        </div>
      </div>

      <XPBar xp={profile.xp || 0} xpToNext={xpRequiredForLevel(level)} level={level} />

      {/* Level difficulty hint */}
      <p className="text-xs text-muted-foreground text-center">
        Level {level} → {level + 1} requires <span className="text-primary font-bold">{xpRequiredForLevel(level).toLocaleString()} XP</span>
        {level >= 5 && <span className="text-destructive/80"> — the higher you climb, the harder it gets</span>}
      </p>

      {/* Stats */}
      <div className="anime-card p-4">
        <h3 className="font-display text-xl tracking-widest text-muted-foreground mb-1">ATTRIBUTES</h3>
        <p className="text-xs text-muted-foreground mb-3">Tap any stat to see what it means and how to grow it</p>
        <StatsRing stats={profile.stats} />
      </div>

      {/* Mood Check */}
      <div className="anime-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-xl tracking-widest">MOOD CHECK</h3>
          <button onClick={() => setShowMoodLog(!showMoodLog)} className="text-xs text-primary font-semibold">
            {showMoodLog ? "CLOSE" : "LOG"}
          </button>
        </div>
        {showMoodLog && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3">
            <p className="text-sm text-muted-foreground">How are you feeling today? (1-10)</p>
            <div className="flex gap-1 flex-wrap">
              {[1,2,3,4,5,6,7,8,9,10].map((n) => (
                <button key={n} onClick={() => setMood(n)} className={`w-8 h-8 rounded font-bold text-sm transition-all ${mood === n ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground"}`}>
                  {n}
                </button>
              ))}
            </div>
            {mood && <p className="text-sm font-semibold text-neon-cyan">{MOOD_LABELS[mood]}</p>}
            <button
              onClick={() => {
                if (mood) {
                  if (todayStat?.[0]) {
                    base44.entities.BodyStat.update(todayStat[0].id, { mood });
                  } else {
                    createBodyStat.mutate({ date: today, mood });
                  }
                  setShowMoodLog(false);
                }
              }}
              disabled={!mood}
              className="w-full bg-primary/20 border border-primary/30 text-primary font-semibold py-2 rounded-lg text-sm disabled:opacity-30"
            >
              SAVE MOOD +10 XP
            </button>
          </motion.div>
        )}
        {!showMoodLog && todayStat?.[0]?.mood && (
          <p className="text-neon-cyan font-semibold">{MOOD_LABELS[todayStat[0].mood]}</p>
        )}
      </div>

      {/* Quick Log */}
      <div className="anime-card p-4">
        <h3 className="font-display text-xl tracking-widest mb-3">QUICK LOG</h3>
        <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
          {["win", "fitness", "mind", "money", "calm", "lesson"].map((t) => (
            <button key={t} onClick={() => setActiveTab(t)} className={`px-3 py-1 rounded text-xs font-bold whitespace-nowrap uppercase tracking-wider transition-all ${activeTab === t ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground"}`}>
              {t}
            </button>
          ))}
        </div>
        <textarea
          className="w-full bg-muted border border-border rounded-lg p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:border-primary/50"
          rows={3}
          placeholder="Chronicle your arc... what happened today?"
          value={quickLog}
          onChange={(e) => setQuickLog(e.target.value)}
        />
        <button
          onClick={() => { if (quickLog.trim()) createJournal.mutate({ date: today, type: activeTab, content: quickLog }); }}
          disabled={!quickLog.trim() || createJournal.isPending}
          className="mt-2 w-full bg-primary text-primary-foreground py-2 rounded-lg font-display text-xl tracking-widest disabled:opacity-30"
        >
          CHRONICLE IT
        </button>
      </div>

      {/* Today's Missions */}
      <div className="anime-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-xl tracking-widest">TODAY'S MISSIONS</h3>
          <button onClick={() => navigate("/quests")} className="text-xs text-primary font-semibold">VIEW ALL</button>
        </div>
        <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button key={t} onClick={() => setActiveTab(t)} className={`px-2 py-1 rounded text-lg transition-all ${activeTab === t ? "bg-primary/20" : ""}`}>
              {tabLabels[t]}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {todayQuests.length === 0 && (
            <p className="text-muted-foreground text-sm text-center py-3">No quests yet. <button onClick={() => navigate("/quests")} className="text-primary font-semibold">Add some →</button></p>
          )}
          {todayQuests.slice(0, 4).map((quest) => {
            const done = (quest.completed_dates || []).includes(today);
            const scaledXP = scaleQuestXP(quest.xp_reward || 50, level);
            return (
              <button
                key={quest.id}
                onClick={() => !done && completeQuest.mutate(quest)}
                className={`w-full anime-card p-3 flex items-center gap-3 text-left transition-all ${done ? "opacity-60" : "hover:border-primary/40"}`}
              >
                <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${done ? "bg-primary border-primary" : "border-border"}`}>
                  {done && <span className="text-[10px] text-primary-foreground">✓</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-sm ${done ? "line-through text-muted-foreground" : ""}`}>{quest.title}</p>
                </div>
                <span className="text-xs text-neon-purple font-bold">+{scaledXP}</span>
              </button>
            );
          })}
        </div>
        {completedToday > 0 && (
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Trophy size={12} className="text-neon-gold" />
            <span>{completedToday}/{todayQuests.length} missions complete</span>
          </div>
        )}
      </div>
    </div>
  );
}