import React, { useRef, useId } from 'react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

export function Drawer({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  widthClass = 'max-w-2xl',
  children,
  footer,
  closeOnEsc = true
}) {
  const containerRef = useRef(null);
  const generatedId = useId();
  const titleId = title ? `drawer-title-${generatedId}` : undefined;

  useFocusTrap({ isActive: Boolean(isOpen), containerRef, onClose, closeOnEsc });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget && onClose) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={!titleId ? 'Side drawer' : undefined}
    >
      <div
        ref={containerRef}
        className={`relative w-full ${widthClass} h-full border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col surface-card !rounded-r-none`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 surface-nav shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {Icon && (
              <div className="w-9 h-9 rounded-xl badge-accent flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              {title && <h2 id={titleId} className="font-semibold text-slate-900 dark:text-white text-base truncate">{title}</h2>}
              {subtitle && <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="touch-target rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 surface-nav shrink-0">{footer}</div>
        )}
      </div>
    </div>
  );
}

export default Drawer;
