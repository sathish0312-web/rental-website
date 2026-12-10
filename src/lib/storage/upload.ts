const signatures: Record<string, (bytes: Buffer) => boolean> = {
  "application/pdf": (bytes) => bytes.subarray(0, 4).toString() === "%PDF",
  "image/jpeg": (bytes) =>
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff,
  "image/png": (bytes) =>
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  "image/webp": (bytes) =>
    bytes.subarray(0, 4).toString() === "RIFF" &&
    bytes.subarray(8, 12).toString() === "WEBP",
};

export async function readValidatedUpload(
  input: FormDataEntryValue | null,
  allowedTypes: readonly string[],
  maxBytes: number,
) {
  if (!(input instanceof File) || input.size === 0) {
    throw new Error("A file is required.");
  }
  if (input.size > maxBytes) {
    throw new Error("The selected file is too large.");
  }
  if (!allowedTypes.includes(input.type)) {
    throw new Error("The selected file type is not supported.");
  }

  const content = Buffer.from(await input.arrayBuffer());
  const matchesSignature = signatures[input.type]?.(content) ?? false;
  if (!matchesSignature) {
    throw new Error("The file contents do not match the selected file type.");
  }

  return {
    content,
    mimeType: input.type,
    originalName: input.name.slice(0, 160),
  };
}
