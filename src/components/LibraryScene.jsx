import { useEffect, useRef, useState } from "react";
import anime from "animejs";
import * as THREE from "three";

const chapterViews = [
  { position: [0, 2.4, 11], target: [0, 2.8, -5] },
  { position: [-1.2, 2.6, 10.5], target: [0.45, 3.05, -5.5] },
  { position: [1.1, 2.15, 10.7], target: [-0.45, 2.25, -4.5] },
  { position: [0, 3.05, 12], target: [0, 3.2, -6] },
];

function createStarlight(scene) {
  const count = 150;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const palette = [
    new THREE.Color("#e7bd7d"),
    new THREE.Color("#b95a76"),
    new THREE.Color("#e5d6bd"),
  ];

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    positions[offset] = (Math.random() - 0.5) * 22;
    positions[offset + 1] = Math.random() * 12 - 1;
    positions[offset + 2] = (Math.random() - 0.5) * 15 - 3;
    const color = palette[index % palette.length];
    colors[offset] = color.r;
    colors[offset + 1] = color.g;
    colors[offset + 2] = color.b;
    speeds[index] = 0.0007 + Math.random() * 0.0012;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.16,
    map: createGlowTexture(),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    vertexColors: true,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return { geometry, material, points, speeds };
}

function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255, 242, 219, 0.95)");
  gradient.addColorStop(0.12, "rgba(238, 183, 133, 0.44)");
  gradient.addColorStop(0.42, "rgba(207, 120, 139, 0.12)");
  gradient.addColorStop(1, "rgba(207, 120, 139, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createMoonTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(92, 82, 12, 132, 132, 150);
  gradient.addColorStop(0, "#f5d6b1");
  gradient.addColorStop(0.18, "#c65c73");
  gradient.addColorStop(0.58, "#762c48");
  gradient.addColorStop(1, "#28121f");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCelestialBackdrop(scene) {
  const portal = new THREE.Group();
  portal.position.set(0, 3, -7);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 48, 48),
    new THREE.MeshBasicMaterial({
      map: createMoonTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  portal.add(moon);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.018, 8, 120),
    new THREE.MeshBasicMaterial({
      color: "#c9a76b",
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  outerRing.rotation.set(1.08, 0.1, -0.12);
  portal.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.012, 8, 120),
    new THREE.MeshBasicMaterial({
      color: "#e8849e",
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  innerRing.rotation.set(0.98, -0.18, 0.14);
  portal.add(innerRing);

  scene.add(portal);
  return { portal, moon };
}

export default function LibraryScene({ chapter }) {
  const mountRef = useRef(null);
  const cameraRef = useRef(null);
  const lookTargetRef = useRef(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer;
    let animationFrame;
    let particleField;
    let celestialBackdrop;
    let pointerX = 0;
    let pointerY = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: window.innerWidth > 700,
        powerPreference: "low-power",
      });
    } catch (error) {
      setUnavailable(true);
      console.error("Could not initialize the birthday starlight scene.", error);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      mount.clientWidth / mount.clientHeight,
      0.1,
      80,
    );
    camera.position.set(...chapterViews[0].position);
    const lookTarget = new THREE.Vector3(...chapterViews[0].target);
    cameraRef.current = camera;
    lookTargetRef.current = lookTarget;
    particleField = createStarlight(scene);
    celestialBackdrop = createCelestialBackdrop(scene);

    function resize() {
      if (!mount.clientWidth || !mount.clientHeight) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    }

    function onPointerMove(event) {
      pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
    }

    const positions = particleField.geometry.getAttribute("position");
    function render() {
      if (disposed) return;
      if (!reducedMotion.matches) {
        for (let index = 0; index < particleField.speeds.length; index += 1) {
          const offset = index * 3 + 1;
          positions.array[offset] += particleField.speeds[index];
          if (positions.array[offset] > 11) positions.array[offset] = -1;
        }
        positions.needsUpdate = true;
        particleField.points.rotation.y += 0.00008;
        celestialBackdrop.portal.rotation.y += 0.00012;
        celestialBackdrop.portal.rotation.z += 0.00008;
        celestialBackdrop.moon.rotation.y += 0.00018;
      }

      camera.lookAt(
        lookTarget.x + pointerX * 0.18,
        lookTarget.y - pointerY * 0.1,
        lookTarget.z,
      );
      renderer.render(scene, camera);
      animationFrame = window.requestAnimationFrame(render);
    }

    window.addEventListener("resize", resize);
    if (!reducedMotion.matches) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }
    render();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      anime.remove(camera.position);
      anime.remove(lookTarget);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => {
            if (material.map) material.map.dispose();
            material.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      cameraRef.current = null;
      lookTargetRef.current = null;
    };
  }, []);

  useEffect(() => {
    const camera = cameraRef.current;
    const lookTarget = lookTargetRef.current;
    if (!camera || !lookTarget) return undefined;

    const view = chapterViews[chapter];
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 1350;
    anime.remove(camera.position);
    anime.remove(lookTarget);
    anime({
      targets: camera.position,
      x: view.position[0],
      y: view.position[1],
      z: view.position[2],
      duration,
      easing: "easeInOutSine",
    });
    anime({
      targets: lookTarget,
      x: view.target[0],
      y: view.target[1],
      z: view.target[2],
      duration,
      easing: "easeInOutSine",
    });
    return undefined;
  }, [chapter]);

  return (
    <div className="scene-wrap" aria-hidden="true">
      <div className="scene-canvas" ref={mountRef} />
      {unavailable && (
        <p className="scene-fallback" role="status">
          The starlight effect is unavailable in this browser; the birthday story still works.
        </p>
      )}
    </div>
  );
}
