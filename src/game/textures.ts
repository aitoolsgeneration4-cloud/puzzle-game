import * as THREE from 'three';
import type { AnimalKind, JigsawTheme, KidsToyKind } from './types';

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function makeSRGBTexture(canvas: HTMLCanvasElement, maxAnisotropy = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Soft radial shadow texture for grounded 3D contact shadows
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.2)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Stylized grass / stone island top texture
export function createGrassTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
  grad.addColorStop(0, '#4ADE80');
  grad.addColorStop(0.7, '#22C55E');
  grad.addColorStop(1, '#16A34A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle organic meadow blades & clover dots
  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % 512);
    const y = ((i * 137) % 512);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(187, 247, 208, 0.32)' : 'rgba(21, 128, 61, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Wooden / Stone board frame texture
export function createBoardWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  ctx.fillStyle = '#B47B46';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 512;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(120, 68, 28, 0.16)' : 'rgba(245, 208, 155, 0.14)';
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + ((i % 5) - 2) * 3, 340, y - ((i % 4) - 2) * 3, 512, y);
    ctx.stroke();
  }
  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Crisp Number tile texture
export function createNumberTileTexture(
  num: number,
  isCorrect: boolean,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const bg = ctx.createLinearGradient(0, 0, 256, 256);
  if (isCorrect) {
    bg.addColorStop(0, '#34D399');
    bg.addColorStop(1, '#059669');
  } else {
    bg.addColorStop(0, '#FFFBEB');
    bg.addColorStop(1, '#FDE68A');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Inner carved border
  ctx.strokeStyle = isCorrect ? 'rgba(255,255,255,0.65)' : 'rgba(217, 119, 6, 0.35)';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 228, 228);

  // Number text
  ctx.fillStyle = isCorrect ? '#FFFFFF' : '#78350F';
  ctx.font = 'bold 126px Fredoka, ui-rounded, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 128, 134);

  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Card back texture for memory / hidden tiles
export function createCardBackTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#38BDF8');
  grad.addColorStop(1, '#6366F1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 12;
  ctx.strokeRect(16, 16, 224, 224);

  // Question / Star emblem
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 54 : 24;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Draw cute cartoon animal emblem onto a tile canvas
export function createAnimalTexture(animal: AnimalKind, bgTint: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  ctx.fillStyle = bgTint;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.save();
  ctx.translate(128, 132);

  const circle = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  switch (animal) {
    case 'lion': {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        circle(Math.cos(a) * 58, Math.sin(a) * 58, 22, '#D97706');
      }
      circle(0, 0, 50, '#FBBF24');
      circle(-34, -36, 14, '#F59E0B');
      circle(34, -36, 14, '#F59E0B');
      circle(-18, -8, 7, '#1E293B');
      circle(18, -8, 7, '#1E293B');
      circle(0, 10, 14, '#FEF3C7');
      circle(0, 6, 7, '#92400E');
      break;
    }
    case 'panda': {
      circle(-40, -42, 18, '#1E293B');
      circle(40, -42, 18, '#1E293B');
      circle(0, 0, 54, '#FFFFFF');
      circle(-20, -8, 16, '#1E293B');
      circle(20, -8, 16, '#1E293B');
      circle(-20, -10, 5, '#FFFFFF');
      circle(20, -10, 5, '#FFFFFF');
      circle(0, 10, 8, '#1E293B');
      break;
    }
    case 'fox': {
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.moveTo(-48, -10);
      ctx.lineTo(-42, -62);
      ctx.lineTo(-8, -32);
      ctx.lineTo(8, -32);
      ctx.lineTo(42, -62);
      ctx.lineTo(48, -10);
      ctx.lineTo(0, 48);
      ctx.closePath();
      ctx.fill();
      circle(-18, -4, 7, '#0F172A');
      circle(18, -4, 7, '#0F172A');
      circle(0, 26, 8, '#0F172A');
      break;
    }
    case 'owl': {
      circle(0, 6, 52, '#7C3AED');
      circle(-22, -40, 14, '#6D28D9');
      circle(22, -40, 14, '#6D28D9');
      circle(-20, -8, 20, '#FFFFFF');
      circle(20, -8, 20, '#FFFFFF');
      circle(-20, -8, 9, '#0F172A');
      circle(20, -8, 9, '#0F172A');
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(10, 8);
      ctx.lineTo(0, 24);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'penguin': {
      circle(0, 0, 54, '#0F172A');
      circle(0, 14, 38, '#FFFFFF');
      circle(-18, -14, 12, '#FFFFFF');
      circle(18, -14, 12, '#FFFFFF');
      circle(-18, -14, 5, '#0F172A');
      circle(18, -14, 5, '#0F172A');
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-12, -2);
      ctx.lineTo(12, -2);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'frog': {
      circle(-28, -38, 18, '#22C55E');
      circle(28, -38, 18, '#22C55E');
      circle(-28, -38, 9, '#FFFFFF');
      circle(28, -38, 9, '#FFFFFF');
      circle(-28, -38, 4, '#0F172A');
      circle(28, -38, 4, '#0F172A');
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(0, 8, 56, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 10, 26, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }
    case 'bunny': {
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.ellipse(-22, -48, 13, 36, -0.15, 0, Math.PI * 2);
      ctx.ellipse(22, -48, 13, 36, 0.15, 0, Math.PI * 2);
      ctx.fill();
      circle(0, 10, 48, '#FDF2F8');
      circle(-18, 2, 7, '#0F172A');
      circle(18, 2, 7, '#0F172A');
      circle(0, 16, 7, '#EC4899');
      break;
    }
    case 'elephant': {
      circle(-48, 0, 32, '#94A3B8');
      circle(48, 0, 32, '#94A3B8');
      circle(0, 0, 48, '#CBD5E1');
      circle(-18, -10, 7, '#0F172A');
      circle(18, -10, 7, '#0F172A');
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(0, 48, 20, 44);
      ctx.stroke();
      break;
    }
    case 'whale': {
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.ellipse(0, 10, 56, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      circle(-22, 6, 7, '#0F172A');
      circle(22, 6, 7, '#0F172A');
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(-18, -56, -32, -46);
      ctx.moveTo(0, -30);
      ctx.quadraticCurveTo(18, -56, 32, -46);
      ctx.stroke();
      break;
    }
    case 'monkey': {
      circle(-48, -4, 18, '#B45309');
      circle(48, -4, 18, '#B45309');
      circle(0, 0, 48, '#92400E');
      circle(0, 14, 34, '#FDE68A');
      circle(-16, -8, 7, '#0F172A');
      circle(16, -8, 7, '#0F172A');
      break;
    }
    case 'koala': {
      circle(-44, -20, 22, '#94A3B8');
      circle(44, -20, 22, '#94A3B8');
      circle(0, 6, 46, '#CBD5E1');
      circle(-18, -4, 7, '#0F172A');
      circle(18, -4, 7, '#0F172A');
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(0, 12, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tiger': {
      circle(-38, -36, 16, '#F97316');
      circle(38, -36, 16, '#F97316');
      circle(0, 0, 52, '#FB923C');
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-42, -8); ctx.lineTo(-22, -4);
      ctx.moveTo(42, -8); ctx.lineTo(22, -4);
      ctx.moveTo(0, -48); ctx.lineTo(0, -28);
      ctx.stroke();
      circle(-18, -6, 7, '#0F172A');
      circle(18, -6, 7, '#0F172A');
      circle(0, 12, 10, '#FFF7ED');
      break;
    }
  }

  ctx.restore();
  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Draw Kids Toy / Fruit icon onto tile canvas
export function createKidsToyTexture(toy: KidsToyKind, maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  const bgMap: Record<KidsToyKind, string> = {
    apple: '#FFE4E6',
    rocket: '#E0F2FE',
    duck: '#FEF9C3',
    rainbow: '#EDE9FE',
    cake: '#FCE7F3',
    balloon: '#DCFCE7',
    sun: '#FEF3C7',
    flower: '#FCE7F3',
    gem: '#CCFBF1',
  };
  ctx.fillStyle = bgMap[toy];
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.save();
  ctx.translate(128, 134);

  if (toy === 'apple') {
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-14, 8, 36, 0, Math.PI * 2);
    ctx.arc(14, 8, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.ellipse(14, -38, 18, 9, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy === 'rocket') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-22, 34); ctx.lineTo(0, 62); ctx.lineTo(22, 34); ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(0, -4, 24, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -10, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy === 'duck') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 16, 40, 0, Math.PI * 2);
    ctx.arc(-14, -26, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(-42, -22, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-22, -32, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy === 'rainbow') {
    const cols = ['#EF4444', '#F59E0B', '#22C55E', '#3B82F6', '#8B5CF6'];
    cols.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 26, 62 - i * 10, Math.PI, 0);
      ctx.stroke();
    });
  } else if (toy === 'cake') {
    ctx.fillStyle = '#F472B6';
    ctx.fillRect(-44, -6, 88, 48);
    ctx.fillStyle = '#FFF1F2';
    ctx.fillRect(-48, -16, 96, 18);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, -30, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy === 'balloon') {
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.ellipse(0, -12, 38, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 36); ctx.quadraticCurveTo(10, 52, -6, 68);
    ctx.stroke();
  } else if (toy === 'sun') {
    ctx.fillStyle = '#F59E0B';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 48, Math.sin(a) * 48, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  } else if (toy === 'flower') {
    ctx.fillStyle = '#EC4899';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // gem
    ctx.fillStyle = '#14B8A6';
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(44, -12);
    ctx.lineTo(0, 52);
    ctx.lineTo(-44, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.lineTo(18, -12);
    ctx.lineTo(0, 52);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  return makeSRGBTexture(canvas, maxAnisotropy);
}

// Create high-resolution 1024x1024 procedural scenic artwork for Jigsaw levels
export function createJigsawArtworkCanvas(theme: JigsawTheme): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(1024);

  const sky = ctx.createLinearGradient(0, 0, 0, 1024);
  if (theme === 'rocket' || theme === 'cosmos') {
    sky.addColorStop(0, '#0F172A');
    sky.addColorStop(0.6, '#312E81');
    sky.addColorStop(1, '#7C3AED');
  } else if (theme === 'reef') {
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(0.5, '#0284C7');
    sky.addColorStop(1, '#0369A1');
  } else if (theme === 'balloons') {
    sky.addColorStop(0, '#60A5FA');
    sky.addColorStop(0.6, '#F472B6');
    sky.addColorStop(1, '#FDE68A');
  } else {
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(0.65, '#BAE6FD');
    sky.addColorStop(1, '#FEF3C7');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 1024);

  // Sun / Moon
  ctx.fillStyle = theme === 'rocket' || theme === 'cosmos' ? '#E0E7FF' : '#FDE047';
  ctx.beginPath();
  ctx.arc(820, 190, 96, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy clouds or stars
  if (theme === 'rocket' || theme === 'cosmos') {
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#FDE047' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc((i * 197) % 1024, (i * 313) % 900, 3 + (i % 5), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const drawCloud = (cx: number, cy: number, s: number) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(cx, cy, 48 * s, 0, Math.PI * 2);
      ctx.arc(cx - 42 * s, cy + 12 * s, 34 * s, 0, Math.PI * 2);
      ctx.arc(cx + 42 * s, cy + 12 * s, 36 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(210, 180, 1.3);
    drawCloud(560, 140, 1.0);
  }

  // Theme centerpiece illustration
  switch (theme) {
    case 'lighthouse': {
      // Ocean & headland
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(0, 680, 1024, 344);
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(290, 740, 360, 130, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tower
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(270, 690); ctx.lineTo(310, 260); ctx.lineTo(410, 260); ctx.lineTo(450, 690);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(288, 400, 144, 90);
      ctx.fillRect(278, 560, 164, 80);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(320, 210, 80, 55);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(300, 210); ctx.lineTo(360, 140); ctx.lineTo(420, 210); ctx.fill();
      // Sailboat
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(680, 760); ctx.lineTo(860, 760); ctx.lineTo(820, 820); ctx.lineTo(720, 820); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(770, 560); ctx.lineTo(770, 750); ctx.lineTo(870, 750); ctx.fill();
      break;
    }
    case 'rocket': {
      // Planet
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(240, 280, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.ellipse(240, 280, 180, 44, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      // Rocket
      ctx.save();
      ctx.translate(540, 520);
      ctx.rotate(-0.25);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-60, 160); ctx.lineTo(0, 310); ctx.lineTo(60, 160); ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(-90, 90); ctx.lineTo(-140, 200); ctx.lineTo(-50, 160); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(90, 90); ctx.lineTo(140, 200); ctx.lineTo(50, 160); ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(0, 0, 92, 190, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -30, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'castle': {
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(0, 700, 1024, 324);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(260, 440, 504, 300);
      ctx.fillRect(210, 340, 120, 400);
      ctx.fillRect(694, 340, 120, 400);
      ctx.fillRect(432, 260, 160, 480);
      const roof = (x: number, y: number, w: number, h: number, c: string) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(x - 16, y); ctx.lineTo(x + w / 2, y - h); ctx.lineTo(x + w + 16, y); ctx.fill();
      };
      roof(210, 340, 120, 120, '#F43F5E');
      roof(694, 340, 120, 120, '#F43F5E');
      roof(432, 260, 160, 150, '#8B5CF6');
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(512, 740, 74, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 'reef': {
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(0, 820, 1024, 204);
      // Corals
      ctx.fillStyle = '#FB7185';
      ctx.beginPath(); ctx.arc(210, 790, 95, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath(); ctx.arc(780, 780, 110, Math.PI, 0); ctx.fill();
      // Big friendly fish
      ctx.fillStyle = '#F97316';
      ctx.beginPath(); ctx.ellipse(520, 480, 170, 105, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(670, 480); ctx.lineTo(790, 390); ctx.lineTo(790, 570); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(460, 380, 44, 200);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(410, 455, 18, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'train': {
      ctx.fillStyle = '#64748B';
      ctx.beginPath(); ctx.moveTo(0, 680); ctx.lineTo(280, 260); ctx.lineTo(580, 680); ctx.fill();
      ctx.beginPath(); ctx.moveTo(420, 680); ctx.lineTo(720, 220); ctx.lineTo(1024, 680); ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, 660, 1024, 364);
      // Train engine
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(280, 520, 460, 170);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(540, 410, 180, 120);
      ctx.fillStyle = '#1E293B';
      [340, 480, 640].forEach((wx) => {
        ctx.beginPath(); ctx.arc(wx, 700, 52, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(wx, 700, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1E293B';
      });
      break;
    }
    case 'cottage': {
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, 640, 1024, 384);
      // Giant Mushroom house
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(360, 480, 304, 280);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(512, 480, 260, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      [[380, 360, 36], [530, 300, 44], [660, 390, 32]].forEach(([x, y, r]) => {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#92400E';
      ctx.beginPath(); ctx.arc(512, 760, 64, Math.PI, 0); ctx.fill();
      break;
    }
    case 'balloons': {
      const balloons = [
        [280, 360, 110, '#EF4444', '#FDE047'],
        [560, 280, 130, '#38BDF8', '#FFFFFF'],
        [780, 480, 95, '#10B981', '#FDE047'],
      ] as const;
      balloons.forEach(([x, y, r, c1, c2]) => {
        ctx.fillStyle = c1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.42, r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(x - 24, y + r + 26, 48, 34);
      });
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(0, 820, 1024, 204);
      break;
    }
    case 'waterfall': {
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 640, 1024, 384);
      ctx.fillStyle = '#78716C';
      ctx.fillRect(140, 240, 744, 480);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(380, 240, 264, 640);
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath(); ctx.ellipse(512, 860, 340, 80, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'island': {
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(0, 660, 1024, 364);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.ellipse(512, 710, 360, 110, 0, 0, Math.PI * 2); ctx.fill();
      // Palm tree
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 36;
      ctx.beginPath(); ctx.moveTo(420, 680); ctx.quadraticCurveTo(380, 480, 480, 320); ctx.stroke();
      ctx.fillStyle = '#16A34A';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(480 + Math.cos(a) * 90, 320 + Math.sin(a) * 50, 90, 28, a, 0, Math.PI * 2);
        ctx.fill();
      }
      // Treasure chest
      ctx.fillStyle = '#B45309';
      ctx.fillRect(580, 620, 150, 100);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(580, 650, 150, 20);
      break;
    }
    case 'cosmos': {
      ctx.fillStyle = '#EC4899';
      ctx.beginPath(); ctx.arc(512, 512, 260, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8B5CF6';
      ctx.beginPath(); ctx.arc(512, 512, 180, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath(); ctx.arc(512, 512, 100, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 28;
      ctx.beginPath(); ctx.ellipse(512, 512, 390, 100, 0.35, 0, Math.PI * 2); ctx.stroke();
      break;
    }
  }

  // Crisp outer art frame
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 1006, 1006);

  return canvas;
}

// Slice a high-res Jigsaw canvas into individual tile CanvasTextures
export function createJigsawTileTextures(
  artCanvas: HTMLCanvasElement,
  cols: number,
  rows: number,
  maxAnisotropy = 4
): THREE.CanvasTexture[] {
  const textures: THREE.CanvasTexture[] = [];
  const tileW = artCanvas.width / cols;
  const tileH = artCanvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [tc, tctx] = makeCanvas(256);
      tctx.drawImage(artCanvas, c * tileW, r * tileH, tileW, tileH, 0, 0, 256, 256);
      // Subtle puzzle-piece bevel highlight
      tctx.strokeStyle = 'rgba(255,255,255,0.45)';
      tctx.lineWidth = 8;
      tctx.strokeRect(4, 4, 248, 248);
      textures.push(makeSRGBTexture(tc, maxAnisotropy));
    }
  }
  return textures;
}
