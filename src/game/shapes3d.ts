import * as THREE from 'three';
import type { ShapeKind } from './types';

export const SHAPE_COLORS: Record<ShapeKind, number> = {
  star: 0xfacc15,
  heart: 0xf43f5e,
  hexagon: 0x06b6d4,
  diamond: 0x38bdf8,
  crescent: 0xa855f7,
  crown: 0xf59e0b,
  clover: 0x22c55e,
  bolt: 0xf97316,
  shield: 0x6366f1,
};

export function createShape2DPath(kind: ShapeKind, scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  const r = 0.42 * scale;

  switch (kind) {
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 1.05 : r * 0.46;
        const a = (i * Math.PI) / 5 + Math.PI / 2;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      }
      s.closePath();
      break;
    }
    case 'heart': {
      const k = r * 0.85;
      s.moveTo(0, -k * 0.85);
      s.bezierCurveTo(k * 1.2, -k * 0.1, k * 1.15, k * 0.9, 0, k * 0.45);
      s.bezierCurveTo(-k * 1.15, k * 0.9, -k * 1.2, -k * 0.1, 0, -k * 0.85);
      break;
    }
    case 'hexagon': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      }
      s.closePath();
      break;
    }
    case 'diamond': {
      s.moveTo(0, r * 1.08);
      s.lineTo(r * 0.82, 0);
      s.lineTo(0, -r * 1.08);
      s.lineTo(-r * 0.82, 0);
      s.closePath();
      break;
    }
    case 'crescent': {
      s.absarc(0, 0, r, -Math.PI * 0.45, Math.PI * 0.45, false);
      s.absarc(r * 0.4, 0, r * 0.78, Math.PI * 0.42, -Math.PI * 0.42, true);
      s.closePath();
      break;
    }
    case 'crown': {
      const k = r * 0.9;
      s.moveTo(-k, -k * 0.6);
      s.lineTo(-k, k * 0.55);
      s.lineTo(-k * 0.4, k * 0.05);
      s.lineTo(0, k * 0.78);
      s.lineTo(k * 0.4, k * 0.05);
      s.lineTo(k, k * 0.55);
      s.lineTo(k, -k * 0.6);
      s.closePath();
      break;
    }
    case 'clover': {
      const lr = r * 0.44;
      s.moveTo(0, 0);
      s.absarc(0, lr * 0.95, lr, -Math.PI * 0.25, Math.PI * 1.25, false);
      s.absarc(-lr * 0.95, 0, lr, Math.PI * 0.25, Math.PI * 1.75, false);
      s.absarc(0, -lr * 0.95, lr, Math.PI * 0.75, Math.PI * 2.25, false);
      s.absarc(lr * 0.95, 0, lr, Math.PI * 1.25, Math.PI * 2.75, false);
      s.closePath();
      break;
    }
    case 'bolt': {
      const k = r * 0.95;
      s.moveTo(k * 0.15, k);
      s.lineTo(-k * 0.55, k * 0.02);
      s.lineTo(-k * 0.05, k * 0.02);
      s.lineTo(-k * 0.25, -k);
      s.lineTo(k * 0.58, -k * 0.04);
      s.lineTo(k * 0.08, -k * 0.04);
      s.closePath();
      break;
    }
    case 'shield': {
      const k = r * 0.92;
      s.moveTo(-k * 0.8, k * 0.85);
      s.lineTo(k * 0.8, k * 0.85);
      s.lineTo(k * 0.8, 0);
      s.quadraticCurveTo(k * 0.75, -k * 0.75, 0, -k);
      s.quadraticCurveTo(-k * 0.75, -k * 0.75, -k * 0.8, 0);
      s.closePath();
      break;
    }
  }
  return s;
}

export function createExtrudedShapeGeometry(
  kind: ShapeKind,
  depth = 0.22,
  scale = 1
): THREE.ExtrudeGeometry {
  const shape = createShape2DPath(kind, scale);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  return geo;
}
