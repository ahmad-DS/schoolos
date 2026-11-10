"use client";

import { CircleCheck, Download, FileSpreadsheet, Loader2, RotateCcw, Upload } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { selectClass } from "@/features/students/components/student-filters";
import { ERROR_CODES, IMPORT_FIELDS, IMPORT_LIMITS, type ColumnMapping, type ImportErrorCode, type ImportField, type ImportRow } from "@/lib/domain/import/fields";
import { applyMapping, mappingProblems } from "@/lib/domain/import/mapping";
import type { ImportSummary, RowError } from "@/lib/domain/import/validate";
import { cn } from "@/lib/utils";

import { commitImport, parseImportFile, validateImport } from "../actions";

import { downloadCsv } from "./csv-export";

type Step = "upload" | "map" | "preview" | "validate" | "done";
const STEPS: { key: Step; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "map", label: "Map columns" },
  { key: "preview", label: "Preview" },
  { key: "validate", label: "Validation" },
  { key: "done", label: "Import" },
];
const FIELD_LABEL = Object.fromEntries(IMPORT_FIELDS.map((f) => [f.key, f.label])) as Record<ImportField, string>;
const PAGE = 50;

export function ImportWizard() {
  const [step, setStep] = useState<Step>("upload");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<{ fileName: string; fileType: "csv" | "xlsx" } | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [checks, setChecks] = useState<Map<number, RowError[]>>(new Map());
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [errorsOnly, setErrorsOnly] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const problems = useMemo(() => mappingProblems(mapping), [mapping]);
  const mappedFields = useMemo(() => IMPORT_FIELDS.filter((f) => Object.values(mapping).includes(f.key)), [mapping]);
  const errorRows = useMemo(() => [...checks.keys()].sort((a, b) => a - b), [checks]);
  const unresolved = errorRows.filter((n) => !skipped.has(n));
  const readyCount = rows.length - errorRows.length - [...skipped].filter((n) => !checks.has(n)).length;

  const reset = () => {
    setStep("upload");
    setError(null);
    setFile(null);
    setRows([]);
    setChecks(new Map());
    setSummary(null);
    setSkipped(new Set());
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  // Step 1 ---------------------------------------------------------------
  const upload = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    if (!/\.(csv|xlsx)$/i.test(f.name)) return setError("Upload a .csv or .xlsx file.");
    if (f.size > IMPORT_LIMITS.maxBytes) return setError(`The file is ${(f.size / 1024 / 1024).toFixed(1)} MB; the limit is 5 MB.`);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("file", f);
      const r = await parseImportFile(fd);
      if (!r.ok) return setError(r.error);
      setFile({ fileName: r.data.fileName, fileType: r.data.fileType });
      setHeaders(r.data.headers);
      setRawRows(r.data.rows);
      setMapping(r.data.mapping);
      setStep("map");
    });
  };

  // Step 4 ---------------------------------------------------------------
  const runValidation = (nextRows: ImportRow[]) =>
    startTransition(async () => {
      setError(null);
      const r = await validateImport({ rows: nextRows, fileType: file!.fileType });
      if (!r.ok) return setError(r.error);
      setChecks(new Map(r.data.checks.map((c) => [c.rowNumber, c.errors])));
      setSummary(r.data.summary);
      // Rows that are now valid no longer need skipping.
      setSkipped((prev) => new Set([...prev].filter((n) => r.data.checks.some((c) => c.rowNumber === n))));
      setShown(PAGE);
      setStep("validate");
    });

  const editCell = (rowNumber: number, field: ImportField, value: string) =>
    setRows((prev) => prev.map((row, i) => (i === rowNumber - 1 ? { ...row, [field]: value } : row)));

  const errorReport = () =>
    downloadCsv(
      `${file?.fileName.replace(/\.(csv|xlsx)$/i, "") ?? "import"}-errors.csv`,
      errorRows.flatMap((n) =>
        checks.get(n)!.map((e) => ({
          Row: n,
          "Admission No": rows[n - 1]?.admission_no ?? "",
          Name: rows[n - 1]?.full_name ?? [rows[n - 1]?.first_name, rows[n - 1]?.last_name].filter(Boolean).join(" "),
          Field: e.field ? FIELD_LABEL[e.field] : "",
          Error: e.message,
          Status: skipped.has(n) ? "Skipped" : "Needs fixing",
        })),
      ),
    );

  const doImport = async () => {
    setError(null);
    const r = await commitImport({ fileName: file!.fileName, fileType: file!.fileType, rows, skipped: [...skipped] });
    if (!r.ok) return setError(r.error);
    setResult({ imported: r.data.imported, skipped: r.data.skipped });
    setStep("done");
  };

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Import steps">
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === stepIndex ? "step" : undefined} className={cn("flex items-center gap-2", i === stepIndex ? "font-medium text-foreground" : "text-muted-foreground")}>
            <span className={cn("flex size-6 items-center justify-center rounded-full border text-xs tabular-nums", i < stepIndex && "border-success bg-success-soft text-success", i === stepIndex && "border-primary bg-primary text-primary-foreground")}>
              {i < stepIndex ? "✓" : i + 1}
            </span>
            {s.label}
          </li>
        ))}
      </ol>

      {error ? (
        <Alert variant="danger">
          <AlertTitle>Couldn&apos;t continue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {step === "upload" ? (
        <section className="rounded-lg border bg-card p-5">
          <label
            htmlFor="import-file"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center hover:bg-muted/40"
          >
            {pending ? <Loader2 className="size-6 animate-spin text-primary" aria-hidden /> : <Upload className="size-6 text-primary" aria-hidden />}
            <span className="text-sm font-medium">{pending ? "Reading file…" : "Drop a CSV or Excel file here, or choose one"}</span>
            <span className="text-xs text-muted-foreground">.csv or .xlsx · up to 5 MB · up to 5,000 students</span>
            <input ref={inputRef} id="import-file" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} disabled={pending} />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="/students/import/template" download>
                <Download aria-hidden /> Download template
              </a>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <a href="/students/import/template?variant=sample" download>
                <FileSpreadsheet aria-hidden /> 500-row sample (with errors)
              </a>
            </Button>
          </div>
        </section>
      ) : null}

      {step === "map" ? (
        <section className="rounded-lg border bg-card">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Map columns</h2>
            <p className="text-xs text-muted-foreground">
              {file?.fileName} · {rawRows.length} rows. We matched columns by name; correct anything that&apos;s wrong.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="px-4 py-2 text-left font-medium">Column in your file</th>
                  <th scope="col" className="px-4 py-2 text-left font-medium">Sample values</th>
                  <th scope="col" className="px-4 py-2 text-left font-medium">Import as</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {headers.map((h) => (
                  <tr key={h}>
                    <td className="px-4 py-2 font-medium">{h}</td>
                    <td className="max-w-64 truncate px-4 py-2 text-muted-foreground">
                      {rawRows.map((r) => r[h]).filter(Boolean).slice(0, 3).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-2">
                      <select aria-label={`Import ${h} as`} className={cn(selectClass, "w-56")} value={mapping[h] ?? ""} onChange={(e) => setMapping({ ...mapping, [h]: (e.target.value || null) as ImportField | null })}>
                        <option value="">Don&apos;t import</option>
                        {IMPORT_FIELDS.map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label}
                            {f.required ? " *" : ""}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
            <ul className="text-sm text-danger">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="flex gap-2 sm:ml-auto">
              <Button variant="ghost" onClick={reset}>Start over</Button>
              <Button
                disabled={problems.length > 0}
                onClick={() => {
                  setRows(applyMapping(rawRows, mapping));
                  setSkipped(new Set());
                  setStep("preview");
                }}
              >
                Preview
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {step === "preview" ? (
        <section className="rounded-lg border bg-card">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Preview</h2>
            <p className="text-xs text-muted-foreground">First 10 of {rows.length} rows as they will be read. Nothing has been saved.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="px-3 py-2 text-left font-medium">Row</th>
                  {mappedFields.map((f) => (
                    <th key={f.key} scope="col" className="px-3 py-2 text-left font-medium whitespace-nowrap">{f.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.slice(0, 10).map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 text-muted-foreground tabular-nums">{i + 1}</td>
                    {mappedFields.map((f) => (
                      <td key={f.key} className="max-w-48 truncate px-3 py-2">{r[f.key] ?? <span className="text-muted-foreground">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2 border-t p-4">
            <Button variant="ghost" onClick={() => setStep("map")} disabled={pending}>Back</Button>
            <Button onClick={() => runValidation(rows)} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Check {rows.length} rows
            </Button>
          </div>
        </section>
      ) : null}

      {step === "validate" && summary ? (
        <>
          <section aria-label="Import summary" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <SummaryTile label="Total rows" value={summary.total} />
            <SummaryTile label="Ready to import" value={Math.max(0, readyCount)} tone="success" />
            <SummaryTile label="Rows with errors" value={errorRows.length} tone={errorRows.length ? "danger" : "success"} />
            <SummaryTile label="Skipped" value={skipped.size} />
          </section>
          {Object.keys(summary.byCode).length ? (
            <section className="rounded-lg border bg-card p-4">
              <h2 className="text-sm font-semibold">Errors by type</h2>
              <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                {(Object.entries(summary.byCode) as [ImportErrorCode, number][]).map(([code, n]) => (
                  <li key={code} className="flex justify-between gap-2">
                    <span>{ERROR_CODES[code]}</span>
                    <span className="font-medium tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <Alert variant="success">
              <CircleCheck aria-hidden />
              <AlertTitle>All rows passed validation</AlertTitle>
            </Alert>
          )}

          {errorRows.length ? (
            <section className="rounded-lg border bg-card">
              <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Rows with errors</h2>
                  <p className="text-xs text-muted-foreground">Fix a value and re-check, or skip the row. Bad rows are never imported.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={errorReport}>
                    <Download aria-hidden /> Error report (CSV)
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setSkipped(new Set(errorRows))} disabled={unresolved.length === 0}>
                    Skip all {unresolved.length} remaining
                  </Button>
                  <Button size="sm" onClick={() => runValidation(rows)} disabled={pending}>
                    {pending ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
                    Re-check
                  </Button>
                </div>
              </div>
              <label className="flex items-center gap-2 border-b px-4 py-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} />
                Show only rows that still need attention
              </label>
              <ul className="divide-y">
                {(errorsOnly ? unresolved : errorRows).slice(0, shown).map((n) => {
                  const row = rows[n - 1] ?? {};
                  const errs = checks.get(n)!;
                  const isSkipped = skipped.has(n);
                  return (
                    <li key={n} className={cn("space-y-2 px-4 py-3", isSkipped && "opacity-60")}>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono text-xs text-muted-foreground">Row {n}</span>
                        <span className="font-medium">{row.full_name ?? row.first_name ?? "(no name)"}</span>
                        <span className="text-xs text-muted-foreground">{row.admission_no ?? "no admission no."}</span>
                        <label className="ml-auto flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={isSkipped}
                            onChange={(e) => setSkipped((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(n);
                              else next.delete(n);
                              return next;
                            })}
                          />
                          Skip this row
                        </label>
                      </div>
                      <ul className="space-y-2">
                        {errs.map((e, i) => (
                          <li key={i} className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                            <StatusBadge tone="danger" className="w-fit">{e.message}</StatusBadge>
                            {e.field && !isSkipped ? (
                              <Input
                                aria-label={`Row ${n} ${FIELD_LABEL[e.field]}`}
                                className="h-8 sm:max-w-64"
                                placeholder={FIELD_LABEL[e.field]}
                                defaultValue={row[e.field] ?? ""}
                                onChange={(ev) => editCell(n, e.field!, ev.target.value)}
                              />
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
              {(errorsOnly ? unresolved : errorRows).length > shown ? (
                <div className="border-t p-3 text-center">
                  <Button variant="ghost" size="sm" onClick={() => setShown((s) => s + PAGE)}>Show more</Button>
                </div>
              ) : null}
              {errorsOnly && unresolved.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">Every row with an error is skipped. You can import now.</p> : null}
            </section>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            {unresolved.length ? <p className="text-sm text-muted-foreground sm:mr-auto">Fix or skip {unresolved.length} more {unresolved.length === 1 ? "row" : "rows"} to continue.</p> : null}
            <Button variant="ghost" onClick={() => setStep("preview")} disabled={pending}>Back</Button>
            <Button onClick={() => setConfirm(true)} disabled={pending || unresolved.length > 0 || readyCount <= 0}>
              Import {Math.max(0, readyCount)} students
            </Button>
          </div>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title={`Import ${readyCount} students?`}
            description={`${skipped.size} ${skipped.size === 1 ? "row" : "rows"} will be skipped and recorded in the import log. Rows are re-checked on the server and written in one step: if anything fails, nothing is saved.`}
            confirmLabel="Import"
            onConfirm={doImport}
          />
        </>
      ) : null}

      {step === "done" && result ? (
        <section className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-10 text-center">
          <CircleCheck className="size-8 text-success" aria-hidden />
          <h2 className="text-lg font-semibold">Imported {result.imported} students</h2>
          <p className="text-sm text-muted-foreground">
            {result.skipped} {result.skipped === 1 ? "row was" : "rows were"} skipped and recorded in the import log.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/students">View students</Link>
            </Button>
            {errorRows.length ? (
              <Button variant="outline" onClick={errorReport}>
                <Download aria-hidden /> Error report
              </Button>
            ) : null}
            <Button variant="ghost" onClick={reset}>Import another file</Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SummaryTile({ label, value, tone }: { label: string; value: number; tone?: "success" | "danger" }) {
  return (
    <div className="rounded-lg border bg-card p-3.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone === "success" && "text-success", tone === "danger" && "text-danger")}>{value}</p>
    </div>
  );
}
