const MAX_SIDE = 400;
/** The print endpoint refuses a longer data URL. */
const MAX_LENGTH = 550_000;

/** A picture file as a small JPEG data URL. Rejects when the browser cannot read it. */
export async function resizeLogo(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    // JPEG has no transparency: without this, clear areas would print black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const logo = canvas.toDataURL("image/jpeg", 0.9);
    if (logo.length > MAX_LENGTH) throw new Error("The logo is too large");
    return logo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
