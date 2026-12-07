import { useEffect, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Globe2, Layers, MessageSquare, Sparkles, TrendingUp } from 'lucide-react';

interface ProjectedPin {
  lat: number;
  lon: number;
  label: string;
  highlight?: boolean;
}

const GLOBE_PINS: ProjectedPin[] = [
  { lat: 12.3, lon: 76.6, label: 'Mysuru', highlight: true },
  { lat: 17.4, lon: 78.5, label: 'Hyderabad', highlight: true },
  { lat: 19.1, lon: 72.9, label: 'Mumbai' },
  { lat: 53.3, lon: -6.2, label: 'Dublin' },
  { lat: 28.6, lon: 77.2, label: 'New Delhi' },
  { lat: 13.0, lon: 80.2, label: 'Chennai' },
];

const CONNECTIONS: [number, number][] = [
  [0, 1],
  [1, 3],
  [1, 4],
  [0, 5],
  [2, 1],
];

function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function projectPoint(latDeg: number, lonDeg: number, rotY: number, rotX: number, radius: number) {
  const lat = degToRad(latDeg);
  const lon = degToRad(lonDeg) + rotY;

  const x0 = radius * Math.cos(lat) * Math.sin(lon);
  const y0 = -radius * Math.sin(lat);
  const z0 = radius * Math.cos(lat) * Math.cos(lon);

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y1 = y0 * cosX - z0 * sinX;
  const z1 = y0 * sinX + z0 * cosX;

  return { x: x0, y: y1, z: z1 };
}

export function Hero3DGlobeScene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 90, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 90, damping: 20 });

  const sceneRotateX = useTransform(springY, [-0.5, 0.5], [7, -7]);
  const sceneRotateY = useTransform(springX, [-0.5, 0.5], [-9, 9]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angle = -1.22;

    const dotCount = 260;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const sphereDots: { lat: number; lon: number; size: number }[] = [];
    for (let i = 0; i < dotCount; i++) {
      const y = 1 - (i / (dotCount - 1)) * 2;
      const lat = Math.asin(y) * (180 / Math.PI);
      const lon = ((goldenAngle * i * 180) / Math.PI) % 360;
      sphereDots.push({ lat, lon, size: i % 7 === 0 ? 2.1 : 1.35 });
    }

    const particles = Array.from({ length: 24 }, (_, idx) => ({
      x: ((idx * 37) % 100) / 100,
      y: ((idx * 53) % 100) / 100,
      r: (idx % 3) * 0.7 + 0.9,
      speed: ((idx % 5) + 1) * 0.00025,
      phase: idx * 0.9,
    }));

    const renderFrame = (time: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(rect.width, 280);
      const height = Math.max(rect.height, 280);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.34;
      const tiltX = 0.24;

      if (!shouldReduceMotion) {
        angle += 0.0022;
      }

      const glow = ctx.createRadialGradient(
        cx - radius * 0.25,
        cy - radius * 0.25,
        radius * 0.1,
        cx,
        cy,
        radius * 1.25
      );
      glow.addColorStop(0, 'rgba(0, 153, 255, 0.26)');
      glow.addColorStop(0.55, 'rgba(0, 119, 255, 0.09)');
      glow.addColorStop(1, 'rgba(13, 13, 13, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.25, 0, Math.PI * 2);
      ctx.fill();

      particles.forEach((p) => {
        const py = shouldReduceMotion
          ? p.y * height
          : ((p.y - time * p.speed + 10) % 1) * height;
        const px = p.x * width + (shouldReduceMotion ? 0 : Math.sin(time * 0.0008 + p.phase) * 6);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = 'rgba(0, 153, 255, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius * 1.28, radius * 0.36, -0.26, 0, Math.PI * 2);
      ctx.stroke();

      [-35, 0, 35].forEach((lat) => {
        ctx.beginPath();
        let started = false;
        for (let lon = 0; lon <= 360; lon += 12) {
          const pt = projectPoint(lat, lon, angle, tiltX, radius);
          if (pt.z >= -radius * 0.1) {
            if (!started) {
              ctx.moveTo(cx + pt.x, cy + pt.y);
              started = true;
            } else {
              ctx.lineTo(cx + pt.x, cy + pt.y);
            }
          } else {
            started = false;
          }
        }
        ctx.strokeStyle = lat === 0 ? 'rgba(0, 153, 255, 0.24)' : 'rgba(255, 255, 255, 0.07)';
        ctx.stroke();
      });

      sphereDots.forEach((dot) => {
        const pt = projectPoint(dot.lat, dot.lon, angle, tiltX, radius);
        const depth = (pt.z + radius) / (2 * radius);
        const alpha = Math.max(0.08, depth * 0.65);
        ctx.fillStyle =
          pt.z > 0
            ? `rgba(147, 213, 255, ${alpha.toFixed(2)})`
            : `rgba(255, 255, 255, ${(alpha * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + pt.x, cy + pt.y, dot.size * (0.7 + depth * 0.45), 0, Math.PI * 2);
        ctx.fill();
      });

      const projectedPins = GLOBE_PINS.map((pin) => ({
        ...pin,
        pt: projectPoint(pin.lat, pin.lon, angle, tiltX, radius),
      }));

      CONNECTIONS.forEach(([fromIdx, toIdx], idx) => {
        const from = projectedPins[fromIdx];
        const to = projectedPins[toIdx];
        if (from.pt.z < -radius * 0.3 && to.pt.z < -radius * 0.3) return;

        const x1 = cx + from.pt.x;
        const y1 = cy + from.pt.y;
        const x2 = cx + to.pt.x;
        const y2 = cy + to.pt.y;

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const dx = midX - cx;
        const dy = midY - cy;
        const ctrlX = cx + dx * 1.38;
        const ctrlY = cy + dy * 1.38 - 18;

        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, 'rgba(0, 153, 255, 0.85)');
        grad.addColorStop(0.5, 'rgba(125, 211, 252, 0.95)');
        grad.addColorStop(1, 'rgba(0, 153, 255, 0.35)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = shouldReduceMotion ? 0 : -(time * 0.02 + idx * 8);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      projectedPins.forEach((pin, idx) => {
        if (pin.pt.z < -radius * 0.15) return;
        const px = cx + pin.pt.x;
        const py = cy + pin.pt.y;
        const frontOpacity = Math.min(1, (pin.pt.z + radius * 0.25) / (radius * 0.9));

        const pulse = shouldReduceMotion
          ? 0.5
          : ((Math.sin(time * 0.004 + idx * 1.4) + 1) / 2);

        ctx.strokeStyle = `rgba(0, 153, 255, ${(0.55 * frontOpacity * (1 - pulse * 0.7)).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 5 + pulse * 10, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = pin.highlight
          ? `rgba(0, 153, 255, ${frontOpacity})`
          : `rgba(255, 255, 255, ${frontOpacity * 0.9})`;
        ctx.beginPath();
        ctx.arc(px, py, pin.highlight ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${frontOpacity})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, Math.PI * 2);
        ctx.fill();

        if (pin.highlight && pin.pt.z > 0) {
          ctx.font = '600 11px Geist, system-ui, sans-serif';
          const textWidth = ctx.measureText(pin.label).width;
          const bx = px + 9;
          const by = py - 11;
          ctx.fillStyle = `rgba(13, 13, 13, ${(0.82 * frontOpacity).toFixed(2)})`;
          ctx.strokeStyle = `rgba(0, 153, 255, ${(0.45 * frontOpacity).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx, by, textWidth + 14, 21, 999);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${frontOpacity.toFixed(2)})`;
          ctx.fillText(pin.label, bx + 7, by + 14);
        }
      });

      ctx.restore();

      if (!shouldReduceMotion) {
        animId = requestAnimationFrame(renderFrame);
      }
    };

    animId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(animId);
  }, [shouldReduceMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative mx-auto w-full max-w-[580px] h-[440px] sm:h-[510px] perspective-scene select-none"
      aria-label="Interactive 3D business intelligence globe showing multi-city lead discovery"
    >
      <motion.div
        style={
          shouldReduceMotion
            ? undefined
            : { rotateX: sceneRotateX, rotateY: sceneRotateY }
        }
        className="relative w-full h-full preserve-3d"
      >
        <div
          aria-hidden="true"
          className="absolute inset-8 rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(0,153,255,0.24),rgba(0,119,255,0.06)_52%,transparent_72%)] blur-2xl animate-soft-glow pointer-events-none"
        />

        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Floating Query Bar (top-left) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="absolute top-3 left-2 sm:left-4 max-w-[270px] rounded-2xl border border-white/15 bg-[#16181f]/85 backdrop-blur-xl px-3.5 py-2.5 shadow-[0_20px_45px_-15px_rgba(0,0,0,0.75)]"
          style={{ transform: 'translateZ(35px)' }}
        >
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#7dd3fc]">
            <Sparkles className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
            <span>AI Discovery Prompt</span>
          </div>
          <p className="mt-1 text-[13px] font-medium text-white">
            “Find 100 salons in Mysuru”
          </p>
        </motion.div>

        {/* Floating Capability Card 1 (top-right) */}
        <motion.div
          initial={{ opacity: 0, x: 14 }}
          animate={
            shouldReduceMotion
              ? { opacity: 1, x: 0 }
              : { opacity: 1, x: 0, y: [0, -6, 0] }
          }
          transition={{
            opacity: { duration: 0.6, delay: 0.4 },
            x: { duration: 0.6, delay: 0.4 },
            y: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="hidden sm:block absolute top-14 right-0 sm:right-2 w-[224px] rounded-2xl border border-white/15 bg-[#16181f]/88 backdrop-blur-xl p-3.5 shadow-[0_24px_50px_-15px_rgba(0,0,0,0.8)]"
          style={{ transform: 'translateZ(48px)' }}
        >
          <div className="flex items-center gap-2">
            <span className="grid place-items-center h-7 w-7 rounded-lg bg-[#0099ff]/20 text-[#0099ff]">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="text-[12px] font-semibold text-white">Website Detection</p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              No Website
            </span>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              Has Website
            </span>
            <span className="rounded-full bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-medium text-white/75">
              Unknown
            </span>
          </div>
        </motion.div>

        {/* Floating Capability Card 2 (bottom-left) */}
        <motion.div
          initial={{ opacity: 0, x: -14 }}
          animate={
            shouldReduceMotion
              ? { opacity: 1, x: 0 }
              : { opacity: 1, x: 0, y: [0, 7, 0] }
          }
          transition={{
            opacity: { duration: 0.6, delay: 0.55 },
            x: { duration: 0.6, delay: 0.55 },
            y: { duration: 6.2, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="absolute bottom-14 left-1 sm:left-3 w-[220px] rounded-2xl border border-white/15 bg-[#16181f]/88 backdrop-blur-xl p-3 shadow-[0_24px_50px_-15px_rgba(0,0,0,0.8)]"
          style={{ transform: 'translateZ(42px)' }}
        >
          <div className="flex items-center gap-2">
            <span className="grid place-items-center h-7 w-7 rounded-lg bg-[#0099ff]/20 text-[#0099ff]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[12px] font-semibold text-white">Structured Profiles</p>
              <p className="text-[10px] text-white/55">Category &bull; Location &bull; Status</p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px]">
            <span className="rounded-full bg-[#0099ff]/15 border border-[#0099ff]/30 px-2 py-0.5 text-[10px] font-medium text-sky-300 flex items-center gap-1">
              <MessageSquare className="h-2.5 w-2.5" aria-hidden="true" />
              Outreach Pipeline
            </span>
          </div>
        </motion.div>

        {/* Floating Mini Analytics Panel (bottom-right) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={
            shouldReduceMotion
              ? { opacity: 1, y: 0 }
              : { opacity: 1, y: [0, -5, 0] }
          }
          transition={{
            opacity: { duration: 0.6, delay: 0.65 },
            y: { duration: 6.8, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="absolute bottom-2 right-1 sm:right-3 w-[215px] rounded-2xl border border-[#0099ff]/30 bg-[#111520]/90 backdrop-blur-xl p-3.5 shadow-[0_24px_50px_-12px_rgba(0,153,255,0.28)]"
          style={{ transform: 'translateZ(56px)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/60">
              Lead Intelligence
            </span>
            <TrendingUp className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-[12px] font-medium text-white">
            Track discovery, website gaps &amp; follow-ups
          </p>
          <div className="mt-2.5 flex items-end gap-1.5 h-6" aria-hidden="true">
            {[28, 42, 36, 56, 48, 72, 64].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm bg-gradient-to-t from-[#0099ff]/35 to-[#0099ff]"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
