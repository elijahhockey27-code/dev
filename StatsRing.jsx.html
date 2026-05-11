import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { STAT_INFO } from "@/lib/levelSystem";

const STATS = ["strength", "discipline", "charisma", "wealth", "calm", "knowledge"];

export default function StatsRing({ stats = {} }) {
  const [selected, setSelected] = useState(null);
  const info = selected ? STAT_INFO[selected] : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {STATS.map((key) => {
          const { label, emoji, color, description } = STAT_INFO[key];
          const val = stats[key] || 1;
          const pct = Math.min((val / 100) * 100, 100);
          const isSelected = selected === key;
          return (
            <button
              key={key}
              onClick={() => setSelected(isSelected ? null : key)}
              className={`anime-card p-3 flex flex-col items-center gap-1 transition-all hover:scale-[1.03] ${isSelected ? "border-primary/60" : ""}`}
            >
              <div className="relative w-12 h-12">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="16" fill="none" stroke="hsl(240 6% 18%)" strokeWidth="4" />
                  <motion.circle
                    cx="20" cy="20" r="16"
                    fill="none"
                    stroke={color}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${pct} 100`}
                    initial={{ strokeDasharray: "0 100" }}
                    animate={{ strokeDasharray: `${pct} 100` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    style={{ filter: `drop-shadow(0 0 4px ${color})` }}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" style={{ color }}>
                  {val}
                </span>
              </div>
              <span className="text-[10px] font-display tracking-widest text-muted-foreground">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Stat detail panel */}
      <AnimatePresence>
        {selected && info && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-lg border p-3 space-y-2" style={{ borderColor: `${info.color}40`, background: `${info.color}08` }}>
              <div className="flex items-center gap-2">
                <span className="text-lg">{info.emoji}</span>
                <span className="font-display text-lg tracking-widest" style={{ color: info.color }}>{info.label}</span>
                <span className="ml-auto font-bold text-sm" style={{ color: info.color }}>{stats[selected] || 1}/100</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{info.description}</p>
              <div className="flex flex-wrap gap-1">
                {info.growsFrom.map((g, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded-full border font-semibold" style={{ borderColor: `${info.color}40`, color: info.color }}>
                    +{g}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}