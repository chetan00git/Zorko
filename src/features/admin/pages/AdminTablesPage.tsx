import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import { TableQrPreview } from '@/features/admin/components/TableQrCodeCard';
import {
  buildTableMenuQrUrl,
  downloadTableQrPng,
} from '@/features/admin/utils/tableQrUtils';
import {
  createAdminTable,
  deleteAdminTable,
  fetchAdminTables,
  regenerateTableQrToken,
  updateAdminTable,
} from '@/features/admin/services/adminOperationsService';
import { useDocumentTitle } from '@/hooks';
import type { AdminRestaurantTable } from '@/types';

/**
 * Dining Table and QR token management module.
 */
export function AdminTablesPage() {
  useDocumentTitle('Table Management');

  const [tables, setTables] = useState<AdminRestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<AdminRestaurantTable | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [tableName, setTableName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printingTable, setPrintingTable] = useState<AdminRestaurantTable | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRestaurantTable | null>(null);
  const [deleting, setDeleting] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!printingTable) return;
    document.body.classList.add('printing-table-qr');

    const cleanup = () => {
      document.body.classList.remove('printing-table-qr');
      setPrintingTable(null);
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    const timer = window.setTimeout(() => {
      window.print();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', cleanup);
      document.body.classList.remove('printing-table-qr');
    };
  }, [printingTable]);

  const fetchTables = useCallback(async () => {
    try {
      const rows = await fetchAdminTables();
      setTables(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurant tables.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTables = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchTables();
  }, [fetchTables]);

  useEffect(() => {
    let cancelled = false;
    fetchAdminTables()
      .then((rows) => {
        if (cancelled) return;
        setTables(rows);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load restaurant tables.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetForm = () => {
    setEditing(null);
    setTableNumber('');
    setTableName('');
    setIsActive(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const num = Number(tableNumber);
    if (!Number.isInteger(num) || num <= 0 || !tableName.trim()) {
      setError('Enter a positive whole table number and table name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateAdminTable(editing.id, {
          tableNumber: num,
          tableName,
          isActive,
        });
      } else {
        await createAdminTable({
          tableNumber: num,
          tableName,
          isActive,
        });
      }
      resetForm();
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save table.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateToken = async (tableId: string) => {
    setError(null);
    try {
      await regenerateTableQrToken(tableId);
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate QR token.');
    }
  };

  const handleCopyQrUrl = async (table: AdminRestaurantTable) => {
    const url = buildTableMenuQrUrl(origin, table.qrToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(table.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError('Could not copy table URL.');
    }
  };

  const handleDownloadQr = async (table: AdminRestaurantTable) => {
    setError(null);
    try {
      const url = buildTableMenuQrUrl(origin, table.qrToken);
      await downloadTableQrPng(table, url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate downloadable QR image.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteAdminTable(deleteTarget.id);
      setDeleteTarget(null);
      await loadTables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete table.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
          Table Management
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure dining tables, toggle availability, and manage QR table tokens.
        </p>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadTables()} />}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs lg:col-span-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-brand-dark">
              {editing ? `Edit ${editing.tableName}` : 'Add Dining Table'}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer text-xs font-semibold text-brand-orange hover:underline"
              >
                Cancel
              </button>
            )}
          </div>

          <div>
            <label htmlFor="tbl-num" className="block text-xs font-semibold text-brand-dark">
              Table Number *
            </label>
            <input
              id="tbl-num"
              type="number"
              min={1}
              required
              value={tableNumber}
              onChange={(e) => {
                setTableNumber(e.target.value);
                if (!editing && e.target.value) {
                  setTableName(`Table ${e.target.value}`);
                }
              }}
              placeholder="1"
              className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
            />
          </div>

          <div>
            <label htmlFor="tbl-name" className="block text-xs font-semibold text-brand-dark">
              Table Display Name *
            </label>
            <input
              id="tbl-name"
              type="text"
              required
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder="e.g. Table 1 or Window Booth"
              className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-brand-dark">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-[var(--hof-orange)]"
            />
            <span>Active for Dine-in Orders</span>
          </label>

          <Button type="submit" variant="primary" size="md" fullWidth isLoading={saving}>
            {editing ? 'Update Table' : 'Add Table'}
          </Button>
        </form>

        <div className="space-y-3 lg:col-span-8">
          {loading ? (
            <AdminLoadingState label="Loading tables..." />
          ) : tables.length === 0 ? (
            <AdminEmptyState
              icon={<QrCode className="size-6" />}
              title="No dining tables configured"
              description="Add your restaurant tables to enable dine-in table validation and QR tokens."
            />
          ) : (
            tables.map((table) => {
              const tableQrUrl = buildTableMenuQrUrl(origin, table.qrToken);
              return (
                <div
                  key={table.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start gap-4">
                    <TableQrPreview qrUrl={tableQrUrl} tableNumber={table.tableNumber} size={84} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex size-8 items-center justify-center rounded-full bg-brand-dark text-xs font-bold text-brand-gold">
                          #{table.tableNumber}
                        </span>
                        <h3 className="font-bold text-brand-dark">{table.tableName}</h3>
                        <AdminStatusBadge value={table.isActive ? 'active' : 'inactive'} />
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-ink-muted">
                        Menu QR:{' '}
                        <a
                          href={`/menu?table=${encodeURIComponent(table.qrToken)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-brand-orange hover:underline"
                        >
                          <span>/menu?table={table.qrToken}</span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      </p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Unique token permanently bound to table record. Rotating revokes old stickers.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Download className="size-3.5" />}
                      onClick={() => void handleDownloadQr(table)}
                    >
                      Download QR
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Printer className="size-3.5" />}
                      onClick={() => setPrintingTable(table)}
                    >
                      Print QR
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={
                        copiedId === table.id ? (
                          <Check className="size-3.5" />
                        ) : (
                          <Copy className="size-3.5" />
                        )
                      }
                      onClick={() => void handleCopyQrUrl(table)}
                    >
                      {copiedId === table.id ? 'Copied Link' : 'Copy Link'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<RefreshCw className="size-3.5" />}
                      onClick={() => void handleRegenerateToken(table.id)}
                    >
                      Rotate Token
                    </Button>
                    <Button
                      variant="dark"
                      size="sm"
                      onClick={() => {
                        setEditing(table);
                        setTableNumber(String(table.tableNumber));
                        setTableName(table.tableName);
                        setIsActive(table.isActive);
                      }}
                    >
                      Edit
                    </Button>
                    <button
                      type="button"
                      aria-label={`Delete ${table.tableName}`}
                      onClick={() => setDeleteTarget(table)}
                      className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {printingTable && (
        <div
          id="qr-print-sheet"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-brand-gold bg-white p-8 text-center shadow-2xl">
            <div className="rounded-xl bg-brand-dark px-4 py-4 text-white">
              <p className="font-display text-3xl font-bold text-brand-gold">House of Flavours</p>
              <p className="mt-0.5 text-xs text-white/80">100% Vegetarian Restaurant · Nahan</p>
            </div>

            <p className="mt-5 text-xs font-bold tracking-widest text-brand-orange uppercase">
              Dine-In Table
            </p>
            <h2 className="mt-1 text-4xl font-bold text-brand-dark">
              Table {printingTable.tableNumber}
            </h2>

            <div className="mt-5 flex justify-center">
              <TableQrPreview
                qrUrl={buildTableMenuQrUrl(origin, printingTable.qrToken)}
                tableNumber={printingTable.tableNumber}
                size={220}
              />
            </div>

            <p className="mt-5 text-base font-bold text-brand-dark">Scan to View Menu &amp; Order</p>
            <p className="mt-1 text-xs text-ink-muted">{printingTable.tableName}</p>

            <div className="mt-6 flex justify-center gap-2 print:hidden">
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                Print Label
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPrintingTable(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Dining Table"
        description={`Delete "${deleteTarget?.tableName ?? ''}"? Past orders will retain historical records with table reference cleared.`}
        confirmLabel="Delete Table"
        isLoading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
