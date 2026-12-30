/**
 * Shrinks a chosen picture so it loads quickly and is small enough to keep in the database.
 * Returns a data URL no longer than `limit`, trying PNG first when `png` is set (sharper for QR codes).
 */
export async function shrinkImage(file, { max, limit, png = false, tooLarge }) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('That file isn’t a picture we can read. Try a PNG or JPG.'); });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    for (const [type, quality] of [...(png ? [['image/png']] : []), ['image/jpeg', 0.88], ['image/jpeg', 0.75], ['image/jpeg', 0.6]]) {
      const out = c.toDataURL(type, quality);
      if (out.length <= limit) return out;
    }
    throw new Error(tooLarge);
  } finally { URL.revokeObjectURL(url); }
}
