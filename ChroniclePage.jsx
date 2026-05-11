import { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ImagePlus, X, BookOpen, Camera } from "lucide-react";
import { format } from "date-fns";

const ENTRY_TYPES = [
  { id: "win", label: "🏆 WIN", color: "border-yellow-500/40 text-yellow-400 bg-yellow-500/10" },
  { id: "fitness", label: "💪 FITNESS", color: "border-red-500/40 text-red-400 bg-red-500/10" },
  { id: "mind", label: "🧠 MIND", color: "border-blue-500/40 text-blue-400 bg-blue-500/10" },
  { id: "money", label: "💰 MONEY", color: "border-green-500/40 text-green-400 bg-green-500/10" },
  { id: "calm", label: "❄️ CALM", color: "border-cyan-500/40 text-cyan-400 bg-cyan-500/10" },
  { id: "lesson", label: "📖 LESSON", color: "border-orange-500/40 text-orange-400 bg-orange-500/10" },
];

const TYPE_COLOR = Object.fromEntries(ENTRY_TYPES.map(t => [t.id, t.color]));

export default function ChroniclePage() {
  const qc = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const fileInputRef = useRef(null);
  const [showAdd, setShowAdd] = useState(false);
  const [filterType, setFilterType] = useState("all");
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    type: "win",
    title: "",
    content: "",
    mood: 7,
    image_urls: [],
  });

  const { data: entries = [] } = useQuery({
    queryKey: ["journal"],
    queryFn: () => base44.entities.JournalEntry.list("-date", 50),
  });

  const { data: profiles = [] } = useQuery({ queryKey: ["profiles"], queryFn: () => base44.entities.UserProfile.list() });
  const profile = profiles[0];

  const filtered = filterType === "all" ? entries : entries.filter(e => e.type === filterType);

  const createEntry = useMutation({
    mutationFn: async (data) => {
      const entry = await base44.entities.JournalEntry.create({ ...data, date: today, xp_earned: 30 });
      if (profile) {
        await base44.entities.UserProfile.update(profile.id, { xp: (profile.xp || 0) + 30 });
      }
      return entry;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
      setShowAdd(false);
      setForm({ type: "win", title: "", content: "", mood: 7, image_urls: [] });
    },
  });

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    const urls = await Promise.all(files.map(async (f) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: f });
      return file_url;
    }));
    setForm(f => ({ ...f, image_urls: [...f.image_urls, ...urls] }));
    setUploading(false);
  };

  const bodyStatMutation = useMutation({
    mutationFn: (data) => base44.entities.BodyStat.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bodystats"] }),
  });

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <h1 className="font-display text-4xl text-neon-cyan">CHRONICLE</h1>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 bg-accent/20 border border-accent/40 text-accent px-3 py-1.5 rounded-lg text-sm font-semibold">
          <Plus size={14} /> LOG
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setFilterType("all")} className={`flex-shrink-0 px-3 py-1 rounded-lg text-xs font-bold border transition-all ${filterType === "all" ? "bg-primary/20 border-primary/40 text-primary" : "border-border bg-card text-muted-foreground"}`}>ALL</button>
        {ENTRY_TYPES.map(t => (
          <button key={t.id} onClick={() => setFilterType(t.id)} className={`flex-shrink-0 px-3 py-1 rounded-lg text-xs font-bold border transition-all ${filterType === t.id ? `${t.color}` : "border-border bg-card text-muted-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Entries */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <BookOpen size={32} className="mx-auto mb-3 opacity-30" />
            <p className="font-semibold">No entries yet</p>
            <p className="text-sm mt-1">Start chronicling your arc</p>
          </div>
        )}
        {filtered.map((entry) => (
          <motion.div key={entry.id} layout className="anime-card p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded border font-bold ${TYPE_COLOR[entry.type] || "border-border text-muted-foreground"}`}>
                  {ENTRY_TYPES.find(t => t.id === entry.type)?.label || entry.type?.toUpperCase()}
                </span>
                <span className="text-xs text-muted-foreground">{entry.date}</span>
              </div>
              {entry.mood && (
                <span className="text-xs text-neon-cyan font-bold">Mood {entry.mood}/10</span>
              )}
            </div>
            {entry.title && <h3 className="font-semibold text-foreground">{entry.title}</h3>}
            <p className="text-sm text-muted-foreground leading-relaxed">{entry.content}</p>
            {entry.image_urls?.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {entry.image_urls.map((url, i) => (
                  <img key={i} src={url} className="w-20 h-20 rounded-lg object-cover border border-border" alt="" />
                ))}
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Add Entry Modal */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
            <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="w-full max-w-md bg-card border border-border rounded-t-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
              <h2 className="font-display text-2xl text-neon-cyan">NEW ENTRY</h2>

              {/* Type */}
              <div className="flex gap-2 flex-wrap">
                {ENTRY_TYPES.map(t => (
                  <button key={t.id} onClick={() => setForm(f => ({ ...f, type: t.id }))} className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${form.type === t.id ? t.color : "border-border bg-secondary text-muted-foreground"}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              <input className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50" placeholder="Title (optional)..." value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} />
              <textarea className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 resize-none" placeholder="What happened? What did you learn? How are you feeling?" rows={5} value={form.content} onChange={(e) => setForm(f => ({ ...f, content: e.target.value }))} />

              {/* Mood */}
              <div>
                <label className="text-xs text-muted-foreground font-semibold block mb-2">MOOD: {form.mood}/10</label>
                <div className="flex gap-1">
                  {[1,2,3,4,5,6,7,8,9,10].map(n => (
                    <button key={n} onClick={() => setForm(f => ({ ...f, mood: n }))} className={`w-7 h-7 rounded text-xs font-bold transition-all ${form.mood >= n ? "bg-primary text-primary-foreground" : "bg-border text-muted-foreground"}`}>{n}</button>
                  ))}
                </div>
              </div>

              {/* Images */}
              <div>
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={handleImageUpload} />
                <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="flex items-center gap-2 text-sm text-muted-foreground border border-dashed border-border rounded-lg px-3 py-2 hover:border-primary/40 transition-all w-full justify-center disabled:opacity-40">
                  {uploading ? <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" /> : <Camera size={16} />}
                  <span>{uploading ? "Uploading..." : "Add Photos"}</span>
                </button>
                {form.image_urls.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {form.image_urls.map((url, i) => (
                      <div key={i} className="relative">
                        <img src={url} className="w-14 h-14 rounded-lg object-cover" alt="" />
                        <button onClick={() => setForm(f => ({ ...f, image_urls: f.image_urls.filter((_, j) => j !== i) }))} className="absolute -top-1 -right-1 w-4 h-4 bg-destructive rounded-full flex items-center justify-center">
                          <X size={10} className="text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowAdd(false)} className="flex-1 bg-secondary border border-border py-3 rounded-lg font-semibold text-muted-foreground">CANCEL</button>
                <button
                  onClick={() => { if (form.content.trim()) createEntry.mutate(form); }}
                  disabled={!form.content.trim() || createEntry.isPending}
                  className="flex-1 bg-accent text-accent-foreground py-3 rounded-lg font-display text-xl tracking-wider disabled:opacity-30"
                >
                  CHRONICLE
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}