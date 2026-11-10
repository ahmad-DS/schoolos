"use client";

import { Camera, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";

import { removeStudentPhoto, uploadStudentPhoto } from "../../actions";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX = 5 * 1024 * 1024;

/** Upload with preview, replace and delete. Server re-validates type and size. */
export function PhotoControls({ studentId, hasPhoto, name }: { studentId: string; hasPhoto: boolean; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) return toast.error("Choose a JPG, PNG or WebP image.");
    if (file.size > MAX) return toast.error(`The photo is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 5 MB.`);
    setPreview({ file, url: URL.createObjectURL(file) });
  };
  const close = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="flex gap-1.5">
      <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label={`Upload a photo of ${name}`} onChange={(e) => pick(e.target.files?.[0])} />
      <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={pending}>
        <Camera aria-hidden /> {hasPhoto ? "Replace photo" : "Add photo"}
      </Button>
      {hasPhoto ? (
        <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} disabled={pending} aria-label="Delete photo">
          <Trash2 aria-hidden />
        </Button>
      ) : null}

      <Modal
        open={!!preview}
        onOpenChange={(o) => !o && close()}
        title={hasPhoto ? "Replace photo" : "Add photo"}
        description="Check the photo before saving."
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={pending}>Cancel</Button>
            <Button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const fd = new FormData();
                  fd.set("studentId", studentId);
                  fd.set("file", preview!.file);
                  const r = await uploadStudentPhoto(fd);
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Photo saved");
                  close();
                  router.refresh();
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Save photo
            </Button>
          </>
        }
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img src={preview.url} alt="Preview of the new photo" className="mx-auto max-h-72 rounded-lg object-contain" />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        destructive
        title="Delete photo?"
        description={`${name}'s photo will be removed. The profile will show as incomplete until a new photo is added.`}
        confirmLabel="Delete photo"
        onConfirm={async () => {
          const r = await removeStudentPhoto({ studentId });
          if (!r.ok) return void toast.error(r.error);
          toast.success("Photo deleted");
          router.refresh();
        }}
      />
    </div>
  );
}
