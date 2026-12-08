function createSocialPreview(canvas) {
  const context = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const count = 31;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const nodes = Array.from({ length: count }, (_, index) => {
    const y = 1 - (index + .5) * 2 / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * goldenAngle;
    const layer = index % 5 === 0 ? .67 : 1;
    return [Math.cos(angle) * ring * layer, y * layer, Math.sin(angle) * ring * layer];
  });
  const edges = nodes.flatMap((point, first) => nodes.flatMap((other, second) => {
    const distance = Math.hypot(...point.map((coordinate, axis) => coordinate - other[axis]));
    return second > first && distance < .74 ? [[first, second]] : [];
  }));
  let frame = 0;
  let running = false;
  let impulse = -2000;
  let startedAt = 0;
  let connections = 0;
  let width = 0;
  let height = 0;

  function draw(now) {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    const centerX = width * .68;
    const centerY = height * .5;
    const radius = Math.min(width * .22, height * .33);
    const angle = reduced.matches ? .44 : .44 + (now - startedAt) / 18500;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const projected = nodes.map(([x, y, z]) => {
      const horizontal = x * cos - z * sin;
      const depth = x * sin + z * cos;
      const tilt = y * .94 - depth * .34;
      const zoom = 2.9 / (2.9 - depth);
      return { x: centerX + horizontal * radius * zoom, y: centerY + tilt * radius * zoom, depth, zoom };
    });

    const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.68);
    glow.addColorStop(0, "rgba(162,110,245,.23)");
    glow.addColorStop(1, "rgba(162,110,245,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    context.lineWidth = .8;
    context.strokeStyle = "rgba(205,178,250,.18)";
    context.beginPath();
    context.ellipse(centerX, centerY, radius * 1.49, radius * .48, -.24, 0, Math.PI * 2);
    context.stroke();

    for (const [a, b] of edges) {
      const start = projected[a];
      const end = projected[b];
      const opacity = .12 + (start.depth + end.depth + 2) * .09;
      context.strokeStyle = "rgba(209,181,255," + opacity + ")";
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
      context.stroke();
    }

    projected.map((point, index) => ({ ...point, index })).sort((a, b) => a.depth - b.depth).forEach((point) => {
      const pulsing = !reduced.matches && (Math.floor(now / 630) + point.index) % 11 === 0;
      const active = point.index < connections * 3 || pulsing;
      context.beginPath();
      context.arc(point.x, point.y, (active ? 2.8 : 1.6) * point.zoom, 0, Math.PI * 2);
      context.fillStyle = active ? "#e9d9ff" : "rgba(209,179,255,.7)";
      context.shadowBlur = active ? 12 : 0;
      context.shadowColor = "#ad7bfc";
      context.fill();
    });
    context.shadowBlur = 0;

    const origin = width * .18 + 14;
    const destination = centerX - radius * .66;
    const pathY = centerY + 5;
    context.strokeStyle = "rgba(219,193,255,.28)";
    context.setLineDash([3, 5]);
    context.beginPath();
    context.moveTo(origin, pathY);
    context.quadraticCurveTo((origin + destination) / 2, pathY - 25, destination, pathY);
    context.stroke();
    context.setLineDash([]);

    if (!reduced.matches) {
      const elapsed = now - impulse;
      if (elapsed >= 0 && elapsed < 1020) {
        for (let index = 0; index < 4; index += 1) {
          const t = Math.min(1, Math.max(0, (elapsed - index * 74) / 710));
          if (t <= 0 || t >= 1) continue;
          const x = origin + (destination - origin) * t;
          const y = pathY - 50 * t * (1 - t);
          context.fillStyle = "rgba(242,223,255," + Math.sin(Math.PI * t) + ")";
          context.shadowBlur = 11;
          context.shadowColor = "#b68bff";
          context.beginPath();
          context.roundRect(x - 3, y - 3, 6, 6, 1.7);
          context.fill();
        }
        context.shadowBlur = 0;
      }
    }
  }

  function tick(now) {
    draw(now);
    if (running && !reduced.matches) frame = requestAnimationFrame(tick);
    else frame = 0;
  }

  function resize() {
    if (!context) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    draw(performance.now());
  }

  if (context) new ResizeObserver(resize).observe(canvas);
  reduced.addEventListener("change", () => {
    if (running && !frame) tick(performance.now());
  });
  return {
    start() {
      if (!running) startedAt = performance.now();
      running = true;
      resize();
      if (!frame) tick(performance.now());
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      frame = 0;
    },
    update(size, pulse = false) {
      connections = size;
      const now = performance.now();
      if (pulse && now - impulse > 380) impulse = now;
      if (running && reduced.matches) draw(performance.now());
    },
  };
}
