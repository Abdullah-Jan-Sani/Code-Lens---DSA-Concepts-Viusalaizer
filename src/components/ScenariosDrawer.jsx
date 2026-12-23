import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, Search, Trash2, X } from 'lucide-react';

export default function ScenariosDrawer({ isOpen, onClose, onSelectScenario }) {
  const [scenarios, setScenarios] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchScenarios = async (q = '') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/scenarios${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        setScenarios(data.scenarios || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchScenarios(query);
    }
  }, [isOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchScenarios(query);
  };

  const handleDelete = async (e, slug) => {
    e.stopPropagation();
    const res = await fetch(`/api/scenarios/${encodeURIComponent(slug)}`, { method: 'DELETE' });
    if (res.ok) {
      setScenarios((prev) => prev.filter((s) => s.slug !== slug));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="w-full max-w-md bg-[#0f1626] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-100">Saved & Community Scenarios</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="p-3 border-b border-slate-800 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved scenarios..."
              className="w-full bg-[#090d16] border border-slate-800 focus:border-cyan-400 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Filter
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {loading ? (
            <div className="text-xs text-slate-400 text-center py-8">Loading scenarios...</div>
          ) : scenarios.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-8">
              No saved scenarios match your filter.
            </div>
          ) : (
            scenarios.map((item) => (
              <div
                key={item.slug}
                onClick={() => {
                  onSelectScenario(item);
                  onClose();
                }}
                className="p-3.5 rounded-xl bg-[#090d16] hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300 transition">
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      {item.mode}
                    </span>
                    {!item.is_featured && (
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, item.slug)}
                        title="Delete scenario"
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {item.description && (
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                )}
                <div className="flex items-center justify-between mt-2 text-[10px] font-mono text-slate-500">
                  <span>/{item.slug}</span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3" /> {item.views || 0}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
