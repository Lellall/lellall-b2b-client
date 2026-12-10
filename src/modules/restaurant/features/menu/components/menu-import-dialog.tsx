import React, { useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  ArrowLeft,
  Carrot,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderPlus,
  Layers,
  Loader2,
  PackagePlus,
  UploadCloud,
} from 'lucide-react';
import { useCurrency } from '@/contexts/CurrencyContext';
import {
  MenuImportIngredient,
  MenuImportIngredientPayload,
  MenuImportPayloadRow,
  MenuImportPreview,
  MenuImportResult,
  MenuImportRow,
  useCheckMenuImportMutation,
  useCommitMenuImportMutation,
  useLazyDownloadMenuImportTemplateQuery,
  usePreviewMenuImportMutation,
} from '@/redux/api/menu/menu.api';

type Props = { subdomain: string; onClose: () => void };

const GREEN = '#05431E';
const errorText = (error: any, fallback: string) => error?.data?.message || error?.message || fallback;
const key = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
const NEW_MENU = '__new__';

// What goes back to the server: the menu name as typed in the file, plus any correction the person chose
const toPayload = (rows: MenuImportRow[]): MenuImportPayloadRow[] =>
  rows.map((r) => ({ kind: r.kind, menu: r.typedMenu, name: r.name, description: r.description, price: r.price, tags: r.tags }));
const toIngredientPayload = (rows: MenuImportIngredient[]): MenuImportIngredientPayload[] =>
  rows.map((r) => ({ menu: r.typedMenu, item: r.item, ingredient: r.ingredient, quantity: r.quantity }));

const Steps: React.FC<{ step: 1 | 2 | 3 }> = ({ step }) => (
  <ol className="flex items-center gap-2 text-sm" aria-label="Progress">
    {['Upload', 'Review', 'Done'].map((label, i) => {
      const n = (i + 1) as 1 | 2 | 3;
      const state = n < step ? 'done' : n === step ? 'current' : 'todo';
      return (
        <React.Fragment key={label}>
          {i > 0 && <li aria-hidden="true" className={`h-px w-8 ${n <= step ? 'bg-[#05431E]' : 'bg-gray-200'}`} />}
          <li className="flex items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                state === 'todo' ? 'bg-gray-100 text-gray-400' : 'bg-[#05431E] text-white'
              }`}
            >
              {state === 'done' ? '✓' : n}
            </span>
            <span className={state === 'current' ? 'font-semibold text-gray-900' : 'text-gray-500'}>{label}</span>
          </li>
        </React.Fragment>
      );
    })}
  </ol>
);

const Header: React.FC<{ step: 1 | 2 | 3; title: string; subtitle?: string }> = ({ step, title, subtitle }) => (
  <div className="space-y-3 border-b border-gray-100 pb-4">
    <Steps step={step} />
    <div>
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
    </div>
  </div>
);

const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white shadow-sm transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    style={{ background: GREEN }}
  >
    {children}
  </button>
);

const GhostButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', children, ...props }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E] disabled:opacity-50 ${className}`}
  >
    {children}
  </button>
);

const StatusChip: React.FC<{ row: MenuImportRow; menuExists: boolean }> = ({ row, menuExists }) => {
  let label = 'New';
  let style = 'bg-green-50 text-green-700 ring-green-600/20';
  if (row.status === 'ERROR') {
    label = 'Problem';
    style = 'bg-red-50 text-red-700 ring-red-600/20';
  } else if (row.kind === 'MENU') {
    label = row.status === 'EXISTS' ? 'Menu already there' : 'New menu';
    if (row.status === 'EXISTS') style = 'bg-amber-50 text-amber-700 ring-amber-600/20';
  } else if (row.status === 'EXISTS') {
    label = 'Already there';
    style = 'bg-amber-50 text-amber-700 ring-amber-600/20';
  } else if (!menuExists) {
    label = 'New menu + item';
  }
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${style}`}>{label}</span>;
};

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: number; tone: 'green' | 'amber' | 'gray' | 'red' }> = ({
  icon,
  label,
  value,
  tone,
}) => {
  const tones = {
    green: 'bg-green-50 text-green-700',
    amber: 'bg-amber-50 text-amber-700',
    gray: 'bg-gray-100 text-gray-600',
    red: 'bg-red-50 text-red-700',
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>{icon}</span>
      <div>
        <div className="text-xl font-semibold leading-tight text-gray-900">{value}</div>
        <div className="text-xs text-gray-500">{label}</div>
      </div>
    </div>
  );
};

export const MenuImportDialog: React.FC<Props> = ({ subdomain, onClose }) => {
  const { formatCurrency } = useCurrency();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<MenuImportPreview | null>(null);
  const [result, setResult] = useState<MenuImportResult | null>(null);
  const [menuMap, setMenuMap] = useState<Record<string, string>>({});
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [onExisting, setOnExisting] = useState<'skip' | 'update'>('skip');
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [downloadTemplate, { isFetching: isDownloading }] = useLazyDownloadMenuImportTemplateQuery();
  const [previewImport, { isLoading: isReading }] = usePreviewMenuImportMutation();
  const [checkImport, { isLoading: isRechecking }] = useCheckMenuImportMutation();
  const [commitImport, { isLoading: isSaving }] = useCommitMenuImportMutation();

  const existingKeys = useMemo(() => new Set((preview?.existingMenus ?? []).map(key)), [preview]);
  const saveable = useMemo(() => (preview?.rows ?? []).filter((r) => r.status !== 'ERROR'), [preview]);
  const willCreateItems = saveable.filter((r) => r.kind === 'ITEM' && r.status === 'NEW').length;
  const willCreateMenus = saveable.filter((r) => r.kind === 'MENU' && r.status === 'NEW').length;
  const willUpdate = onExisting === 'update' ? saveable.filter((r) => r.kind === 'ITEM' && r.status === 'EXISTS').length : 0;
  const okIngredients = useMemo(() => (preview?.ingredients ?? []).filter((i) => i.status === 'OK'), [preview]);
  const willLink = okIngredients.filter((i) => !(i.replacesRecipe && onExisting === 'skip')).length;
  const nothingToSave = willCreateItems + willCreateMenus + willUpdate + willLink === 0;
  const ingredientsShown = (preview?.ingredients ?? []).filter((i) => (onlyProblems ? i.status === 'ERROR' : true));
  const shown = (preview?.rows ?? []).filter((r) => (onlyProblems ? r.status === 'ERROR' : true));

  // Menu names in the file that are not menus yet. The person can point each one at a real menu.
  const unknownMenus = useMemo(() => {
    const groups = new Map<string, { typed: string; count: number; suggestion: string | null }>();
    for (const r of preview?.rows ?? []) {
      if (r.status === 'ERROR' || existingKeys.has(key(r.menu))) continue;
      const k = key(r.typedMenu);
      const g = groups.get(k) ?? { typed: r.typedMenu, count: 0, suggestion: r.suggestion };
      g.count += r.kind === 'ITEM' ? 1 : 0;
      g.suggestion = g.suggestion ?? r.suggestion;
      groups.set(k, g);
    }
    return [...groups.values()];
  }, [preview, existingKeys]);

  const handleDownload = async () => {
    try {
      const blob = await downloadTemplate(subdomain).unwrap();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'lellall-menu-template.xlsx';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the template');
    }
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setFileError(null);
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setFileError('Please choose an Excel (.xlsx) or CSV file.');
      return;
    }
    try {
      setMenuMap({});
      setPreview(await previewImport({ subdomain, file }).unwrap());
    } catch (error: any) {
      setFileError(errorText(error, 'Could not read this file'));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  // Pointing a typed menu name at an existing menu (or back to "create it") re-checks the rows on the server
  const chooseMenu = async (typed: string, choice: string) => {
    if (!preview) return;
    const next = { ...menuMap };
    if (choice === NEW_MENU) delete next[typed];
    else next[typed] = choice;
    try {
      const rechecked = await checkImport({ subdomain, rows: toPayload(preview.rows), ingredients: toIngredientPayload(preview.ingredients ?? []), menuMap: next }).unwrap();
      setMenuMap(next);
      setPreview({ ...rechecked, fileName: preview.fileName });
    } catch (error: any) {
      toast.error(errorText(error, 'Could not apply that change'));
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    try {
      const out = await commitImport({ subdomain, onExisting, menuMap, rows: toPayload(saveable), ingredients: toIngredientPayload(okIngredients) }).unwrap();
      setResult(out);
    } catch (error: any) {
      toast.error(errorText(error, 'Nothing was saved. Please try again.'));
    }
  };

  const startOver = () => {
    setResult(null);
    setPreview(null);
    setMenuMap({});
    setFileError(null);
  };

  // ── Step 3: done ──
  if (result) {
    return (
      <div className="space-y-6 p-6">
        <Header step={3} title="Import complete" />
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
            <CheckCircle2 size={36} aria-hidden="true" />
          </span>
          <p className="text-lg font-medium text-gray-900">Your menu is updated</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard icon={<FolderPlus size={20} />} label="New menus" value={result.createdMenus} tone="green" />
          <StatCard icon={<PackagePlus size={20} />} label="New items" value={result.createdItems} tone="green" />
          <StatCard icon={<Carrot size={20} />} label="Ingredients linked" value={result.ingredientsLinked} tone="green" />
          <StatCard icon={<Layers size={20} />} label={result.updatedItems ? 'Items updated' : 'Left as they were'} value={result.updatedItems || result.skippedItems} tone="gray" />
        </div>
        {result.recipesSkipped > 0 && (
          <p className="text-center text-sm text-amber-700">
            {result.recipesSkipped} item(s) already had ingredients, so theirs were left as they were. Choose "update" next time to replace them.
          </p>
        )}
        <div className="flex justify-center gap-3">
          <GhostButton onClick={startOver}>Import another file</GhostButton>
          <PrimaryButton onClick={onClose} className="min-w-[120px]">Done</PrimaryButton>
        </div>
      </div>
    );
  }

  // ── Step 1: choose a file ──
  if (!preview) {
    return (
      <div className="space-y-6 p-6">
        <Header
          step={1}
          title="Import menus and items"
          subtitle="Add menus, and items into the menu you choose, from an Excel or CSV file. You'll see a preview before anything is saved."
        />

        <div className="grid gap-4 md:grid-cols-2">
          {/* Get the template */}
          <div className="flex flex-col rounded-2xl border border-gray-100 bg-gray-50/70 p-5">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#05431E] shadow-sm">
              <FileSpreadsheet size={22} aria-hidden="true" />
            </span>
            <p className="font-semibold text-gray-900">1. Get the template</p>
            <ul className="mt-2 flex-1 space-y-1.5 text-sm text-gray-600">
              <li>• It already lists <b>your menus</b>.</li>
              <li>• Pick each item's menu from the <b>dropdown</b>, so the spelling is exact.</li>
              <li>• New menu? Type its name on the <b>Menus</b> sheet.</li>
              <li>• Ingredients (optional): fill in <b>Menu items</b> first. On the <b>Ingredients</b> sheet, pick the item and the ingredient from the dropdowns, then the quantity one portion uses (the unit fills in).</li>
              <li>• <b>Price is required.</b> We never guess one.</li>
            </ul>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#05431E] bg-white px-4 text-sm font-medium text-[#05431E] transition hover:bg-[#05431E]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} aria-hidden="true" />}
              Download Excel template
            </button>
          </div>

          {/* Upload */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload your menu file. Press Enter to choose a file, or drop one here."
            onClick={() => !isReading && fileInput.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isReading) {
                e.preventDefault();
                fileInput.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E] ${
              dragging ? 'border-[#05431E] bg-[#05431E]/5' : 'border-gray-300 hover:border-[#05431E]/60 hover:bg-gray-50'
            }`}
          >
            <input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            {isReading ? (
              <>
                <Loader2 size={36} className="animate-spin text-[#05431E]" aria-hidden="true" />
                <p className="mt-3 font-medium text-gray-800">Reading your file…</p>
              </>
            ) : (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#05431E]/10 text-[#05431E]">
                  <UploadCloud size={28} aria-hidden="true" />
                </span>
                <p className="mt-3 font-semibold text-gray-900">2. Upload your file</p>
                <p className="mt-1 text-sm text-gray-600">
                  Drag it here, or <span className="font-medium text-[#05431E] underline">browse</span>
                </p>
                <p className="mt-2 text-xs text-gray-400">Excel (.xlsx) or CSV · up to 1,000 rows</p>
              </>
            )}
          </div>
        </div>

        {fileError && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{fileError}</span>
          </div>
        )}

        <div className="flex justify-end">
          <GhostButton onClick={onClose}>Cancel</GhostButton>
        </div>
      </div>
    );
  }

  // ── Step 2: review ──
  const s = preview.summary;
  return (
    <div className="flex max-h-[calc(100vh-7rem)] flex-col">
      <div className="shrink-0 px-2 pt-2">
        <Header step={2} title="Check your import" subtitle={`${preview.fileName ?? 'Your file'} · nothing is saved until you press Import.`} />
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-2 py-5">

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<PackagePlus size={20} />} label="New items" value={s.newItems} tone="green" />
        <StatCard icon={<FolderPlus size={20} />} label="New menus" value={s.newMenus} tone="gray" />
        <StatCard icon={<Layers size={20} />} label="Already there" value={s.existingItems} tone="amber" />
        <StatCard icon={<AlertTriangle size={20} />} label="Problems" value={s.errors + (s.ingredientProblems ?? 0)} tone={s.errors + (s.ingredientProblems ?? 0) ? 'red' : 'gray'} />
      </div>

      {unknownMenus.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-medium text-gray-900">Check these menu names</p>
              <p className="text-sm text-gray-600">
                They aren't in your restaurant yet. If one is a typing mistake, pick the right menu and the items go there instead of creating a new menu.
              </p>
            </div>
          </div>
          {unknownMenus.map((m) => (
            <div key={m.typed} className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:gap-4">
              <div className="text-sm sm:w-2/5">
                <span className="font-medium text-gray-900">“{m.typed}”</span>
                <span className="text-gray-400"> · {m.count} item{m.count === 1 ? '' : 's'}</span>
                {m.suggestion && !menuMap[m.typed] && <div className="text-xs text-amber-700">Did you mean “{m.suggestion}”?</div>}
              </div>
              <select
                className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E]"
                value={menuMap[m.typed] ?? NEW_MENU}
                disabled={isRechecking}
                onChange={(e) => chooseMenu(m.typed, e.target.value)}
                aria-label={`What to do with the menu name ${m.typed}`}
              >
                <option value={NEW_MENU}>Create a new menu called “{m.typed}”</option>
                {preview.existingMenus.map((name) => (
                  <option key={name} value={name}>Use my existing menu “{name}”</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {(s.existingItems > 0 || (s.recipesToReplace ?? 0) > 0) && (
        <fieldset className="space-y-2 rounded-2xl border border-gray-100 p-4 text-sm text-gray-700">
          <legend className="px-1 font-medium">Items that already exist in the same menu</legend>
          <label className="flex cursor-pointer items-center gap-2"><input type="radio" checked={onExisting === 'skip'} onChange={() => setOnExisting('skip')} /> Leave them as they are</label>
          <label className="flex cursor-pointer items-center gap-2"><input type="radio" checked={onExisting === 'update'} onChange={() => setOnExisting('update')} /> Update them from the file (price, description, tags{(s.recipesToReplace ?? 0) > 0 ? ' and ingredients' : ''})</label>
        </fieldset>
      )}

      {s.errors + (s.ingredientProblems ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{s.errors + (s.ingredientProblems ?? 0)} row(s) have a problem and will be left out. Fix them in your file and upload again, or import the rest now.</span>
          <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap"><input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} /> Show problems only</label>
        </div>
      )}

      {preview.rows.length > 0 && <p className="text-sm font-medium text-gray-900">Menus and items</p>}
      {preview.rows.length > 0 && <div className="overflow-x-auto rounded-2xl border border-gray-100">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2.5 font-medium">Row</th>
              <th className="px-3 py-2.5 font-medium">Menu</th>
              <th className="px-3 py-2.5 font-medium">Item</th>
              <th className="px-3 py-2.5 font-medium">Price</th>
              <th className="px-3 py-2.5 font-medium">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {shown.map((r) => (
              <tr key={r.row} className={`align-top ${r.status === 'ERROR' ? 'bg-red-50/40' : ''}`}>
                <td className="px-3 py-2.5 text-gray-400">{r.row}</td>
                <td className="px-3 py-2.5">
                  {r.menu || '—'}
                  {r.menu && key(r.menu) !== key(r.typedMenu) && <div className="text-xs text-gray-400">typed “{r.typedMenu}”</div>}
                </td>
                <td className="px-3 py-2.5">
                  {r.kind === 'MENU' ? <span className="text-gray-400">(menu only, no items)</span> : r.name || '—'}
                  {r.tags.length > 0 && <div className="text-xs text-gray-400">{r.tags.join(', ')}</div>}
                </td>
                <td className="px-3 py-2.5 tabular-nums">
                  {r.kind === 'MENU' ? '' : r.price === null ? <span className="text-red-600">{r.priceText || '—'}</span> : formatCurrency(r.price)}
                </td>
                <td className="px-3 py-2.5">
                  <StatusChip row={r} menuExists={existingKeys.has(key(r.menu))} />
                  {[...r.errors, ...r.warnings].map((m) => (
                    <div key={m} className={`mt-1 text-xs ${r.errors.includes(m) ? 'text-red-600' : 'text-amber-600'}`}>{m}</div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}

      {(preview.ingredients?.length ?? 0) > 0 && (
        <>
          <p className="text-sm font-medium text-gray-900">
            Ingredients <span className="font-normal text-gray-500">· {s.ingredients} for {s.itemsWithIngredients} item(s), deducted from stock each time one is sold</span>
          </p>
          <div className="overflow-x-auto rounded-2xl border border-gray-100">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Row</th>
                  <th className="px-3 py-2.5 font-medium">Item</th>
                  <th className="px-3 py-2.5 font-medium">Ingredient</th>
                  <th className="px-3 py-2.5 font-medium">Per portion</th>
                  <th className="px-3 py-2.5 font-medium">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ingredientsShown.map((i) => (
                  <tr key={`ing-${i.row}`} className={`align-top ${i.status === 'ERROR' ? 'bg-red-50/40' : ''}`}>
                    <td className="px-3 py-2.5 text-gray-400">{i.row}</td>
                    <td className="px-3 py-2.5">
                      {i.item || '—'}
                      <div className="text-xs text-gray-400">{i.menu}</div>
                    </td>
                    <td className="px-3 py-2.5">{i.ingredient || '—'}</td>
                    <td className="px-3 py-2.5 tabular-nums">
                      {i.quantity === null ? <span className="text-red-600">{i.quantityText || '—'}</span> : `${i.quantity} ${i.unit ?? ''}`}
                    </td>
                    <td className="px-3 py-2.5">
                      {i.status === 'ERROR' ? (
                        <span className="whitespace-nowrap rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">Problem</span>
                      ) : i.replacesRecipe && onExisting === 'skip' ? (
                        <span className="whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">Will be left out</span>
                      ) : (
                        <span className="whitespace-nowrap rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                          {i.target === 'NEW_ITEM' ? 'For new item' : i.replacesRecipe ? 'Replaces ingredients' : 'Added to item'}
                        </span>
                      )}
                      {[...i.errors, ...i.warnings].map((m) => (
                        <div key={m} className={`mt-1 text-xs ${i.errors.includes(m) ? 'text-red-600' : 'text-amber-600'}`}>{m}</div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      </div>
      <div className="shrink-0 flex items-center justify-between gap-3 border-t border-gray-100 bg-white px-2 pt-4 pb-1">
        <GhostButton onClick={() => setPreview(null)}>
          <ArrowLeft size={16} aria-hidden="true" /> Choose another file
        </GhostButton>
        <PrimaryButton onClick={handleSave} disabled={isSaving || isRechecking || nothingToSave} className="min-w-[220px]">
          {isSaving ? (
            <>
              <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Importing…
            </>
          ) : nothingToSave ? (
            'Nothing to import'
          ) : (
            [
              willCreateItems + willUpdate ? `${willCreateItems + willUpdate} item(s)` : '',
              willCreateMenus ? `${willCreateMenus} menu(s)` : '',
              willLink ? `${willLink} ingredient(s)` : '',
            ].filter(Boolean).join(' + ').replace(/^/, 'Import ')
          )}
        </PrimaryButton>
      </div>
    </div>
  );
};

export default MenuImportDialog;
