import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

const GOALS = [
  { id: "sixpack", emoji: "🏋️", label: "Six Pack" },
  { id: "confidence", emoji: "😤", label: "Confidence" },
  { id: "money", emoji: "💰", label: "Stack Money" },
  { id: "calm", emoji: "🧊", label: "Ice Calm" },
  { id: "glowup", emoji: "✨", label: "Glow Up Looks" },
  { id: "discipline", emoji: "⚡", label: "Discipline" },
  { id: "social", emoji: "🗣️", label: "Social Power" },
  { id: "skills", emoji: "🧠", label: "Learn Skills" },
];

const BODY_TYPES = [
  { id: "skinny", emoji: "🦴", label: "Skinny" },
  { id: "average", emoji: "🧍", label: "Average" },
  { id: "chubby", emoji: "🫃", label: "Chubby" },
  { id: "athletic", emoji: "💪", label: "Athletic" },
];

const MINDSET = [
  { id: "lost", label: "😵 Lost — don't know where to start" },
  { id: "motivated", label: "🔥 Motivated but inconsistent" },
  { id: "focused", label: "🎯 Focused but need structure" },
  { id: "locked", label: "⚡ Locked in, just need the plan" },
];

const MONEY = [
  { id: "broke", label: "💸 Broke — no income yet" },
  { id: "some", label: "💵 Some — occasional money" },
  { id: "steady", label: "📈 Steady — part-time or side hustle" },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    name: "",
    body_type: "",
    mindset_level: "",
    money_situation: "",
    goals: [],
  });

  const next = () => setStep((s) => s + 1);

  const toggleGoal = (id) => {
    setData((d) => ({
      ...d,
      goals: d.goals.includes(id) ? d.goals.filter((g) => g !== id) : [...d.goals, id],
    }));
  };

  const handleFinish = async () => {
    setLoading(true);
    await base44.entities.UserProfile.create({
      ...data,
      level: 1,
      xp: 0,
      xp_to_next: 500,
      streak: 0,
      stats: { strength: 1, discipline: 1, charisma: 1, wealth: 1, calm: 1, knowledge: 1 },
      onboarding_complete: true,
    });
    navigate("/");
  };

  const steps = [
    // Step 0: Name
    <motion.div key="name" className="flex flex-col gap-6 items-center" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <h1 className="font-display text-5xl text-neon-purple">GLOW UP PROTOCOL</h1>
      <p className="text-muted-foreground text-center font-medium tracking-wider uppercase text-sm">Anime MC Arc Begins</p>
      <p className="text-foreground/80 text-center">What's your name? This is your arc.</p>
      <input
        className="w-full bg-card border border-border rounded-lg px-4 py-3 text-foreground text-lg focus:outline-none focus:border-primary/60 font-semibold"
        placeholder="Enter your name..."
        value={data.name}
        onChange={(e) => setData((d) => ({ ...d, name: e.target.value }))}
        onKeyDown={(e) => e.key === "Enter" && data.name && next()}
      />
      <button
        onClick={next}
        disabled={!data.name}
        className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-display text-2xl tracking-widest disabled:opacity-30 neon-purple transition-all hover:scale-[1.02]"
      >
        NEXT →
      </button>
    </motion.div>,

    // Step 1: Body type
    <motion.div key="body" className="flex flex-col gap-5" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="font-display text-3xl text-neon-cyan">CURRENT BODY STATUS</h2>
      <p className="text-muted-foreground text-sm">Be honest. The AI coach starts from where you actually are.</p>
      <div className="grid grid-cols-2 gap-3">
        {BODY_TYPES.map((b) => (
          <button
            key={b.id}
            onClick={() => { setData((d) => ({ ...d, body_type: b.id })); }}
            className={`anime-card p-5 flex flex-col items-center gap-2 transition-all hover:scale-[1.02] ${data.body_type === b.id ? "border-primary/70 neon-purple" : ""}`}
          >
            <span className="text-3xl">{b.emoji}</span>
            <span className="font-display text-xl tracking-wider">{b.label}</span>
          </button>
        ))}
      </div>
      <button onClick={next} disabled={!data.body_type} className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-display text-2xl tracking-widest disabled:opacity-30">NEXT →</button>
    </motion.div>,

    // Step 2: Mindset
    <motion.div key="mindset" className="flex flex-col gap-5" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="font-display text-3xl text-neon-cyan">MINDSET LEVEL</h2>
      <p className="text-muted-foreground text-sm">Where are you mentally right now?</p>
      <div className="flex flex-col gap-3">
        {MINDSET.map((m) => (
          <button
            key={m.id}
            onClick={() => setData((d) => ({ ...d, mindset_level: m.id }))}
            className={`anime-card p-4 text-left font-semibold text-base transition-all ${data.mindset_level === m.id ? "border-primary/70 neon-purple" : ""}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <button onClick={next} disabled={!data.mindset_level} className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-display text-2xl tracking-widest disabled:opacity-30">NEXT →</button>
    </motion.div>,

    // Step 3: Money
    <motion.div key="money" className="flex flex-col gap-5" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="font-display text-3xl text-neon-gold">MONEY SITUATION</h2>
      <p className="text-muted-foreground text-sm">Real talk — what's your financial starting point?</p>
      <div className="flex flex-col gap-3">
        {MONEY.map((m) => (
          <button
            key={m.id}
            onClick={() => setData((d) => ({ ...d, money_situation: m.id }))}
            className={`anime-card p-4 text-left font-semibold text-base transition-all ${data.money_situation === m.id ? "border-primary/70 neon-purple" : ""}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <button onClick={next} disabled={!data.money_situation} className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-display text-2xl tracking-widest disabled:opacity-30">NEXT →</button>
    </motion.div>,

    // Step 4: Goals
    <motion.div key="goals" className="flex flex-col gap-5" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="font-display text-3xl text-neon-purple">YOUR MAIN GOALS</h2>
      <p className="text-muted-foreground text-sm">Pick everything you want to achieve. No limits.</p>
      <div className="grid grid-cols-2 gap-3">
        {GOALS.map((g) => (
          <button
            key={g.id}
            onClick={() => toggleGoal(g.id)}
            className={`anime-card p-4 flex flex-col items-center gap-2 transition-all hover:scale-[1.02] ${data.goals.includes(g.id) ? "border-primary/70 neon-purple" : ""}`}
          >
            <span className="text-2xl">{g.emoji}</span>
            <span className="font-display text-lg tracking-wider">{g.label}</span>
          </button>
        ))}
      </div>
      <button onClick={handleFinish} disabled={data.goals.length === 0 || loading} className="w-full bg-primary text-primary-foreground py-4 rounded-lg font-display text-2xl tracking-widest disabled:opacity-30 neon-purple">
        {loading ? "AI COACH THINKING..." : "START MY ARC →"}
      </button>
    </motion.div>,
  ];

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Progress dots */}
        <div className="flex gap-2 justify-center mb-8">
          {steps.map((_, i) => (
            <div key={i} className={`h-1 rounded-full transition-all duration-300 ${i <= step ? "bg-primary w-8" : "bg-border w-4"}`} />
          ))}
        </div>
        <AnimatePresence mode="wait">
          {steps[step]}
        </AnimatePresence>
      </div>
    </div>
  );
}