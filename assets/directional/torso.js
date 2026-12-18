// Trace the silhouette in the supplied straight-downhill panel at 4x.
// Exclude the printed background, legs and board from the moving layer.
async function exportTorso() {
  const source = new Image();
  source.src = '../file_00000000f8d082a7ad37563c2c2660ce.png';
  await source.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 140;
  canvas.height = 92;
  const ctx = canvas.getContext('2d');
  ctx.scale(.25,.25);
  ctx.clip(new Path2D(`M188 130 C178 1 380 -4 378 131
    Q434 171 397 183 L424 201 Q472 195 475 235
    Q500 246 487 303 Q465 369 396 324 L363 285
    L364 324 Q313 316 283 342 Q228 311 186 333 L195 261 L154 262
    L118 292 Q125 330 98 330 Q114 370 70 348 Q30 326 57 270
    Q84 195 172 183 Q132 166 188 130 Z`));
  ctx.drawImage(source,280,440,140,92,0,0,560,368);
  return canvas.toDataURL();
}
