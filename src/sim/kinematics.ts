import { CarState, ClearanceReport, SimConfig, Vec2, VehicleSpec } from './types';

// Realistic compact hatchback (e.g., Polo / Onix / HB20)
export const DEFAULT_VEHICLE: VehicleSpec = {
  name: 'Hatch Médio Padrão',
  length: 4.10,
  width: 1.74,
  wheelbase: 2.55,
  frontOverhang: 0.80,
  rearOverhang: 0.75,
  trackWidth: 1.50,
  mirrorOffset: 1.88,
};

// Front parked car is a realistic compact sedan (longer overhang/hood to illustrate mirror-alignment myth!)
export const FRONT_PARKED_CAR = {
  length: 4.55,
  width: 1.78,
  mirrorFromRearBumper: 2.88,
  curbGap: 0.16,
};

export const REAR_PARKED_CAR = {
  length: 4.15,
  width: 1.74,
  curbGap: 0.16,
};

export const PARKED_CURB_GAP = 0.16;

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Turning radius of the rear-axle midpoint at a given wheel angle.
 */
export function getTurningRadius(wheelbase: number, steerRad: number): number {
  const tanDelta = Math.tan(Math.abs(steerRad));
  if (tanDelta < 1e-4) return Infinity;
  return wheelbase / tanDelta;
}

/**
 * Theoretical minimum single-maneuver spot length (Blackburn / Ackermann geometry):
 * L_min = rearOverhang + sqrt(2 * R * W + (wheelbase + frontOverhang)^2)
 */
export function getMinOneShotSpotLength(
  vehicle: VehicleSpec,
  maxSteerDeg: number
): { minSpot: number; turningRadius: number; outerFrontRadius: number } {
  const rad = degToRad(clamp(maxSteerDeg, 15, 50));
  const R = vehicle.wheelbase / Math.tan(rad);
  const Lf = vehicle.wheelbase + vehicle.frontOverhang;
  const W = vehicle.width;
  const outerFrontRadius = Math.sqrt((R + W / 2) ** 2 + Lf ** 2);
  // Adding a realistic 0.12 m safety margin (6 cm front + 6 cm rear)
  const theoretical = vehicle.rearOverhang + Math.sqrt(2 * R * W + Lf * Lf);
  return {
    minSpot: theoretical,
    turningRadius: R,
    outerFrontRadius,
  };
}

/**
 * Computes exact Ackermann left and right front wheel angles for visual fidelity.
 */
export function getAckermannWheelAngles(
  steerRad: number,
  wheelbase: number,
  trackWidth: number
): { leftWheelRad: number; rightWheelRad: number } {
  if (Math.abs(steerRad) < 1e-4) {
    return { leftWheelRad: 0, rightWheelRad: 0 };
  }
  const R = wheelbase / Math.tan(steerRad); // Signed: + left, - right
  const leftWheelRad = Math.atan2(wheelbase, R - trackWidth / 2);
  const rightWheelRad = Math.atan2(wheelbase, R + trackWidth / 2);
  // Normalize angles to [-pi/2, pi/2]
  const norm = (a: number) => {
    let v = a;
    if (v > Math.PI / 2) v -= Math.PI;
    if (v < -Math.PI / 2) v += Math.PI;
    return v;
  };
  return {
    leftWheelRad: norm(leftWheelRad),
    rightWheelRad: norm(rightWheelRad),
  };
}

/**
 * Transform a point from car local coordinates (origin = rear axle midpoint, +x = forward, +y = left)
 * into world coordinates.
 */
export function localToWorld(state: Pick<CarState, 'x' | 'y' | 'theta'>, lx: number, ly: number): Vec2 {
  const c = Math.cos(state.theta);
  const s = Math.sin(state.theta);
  return {
    x: state.x + lx * c - ly * s,
    y: state.y + lx * s + ly * c,
  };
}

export interface CarCorners {
  fl: Vec2; // Front-Left (street side)
  fr: Vec2; // Front-Right (curb side)
  rr: Vec2; // Rear-Right (curb side)
  rl: Vec2; // Rear-Left (street side)
}

export function getCarCorners(state: Pick<CarState, 'x' | 'y' | 'theta'>, v: VehicleSpec): CarCorners {
  const lf = v.wheelbase + v.frontOverhang;
  const b = v.rearOverhang;
  const hw = v.width / 2;
  return {
    fl: localToWorld(state, lf, hw),
    fr: localToWorld(state, lf, -hw),
    rr: localToWorld(state, -b, -hw),
    rl: localToWorld(state, -b, hw),
  };
}

export function getCarWheelPositions(state: Pick<CarState, 'x' | 'y' | 'theta'>, v: VehicleSpec) {
  const ht = v.trackWidth / 2;
  return {
    fl: localToWorld(state, v.wheelbase, ht),
    fr: localToWorld(state, v.wheelbase, -ht),
    rr: localToWorld(state, 0, -ht),
    rl: localToWorld(state, 0, ht),
  };
}

/**
 * Compute initial car pose based on starting alignment reference and lateral gap.
 */
export function createInitialCarState(config: SimConfig, v: VehicleSpec = DEFAULT_VEHICLE): CarState {
  const frontCarOuterEdge = FRONT_PARKED_CAR.curbGap + FRONT_PARKED_CAR.width;
  const startY = frontCarOuterEdge + config.initialLateralGap + v.width / 2;

  let startX: number;
  switch (config.startAlignment) {
    case 'rear-axle-bumper':
      // Rear axle aligned ~0.25m ahead of front car's rear bumper (optimal pivot alignment)
      startX = config.spotLength + 0.28;
      break;
    case 'mirror-mirror':
      // Ego side mirror aligned directly with front sedan's side mirror
      startX = config.spotLength + FRONT_PARKED_CAR.mirrorFromRearBumper - v.mirrorOffset;
      break;
    case 'bumper-bumper':
    default:
      // Rear bumper aligned with front car's rear bumper
      startX = config.spotLength + v.rearOverhang;
      break;
  }

  return {
    x: startX,
    y: startY,
    theta: 0,
    steerRad: 0,
    targetSteerRad: 0,
    velocity: 0,
    gear: 'N',
  };
}

/**
 * Exact Ackermann bicycle kinematic step using RK2 (midpoint integration) for smooth accuracy.
 */
export function stepKinematics(
  state: CarState,
  dt: number,
  v: VehicleSpec,
  maxSteerDeg: number,
  steerRateRadPerSec: number
): CarState {
  const maxRad = degToRad(maxSteerDeg);
  const clampedTarget = clamp(state.targetSteerRad, -maxRad, maxRad);

  // Smooth steering wheel response
  let steerRad = state.steerRad;
  const steerDiff = clampedTarget - steerRad;
  const maxStep = steerRateRadPerSec * dt;
  if (Math.abs(steerDiff) <= maxStep) {
    steerRad = clampedTarget;
  } else {
    steerRad += Math.sign(steerDiff) * maxStep;
  }

  const vel = state.velocity;
  if (Math.abs(vel) < 1e-4) {
    return {
      ...state,
      steerRad,
      targetSteerRad: clampedTarget,
      velocity: 0,
    };
  }

  // RK2 midpoint integration for zero drift on curves
  const omega = (vel / v.wheelbase) * Math.tan(steerRad);
  const midTheta = state.theta + 0.5 * omega * dt;
  const nx = state.x + vel * Math.cos(midTheta) * dt;
  const ny = state.y + vel * Math.sin(midTheta) * dt;
  const nTheta = state.theta + omega * dt;

  return {
    ...state,
    x: nx,
    y: ny,
    theta: nTheta,
    steerRad,
    targetSteerRad: clampedTarget,
  };
}

/**
 * Instantaneous Center of Rotation (ICR) in world coordinates, or null if driving straight.
 */
export function getICR(state: CarState, v: VehicleSpec): { point: Vec2; radius: number } | null {
  if (Math.abs(state.steerRad) < 0.015) return null;
  const signedR = v.wheelbase / Math.tan(state.steerRad);
  // ICR lies along the rear axle line (local y = signedR)
  const point = localToWorld(state, 0, signedR);
  return { point, radius: signedR };
}

// --- Exact Convex Polygon Distance & SAT Collision ---

function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

function projectPoly(poly: Vec2[], axis: Vec2): [number, number] {
  let min = dot(poly[0], axis);
  let max = min;
  for (let i = 1; i < poly.length; i++) {
    const p = dot(poly[i], axis);
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

function polygonsOverlapSAT(a: Vec2[], b: Vec2[]): boolean {
  const polys = [a, b];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const edge = { x: p2.x - p1.x, y: p2.y - p1.y };
      const axis = { x: -edge.y, y: edge.x };
      const [minA, maxA] = projectPoly(a, axis);
      const [minB, maxB] = projectPoly(b, axis);
      if (maxA <= minB || maxB <= minA) {
        return false;
      }
    }
  }
  return true;
}

function pointToSegmentDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function polygonDistance(a: Vec2[], b: Vec2[]): number {
  if (polygonsOverlapSAT(a, b)) return -0.01;
  let minDist = Infinity;
  for (const p of a) {
    for (let i = 0; i < b.length; i++) {
      const d = pointToSegmentDist(p, b[i], b[(i + 1) % b.length]);
      if (d < minDist) minDist = d;
    }
  }
  for (const p of b) {
    for (let i = 0; i < a.length; i++) {
      const d = pointToSegmentDist(p, a[i], a[(i + 1) % a.length]);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

export function getParkedObstaclePolys(spotLength: number): { frontPoly: Vec2[]; rearPoly: Vec2[] } {
  const fy0 = FRONT_PARKED_CAR.curbGap;
  const fy1 = fy0 + FRONT_PARKED_CAR.width;
  const frontPoly: Vec2[] = [
    { x: spotLength, y: fy0 },
    { x: spotLength + FRONT_PARKED_CAR.length, y: fy0 },
    { x: spotLength + FRONT_PARKED_CAR.length, y: fy1 },
    { x: spotLength, y: fy1 },
  ];

  const ry0 = REAR_PARKED_CAR.curbGap;
  const ry1 = ry0 + REAR_PARKED_CAR.width;
  const rearPoly: Vec2[] = [
    { x: -REAR_PARKED_CAR.length, y: ry0 },
    { x: 0, y: ry0 },
    { x: 0, y: ry1 },
    { x: -REAR_PARKED_CAR.length, y: ry1 },
  ];

  return { frontPoly, rearPoly };
}

export function evaluateClearances(
  state: CarState,
  spotLength: number,
  v: VehicleSpec = DEFAULT_VEHICLE
): ClearanceReport {
  const corners = getCarCorners(state, v);
  const egoPoly: Vec2[] = [corners.fl, corners.fr, corners.rr, corners.rl];
  const { frontPoly, rearPoly } = getParkedObstaclePolys(spotLength);

  const frontCarDist = polygonDistance(egoPoly, frontPoly);
  const rearCarDist = polygonDistance(egoPoly, rearPoly);

  const wheels = getCarWheelPositions(state, v);
  // Tire outer edge is roughly half a tire width (~0.10 m) closer to the curb than wheel center
  const tireHalfWidth = 0.10;
  const curbTireDist = Math.min(wheels.rr.y, wheels.fr.y) - tireHalfWidth;
  const curbBodyDist = Math.min(corners.fr.y, corners.rr.y, corners.fl.y, corners.rl.y);

  const frontCollision = frontCarDist <= 0.005;
  const rearCollision = rearCarDist <= 0.005;
  const curbCollision = curbTireDist <= -0.01;
  const anyCollision = frontCollision || rearCollision || curbCollision;

  const angleErrorDeg = Math.abs(radToDeg(state.theta));

  const minX = Math.min(corners.fl.x, corners.fr.x, corners.rr.x, corners.rl.x);
  const maxX = Math.max(corners.fl.x, corners.fr.x, corners.rr.x, corners.rl.x);
  const maxY = Math.max(corners.fl.y, corners.fr.y, corners.rr.y, corners.rl.y);

  const insideBay =
    !anyCollision &&
    minX >= -0.05 &&
    maxX <= spotLength + 0.05 &&
    curbBodyDist >= 0.02 &&
    curbBodyDist <= 0.45 &&
    maxY <= 2.25 &&
    angleErrorDeg <= 6.5;

  let parkedQuality: ClearanceReport['parkedQuality'] = 'in-progress';
  let statusLabel = 'Em manobra';

  if (anyCollision) {
    parkedQuality = 'collision';
    if (frontCollision) statusLabel = 'Colisão no carro da frente';
    else if (rearCollision) statusLabel = 'Colisão no carro de trás';
    else statusLabel = 'Roda subiu no meio-fio';
  } else if (insideBay && angleErrorDeg <= 3.0 && curbBodyDist <= 0.32 && curbBodyDist >= 0.06) {
    parkedQuality = 'excellent';
    statusLabel = 'Baliza precisa';
  } else if (insideBay) {
    parkedQuality = 'good';
    statusLabel = 'Estacionado na vaga';
  } else if (Math.abs(state.velocity) < 0.01 && state.x > spotLength - 0.1) {
    parkedQuality = 'idle';
    statusLabel = 'Posição inicial';
  }

  return {
    frontCarDist: Math.max(0, frontCarDist),
    rearCarDist: Math.max(0, rearCarDist),
    curbTireDist,
    curbBodyDist,
    frontCollision,
    rearCollision,
    curbCollision,
    anyCollision,
    angleErrorDeg,
    insideBay,
    parkedQuality,
    statusLabel,
  };
}
