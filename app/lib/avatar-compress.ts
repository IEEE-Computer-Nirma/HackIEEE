const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap before decoding
const TARGET_MAX_DATA_URL_CHARS = 14000; // ~10.5 KB binary payload ceiling
const HARD_MAX_DATA_URL_CHARS = 16500; // Matches server Zod limit (~12 KB binary)

function loadImageFromFile(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sSize: number, dSize: number) => void;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, sx, sy, sSize, dSize) => {
          ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, dSize, dSize);
        },
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image. Please choose a valid PNG, JPEG, or WebP file."));
    };
    img.src = objectUrl;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.round((b64.length * 3) / 4);
}

/**
 * Compresses any uploaded team logo/avatar client-side using Canvas center-cropping
 * and progressive WebP/JPEG downscaling until the payload is only a few kilobytes.
 */
export async function compressTeamAvatarFile(file: File): Promise<{
  dataUrl: string;
  byteSize: number;
}> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (PNG, JPEG, or WebP).");
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error("Image file is too large (max 10 MB before compression).");
  }

  const decoded = await loadImageFromFile(file);
  try {
    const side = Math.min(decoded.width, decoded.height);
    const sx = Math.max(0, Math.floor((decoded.width - side) / 2));
    const sy = Math.max(0, Math.floor((decoded.height - side) / 2));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas compression is unavailable in this browser.");
    }

    const attempts: Array<{ size: number; quality: number }> = [
      { size: 128, quality: 0.72 },
      { size: 96, quality: 0.68 },
      { size: 96, quality: 0.54 },
      { size: 80, quality: 0.5 },
      { size: 64, quality: 0.45 },
      { size: 64, quality: 0.35 },
    ];

    const mimeCandidates: Array<"image/webp" | "image/jpeg"> = ["image/webp", "image/jpeg"];
    let bestDataUrl = "";

    for (const attempt of attempts) {
      canvas.width = attempt.size;
      canvas.height = attempt.size;
      ctx.clearRect(0, 0, attempt.size, attempt.size);
      // Fill dark obsidian backing so transparent PNGs compress cleanly even in JPEG fallback
      ctx.fillStyle = "#140e0a";
      ctx.fillRect(0, 0, attempt.size, attempt.size);
      decoded.draw(ctx, sx, sy, side, attempt.size);

      for (const mime of mimeCandidates) {
        const candidate = canvas.toDataURL(mime, attempt.quality);
        if (!candidate.startsWith(`data:${mime};base64,`)) {
          continue;
        }
        if (!bestDataUrl || candidate.length < bestDataUrl.length) {
          bestDataUrl = candidate;
        }
        if (candidate.length <= TARGET_MAX_DATA_URL_CHARS) {
          return {
            dataUrl: candidate,
            byteSize: estimateBase64Bytes(candidate),
          };
        }
      }
    }

    if (bestDataUrl && bestDataUrl.length <= HARD_MAX_DATA_URL_CHARS) {
      return {
        dataUrl: bestDataUrl,
        byteSize: estimateBase64Bytes(bestDataUrl),
      };
    }

    throw new Error("Could not compress logo small enough. Please try a simpler image.");
  } finally {
    decoded.cleanup();
  }
}
