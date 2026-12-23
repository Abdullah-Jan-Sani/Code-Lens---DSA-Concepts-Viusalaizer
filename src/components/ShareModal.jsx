import React, { useState } from 'react';
import { Check, Copy, Database, Link2, Share2, X } from 'lucide-react';

export default function ShareModal({
  isOpen,
  onClose,
  hashUrl,
  onSaveToDatabase,
  defaultTitle,
  defaultDescription,
  dbMode,
}) {
  const [title, setTitle] = useState(defaultTitle || 'Custom CodeLens Scenario');
  const [description, setDescription] = useState(defaultDescription || '');
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedDb, setCopiedDb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedUrl, setSavedUrl] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleSaveDb = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const shareUrl = await onSaveToDatabase({ title, description });
      setSavedUrl(shareUrl);
    } catch (err) {
      setError(err.message || 'Failed to save scenario');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-[#0f1626] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-400">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Share Scenario</h3>
              <p className="text-xs text-slate-400">
                Encode state directly in URL or save a short link to the database
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Option 1: Instant URL Hash State */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Link2 className="w-3.5 h-3.5 text-cyan-400" />
              Instant Stateless URL (Compressed #state=)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={hashUrl}
                className="flex-1 bg-[#090d16] border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-slate-300 outline-none"
              />
              <button
                type="button"
                onClick={() => copyText(hashUrl, setCopiedHash)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer shrink-0"
              >
                {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedHash ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="border-t border-slate-800" />

          {/* Option 2: Persistent DB Scenario */}
          <form onSubmit={handleSaveDb} className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Database className="w-3.5 h-3.5 text-violet-400" />
                Save Persistent Short Link
              </label>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                Store: {dbMode}
              </span>
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scenario title"
              className="w-full bg-[#090d16] border border-slate-800 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full bg-[#090d16] border border-slate-800 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none resize-none"
            />

            {error && <div className="text-xs text-rose-400">{error}</div>}

            {savedUrl ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={savedUrl}
                  className="flex-1 bg-emerald-950/30 border border-emerald-500/40 rounded-lg px-3 py-2 text-xs font-mono text-emerald-200 outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyText(savedUrl, setCopiedDb)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold cursor-pointer shrink-0"
                >
                  {copiedDb ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedDb ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
              >
                {saving ? 'Saving scenario...' : 'Save & Generate Short Link'}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
