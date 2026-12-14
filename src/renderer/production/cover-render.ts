import type { ProductionInput } from "../../shared/production";

/** Local bitmap compositor for publication covers, never for video editing. */
export async function renderCover(
  frame: string,
  input: ProductionInput,
  direction: CanvasDirection,
) {
  await document.fonts.ready;
  const image = new Image();
  image.src = frame;
  await image.decode();
  const c = document.createElement("canvas");
  const [w, h] =
    input.coverRatio === "16:9"
      ? [1280, 720]
      : input.coverRatio === "4:5"
        ? [1080, 1350]
        : [1080, 1920];
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const scale = Math.max(w / image.width, h / image.height);
  ctx.drawImage(
    image,
    (w - image.width * scale) / 2,
    (h - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  const gradient = ctx.createLinearGradient(0, h * 0.3, 0, h);
  gradient.addColorStop(0, "#00000000");
  gradient.addColorStop(1, input.coverColor + "d9");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  const fontSize = Math.round(
    w * (input.coverLayout === "minimal" ? 0.065 : 0.079),
  );
  ctx.font = `700 ${fontSize}px "Vazir Cutora", "Inter Variable", sans-serif`;
  ctx.direction = direction;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines: string[] = [];
  let line = "";
  for (const word of input.coverTitle.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (ctx.measureText(next).width > w * 0.73 && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 4);
  const lineHeight = fontSize * 1.55;
  // Clip long unbroken words to the cover instead of drawing outside its bounds.
  ctx.save();
  ctx.beginPath();
  ctx.rect(w * 0.06, 0, w * 0.88, h);
  ctx.clip();
  shown.forEach((text, i) => {
    const y =
      (input.coverLayout === "ribbons" ? h * 0.27 : h * 0.77) +
      (i - (shown.length - 1) / 2) * lineHeight;
    ctx.save();
    ctx.translate(w / 2, y);
    if (input.coverLayout === "ribbons")
      ctx.rotate(((i % 2 === 0 ? -3 : 2) * Math.PI) / 180);
    const width = Math.min(
      w * 0.87,
      ctx.measureText(text).width + fontSize * 0.8,
    );
    if (input.coverLayout !== "minimal") {
      ctx.fillStyle =
        input.coverLayout === "bold"
          ? input.coverColor
          : i % 2 === 0
            ? "#ffdfba"
            : "#cef1e5";
      ctx.beginPath();
      ctx.roundRect(
        -width / 2,
        -lineHeight * 0.43,
        width,
        lineHeight * 0.86,
        fontSize * 0.22,
      );
      ctx.fill();
    }
    ctx.fillStyle = input.coverLayout === "ribbons" ? "#30203f" : "#fffaf3";
    ctx.shadowColor = "#00000040";
    ctx.shadowBlur = input.coverLayout === "minimal" ? 10 : 0;
    ctx.fillText(text, 0, 0, w * 0.77);
    ctx.restore();
  });
  ctx.restore();
  return c.toDataURL("image/png");
}
