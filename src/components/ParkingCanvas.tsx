import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_VEHICLE,
  FRONT_PARKED_CAR,
  REAR_PARKED_CAR,
  getAckermannWheelAngles,
  getCarCorners,
  getCarWheelPositions,
  getICR,
  localToWorld,
  radToDeg,
} from '../sim/kinematics';
import {
  AutoPhaseStatus,
  CarState,
  ClearanceReport,
  OverlayToggles,
  SimConfig,
  TrailSample,
  Vec2,
  VehicleSpec,
} from '../sim/types';

export type ThemeMode = 'light' | 'dark';

interface ParkingCanvasProps {
  car: CarState;
  config: SimConfig;
  clearance: ClearanceReport;
  overlays: OverlayToggles;
  trail: TrailSample[];
  ghostTrail: TrailSample[];
  ghostLabel: string | null;
  autoStatus: AutoPhaseStatus | null;
  isAutoRunning: boolean;
  theme: ThemeMode;
  onDragMove: (distanceMeters: number) => void;
  onDragEnd: () => void;
  onSteerDeltaDeg: (deltaDeg: number) => void;
  vehicle?: VehicleSpec;
}

interface CanvasPalette {
  asphalt: string;
  gridLine: string;
  laneDivider: string;
  sidewalk: string;
  sidewalkJoint: string;
  curbNormal: string;
  curbHit: string;
  curbTopLine: string;
  curbTopLineHit: string;
  curbLabel: string;
  bayFillNormal: string;
  bayFillInside: string;
  bayStrokeNormal: string;
  bayStrokeInside: string;
  dimLine: string;
  dimBg: string;
  dimText: string;
  refBumperStroke: string;
  refBumperText: string;
  refMirrorStroke: string;
  refMirrorText: string;
  ghostRear: string;
  ghostFront: string;
  trailFront: string;
  trailRear: string;
  rearCarBody: string;
  rearCarRoof: string;
  frontCarBody: string;
  frontCarRoof: string;
  parkedCarStroke: string;
  parkedCarShadow: string;
  parkedCarGlass: string;
  parkedCarMirror: string;
  parkedCarLabel: string;
  predFrontArc: string;
  predRearArc: string;
  predOuterArc: string;
  icrRay: string;
  icrDot: string;
  icrDotRing: string;
  icrText: string;
  egoShadow: string;
  egoStroke: string;
  egoGlass: string;
  egoMirror: string;
  egoPivot: string;
  protractorBase: string;
  protractorArc: string;
  protractorText: string;
  sensorSafeBg: string;
  sensorSafeText: string;
}

const DARK_PALETTE: CanvasPalette = {
  asphalt: '#181C23',
  gridLine: 'rgba(255, 255, 255, 0.04)',
  laneDivider: 'rgba(248, 250, 252, 0.22)',
  sidewalk: '#10241A',
  sidewalkJoint: 'rgba(52, 211, 153, 0.07)',
  curbNormal: '#475569',
  curbHit: '#DC2626',
  curbTopLine: '#64748B',
  curbTopLineHit: '#FCA5A5',
  curbLabel: '#86EFAC',
  bayFillNormal: 'rgba(14, 165, 233, 0.06)',
  bayFillInside: 'rgba(16, 185, 129, 0.10)',
  bayStrokeNormal: 'rgba(226, 232, 240, 0.35)',
  bayStrokeInside: 'rgba(52, 211, 153, 0.65)',
  dimLine: '#6EE7B7',
  dimBg: '#10241A',
  dimText: '#ECFDF5',
  refBumperStroke: 'rgba(56, 189, 248, 0.35)',
  refBumperText: 'rgba(125, 211, 252, 0.85)',
  refMirrorStroke: 'rgba(251, 191, 36, 0.28)',
  refMirrorText: 'rgba(252, 211, 77, 0.78)',
  ghostRear: 'rgba(245, 158, 11, 0.55)',
  ghostFront: 'rgba(245, 158, 11, 0.28)',
  trailFront: 'rgba(56, 189, 248, 0.25)',
  trailRear: 'rgba(56, 189, 248, 0.85)',
  rearCarBody: '#334155',
  rearCarRoof: '#475569',
  frontCarBody: '#3F4A5C',
  frontCarRoof: '#526075',
  parkedCarStroke: 'rgba(255, 255, 255, 0.16)',
  parkedCarShadow: 'rgba(0, 0, 0, 0.42)',
  parkedCarGlass: 'rgba(15, 23, 42, 0.78)',
  parkedCarMirror: '#94A3B8',
  parkedCarLabel: 'rgba(226, 232, 240, 0.65)',
  predFrontArc: 'rgba(251, 191, 36, 0.72)',
  predRearArc: 'rgba(56, 189, 248, 0.72)',
  predOuterArc: 'rgba(148, 163, 184, 0.35)',
  icrRay: 'rgba(244, 114, 182, 0.38)',
  icrDot: '#F472B6',
  icrDotRing: '#181C23',
  icrText: '#F9A8D4',
  egoShadow: 'rgba(0, 0, 0, 0.48)',
  egoStroke: 'rgba(224, 242, 254, 0.72)',
  egoGlass: '#0F172A',
  egoMirror: '#E0F2FE',
  egoPivot: '#FFFFFF',
  protractorBase: 'rgba(255, 255, 255, 0.35)',
  protractorArc: '#38BDF8',
  protractorText: '#E0F2FE',
  sensorSafeBg: 'rgba(15, 23, 42, 0.86)',
  sensorSafeText: '#FFFFFF',
};

const LIGHT_PALETTE: CanvasPalette = {
  asphalt: '#E5E9F0',
  gridLine: 'rgba(15, 23, 42, 0.055)',
  laneDivider: 'rgba(255, 255, 255, 0.85)',
  sidewalk: '#F8FAFC',
  sidewalkJoint: 'rgba(148, 163, 184, 0.38)',
  curbNormal: '#94A3B8',
  curbHit: '#DC2626',
  curbTopLine: '#64748B',
  curbTopLineHit: '#FCA5A5',
  curbLabel: '#64748B',
  bayFillNormal: 'rgba(2, 132, 199, 0.07)',
  bayFillInside: 'rgba(5, 150, 105, 0.12)',
  bayStrokeNormal: 'rgba(71, 85, 105, 0.45)',
  bayStrokeInside: 'rgba(5, 150, 105, 0.75)',
  dimLine: '#475569',
  dimBg: '#F8FAFC',
  dimText: '#0F172A',
  refBumperStroke: 'rgba(2, 132, 199, 0.48)',
  refBumperText: '#0369A1',
  refMirrorStroke: 'rgba(217, 119, 6, 0.42)',
  refMirrorText: '#B45309',
  ghostRear: 'rgba(217, 119, 6, 0.78)',
  ghostFront: 'rgba(217, 119, 6, 0.38)',
  trailFront: 'rgba(2, 132, 199, 0.30)',
  trailRear: 'rgba(2, 132, 199, 0.88)',
  rearCarBody: '#64748B',
  rearCarRoof: '#94A3B8',
  frontCarBody: '#526075',
  frontCarRoof: '#7C8BA1',
  parkedCarStroke: 'rgba(15, 23, 42, 0.26)',
  parkedCarShadow: 'rgba(15, 23, 42, 0.18)',
  parkedCarGlass: 'rgba(15, 23, 42, 0.72)',
  parkedCarMirror: '#CBD5E1',
  parkedCarLabel: 'rgba(248, 250, 252, 0.90)',
  predFrontArc: 'rgba(217, 119, 6, 0.88)',
  predRearArc: 'rgba(2, 132, 199, 0.88)',
  predOuterArc: 'rgba(71, 85, 105, 0.45)',
  icrRay: 'rgba(190, 24, 93, 0.40)',
  icrDot: '#DB2777',
  icrDotRing: '#FFFFFF',
  icrText: '#9D174D',
  egoShadow: 'rgba(15, 23, 42, 0.24)',
  egoStroke: 'rgba(7, 89, 133, 0.75)',
  egoGlass: '#1E293B',
  egoMirror: '#FFFFFF',
  egoPivot: '#FFFFFF',
  protractorBase: 'rgba(15, 23, 42, 0.38)',
  protractorArc: '#0284C7',
  protractorText: '#0F172A',
  sensorSafeBg: 'rgba(15, 23, 42, 0.88)',
  sensorSafeText: '#FFFFFF',
};

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export const ParkingCanvas: React.FC<ParkingCanvasProps> = ({
  car,
  config,
  clearance,
  overlays,
  trail,
  ghostTrail,
  ghostLabel,
  autoStatus,
  isAutoRunning,
  theme,
  onDragMove,
  onDragEnd,
  onSteerDeltaDeg,
  vehicle = DEFAULT_VEHICLE,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projRef = useRef({ scale: 60, offsetX: 200, curbScreenY: 360 });
  const carLatestRef = useRef<CarState>(car);
  const draggingRef = useRef<{ lastWorld: Vec2 } | null>(null);
  const [isHoveringCar, setIsHoveringCar] = useState(false);
  const [isDraggingCar, setIsDraggingCar] = useState(false);
  const palette = theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

  carLatestRef.current = car;

  const clientToWorld = (clientX: number, clientY: number): Vec2 | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { scale, offsetX, curbScreenY } = projRef.current;
    return {
      x: (sx - offsetX) / scale,
      y: (curbScreenY - sy) / scale,
    };
  };

  const isPointOverCar = (worldPt: Vec2, pad = 0.35): boolean => {
    const cState = carLatestRef.current;
    const dx = worldPt.x - cState.x;
    const dy = worldPt.y - cState.y;
    const cos = Math.cos(cState.theta);
    const sin = Math.sin(cState.theta);
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    const lf = vehicle.wheelbase + vehicle.frontOverhang;
    return (
      lx >= -vehicle.rearOverhang - pad &&
      lx <= lf + pad &&
      Math.abs(ly) <= vehicle.width / 2 + pad
    );
  };

  // Native non-passive wheel listener so scrolling over the car turns wheels without scrolling the page
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      if (!worldPt) return;
      if (!draggingRef.current && !isPointOverCar(worldPt, 0.4)) return;

      e.preventDefault();
      if (Math.abs(e.deltaY) < 0.01) return;

      // Wheel forward/up (deltaY < 0) -> steer Left (+deg)
      // Wheel backward/down (deltaY > 0) -> steer Right (-deg)
      const stepDeg =
        Math.abs(e.deltaY) >= 40 ? 4 : Math.max(1, Math.min(4, Math.abs(e.deltaY) * 0.12));
      const deltaDeg = e.deltaY < 0 ? stepDeg : -stepDeg;
      onSteerDeltaDeg(deltaDeg);
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [onSteerDeltaDeg, vehicle]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const worldPt = clientToWorld(e.clientX, e.clientY);
    if (!worldPt || !isPointOverCar(worldPt, 0.35)) return;

    draggingRef.current = { lastWorld: worldPt };
    setIsDraggingCar(true);
    setIsHoveringCar(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const worldPt = clientToWorld(e.clientX, e.clientY);
    if (!worldPt) return;

    if (draggingRef.current) {
      const dx = worldPt.x - draggingRef.current.lastWorld.x;
      const dy = worldPt.y - draggingRef.current.lastWorld.y;
      const theta = carLatestRef.current.theta;
      // Project pointer drag along car's forward axis to drive along exact Ackermann arc
      const ds = dx * Math.cos(theta) + dy * Math.sin(theta);
      if (Math.abs(ds) > 0.002) {
        onDragMove(ds);
        draggingRef.current.lastWorld = worldPt;
      }
      return;
    }

    const over = isPointOverCar(worldPt, 0.35);
    setIsHoveringCar((prev) => (prev === over ? prev : over));
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingRef.current) {
      draggingRef.current = null;
      setIsDraggingCar(false);
      onDragEnd();
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handlePointerLeave = () => {
    if (!draggingRef.current) {
      setIsHoveringCar(false);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const render = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(300, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // --- World-to-Screen Projection ---
      const worldMinX = -3.6;
      const worldMaxX = config.spotLength + 4.9;
      const worldMinY = -1.1;
      const worldMaxY = 6.1;

      const worldSpanX = worldMaxX - worldMinX;
      const worldSpanY = worldMaxY - worldMinY;

      const padX = 24;
      const padY = 20;
      const scale = Math.min((width - padX * 2) / worldSpanX, (height - padY * 2) / worldSpanY);

      const contentW = worldSpanX * scale;
      const contentH = worldSpanY * scale;
      const offsetX = (width - contentW) / 2 - worldMinX * scale;
      const curbScreenY = (height - contentH) / 2 + worldMaxY * scale;
      projRef.current = { scale, offsetX, curbScreenY };

      const toScreen = (wx: number, wy: number): Vec2 => ({
        x: offsetX + wx * scale,
        y: curbScreenY - wy * scale,
      });

      // --- 1. Asphalt & Street Background ---
      ctx.fillStyle = palette.asphalt;
      ctx.fillRect(0, 0, width, height);

      // Subtle 1-meter architectural drafting grid on asphalt
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gridStartX = Math.floor(worldMinX - 2);
      const gridEndX = Math.ceil(worldMaxX + 2);
      for (let gx = gridStartX; gx <= gridEndX; gx += 1) {
        const p1 = toScreen(gx, 0);
        const p2 = toScreen(gx, worldMaxY + 3);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      for (let gy = 1; gy <= 8; gy += 1) {
        const p1 = toScreen(gridStartX, gy);
        const p2 = toScreen(gridEndX, gy);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      }
      ctx.stroke();

      // Street dashed lane divider (around y = 5.35m)
      const laneY = toScreen(0, 5.35).y;
      ctx.save();
      ctx.strokeStyle = palette.laneDivider;
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 16]);
      ctx.beginPath();
      ctx.moveTo(0, laneY);
      ctx.lineTo(width, laneY);
      ctx.stroke();
      ctx.restore();

      // --- 2. Sidewalk / Nocturnal Grassy Verge & Concrete Curb (y <= 0) ---
      const curbHeightPx = Math.max(6, 0.16 * scale);
      ctx.fillStyle = palette.sidewalk;
      ctx.fillRect(0, curbScreenY, width, height - curbScreenY);

      if (theme === 'dark') {
        // Subtle mowed dark-green lawn bands & fine grass texture below the curb
        const grassTop = curbScreenY + curbHeightPx;
        const grassH = Math.max(0, height - grassTop);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.045)';
        for (let gx = gridStartX; gx <= gridEndX; gx += 1.6) {
          const sx = toScreen(gx, 0).x;
          ctx.fillRect(sx, grassTop, 0.8 * scale, grassH);
        }

        // Delicate organic grass blade accents (deterministic pattern)
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = gridStartX; gx <= gridEndX; gx += 0.45) {
          const sx = toScreen(gx, 0).x;
          const rowOffset = ((Math.abs(Math.round(gx * 10)) % 3) * 11) + 7;
          const gy = grassTop + rowOffset;
          if (gy + 4 < height) {
            ctx.moveTo(sx, gy + 4);
            ctx.lineTo(sx - 2, gy);
            ctx.moveTo(sx + 1, gy + 4);
            ctx.lineTo(sx + 3, gy + 1);
          }
        }
        ctx.stroke();
      } else {
        // Daytime concrete sidewalk slab joints
        ctx.strokeStyle = palette.sidewalkJoint;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let gx = gridStartX; gx <= gridEndX; gx += 1.5) {
          const sx = toScreen(gx, 0).x;
          ctx.moveTo(sx, curbScreenY);
          ctx.lineTo(sx, height);
        }
        ctx.stroke();
      }

      // Beveled curb stone edge
      ctx.fillStyle = clearance.curbCollision ? palette.curbHit : palette.curbNormal;
      ctx.fillRect(0, curbScreenY, width, curbHeightPx);

      // Curb top crisp line (exact y = 0)
      ctx.strokeStyle = clearance.curbCollision ? palette.curbTopLineHit : palette.curbTopLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, curbScreenY);
      ctx.lineTo(width, curbScreenY);
      ctx.stroke();

      // Label "MEIO-FIO" subtly on sidewalk / grass verge
      ctx.fillStyle = palette.curbLabel;
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('MEIO-FIO (y = 0)', 14, curbScreenY + curbHeightPx + 16);

      // --- 3. Parking Bay Floor Markings & Dimension Caliper ---
      const bayLeft = toScreen(0, 0).x;
      const bayRight = toScreen(config.spotLength, 0).x;
      const bayOuterY = toScreen(0, 2.05).y;

      ctx.fillStyle = clearance.insideBay ? palette.bayFillInside : palette.bayFillNormal;
      ctx.fillRect(bayLeft, bayOuterY, bayRight - bayLeft, curbScreenY - bayOuterY);

      ctx.strokeStyle = clearance.insideBay ? palette.bayStrokeInside : palette.bayStrokeNormal;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(bayLeft, curbScreenY);
      ctx.lineTo(bayLeft, bayOuterY);
      ctx.lineTo(bayRight, bayOuterY);
      ctx.lineTo(bayRight, curbScreenY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Bay length dimension caliper on sidewalk right below the bay
      const dimY = curbScreenY + curbHeightPx + 14;
      ctx.strokeStyle = palette.dimLine;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(bayLeft, dimY - 5);
      ctx.lineTo(bayLeft, dimY + 5);
      ctx.moveTo(bayRight, dimY - 5);
      ctx.lineTo(bayRight, dimY + 5);
      ctx.moveTo(bayLeft, dimY);
      ctx.lineTo(bayRight, dimY);
      ctx.stroke();

      const ratio = (config.spotLength / vehicle.length).toFixed(2).replace('.', ',');
      const spotText = `VAGA: ${config.spotLength.toFixed(2).replace('.', ',')} m (${ratio}× carro)`;
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      const textW = ctx.measureText(spotText).width;
      const midBayX = (bayLeft + bayRight) / 2;
      ctx.fillStyle = palette.dimBg;
      ctx.fillRect(midBayX - textW / 2 - 8, dimY - 8, textW + 16, 16);
      ctx.fillStyle = palette.dimText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spotText, midBayX, dimY);

      // --- 4. Reference Alignment Lines (if enabled) ---
      if (overlays.referenceGuides) {
        const refBumperX = toScreen(config.spotLength, 0).x;
        ctx.save();
        ctx.strokeStyle = palette.refBumperStroke;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(refBumperX, toScreen(0, 4.9).y);
        ctx.lineTo(refBumperX, curbScreenY);
        ctx.stroke();

        ctx.fillStyle = palette.refBumperText;
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Ref. Para-choque', refBumperX, toScreen(0, 5.08).y);

        const refMirrorX = toScreen(config.spotLength + FRONT_PARKED_CAR.mirrorFromRearBumper, 0).x;
        ctx.strokeStyle = palette.refMirrorStroke;
        ctx.beginPath();
        ctx.moveTo(refMirrorX, toScreen(0, 4.6).y);
        ctx.lineTo(refMirrorX, toScreen(0, 1.9).y);
        ctx.stroke();

        ctx.fillStyle = palette.refMirrorText;
        ctx.fillText('Ref. Retrovisor (Sedã)', refMirrorX, toScreen(0, 4.78).y);
        ctx.restore();
      }

      // --- 5. Ghost Trail (Comparison Run) ---
      if (overlays.trail && ghostTrail.length > 1) {
        ctx.save();
        ctx.strokeStyle = palette.ghostRear;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ghostTrail.forEach((pt, idx) => {
          const p = toScreen(pt.x, pt.y);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.strokeStyle = palette.ghostFront;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ghostTrail.forEach((pt, idx) => {
          const p = toScreen(pt.frX, pt.frY);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // --- 6. Active Trail ---
      if (overlays.trail && trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = palette.trailFront;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        trail.forEach((pt, idx) => {
          const p = toScreen(pt.frX, pt.frY);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.strokeStyle = palette.trailRear;
        ctx.lineWidth = 2.25;
        ctx.setLineDash([]);
        ctx.beginPath();
        trail.forEach((pt, idx) => {
          const p = toScreen(pt.x, pt.y);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // --- 7. Parked Cars (Rear & Front) ---
      const drawParkedCar = (
        xMin: number,
        length: number,
        carW: number,
        curbGap: number,
        bodyColor: string,
        roofColor: string,
        label: string,
        mirrorDistFromRear: number,
        isHit: boolean
      ) => {
        const topLeft = toScreen(xMin, curbGap + carW);
        const wPx = length * scale;
        const hPx = carW * scale;

        ctx.save();
        ctx.fillStyle = palette.parkedCarShadow;
        roundedRectPath(ctx, topLeft.x + 2, topLeft.y + 4, wPx, hPx, 10);
        ctx.fill();

        ctx.fillStyle = bodyColor;
        roundedRectPath(ctx, topLeft.x, topLeft.y, wPx, hPx, 9);
        ctx.fill();
        ctx.strokeStyle = isHit ? '#EF4444' : palette.parkedCarStroke;
        ctx.lineWidth = isHit ? 2.5 : 1.25;
        ctx.stroke();

        ctx.fillStyle = palette.parkedCarGlass;
        roundedRectPath(
          ctx,
          topLeft.x + wPx * 0.22,
          topLeft.y + hPx * 0.12,
          wPx * 0.52,
          hPx * 0.76,
          6
        );
        ctx.fill();

        ctx.fillStyle = roofColor;
        roundedRectPath(
          ctx,
          topLeft.x + wPx * 0.30,
          topLeft.y + hPx * 0.18,
          wPx * 0.32,
          hPx * 0.64,
          4
        );
        ctx.fill();

        const mirrorX = topLeft.x + mirrorDistFromRear * scale;
        ctx.fillStyle = palette.parkedCarMirror;
        ctx.fillRect(mirrorX - 3, topLeft.y - 4, 6, 4);
        ctx.fillRect(mirrorX - 3, topLeft.y + hPx, 6, 4);

        ctx.fillStyle = 'rgba(254, 240, 138, 0.70)';
        ctx.fillRect(topLeft.x + wPx - 3, topLeft.y + 4, 3, hPx * 0.22);
        ctx.fillRect(topLeft.x + wPx - 3, topLeft.y + hPx - 4 - hPx * 0.22, 3, hPx * 0.22);

        ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
        ctx.fillRect(topLeft.x, topLeft.y + 4, 3, hPx * 0.22);
        ctx.fillRect(topLeft.x, topLeft.y + hPx - 4 - hPx * 0.22, 3, hPx * 0.22);

        ctx.fillStyle = palette.parkedCarLabel;
        ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, topLeft.x + wPx * 0.46, topLeft.y + hPx / 2);
        ctx.restore();
      };

      drawParkedCar(
        -REAR_PARKED_CAR.length,
        REAR_PARKED_CAR.length,
        REAR_PARKED_CAR.width,
        REAR_PARKED_CAR.curbGap,
        palette.rearCarBody,
        palette.rearCarRoof,
        'Carro de Trás',
        2.5,
        clearance.rearCollision
      );

      drawParkedCar(
        config.spotLength,
        FRONT_PARKED_CAR.length,
        FRONT_PARKED_CAR.width,
        FRONT_PARKED_CAR.curbGap,
        palette.frontCarBody,
        palette.frontCarRoof,
        'Carro da Frente (Sedã)',
        FRONT_PARKED_CAR.mirrorFromRearBumper,
        clearance.frontCollision
      );

      // --- 8. Predicted Swept Arcs & ICR ---
      const icr = getICR(car, vehicle);
      const lf = vehicle.wheelbase + vehicle.frontOverhang;
      const hw = vehicle.width / 2;

      if (overlays.predictedArcs) {
        ctx.save();
        const dirSign = car.gear === 'D' ? 1 : -1;
        const previewDist = 2.6;

        if (icr && Math.abs(icr.radius) < 60) {
          const icrScreen = toScreen(icr.point.x, icr.point.y);
          const absR = Math.abs(icr.radius);
          const sweepAngle = (previewDist / absR) * (icr.radius > 0 ? 1 : -1) * dirSign;

          const drawCornerArc = (
            lx: number,
            ly: number,
            stroke: string,
            dash: number[],
            widthPx: number
          ) => {
            const ptWorld = localToWorld(car, lx, ly);
            const dx = ptWorld.x - icr.point.x;
            const dy = ptWorld.y - icr.point.y;
            const rWorld = Math.hypot(dx, dy);
            const startScreenAng = Math.atan2(-dy, dx);
            const endScreenAng = startScreenAng - sweepAngle;
            const anticlockwise = sweepAngle > 0;

            ctx.strokeStyle = stroke;
            ctx.lineWidth = widthPx;
            ctx.setLineDash(dash);
            ctx.beginPath();
            ctx.arc(icrScreen.x, icrScreen.y, rWorld * scale, startScreenAng, endScreenAng, anticlockwise);
            ctx.stroke();
          };

          drawCornerArc(lf, -hw, palette.predFrontArc, [5, 5], 1.8);
          drawCornerArc(0, -vehicle.trackWidth / 2, palette.predRearArc, [5, 5], 1.6);
          drawCornerArc(-vehicle.rearOverhang, hw, palette.predOuterArc, [3, 5], 1.1);
        } else {
          const drawStraight = (lx: number, ly: number, stroke: string) => {
            const p0 = localToWorld(car, lx, ly);
            const p1 = localToWorld(car, lx + dirSign * previewDist, ly);
            const s0 = toScreen(p0.x, p0.y);
            const s1 = toScreen(p1.x, p1.y);
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(s0.x, s0.y);
            ctx.lineTo(s1.x, s1.y);
            ctx.stroke();
          };
          drawStraight(lf, -hw, palette.predFrontArc);
          drawStraight(0, -vehicle.trackWidth / 2, palette.predRearArc);
        }
        ctx.restore();
      }

      if (overlays.icrCenter && icr && Math.abs(icr.radius) < 25) {
        const icrScreen = toScreen(icr.point.x, icr.point.y);
        const axleScreen = toScreen(car.x, car.y);
        const wheels = getCarWheelPositions(car, vehicle);
        const flScreen = toScreen(wheels.fl.x, wheels.fl.y);
        const frScreen = toScreen(wheels.fr.x, wheels.fr.y);

        ctx.save();
        ctx.strokeStyle = palette.icrRay;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(icrScreen.x, icrScreen.y);
        ctx.lineTo(axleScreen.x, axleScreen.y);
        ctx.moveTo(icrScreen.x, icrScreen.y);
        ctx.lineTo(flScreen.x, flScreen.y);
        ctx.moveTo(icrScreen.x, icrScreen.y);
        ctx.lineTo(frScreen.x, frScreen.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (icrScreen.x >= 0 && icrScreen.x <= width && icrScreen.y >= 0 && icrScreen.y <= height) {
          ctx.fillStyle = palette.icrDot;
          ctx.beginPath();
          ctx.arc(icrScreen.x, icrScreen.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = palette.icrDotRing;
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = palette.icrText;
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(
            `CIR (R=${Math.abs(icr.radius).toFixed(2).replace('.', ',')}m)`,
            icrScreen.x + 8,
            icrScreen.y + 3
          );
        }
        ctx.restore();
      }

      // --- 9. Ego Car (Articulated Ackermann Vehicle) ---
      const axleScreen = toScreen(car.x, car.y);
      ctx.save();
      ctx.translate(axleScreen.x, axleScreen.y);
      ctx.rotate(-car.theta);

      const bPx = vehicle.rearOverhang * scale;
      const lfPx = lf * scale;
      const wPx = vehicle.width * scale;
      const wbPx = vehicle.wheelbase * scale;
      const htPx = (vehicle.trackWidth / 2) * scale;

      ctx.fillStyle = palette.egoShadow;
      roundedRectPath(ctx, -bPx + 3, -wPx / 2 + 4, lfPx + bPx, wPx, 11);
      ctx.fill();

      const { leftWheelRad, rightWheelRad } = getAckermannWheelAngles(
        car.steerRad,
        vehicle.wheelbase,
        vehicle.trackWidth
      );
      const tireLen = 0.62 * scale;
      const tireW = 0.22 * scale;

      const drawWheel = (cx: number, cy: number, angleRad: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-angleRad);
        ctx.fillStyle = '#0B0F15';
        roundedRectPath(ctx, -tireLen / 2, -tireW / 2, tireLen, tireW, 3);
        ctx.fill();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      };

      drawWheel(0, -htPx, 0);
      drawWheel(0, htPx, 0);
      drawWheel(wbPx, -htPx, leftWheelRad);
      drawWheel(wbPx, htPx, rightWheelRad);

      const bodyGrad = ctx.createLinearGradient(-bPx, -wPx / 2, lfPx, wPx / 2);
      if (clearance.anyCollision) {
        bodyGrad.addColorStop(0, '#DC2626');
        bodyGrad.addColorStop(1, '#EF4444');
      } else {
        bodyGrad.addColorStop(0, '#0369A1');
        bodyGrad.addColorStop(0.55, '#0284C7');
        bodyGrad.addColorStop(1, '#0EA5E9');
      }
      ctx.fillStyle = bodyGrad;
      roundedRectPath(ctx, -bPx, -wPx / 2, lfPx + bPx, wPx, 10);
      ctx.fill();

      ctx.strokeStyle = clearance.anyCollision ? '#FEE2E2' : palette.egoStroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Subtle tactile focus halo when hovering or dragging the car directly with mouse
      if (isHoveringCar || isDraggingCar) {
        ctx.save();
        ctx.strokeStyle = isDraggingCar
          ? 'rgba(56, 189, 248, 0.92)'
          : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = isDraggingCar ? 2.5 : 1.75;
        roundedRectPath(ctx, -bPx - 4, -wPx / 2 - 4, lfPx + bPx + 8, wPx + 8, 13);
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wbPx - 2, -wPx * 0.34);
      ctx.lineTo(lfPx - 6, -wPx * 0.28);
      ctx.moveTo(wbPx - 2, wPx * 0.34);
      ctx.lineTo(lfPx - 6, wPx * 0.28);
      ctx.stroke();

      ctx.fillStyle = palette.egoGlass;
      roundedRectPath(ctx, -bPx * 0.42, -wPx * 0.39, (lfPx + bPx) * 0.56, wPx * 0.78, 7);
      ctx.fill();

      ctx.fillStyle = clearance.anyCollision ? '#B91C1C' : '#0284C7';
      roundedRectPath(ctx, -bPx * 0.10, -wPx * 0.31, (lfPx + bPx) * 0.31, wPx * 0.62, 5);
      ctx.fill();

      const mirrorLocalX = vehicle.mirrorOffset * scale;
      ctx.fillStyle = palette.egoMirror;
      roundedRectPath(ctx, mirrorLocalX - 3, -wPx / 2 - 5, 7, 5, 2);
      ctx.fill();
      roundedRectPath(ctx, mirrorLocalX - 3, wPx / 2, 7, 5, 2);
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(lfPx - 3.5, -wPx * 0.38, 3.5, wPx * 0.2);
      ctx.fillRect(lfPx - 3.5, wPx * 0.18, 3.5, wPx * 0.2);

      const isBraking = Math.abs(car.velocity) < 0.05 && car.gear !== 'N';
      const isReversing = car.gear === 'R' || car.velocity < -0.02;

      ctx.fillStyle = isBraking ? '#FF3B30' : '#EF4444';
      ctx.fillRect(-bPx, -wPx * 0.40, 3.5, wPx * 0.22);
      ctx.fillRect(-bPx, wPx * 0.18, 3.5, wPx * 0.22);

      if (isReversing) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-bPx, -wPx * 0.16, 3.5, wPx * 0.11);
        ctx.fillRect(-bPx, wPx * 0.05, 3.5, wPx * 0.11);
      }

      if (overlays.referenceGuides) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, -htPx);
        ctx.lineTo(0, htPx);
        ctx.stroke();

        ctx.fillStyle = palette.egoPivot;
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // --- 10. Angle Protractor & Live Clearance Sensor Callouts ---
      if (overlays.referenceGuides && Math.abs(radToDeg(car.theta)) > 2) {
        ctx.save();
        const rArc = 36;
        ctx.strokeStyle = palette.protractorBase;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(axleScreen.x, axleScreen.y);
        ctx.lineTo(axleScreen.x + rArc + 10, axleScreen.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = palette.protractorArc;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(axleScreen.x, axleScreen.y, rArc, 0, -car.theta, car.theta > 0);
        ctx.stroke();

        const degStr = `${Math.abs(radToDeg(car.theta)).toFixed(0)}°`;
        ctx.fillStyle = palette.protractorText;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(degStr, axleScreen.x + rArc + 6, axleScreen.y - (car.theta > 0 ? 10 : -12));
        ctx.restore();
      }

      if (overlays.sensors) {
        const corners = getCarCorners(car, vehicle);
        const drawSensorChip = (worldPt: Vec2, distM: number, label: string, isHit: boolean) => {
          if (distM > 1.35 && !isHit) return;
          const p = toScreen(worldPt.x, worldPt.y);
          const cm = Math.max(0, Math.round(distM * 100));
          const text = isHit ? `${label}: TOQUE` : `${label}: ${cm} cm`;
          const bg = isHit
            ? 'rgba(220, 38, 38, 0.94)'
            : distM < 0.25
            ? 'rgba(217, 119, 6, 0.94)'
            : palette.sensorSafeBg;

          ctx.save();
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          const tw = ctx.measureText(text).width;
          const bx = Math.min(Math.max(p.x - tw / 2 - 6, 8), width - tw - 20);
          const by = Math.min(Math.max(p.y - 24, 8), height - 24);
          ctx.fillStyle = bg;
          roundedRectPath(ctx, bx, by, tw + 12, 18, 4);
          ctx.fill();
          ctx.fillStyle = palette.sensorSafeText;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, bx + 6, by + 9.5);
          ctx.restore();
        };

        drawSensorChip(corners.fr, clearance.frontCarDist, 'Frente', clearance.frontCollision);
        drawSensorChip(corners.rr, clearance.rearCarDist, 'Trás', clearance.rearCollision);
        drawSensorChip(
          { x: (corners.rr.x + corners.fr.x) / 2, y: Math.max(0.08, Math.min(corners.rr.y, corners.fr.y)) },
          Math.max(0, clearance.curbBodyDist),
          'Meio-fio',
          clearance.curbCollision
        );
      }

      ctx.restore();
    };

    render();
    const ro = new ResizeObserver(() => render());
    ro.observe(container);
    return () => ro.disconnect();
  }, [car, config, clearance, overlays, trail, ghostTrail, vehicle, palette, isHoveringCar, isDraggingCar]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[380px] sm:h-[440px] lg:h-[490px] bg-[#E5E9F0] dark:bg-[#181C23] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 select-none transition-colors"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onPointerLeave={handlePointerLeave}
        className={`block w-full h-full touch-none ${
          isDraggingCar ? 'cursor-grabbing' : isHoveringCar ? 'cursor-grab' : 'cursor-default'
        }`}
      />

      {/* Top-Left Minimal Context Readout */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
        <div className="bg-white/90 dark:bg-slate-950/78 backdrop-blur-sm border border-slate-200/90 dark:border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 flex items-center gap-2.5 shadow-xs">
          <span
            className={`font-semibold ${
              clearance.parkedQuality === 'collision'
                ? 'text-red-600 dark:text-red-400'
                : clearance.parkedQuality === 'excellent'
                ? 'text-emerald-700 dark:text-emerald-400'
                : clearance.parkedQuality === 'good'
                ? 'text-sky-700 dark:text-sky-300'
                : 'text-slate-800 dark:text-slate-200'
            }`}
          >
            {clearance.statusLabel}
          </span>
          <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Ângulo {clearance.angleErrorDeg.toFixed(1).replace('.', ',')}°
          </span>
          <span className="text-slate-400 dark:text-slate-500 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 hidden sm:inline">
            Meio-fio {Math.max(0, Math.round(clearance.curbBodyDist * 100))} cm
          </span>
        </div>

        {ghostLabel && (
          <div className="bg-amber-50/95 dark:bg-amber-950/80 backdrop-blur-sm border border-amber-300 dark:border-amber-500/30 rounded-lg px-2.5 py-1 text-[11px] text-amber-900 dark:text-amber-200 font-medium">
            Fantasma: {ghostLabel}
          </div>
        )}
      </div>

      {/* Live Auto-Maneuver Step Caption */}
      {autoStatus && (isAutoRunning || autoStatus.finished) && (
        <div className="pointer-events-none absolute bottom-3 left-3 max-w-md bg-white/92 dark:bg-slate-950/84 backdrop-blur-sm border border-slate-200 dark:border-white/10 rounded-lg px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 shadow-xs">
          <div className="flex items-center gap-2 text-[11px] font-mono text-sky-700 dark:text-sky-300 mb-0.5">
            <span>
              Etapa {Math.min(autoStatus.phaseIndex, autoStatus.totalPhases)}/{autoStatus.totalPhases}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                autoStatus.failedReason
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-700 dark:text-slate-300'
              }
            >
              {autoStatus.phaseTitle}
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-snug">{autoStatus.phaseDetail}</p>
        </div>
      )}
    </div>
  );
};
