export function paintStreet(canvas: HTMLCanvasElement, image: HTMLImageElement): () => void {
  const width = canvas.width = image.naturalWidth;
  const height = canvas.height = image.naturalHeight;
  const paper = canvas.getContext('2d')!;
  paper.drawImage(image, 0, 0);
  const sketch = paper.getImageData(0, 0, width, height);
  const pixels = sketch.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    const edge = Math.max(
      Math.abs(pixels[i] - (pixels[i + 8] ?? pixels[i])),
      Math.abs(pixels[i] - (pixels[i + width * 8] ?? pixels[i])),
    );
    const grain = Math.random() * 14 + 4 * Math.sin(x * 2) + 3 * Math.cos(y * 2);
    const shade = 247 - grain - Math.min(85, Math.max(0, edge - 25) * .56);
    pixels[i] = shade;
    pixels[i + 1] = shade;
    pixels[i + 2] = shade - 2;
  }
  paper.putImageData(sketch, 0, 0);
  // Erase the paper in dry, broken diagonal passes to uncover the full-resolution canvas.
  paper.globalCompositeOperation = 'destination-out';
  const brush = document.createElement('canvas');
  brush.width = Math.round(width * .16);
  brush.height = Math.round(height * .18);
  const tip = brush.getContext('2d')!;
  for (let i = 0; i < brush.width * 3; i++) {
    const offset = Math.random() - .5;
    tip.globalAlpha = .12 + Math.random() * .8;
    tip.fillRect((offset + .5) * brush.width, brush.height * (Math.abs(offset) + Math.random() * .45),
      1 + Math.random() * 3, brush.height * .32);
  }
  // A single tap should leave a solid centre even between random bristles.
  tip.globalAlpha = 1;
  tip.beginPath();
  tip.ellipse(brush.width / 2, brush.height / 2, brush.width * .21, brush.height * .16, 0, 0, Math.PI * 2);
  tip.fill();

  function stamp(x: number, y: number, size: number) {
    paper.save();
    paper.translate(x, y);
    paper.rotate(.74 + Math.sin(x / 90) * .08);
    paper.scale(size * (.95 + Math.random() * .15), size);
    paper.drawImage(brush, -brush.width / 2, -brush.height / 2);
    paper.restore();
  }

  // A few fixed strokes frame the entrance. All subsequent paint follows the pointer.
  const strokes = [
    [.18, .73, .38, .33],
    [.22, .84, .44, .4],
    [.29, .84, .47, .51],
    [.35, .83, .43, .66],
  ];
  for (const [x, y, endX, endY] of strokes) {
    for (let step = 0; step <= 48; step++) {
      const t = step / 48;
      stamp((x + t * (endX - x)) * width, (y + t * (endY - y)) * height, .52 + .34 * Math.sin(Math.PI * t));
    }
  }

  let previous: { x: number; y: number } | undefined;
  function paint(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * width / bounds.width;
    const y = (event.clientY - bounds.top) * height / bounds.height;
    const dx = x - (previous?.x ?? x);
    const dy = y - (previous?.y ?? y);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (brush.width * .055)));
    const size = Math.min(1, 230 / (bounds.width * .16));
    for (let i = 1; i <= steps; i++) {
      const remaining = 1 - i / steps;
      stamp(x - dx * remaining, y - dy * remaining, size);
    }
    previous = { x, y };
  }
  function reset() { previous = undefined; }
  canvas.addEventListener('pointermove', paint);
  canvas.addEventListener('pointerdown', paint);
  canvas.addEventListener('pointerleave', reset);
  canvas.addEventListener('pointerup', reset);
  canvas.addEventListener('pointercancel', reset);
  return () => {
    canvas.removeEventListener('pointermove', paint);
    canvas.removeEventListener('pointerdown', paint);
    canvas.removeEventListener('pointerleave', reset);
    canvas.removeEventListener('pointerup', reset);
    canvas.removeEventListener('pointercancel', reset);
  };
}
