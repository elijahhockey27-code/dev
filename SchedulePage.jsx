import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X, Calendar } from "lucide-react";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const DAY_SHORT = { monday: "MON", tuesday: "TUE", wednesday: "WED", thursday: "THU", friday: "FRI", saturday: "SAT", sunday: "SUN" };
const CATEGORIES = ["fitness", "mind", "money", "calm", "skill", "social", "other"];
const CAT_ICONS = { fitness: "💪", mind: "🧠", money: "💰", calm: "❄️", skill: "📖", social: "🗣️", other: "📌" };

const todayName = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

export default function SchedulePage() {
  const qc = useQueryClient();
  const [activeDay, setActiveDay] = useState(todayName);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: "", time: "", category: "fitness", description: "" });

  const { data: schedules = [] } = useQuery({
    queryKey: ["schedules"],
    queryFn: () => base44.entities.Schedule.list(),
    refetchInterval: 10000,
  });

  // Real-time updates (catches ARIA adding items)
  useEffect(() => {
    const unsub = base44.entities.Schedule.subscribe(() => qc.invalidateQueries({ queryKey: ["schedules"] }));
    return () => unsub();
  }, [qc]);

  const daySchedule = schedules.filter(s => s.day_of_week === activeDay).sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const createSchedule = useMutation({
    mutationFn: (data) => base44.entities.Schedule.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["schedules"] }); setShowAdd(false); setForm({ title: "", time: "", category: "fitness", description: "" }); },
  });

  const deleteSchedule = useMutation({
    mutationFn: (id) => base44.entities.Schedule.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedules"] }),
  });

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <h1 className="font-display text-4xl text-neon-purple">SCHEDULE</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 bg-primary/20 border border-primary/40 text-primary px-3 py-1.5 rounded-lg text-sm font-semibold">
          <Plus size={14} /> ADD
        </button>
      </div>

      {/* Day Selector */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {DAYS.map((day) => {
          const count = schedules.filter(s => s.day_of_week === day).length;
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={`flex-shrink-0 flex flex-col items-center px-3 py-2 rounded-lg border transition-all ${activeDay === day ? "bg-primary/20 border-primary/50 text-primary" : day === todayName ? "border-border bg-card text-foreground" : "border-border bg-card text-muted-foreground"}`}
            >
              <span className="text-xs font-display tracking-wider">{DAY_SHORT[day]}</span>
              {count > 0 && <span className="text-[10px] text-primary mt-0.5">{count}</span>}
              {day === todayName && activeDay !== day && <span className="text-[10px] text-accent">TODAY</span>}
            </button>
          );
        })}
      </div>

      {/* Schedule for day */}
      <div className="space-y-2">
        {daySchedule.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Calendar size={32} className="mx-auto mb-3 opacity-30" />
            <p className="font-semibold">{DAY_SHORT[activeDay]} is open</p>
            <p className="text-sm mt-1">Add activities to your schedule</p>
          </div>
        )}
        {daySchedule.map((item) => (
          <motion.div key={item.id} layout className="anime-card p-4 flex items-center gap-3">
            <div className="text-2xl">{CAT_ICONS[item.category] || "📌"}</div>
            <div className="flex-1">
              <p className="font-semibold text-foreground">{item.title}</p>
              {item.time && <p className="text-xs text-neon-cyan font-bold">{item.time}</p>}
              {item.description && <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>}
            </div>
            <button onClick={() => deleteSchedule.mutate(item.id)} className="text-muted-foreground hover:text-destructive transition-colors p-1">
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </div>

      {/* Add Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="w-full max-w-md bg-card border border-border rounded-t-2xl p-5 space-y-4">
              <h2 className="font-display text-2xl text-neon-purple">ADD TO SCHEDULE</h2>

              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Activity title..." value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground font-semibold block mb-1">TIME</label>
                  <input type="time" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none" value={form.time} onChange={(e) => setForm(f => ({ ...f, time: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-semibold block mb-1">CATEGORY</label>
                  <select className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none" value={form.category} onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{CAT_ICONS[c]} {c}</option>)}
                  </select>
                </div>
              </div>

              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Notes (optional)..." value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="text-muted-foreground font-semibold mb-1 col-span-2">DAY</label>
                {DAYS.map(d => (
                  <button key={d} onClick={() => setActiveDay(d)} className={`py-2 rounded-lg border text-xs font-bold transition-all ${activeDay === d ? "bg-primary/20 border-primary/50 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
                    {DAY_SHORT[d]}
                  </button>
                ))}
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowAdd(false)} className="flex-1 bg-secondary border border-border py-3 rounded-lg font-semibold text-muted-foreground">CANCEL</button>
                <button onClick={() => { if (form.title) createSchedule.mutate({ ...form, day_of_week: activeDay }); }} disabled={!form.title || createSchedule.isPending} className="flex-1 bg-primary text-primary-foreground py-3 rounded-lg font-display text-xl tracking-wider disabled:opacity-30">
                  ADD
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}