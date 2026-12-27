import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Columns,
  Plus,
  Rows,
  Trash2,
  X,
} from 'lucide-react';
import type { ReferenceTable, TablePresetType } from '../types/playbook';
import {
  addTableColumn,
  addTableRow,
  deleteTableColumn,
  deleteTableRow,
  renameTableHeader,
  updateTableCell,
} from '../utils/playbookLogic';

interface AutoTextareaProps {
  value: string;
  ariaLabel: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

function AutoTextarea({ value, ariaLabel, placeholder, onChange }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 36)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full resize-none overflow-hidden bg-transparent text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 border border-transparent focus:border-[var(--accent)] focus:bg-[var(--bg-elevated)] rounded px-1.5 py-1 focus:outline-none block"
    />
  );
}

interface AddTableMenuProps {
  onAdd: (preset: TablePresetType) => void;
  label?: string;
}

export function AddTableMenu({ onAdd, label = 'Add Table' }: AddTableMenuProps) {
  const [open, setOpen] = useState(false);

  const presets: { id: TablePresetType; name: string; desc: string }[] = [
    { id: 'pada-artha', name: 'Pada-Artha', desc: 'Word · Meaning · Spiritual Insight' },
    { id: 'nyasa', name: 'Nyasa Placement', desc: 'Body Part · Mantra · Mudra' },
    { id: 'checklist', name: 'Ritual Checklist', desc: 'Step · Purpose · Notes' },
    { id: 'custom', name: 'Custom Table', desc: 'Blank 3-column reference grid' },
  ];

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--hairline-strong)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] bg-transparent transition-colors sacred-focus whitespace-nowrap min-h-[36px]"
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            className="absolute left-0 mt-1.5 w-64 z-30 rounded-xl bg-[var(--bg-surface)] border border-[var(--hairline-strong)] shadow-lg py-1.5"
          >
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onAdd(p.id);
                  setOpen(false);
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--bg-subtle)] transition-colors sacred-focus"
              >
                <div className="text-sm font-medium text-[var(--ink-primary)]">{p.name}</div>
                <div className="text-xs text-[var(--ink-muted)] mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

interface ReferenceTableBlockProps {
  table: ReferenceTable;
  isEditMode: boolean;
  onChange: (updated: ReferenceTable) => void;
  onDelete: () => void;
}

export function ReferenceTableBlock({
  table,
  isEditMode,
  onChange,
  onDelete,
}: ReferenceTableBlockProps) {
  const collapsed = Boolean(table.collapsed);

  const toggleCollapse = () => {
    onChange({ ...table, collapsed: !collapsed });
  };

  return (
    <div className="border-t border-[var(--hairline)] pt-4 mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={toggleCollapse}
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? 'Expand' : 'Collapse'} table ${table.title}`}
            className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus shrink-0"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {isEditMode ? (
            <input
              type="text"
              value={table.title}
              aria-label="Table title"
              onChange={(e) => onChange({ ...table, title: e.target.value.slice(0, 120) })}
              className="flex-1 min-w-[140px] max-w-md bg-transparent text-sm font-semibold text-[var(--ink-primary)] border-b border-transparent focus:border-[var(--accent)] focus:outline-none py-0.5"
            />
          ) : (
            <h4 className="text-sm font-semibold text-[var(--ink-primary)] truncate">
              {table.title}
            </h4>
          )}
          <span className="text-xs text-[var(--ink-muted)] font-mono-tabular shrink-0">
            {table.rows.length} rows
          </span>
        </div>

        {isEditMode && (
          <div className="flex items-center gap-1 no-print">
            {!collapsed && (
              <>
                <button
                  type="button"
                  onClick={() => onChange(addTableRow(table))}
                  title="Add row"
                  aria-label={`Add row to ${table.title}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-subtle)] transition-colors sacred-focus whitespace-nowrap"
                >
                  <Rows className="w-3.5 h-3.5" aria-hidden="true" />
                  Row
                </button>
                <button
                  type="button"
                  onClick={() => onChange(addTableColumn(table))}
                  disabled={table.headers.length >= 8}
                  title="Add column"
                  aria-label={`Add column to ${table.title}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 transition-colors sacred-focus whitespace-nowrap"
                >
                  <Columns className="w-3.5 h-3.5" aria-hidden="true" />
                  Col
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onDelete}
              title="Delete table"
              aria-label={`Delete table ${table.title}`}
              className="p-1.5 rounded-md text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors sacred-focus"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="overflow-x-auto rounded-lg border border-[var(--hairline)]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--bg-subtle)] border-b border-[var(--hairline)]">
                {table.headers.map((header, colIdx) => (
                  <th
                    key={colIdx}
                    className="py-2.5 px-3 font-medium text-xs tracking-wide text-[var(--ink-secondary)] align-top min-w-[130px]"
                  >
                    <div className="flex items-center gap-1">
                      {isEditMode ? (
                        <input
                          type="text"
                          value={header}
                          aria-label={`Column ${colIdx + 1} header`}
                          onChange={(e) =>
                            onChange(renameTableHeader(table, colIdx, e.target.value))
                          }
                          className="w-full bg-transparent text-xs font-semibold text-[var(--ink-primary)] border-b border-transparent focus:border-[var(--accent)] focus:outline-none py-0.5"
                        />
                      ) : (
                        <span>{header}</span>
                      )}
                      {isEditMode && table.headers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onChange(deleteTableColumn(table, colIdx))}
                          title="Remove column"
                          aria-label={`Remove column ${header}`}
                          className="p-0.5 rounded text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 no-print shrink-0"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                {isEditMode && (
                  <th className="w-9 py-2 px-2 no-print" aria-label="Row actions" />
                )}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className="border-b last:border-b-0 border-[var(--hairline)] bg-[var(--bg-surface)]"
                >
                  {table.headers.map((_, colIdx) => (
                    <td
                      key={colIdx}
                      className="py-2 px-3 align-top text-[var(--ink-primary)] leading-relaxed"
                    >
                      {isEditMode ? (
                        <AutoTextarea
                          value={row[colIdx] ?? ''}
                          ariaLabel={`Row ${rowIdx + 1}, ${table.headers[colIdx]}`}
                          placeholder="—"
                          onChange={(val) =>
                            onChange(updateTableCell(table, rowIdx, colIdx, val))
                          }
                        />
                      ) : (
                        <span className="whitespace-pre-wrap">{row[colIdx] || '—'}</span>
                      )}
                    </td>
                  ))}
                  {isEditMode && (
                    <td className="py-2 px-2 align-top text-right no-print">
                      {table.rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onChange(deleteTableRow(table, rowIdx))}
                          title="Delete row"
                          aria-label={`Delete row ${rowIdx + 1}`}
                          className="p-1 rounded text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors sacred-focus"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
