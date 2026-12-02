import * as THREE from 'three';

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  hazardStripeMap: THREE.CanvasTexture;
  windowGlowMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Wet winter asphalt texture with subtle aggregate speckle
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 256;
  asphaltCanvas.height = 256;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#2d3746';
  actx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 34 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
    actx.fillRect(x, y, 1.5, 1.5);
  }
  // Subtle frost glaze patches
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 24;
    const grad = actx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(186, 210, 235, 0.14)');
    grad.addColorStop(1, 'rgba(186, 210, 235, 0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }
  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(14, 14);
  asphaltMap.anisotropy = maxAnisotropy;

  // 2. Crisp powder snow texture with soft ice-crystal shimmer
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256;
  snowCanvas.height = 256;
  const sctx = snowCanvas.getContext('2d')!;
  sctx.fillStyle = '#edf4fc';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const bright = Math.random() > 0.45;
    sctx.fillStyle = bright ? 'rgba(255,255,255,0.65)' : 'rgba(202,220,240,0.45)';
    sctx.fillRect(x, y, 2, 2);
  }
  const snowMap = new THREE.CanvasTexture(snowCanvas);
  snowMap.colorSpace = THREE.SRGBColorSpace;
  snowMap.wrapS = THREE.RepeatWrapping;
  snowMap.wrapT = THREE.RepeatWrapping;
  snowMap.repeat.set(24, 24);
  snowMap.anisotropy = maxAnisotropy;

  // 3. Plow blade hazard chevron stripes
  const hazardCanvas = document.createElement('canvas');
  hazardCanvas.width = 256;
  hazardCanvas.height = 64;
  const hctx = hazardCanvas.getContext('2d')!;
  hctx.fillStyle = '#f59e0b';
  hctx.fillRect(0, 0, 256, 64);
  hctx.fillStyle = '#1f2937';
  for (let x = -64; x < 320; x += 32) {
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.lineTo(x + 16, 0);
    hctx.lineTo(x + 48, 64);
    hctx.lineTo(x + 32, 64);
    hctx.closePath();
    hctx.fill();
  }
  const hazardStripeMap = new THREE.CanvasTexture(hazardCanvas);
  hazardStripeMap.colorSpace = THREE.SRGBColorSpace;
  hazardStripeMap.wrapS = THREE.RepeatWrapping;
  hazardStripeMap.wrapT = THREE.ClampToEdgeWrapping;
  hazardStripeMap.anisotropy = maxAnisotropy;

  // 4. Cozy cottage paned window glow
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 128;
  winCanvas.height = 128;
  const wctx = winCanvas.getContext('2d')!;
  const wgrad = wctx.createRadialGradient(64, 64, 8, 64, 64, 72);
  wgrad.addColorStop(0, '#ffe8a3');
  wgrad.addColorStop(0.65, '#ffba52');
  wgrad.addColorStop(1, '#d97724');
  wctx.fillStyle = wgrad;
  wctx.fillRect(0, 0, 128, 128);
  // Wooden muntins
  wctx.fillStyle = '#3b2b23';
  wctx.fillRect(0, 0, 128, 10);
  wctx.fillRect(0, 118, 128, 10);
  wctx.fillRect(0, 0, 10, 128);
  wctx.fillRect(118, 0, 10, 128);
  wctx.fillRect(60, 0, 8, 128);
  wctx.fillRect(0, 60, 128, 8);
  const windowGlowMap = new THREE.CanvasTexture(winCanvas);
  windowGlowMap.colorSpace = THREE.SRGBColorSpace;
  windowGlowMap.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow sprite
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const shgrad = shctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  shgrad.addColorStop(0, 'rgba(15, 25, 42, 0.55)');
  shgrad.addColorStop(0.55, 'rgba(15, 25, 42, 0.25)');
  shgrad.addColorStop(1, 'rgba(15, 25, 42, 0)');
  shctx.fillStyle = shgrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    snowMap,
    hazardStripeMap,
    windowGlowMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      snowMap.dispose();
      hazardStripeMap.dispose();
      windowGlowMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
