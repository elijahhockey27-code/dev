import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Sword, Trophy, ArrowUp } from "lucide-react";
import { format } from "date-fns";
import { checkLevelUp, calcStatGain, CATEGORY_STAT_MAP, scaleQuestXP } from "@/lib/levelSystem";

const CATEGORIES = ["fitness", "mind", "money", "calm", "skill", "social"];
const CAT_ICONS = { fitness: "💪", mind: "🧠", money: "💰", calm: "❄️", skill: "📖", social: "🗣️" };
const CAT_COLORS = {
  fitness: "border-red-500/40 bg-red-500/10",
  mind: "border-blue-500/40 bg-blue-500/10",
  money: "border-green-500/40 bg-green-500/10",
  calm: "border-cyan-500/40 bg-cyan-500/10",
  skill: "border-orange-500/40 bg-orange-500/10",
  social: "border-yellow-500/40 bg-yellow-500/10",
};

export default function QuestsPage() {
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const [activeTab, setActiveTab] = useState("fitness");
  const [showAdd, setShowAdd] = useState(false);
  const [newQuest, setNewQuest] = useState({ title: "", description: "", xp_reward: 50, difficulty: "medium" });

  const { data: quests = [] } = useQuery({ queryKey: ["quests"], queryFn: () => base44.entities.Quest.list() });
  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: () => base44.entities.UserProfile.list() });
  const profile = profiles[0];

  const tabQuests = quests.filter((q) => q.category === activeTab);

  const createQuest = useMutation({
    mutationFn: (data) => base44.entities.Quest.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["quests"] }); setShowAdd(false); setNewQuest({ title: "", description: "", xp_reward: 50, difficulty: "medium" }); },
  });

  const deleteQuest = useMutation({
    mutationFn: (id) => base44.entities.Quest.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quests"] }),
  });

  const completeQuest = useMutation({
    mutationFn: async (quest) => {
      if (!profile) return;
      const dates = quest.completed_dates || [];
      if (dates.includes(today)) return;
      await base44.entities.Quest.update(quest.id, { completed_dates: [...dates, today] });

      const level = profile.level || 1;
      const xpGain = scaleQuestXP(quest.xp_reward || 50, level);
      const statKey = CATEGORY_STAT_MAP[quest.category] || "discipline";
      const currentStats = profile.stats || {};
      const statGain = calcStatGain(currentStats[statKey] || 1, level, 3);
      const newStats = { ...currentStats, [statKey]: (currentStats[statKey] || 1) + statGain };
      if (statKey !== "discipline") {
        const discGain = calcStatGain(currentStats.discipline || 1, level, 1);
        newStats.discipline = (currentStats.discipline || 1) + discGain;
      }
      const newXP = (profile.xp || 0) + xpGain;
      const levelData = checkLevelUp({ level, xp: newXP });
      await base44.entities.UserProfile.update(profile.id, {
        xp: levelData.xp,
        level: levelData.level,
        xp_to_next: levelData.xp_to_next,
        stats: newStats,
      });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["quests"] }); qc.invalidateQueries({ queryKey: ["profiles"] }); },
  });

  // Real-time updates
  useEffect(() => {
    const unsub = base44.entities.Quest.subscribe(() => qc.invalidateQueries({ queryKey: ["quests"] }));
    return () => unsub();
  }, [qc]);

  const totalDone = tabQuests.filter((q) => (q.completed_dates || []).includes(today)).length;

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <h1 className="font-display text-4xl text-neon-purple">QUEST BOARD</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 bg-primary/20 border border-primary/40 text-primary px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-primary/30 transition-all">
          <Plus size={14} /> ADD
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const done = quests.filter(q => q.category === cat && (q.completed_dates || []).includes(today)).length;
          const total = quests.filter(q => q.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setActiveTab(cat)}
              className={`flex-shrink-0 px-3 py-2 rounded-lg text-sm font-semibold transition-all border ${activeTab === cat ? `${CAT_COLORS[cat]} text-foreground` : "border-border bg-card text-muted-foreground"}`}
            >
              {CAT_ICONS[cat]} {cat.toUpperCase()}
              {total > 0 && <span className="ml-1 text-[10px] opacity-70">{done}/{total}</span>}
            </button>
          );
        })}
      </div>

      {/* Progress */}
      {tabQuests.length > 0 && (
        <div className="anime-card p-3 flex items-center gap-3">
          <Trophy size={16} className="text-neon-gold" />
          <div className="flex-1">
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold">{totalDone}/{tabQuests.length} done today</span>
              <span className="text-primary">{Math.round((totalDone / tabQuests.length) * 100)}%</span>
            </div>
            <div className="h-1.5 bg-border rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${(totalDone / tabQuests.length) * 100}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Quest List */}
      <div className="space-y-2">
        <AnimatePresence>
          {tabQuests.map((quest) => {
            const done = (quest.completed_dates || []).includes(today);
            const timesCompleted = (quest.completed_dates || []).length;
            return (
              <motion.div key={quest.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}>
                <div className={`anime-card p-4 transition-all ${done ? "opacity-60" : ""}`}>
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => !done && completeQuest.mutate(quest)}
                      className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center mt-0.5 transition-all ${done ? "bg-primary border-primary" : "border-border hover:border-primary/50"}`}
                    >
                      {done && <span className="text-[10px] text-primary-foreground font-bold">✓</span>}
                    </button>
                    <div className="flex-1">
                      <p className={`font-semibold ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>{quest.title}</p>
                      {quest.description && <p className="text-xs text-muted-foreground mt-0.5">{quest.description}</p>}
                      <div className="flex items-center gap-3 mt-2">
                        <span className={`text-xs px-2 py-0.5 rounded font-semibold ${quest.difficulty === "hard" ? "bg-destructive/20 text-destructive" : quest.difficulty === "easy" ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"}`}>
                          {quest.difficulty?.toUpperCase()}
                        </span>
                        <span className="text-xs text-neon-purple font-bold">+{scaleQuestXP(quest.xp_reward || 50, profiles[0]?.level || 1)} XP</span>
                        {timesCompleted > 0 && <span className="text-xs text-muted-foreground">🔥 {timesCompleted}x done</span>}
                      </div>
                    </div>
                    <button onClick={() => deleteQuest.mutate(quest.id)} className="text-muted-foreground hover:text-destructive transition-colors p-1">
                      <X size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {tabQuests.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Sword size={32} className="mx-auto mb-3 opacity-30" />
            <p className="font-semibold">No {activeTab} quests yet</p>
            <p className="text-sm mt-1">Add your first quest to start leveling up</p>
          </div>
        )}
      </div>

      {/* Add Quest Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="w-full max-w-md bg-card border border-border rounded-t-2xl p-5 space-y-4">
              <h2 className="font-display text-2xl text-neon-purple">NEW QUEST</h2>
              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Quest title..." value={newQuest.title} onChange={(e) => setNewQuest(q => ({ ...q, title: e.target.value }))} />
              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Description (optional)..." value={newQuest.description} onChange={(e) => setNewQuest(q => ({ ...q, description: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground font-semibold mb-1 block">CATEGORY</label>
                  <select className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none" value={activeTab} onChange={(e) => setNewQuest(q => ({ ...q, category: e.target.value }))}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-semibold mb-1 block">DIFFICULTY</label>
                  <select className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none" value={newQuest.difficulty} onChange={(e) => setNewQuest(q => ({ ...q, difficulty: e.target.value }))}>
                    <option value="easy">Easy (+30 XP)</option>
                    <option value="medium">Medium (+50 XP)</option>
                    <option value="hard">Hard (+100 XP)</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowAdd(false)} className="flex-1 bg-secondary border border-border py-3 rounded-lg font-semibold text-muted-foreground">CANCEL</button>
                <button
                  onClick={() => {
                    if (!newQuest.title) return;
                    const xpMap = { easy: 30, medium: 50, hard: 100 };
                    createQuest.mutate({ ...newQuest, category: activeTab, xp_reward: xpMap[newQuest.difficulty] || 50 });
                  }}
                  disabled={!newQuest.title || createQuest.isPending}
                  className="flex-1 bg-primary text-primary-foreground py-3 rounded-lg font-display text-xl tracking-wider disabled:opacity-30"
                >
                  CREATE
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}