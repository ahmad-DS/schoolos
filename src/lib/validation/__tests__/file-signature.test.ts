import { describe, expect, it } from "vitest";

import { checkUpload, detectFileType } from "../file-signature";

const bytes = (...b: number[]) => new Uint8Array(b);

describe("detectFileType", () => {
  it("detects by magic bytes", () => {
    expect(detectFileType(new TextEncoder().encode("%PDF-1.4 ..."))).toBe("pdf");
    expect(detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("png");
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
    expect(detectFileType(bytes(0x50, 0x4b, 0x03, 0x04, 0x14))).toBe("zip");
    expect(detectFileType(new TextEncoder().encode("Name,Class\nAsha,6\n"))).toBe("text");
  });
  it("rejects binary that is not a known type", () => {
    expect(detectFileType(bytes(0x4d, 0x5a, 0x90, 0x00))).toBe("unknown"); // Windows executable
    expect(detectFileType(bytes(0xc3, 0x28))).toBe("unknown"); // invalid UTF-8
  });
});

describe("checkUpload", () => {
  it("rejects a renamed file whose contents don't match", async () => {
    const fake = new File([new TextEncoder().encode("not really a pdf")], "x.pdf", { type: "application/pdf" });
    const r = await checkUpload(fake, "document");
    expect(r.ok).toBe(false);
  });
  it("rejects oversize files with the actual size", async () => {
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "big.png", { type: "image/png" });
    const r = await checkUpload(big, "photo");
    expect(r).toEqual({ ok: false, error: "The file is 6.0 MB; the limit is 5 MB." });
  });
  it("accepts a real PNG", async () => {
    const png = new File([bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2)], "a.png");
    expect(await checkUpload(png, "photo")).toMatchObject({ ok: true, type: "png" });
  });
});
