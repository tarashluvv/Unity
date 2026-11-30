'use client';

import { CheckSquare, Trash2, X } from 'lucide-react';
import { hapticFeedback } from '@/lib/telegram-auth';

// ── Controlled props — parent page owns ALL state + native button management ──
interface BulkFileActionsProps {
  bulkMode: boolean;
  selectedFiles: Set<number>;
  totalFiles: number;
  onActivate: () => void;
  onExit: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onBulkDelete?: () => void;
}

export default function BulkFileActions({
  bulkMode,
  selectedFiles,
  totalFiles,
  onActivate,
  onExit,
  onSelectAll,
  onDeselectAll,
  onBulkDelete,
}: BulkFileActionsProps) {
  if (!bulkMode) {
    return (
      <button
        onClick={onActivate}
        className="px-3 py-1.5 bg-white/10 border border-gray-600/40 rounded-xl text-gray-400 text-xs font-medium flex items-center gap-1.5"
      >
        <CheckSquare size={14} />
        Выбрать
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 left-0 right-0 z-40 px-4">
      <div className="bg-[#1c1c1e] border border-gray-700/50 rounded-3xl p-4 shadow-2xl backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#d7d7d7]">
              Выбрано: {selectedFiles.size}
            </span>
            {selectedFiles.size < totalFiles ? (
              <button onClick={onSelectAll} className="text-xs text-blue-400">
                Выбрать все
              </button>
            ) : (
              <button onClick={onDeselectAll} className="text-xs text-gray-400">
                Снять выбор
              </button>
            )}
          </div>
          <button
            onClick={onExit}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 text-gray-400"
          >
            <X size={16} />
          </button>
        </div>

        {/* Delete is an in-bar action; download is handled by the native MainButton */}
        {onBulkDelete && (
          <button
            onClick={() => {
              hapticFeedback('medium');
              onBulkDelete();
            }}
            disabled={selectedFiles.size === 0}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-600/20 border border-red-500/30 text-red-400 rounded-2xl font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 size={16} />
            Удалить ({selectedFiles.size})
          </button>
        )}
      </div>

      <style jsx global>{`
        .bulk-file-checkbox {
          position: absolute;
          top: 12px;
          left: 12px;
          width: 24px;
          height: 24px;
          border-radius: 8px;
          background: rgba(28, 28, 30, 0.9);
          border: 2px solid rgba(255, 255, 255, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 10;
        }
        .bulk-file-checkbox.selected {
          background: #007aff;
          border-color: #007aff;
        }
      `}</style>
    </div>
  );
}

// ── Standalone checkbox to overlay on each file card ──────────────────────────
export function BulkFileCheckbox({
  fileId,
  selected,
  onToggle,
}: {
  fileId: number;
  selected: boolean;
  onToggle: (id: number) => void;
}) {
  return (
    <div
      className={`bulk-file-checkbox ${selected ? 'selected' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(fileId);
      }}
    >
      {selected && (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path
            d="M2 7L5.5 10.5L12 4"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}
