import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, TrendingUp, TrendingDown, DollarSign, Wallet } from "lucide-react";
import { format } from "date-fns";

const TX_TYPES = [
  { id: "save", label: "💰 Save", color: "text-green-400 bg-green-500/10 border-green-500/30" },
  { id: "income", label: "📈 Income", color: "text-blue-400 bg-blue-500/10 border-blue-500/30" },
  { id: "spent", label: "💸 Spent", color: "text-red-400 bg-red-500/10 border-red-500/30" },
];

export default function MoneyPage() {
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ type: "save", amount: "", description: "", category: "" });

  const { data: logs = [] } = useQuery({
    queryKey: ["moneylogs"],
    queryFn: () => base44.entities.MoneyLog.list("-date", 100),
  });

  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: () => base44.entities.UserProfile.list() });
  const profile = profiles[0];

  const totalSaved = logs.filter(l => l.type === "save").reduce((s, l) => s + (l.amount || 0), 0);
  const totalIncome = logs.filter(l => l.type === "income").reduce((s, l) => s + (l.amount || 0), 0);
  const totalSpent = logs.filter(l => l.type === "spent").reduce((s, l) => s + (l.amount || 0), 0);
  const netBalance = totalSaved + totalIncome - totalSpent;

  const thisMonth = format(new Date(), "yyyy-MM");
  const monthLogs = logs.filter(l => l.date?.startsWith(thisMonth));
  const monthNet = monthLogs.reduce((s, l) => l.type === "spent" ? s - l.amount : s + l.amount, 0);

  const addLog = useMutation({
    mutationFn: async (data) => {
      const log = await base44.entities.MoneyLog.create({ ...data, date: today, amount: parseFloat(data.amount) });
      if (profile && (data.type === "save" || data.type === "income")) {
        await base44.entities.UserProfile.update(profile.id, {
          xp: (profile.xp || 0) + 25,
          stats: { ...profile.stats, wealth: Math.min((profile.stats?.wealth || 1) + 1, 100) },
        });
      }
      return log;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["moneylogs"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
      setShowAdd(false);
      setForm({ type: "save", amount: "", description: "", category: "" });
    },
  });

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <h1 className="font-display text-4xl text-neon-gold">MONEY POWER</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 px-3 py-1.5 rounded-lg text-sm font-semibold">
          <Plus size={14} /> LOG
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="anime-card p-4 col-span-2">
          <p className="text-xs text-muted-foreground font-semibold tracking-wider uppercase mb-1">Net Balance</p>
          <p className={`font-display text-4xl ${netBalance >= 0 ? "text-neon-gold" : "text-destructive"}`}>
            ${netBalance.toFixed(2)}
          </p>
        </div>
        <div className="anime-card p-3">
          <p className="text-xs text-muted-foreground mb-1">Total Saved</p>
          <p className="font-display text-2xl text-green-400">${totalSaved.toFixed(2)}</p>
        </div>
        <div className="anime-card p-3">
          <p className="text-xs text-muted-foreground mb-1">This Month</p>
          <p className={`font-display text-2xl ${monthNet >= 0 ? "text-green-400" : "text-destructive"}`}>
            ${monthNet.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Transaction History */}
      <div>
        <h3 className="font-display text-xl text-muted-foreground tracking-widest mb-3">TRANSACTION LOG</h3>
        <div className="space-y-2">
          {logs.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Wallet size={32} className="mx-auto mb-3 opacity-30" />
              <p className="font-semibold">No transactions yet</p>
              <p className="text-sm">Start logging your money moves</p>
            </div>
          )}
          {logs.map((log) => {
            const typeInfo = TX_TYPES.find(t => t.id === log.type);
            return (
              <div key={log.id} className="anime-card p-3 flex items-center gap-3">
                <div className={`px-2 py-1 rounded border text-xs font-bold ${typeInfo?.color}`}>
                  {typeInfo?.label}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{log.description || "Transaction"}</p>
                  <p className="text-xs text-muted-foreground">{log.date}</p>
                </div>
                <p className={`font-bold text-base font-display ${log.type === "spent" ? "text-red-400" : "text-green-400"}`}>
                  {log.type === "spent" ? "-" : "+"}${(log.amount || 0).toFixed(2)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="w-full max-w-md bg-card border border-border rounded-t-2xl p-5 space-y-4">
              <h2 className="font-display text-2xl text-neon-gold">LOG TRANSACTION</h2>

              <div className="flex gap-2">
                {TX_TYPES.map(t => (
                  <button key={t.id} onClick={() => setForm(f => ({ ...f, type: t.id }))} className={`flex-1 py-2 rounded-lg border text-xs font-bold transition-all ${form.type === t.id ? t.color : "border-border bg-secondary text-muted-foreground"}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="text-xs text-muted-foreground font-semibold block mb-1">AMOUNT ($)</label>
                <input type="number" className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-lg text-foreground focus:outline-none focus:border-primary/50 font-bold" placeholder="0.00" value={form.amount} onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>

              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Description..." value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />

              <div className="flex gap-3">
                <button onClick={() => setShowAdd(false)} className="flex-1 bg-secondary border border-border py-3 rounded-lg font-semibold text-muted-foreground">CANCEL</button>
                <button onClick={() => { if (form.amount && parseFloat(form.amount) > 0) addLog.mutate(form); }} disabled={!form.amount || addLog.isPending} className="flex-1 bg-yellow-500 text-black py-3 rounded-lg font-display text-xl tracking-wider disabled:opacity-30 neon-gold">
                  LOG IT
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}