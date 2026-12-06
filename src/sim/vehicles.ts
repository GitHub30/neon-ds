import type { VehicleId } from '../i18n/types';

export type PowertrainType = 'hybrid' | 'petrol' | 'diesel';
export type RoofStyle = 'wedge' | 'trainer' | 'boxy' | 'suv' | 'truck';

export interface VehicleSpec {
  id: VehicleId;
  length: number; // meters
  width: number; // meters
  wheelbase: number; // meters (distance between front and rear axle)
  frontOverhang: number; // meters (front axle to front bumper)
  rearOverhang: number; // meters (rear axle to rear bumper)
  maxSteerDeg: number; // degrees
  maxSteerRad: number;
  turnRadiusM: number; // approximate minimum turning radius (m)
  maxSpeedFwd: number; // m/s
  maxSpeedRev: number; // m/s
  accelRate: number; // m/s^2
  brakeDecel: number; // m/s^2
  creepSpeed: number; // m/s (AT/HV creep speed)
  powertrain: PowertrainType;
  innerDiffLevel: 'small' | 'medium' | 'large';
  bodyColor: string;
  bodyColorDark: string;
  accentColor: string;
  roofStyle: RoofStyle;
  paddockSpot: { x: number; y: number; heading: number };
}

const deg2rad = (d: number) => (d * Math.PI) / 180;

export const VEHICLES: Record<VehicleId, VehicleSpec> = {
  prius: {
    id: 'prius',
    length: 4.6,
    width: 1.78,
    wheelbase: 2.75,
    frontOverhang: 0.95,
    rearOverhang: 0.9,
    maxSteerDeg: 35,
    maxSteerRad: deg2rad(35),
    turnRadiusM: 5.1,
    maxSpeedFwd: 16.5, // ~60 km/h campus cap
    maxSpeedRev: 5.0,
    accelRate: 3.4,
    brakeDecel: 8.5,
    creepSpeed: 1.35, // ~4.9 km/h smooth EV creep
    powertrain: 'hybrid',
    innerDiffLevel: 'medium',
    bodyColor: '#f1f5f9',
    bodyColorDark: '#e2e8f0',
    accentColor: '#0ea5e9',
    roofStyle: 'wedge',
    paddockSpot: { x: 136.5, y: 80, heading: -Math.PI / 2 }
  },
  sedan: {
    id: 'sedan',
    length: 4.55,
    width: 1.72,
    wheelbase: 2.7,
    frontOverhang: 0.9,
    rearOverhang: 0.95,
    maxSteerDeg: 36,
    maxSteerRad: deg2rad(36),
    turnRadiusM: 4.9,
    maxSpeedFwd: 15.5,
    maxSpeedRev: 4.8,
    accelRate: 3.1,
    brakeDecel: 8.2,
    creepSpeed: 1.3,
    powertrain: 'petrol',
    innerDiffLevel: 'medium',
    bodyColor: '#fef3c7',
    bodyColorDark: '#fde68a',
    accentColor: '#059669',
    roofStyle: 'trainer',
    paddockSpot: { x: 141.5, y: 80, heading: -Math.PI / 2 }
  },
  kei: {
    id: 'kei',
    length: 3.39,
    width: 1.47,
    wheelbase: 2.4,
    frontOverhang: 0.52,
    rearOverhang: 0.47,
    maxSteerDeg: 39,
    maxSteerRad: deg2rad(39),
    turnRadiusM: 4.3,
    maxSpeedFwd: 14.5,
    maxSpeedRev: 4.5,
    accelRate: 2.9,
    brakeDecel: 8.6,
    creepSpeed: 1.2,
    powertrain: 'petrol',
    innerDiffLevel: 'small',
    bodyColor: '#d1fae5',
    bodyColorDark: '#a7f3d0',
    accentColor: '#047857',
    roofStyle: 'boxy',
    paddockSpot: { x: 146.5, y: 80, heading: -Math.PI / 2 }
  },
  suv: {
    id: 'suv',
    length: 4.75,
    width: 1.88,
    wheelbase: 2.85,
    frontOverhang: 0.95,
    rearOverhang: 0.95,
    maxSteerDeg: 34,
    maxSteerRad: deg2rad(34),
    turnRadiusM: 5.5,
    maxSpeedFwd: 16.0,
    maxSpeedRev: 4.8,
    accelRate: 3.2,
    brakeDecel: 7.8,
    creepSpeed: 1.35,
    powertrain: 'petrol',
    innerDiffLevel: 'medium',
    bodyColor: '#475569',
    bodyColorDark: '#64748b',
    accentColor: '#f59e0b',
    roofStyle: 'suv',
    paddockSpot: { x: 151.5, y: 80, heading: -Math.PI / 2 }
  },
  truck: {
    id: 'truck',
    length: 7.4,
    width: 2.35,
    wheelbase: 4.2,
    frontOverhang: 1.3,
    rearOverhang: 1.9,
    maxSteerDeg: 43,
    maxSteerRad: deg2rad(43),
    turnRadiusM: 6.4,
    maxSpeedFwd: 13.0,
    maxSpeedRev: 3.8,
    accelRate: 2.2,
    brakeDecel: 6.8,
    creepSpeed: 1.05,
    powertrain: 'diesel',
    innerDiffLevel: 'large',
    bodyColor: '#cbd5e1',
    bodyColorDark: '#94a3b8',
    accentColor: '#d97706',
    roofStyle: 'truck',
    paddockSpot: { x: 144, y: 92, heading: Math.PI }
  }
};

export const VEHICLE_ORDER: VehicleId[] = ['prius', 'sedan', 'kei', 'suv', 'truck'];
