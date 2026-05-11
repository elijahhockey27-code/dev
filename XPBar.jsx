import { motion } from "framer-motion";

export default function XPBar({ xp = 0, xpToNext = 500, level = 1 }) {
  const pct = Math.min((xp / xpToNext) * 100, 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground font-semibold tracking-wider uppercase">Power Level</span>
        <span className="text-xs font-bold text-neon-purple">{xp} / {xpToNext} XP</span>
      </div>
      <div className="h-2 bg-border rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ background: "linear-gradient(90deg, hsl(270 80% 60%), hsl(195 90% 55%))" }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}