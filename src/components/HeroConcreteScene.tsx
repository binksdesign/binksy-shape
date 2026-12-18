import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface HeroConcreteSceneProps {
  dark: boolean;
}

/**
 * Constructs a sleek, 180-degree rotationally symmetrical geometric logo "S"
 * with crisp Swiss monogram proportions: compact horizontal stance, bold uniform
 * stroke weight, exact tangent circular loops, and clean beveled diagonal terminals.
 */
function buildSymmetricalLogoSShape(): THREE.Shape {
  // Mathematical 180-deg symmetrical S:
  // Outer radius R = 0.64, inner radius r = 0.24 => uniform ribbon thickness t = R - r = 0.40
  // Loop vertical offset yc = (R + r) / 2 = 0.44 => top outer = +1.08, center waist = [-0.20, +0.20], bottom outer = -1.08
  const shape = new THREE.Shape();
  const R = 0.64;
  const r = 0.24;
  const yc = (R + r) / 2; // 0.44 exact
  const extX = 0.56;
  const cut = 0.16;

  // 1. Top-right terminal (crisp diagonal logo cut)
  shape.moveTo(extX, yc + R);
  // 2. Top horizontal crest into upper-left semicircle
  shape.lineTo(-0.04, yc + R);
  // 3. Upper-left outer 180-deg semicircle (pi/2 -> 3pi/2 CCW)
  shape.absarc(-0.04, yc, R, Math.PI / 2, (Math.PI * 3) / 2, false);
  // 4. Short central diagonal-horizontal spine into lower-right inner semicircle
  shape.lineTo(0.04, -yc + r);
  // 5. Lower-right inner 180-deg semicircle (pi/2 -> -pi/2 CW)
  shape.absarc(0.04, -yc, r, Math.PI / 2, -Math.PI / 2, true);
  // 6. Bottom-left inner bar to beveled terminal
  shape.lineTo(-extX + cut, -yc - r);
  shape.lineTo(-extX, -yc - R);
  // 7. Bottom outer horizontal into lower-right outer semicircle
  shape.lineTo(0.04, -yc - R);
  // 8. Lower-right outer 180-deg semicircle (-pi/2 -> +pi/2 CCW)
  shape.absarc(0.04, -yc, R, -Math.PI / 2, Math.PI / 2, false);
  // 9. Central waist back to upper-left inner semicircle
  shape.lineTo(-0.04, yc - r);
  // 10. Upper-left inner 180-deg semicircle (-pi/2 -> +pi/2 CW)
  shape.absarc(-0.04, yc, r, -Math.PI / 2, Math.PI / 2, true);
  // 11. Top-right inner bar back to beveled terminal
  shape.lineTo(extX - cut, yc + r);
  shape.closePath();

  return shape;
}

/** Generate a restrained softbox studio environment so specular highlights stay crisp without washing out Orange Binks */
function buildStudioEnvironment(renderer: THREE.WebGLRenderer, dark: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(dark ? 0x16161a : 0xd9d9d5);

  const panelGeo = new THREE.PlaneGeometry(8, 8);
  const keyMat = new THREE.MeshBasicMaterial({ color: 0xfff5ee, side: THREE.DoubleSide });
  const keyPanel = new THREE.Mesh(panelGeo, keyMat);
  keyPanel.position.set(-6, 6, 6);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const rimMat = new THREE.MeshBasicMaterial({ color: 0xffb38a, side: THREE.DoubleSide });
  const rimPanel = new THREE.Mesh(panelGeo, rimMat);
  rimPanel.position.set(6, 3, -5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const floorMat = new THREE.MeshBasicMaterial({
    color: dark ? 0x1c1c22 : 0xbdbdb8,
    side: THREE.DoubleSide,
  });
  const floorPanel = new THREE.Mesh(panelGeo, floorMat);
  floorPanel.position.set(0, -6, 0);
  floorPanel.rotation.x = -Math.PI / 2;
  envScene.add(floorPanel);

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  keyMat.dispose();
  rimMat.dispose();
  floorMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

export function HeroConcreteScene({ dark }: HeroConcreteSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = dark ? 1.0 : 0.94;
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 280;
    const height = container.clientHeight || 280;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const envTexture = buildStudioEnvironment(renderer, dark);
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(0, 0.1, 5.8);

    // Balanced sculptural studio lights keeping Orange Binks #EA581D rich and saturated
    const ambient = new THREE.AmbientLight(0xffffff, dark ? 0.42 : 0.52);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff6f0, 1.35);
    keyLight.position.set(-3.2, 4.8, 4.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd8e2f8, dark ? 0.55 : 0.45);
    fillLight.position.set(4.2, -1.2, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xff7838, 1.1);
    rimLight.position.set(2.5, 3.0, -4.5);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Extruded symmetrical logo S
    const sShape = buildSymmetricalLogoSShape();
    const extrudeGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSegments: 10,
      steps: 1,
      bevelSize: 0.055,
      bevelThickness: 0.075,
      curveSegments: 56,
    });
    extrudeGeo.center();

    // Rich Binks Orange satin ceramic face + machined obsidian-graphite depth edge
    const faceMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EA581D'),
      emissive: new THREE.Color('#EA581D'),
      emissiveIntensity: 0.16,
      roughness: 0.42,
      metalness: 0.05,
      clearcoat: 0.18,
      clearcoatRoughness: 0.28,
      reflectivity: 0.5,
    });

    const sideMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(dark ? '#23232A' : '#1B1B1F'),
      roughness: 0.3,
      metalness: 0.62,
      clearcoat: 0.42,
      clearcoatRoughness: 0.2,
    });

    const logoMesh = new THREE.Mesh(extrudeGeo, [faceMaterial, sideMaterial]);
    group.add(logoMesh);

    // Precision geometric construction ring orbiting gently around the S
    const orbitGeo = new THREE.TorusGeometry(1.42, 0.008, 10, 96);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: dark ? 0xf3f3f0 : 0x161618,
      transparent: true,
      opacity: dark ? 0.2 : 0.16,
    });
    const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
    orbitRing.rotation.x = Math.PI * 0.43;
    orbitRing.rotation.y = 0.22;
    group.add(orbitRing);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 280;
      const h = container.clientHeight || 280;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      if (prefersReduced) {
        group.position.y = 0;
        logoMesh.rotation.y = -0.32;
        logoMesh.rotation.x = 0.08;
        renderer.render(scene, camera);
        return;
      }

      // Gentle levitation + slow continuous sculptural rotation starting at crisp front 3/4 view
      group.position.y = Math.sin(elapsed * 1.4) * 0.1;
      logoMesh.rotation.y = -0.28 + elapsed * 0.42 + pointerRef.current.x * 0.2;
      logoMesh.rotation.x = 0.08 + Math.sin(elapsed * 0.8) * 0.05 + pointerRef.current.y * 0.09;
      logoMesh.rotation.z = Math.cos(elapsed * 0.65) * 0.03;

      orbitRing.rotation.z = -elapsed * 0.22;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };

    renderFrame(startTime);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      extrudeGeo.dispose();
      faceMaterial.dispose();
      sideMaterial.dispose();
      orbitGeo.dispose();
      orbitMat.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, [dark]);

  return (
    <div className="relative mx-auto w-full max-w-[700px] h-[335px] sm:h-[385px] md:h-[420px] flex flex-col items-center justify-end select-none">
      {/* Subtle architectural construction arcs framing the sculpture */}
      <svg
        viewBox="0 0 800 460"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <ellipse
          cx="400"
          cy="225"
          rx="340"
          ry="118"
          stroke="currentColor"
          strokeOpacity={dark ? 0.11 : 0.1}
          strokeWidth="1"
          transform="rotate(-8 400 225)"
        />
        <ellipse
          cx="400"
          cy="225"
          rx="320"
          ry="88"
          stroke="currentColor"
          strokeOpacity={dark ? 0.09 : 0.08}
          strokeWidth="1"
          transform="rotate(9 400 225)"
        />
        <circle
          cx="400"
          cy="128"
          r="94"
          stroke="currentColor"
          strokeOpacity={dark ? 0.13 : 0.11}
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="400"
          y1="14"
          x2="400"
          y2="290"
          stroke="currentColor"
          strokeOpacity={dark ? 0.09 : 0.08}
          strokeWidth="1"
        />
        <line
          x1="120"
          y1="128"
          x2="680"
          y2="128"
          stroke="currentColor"
          strokeOpacity={dark ? 0.09 : 0.08}
          strokeWidth="1"
        />
        {/* Crisp 4-point registration stars */}
        <path d="M400 26L402.5 32.5L409 35L402.5 37.5L400 44L397.5 37.5L391 35L397.5 32.5Z" fill="#EA581D" />
        <path d="M168 122L170 126.5L174.5 128.5L170 130.5L168 135L166 130.5L161.5 128.5L166 126.5Z" fill="currentColor" fillOpacity="0.4" />
        <path d="M632 122L634 126.5L638.5 128.5L634 130.5L632 135L630 130.5L625.5 128.5L630 126.5Z" fill="currentColor" fillOpacity="0.4" />
      </svg>

      {/* Magnific concrete statue hand outstretched front-facing */}
      <div className="relative z-10 w-[235px] sm:w-[275px] md:w-[300px] translate-y-3 pointer-events-none">
        <picture>
          <source srcSet="/assets/concrete-hand.webp" type="image/webp" />
          <img
            src="/assets/concrete-hand.png"
            alt="Sculpture de main en béton tendue vers l'avant soutenant un symbole géométrique S"
            width={891}
            height={893}
            fetchPriority="high"
            className="w-full h-auto object-contain drop-shadow-[0_24px_34px_rgba(20,20,24,0.22)]"
            style={{
              filter: dark ? 'brightness(0.86) contrast(1.06)' : 'contrast(1.02)',
            }}
          />
        </picture>

        {/* Soft floating shadow cast by the 3D S onto the open concrete palm */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 bottom-[25%] -translate-x-1/2 w-[96px] h-[20px] rounded-full blur-md"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(234,88,29,0.34) 0%, rgba(16,16,20,0.32) 50%, transparent 78%)',
          }}
        />
      </div>

      {/* Three.js 3D Symmetrical Logo S hovering cleanly above the open concrete palm */}
      <div
        ref={mountRef}
        aria-label="Logo S symétrique 3D en rotation"
        className="absolute top-[-10px] sm:top-[-6px] left-1/2 -translate-x-1/2 z-20 w-[190px] h-[190px] sm:w-[220px] sm:h-[220px] md:w-[235px] md:h-[235px]"
      >
        {webglFailed && (
          <div className="w-full h-full flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-28 h-28 drop-shadow-xl">
              <path
                d="M44 16H25C19.477 16 15 20.477 15 26C15 31.523 19.477 36 25 36H39C40.657 36 42 37.343 42 39C42 40.657 40.657 42 39 42H20L15 48H39C44.523 48 49 43.523 49 38C49 32.477 44.523 28 39 28H25C23.343 28 22 26.657 22 25C22 23.343 23.343 22 25 22H44L49 16H44Z"
                fill="#EA581D"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
