"use client";

import { Eye, Loader2, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import type { DocumentType } from "@/lib/domain/profile-completeness";

import { getDocumentLink, removeStudentDocument, uploadStudentDocument } from "../../actions";

const ACCEPT = "application/pdf,image/jpeg,image/png";

export function DocumentActions({
  studentId,
  type,
  label,
  hasFile,
  canManage,
}: {
  studentId: string;
  type: DocumentType;
  label: string;
  hasFile: boolean;
  canManage: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"view" | "upload" | null>(null);
  const [confirm, setConfirm] = useState(false);

  const view = () =>
    startTransition(async () => {
      setBusy("view");
      const r = await getDocumentLink({ studentId, documentType: type });
      setBusy(null);
      if (!r.ok) return void toast.error(r.error);
      window.open(r.data.url, "_blank", "noopener,noreferrer");
    });

  const upload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error(`The file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 5 MB.`);
    startTransition(async () => {
      setBusy("upload");
      const fd = new FormData();
      fd.set("studentId", studentId);
      fd.set("documentType", type);
      fd.set("file", file);
      const r = await uploadStudentDocument(fd);
      setBusy(null);
      if (input.current) input.current.value = "";
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${label} uploaded`);
      router.refresh();
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-1">
      {hasFile ? (
        <Button variant="ghost" size="sm" onClick={view} disabled={pending} aria-label={`View ${label}`}>
          {busy === "view" ? <Loader2 className="animate-spin" aria-hidden /> : <Eye aria-hidden />}
          <span className="hidden sm:inline">View</span>
        </Button>
      ) : null}
      {canManage ? (
        <>
          <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label={`Upload ${label}`} onChange={(e) => upload(e.target.files?.[0])} />
          <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={pending}>
            {busy === "upload" ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
            {hasFile ? "Replace" : "Upload"}
          </Button>
          {hasFile ? (
            <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} disabled={pending} aria-label={`Delete ${label}`}>
              <Trash2 aria-hidden />
            </Button>
          ) : null}
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            destructive
            title={`Delete ${label.toLowerCase()}?`}
            description="The file is removed and the document is marked as missing."
            confirmLabel="Delete"
            onConfirm={async () => {
              const r = await removeStudentDocument({ studentId, documentType: type });
              if (!r.ok) return void toast.error(r.error);
              toast.success(`${label} deleted`);
              router.refresh();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
