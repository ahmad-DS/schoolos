import Papa from "papaparse";

import { safeCell } from "@/lib/csv";

export function downloadCsv(fileName: string, rows: Record<string, string | number>[]) {
  const csv = Papa.unparse(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, safeCell(String(v))]))));
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
