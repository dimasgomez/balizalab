export interface Vec2 {
  x: number;
  y: number;
}

export interface VehicleSpec {
  name: string;
  length: number;        // Total length (m)
  width: number;         // Total body width (m)
  wheelbase: number;     // Distance between rear and front axle (m)
  frontOverhang: number; // Front axle to front bumper (m)
  rearOverhang: number;  // Rear axle to rear bumper (m)
  trackWidth: number;    // Lateral distance between wheel centers (m)
  mirrorOffset: number;  // Distance from rear axle to side mirrors (m)
}

export type StartAlignment = 'rear-axle-bumper' | 'bumper-bumper' | 'mirror-mirror';
export type SteeringTransitionMode = 'static' | 'rolling';
export type TechniqueId = 'classic-45' | 's-curve' | 'shallow-35' | 'mirror-myth' | 'multi-point';

export interface SimConfig {
  spotLength: number;                  // Bay length between rear and front cars (m)
  maxSteerDeg: number;                 // Maximum front-wheel steering angle (deg)
  initialLateralGap: number;           // Lateral gap from front car's street side (m)
  startAlignment: StartAlignment;      // Longitudinal reference at start
  steeringMode: SteeringTransitionMode;// Static wheel turn vs turning while moving
  playbackSpeed: number;               // Speed multiplier for auto maneuver
}

export interface OverlayToggles {
  predictedArcs: boolean;
  icrCenter: boolean;
  referenceGuides: boolean;
  trail: boolean;
  sensors: boolean;
}

export interface CarState {
  x: number;          // Rear axle midpoint X (m)
  y: number;          // Rear axle midpoint Y (m)
  theta: number;      // Heading angle (rad), 0 = facing +X, + = nose left/up
  steerRad: number;   // Actual front-wheel steering angle (rad), + = left, - = right
  targetSteerRad: number;
  velocity: number;   // Signed speed along heading (m/s), + = forward, - = reverse
  gear: 'R' | 'N' | 'D';
}

export interface TrailSample {
  x: number;
  y: number;
  frX: number;
  frY: number;
  rrX: number;
  rrY: number;
  theta: number;
}

export interface ClearanceReport {
  frontCarDist: number;   // Min distance to front parked car (m), <= 0 means collision
  rearCarDist: number;    // Min distance to rear parked car (m), <= 0 means collision
  curbTireDist: number;   // Min distance of curb-side tires to y=0 (m)
  curbBodyDist: number;   // Min distance of car body edge to y=0 (m)
  frontCollision: boolean;
  rearCollision: boolean;
  curbCollision: boolean;
  anyCollision: boolean;
  angleErrorDeg: number;  // |theta| in degrees
  insideBay: boolean;     // All corners longitudinally inside bay and parallel-ish
  parkedQuality: 'idle' | 'in-progress' | 'excellent' | 'good' | 'collision';
  statusLabel: string;
}

export interface AutoPhaseStatus {
  techniqueId: TechniqueId;
  phaseIndex: number;
  totalPhases: number;
  phaseTitle: string;
  phaseDetail: string;
  finished: boolean;
  failedReason?: string;
}

export interface TechniqueDefinition {
  id: TechniqueId;
  name: string;
  shortName: string;
  summary: string;
  recommendedSpotMin: number;
  defaultAlignment: StartAlignment;
  defaultLateralGap: number;
  entryAngleNote: string;
}

export interface MythItem {
  id: string;
  number: string;
  mythTitle: string;
  verdict: string;
  explanation: string;
  physicsTakeaway: string;
  demoLabel: string;
  demoConfig: Partial<SimConfig>;
  demoTechnique: TechniqueId;
  compareTechnique?: TechniqueId;
}
