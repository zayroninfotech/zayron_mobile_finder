"use client";

import React, { useEffect, useRef, useState } from"react";
import * as THREE from"three";

export interface GlobeDirectoryNode {
  id: string;
  name: string;
  shortTag: string;
  city: string;
  country: string;
  role: string;
  lat: number;
  lng: number;
  status:"active" |"alert";
  timeStr: string;
  bpm: number;
  battery: number;
  gps: string;
  avatar: string;
}

const GLOBE_NODES: GlobeDirectoryNode[] = [
  {
    id:"aria",
    name:"Aria Chen",
    shortTag:"Aria",
    city:"Kyoto",
    country:"Japan",
    role:"Principal System Architect",
    lat: 35.0116,
    lng: 135.7681,
    status:"active",
    timeStr:"22:45 JST",
    bpm: 72,
    battery: 94,
    gps:"±0.4m",
    avatar:
     "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"david",
    name:"David O'Connor",
    shortTag:"David",
    city:"Austin",
    country:"USA",
    role:"Lead Firmware Engineer",
    lat: 30.2672,
    lng: -97.7431,
    status:"active",
    timeStr:"07:45 CST",
    bpm: 68,
    battery: 88,
    gps:"±0.6m",
    avatar:
     "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"amara",
    name:"Amara Okonkwo",
    shortTag:"Amara",
    city:"London",
    country:"UK",
    role:"Location Systems Specialist",
    lat: 51.5074,
    lng: -0.1278,
    status:"active",
    timeStr:"13:45 GMT",
    bpm: 75,
    battery: 91,
    gps:"±0.3m",
    avatar:
     "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"dev",
    name:"Dev Patel",
    shortTag:"Dev",
    city:"Mumbai",
    country:"India",
    role:"Network Protocol Lead",
    lat: 19.076,
    lng: 72.8777,
    status:"active",
    timeStr:"19:15 IST",
    bpm: 81,
    battery: 76,
    gps:"±0.8m",
    avatar:
     "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"sofia",
    name:"Sofia Rossi",
    shortTag:"Sofia",
    city:"São Paulo",
    country:"Brazil",
    role:"Spatial UX Director",
    lat: -23.5505,
    lng: -46.6333,
    status:"active",
    timeStr:"10:45 BRT",
    bpm: 64,
    battery: 99,
    gps:"±0.5m",
    avatar:
     "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"marcus",
    name:"Marcus Vance",
    shortTag:"Marcus",
    city:"Reykjavík",
    country:"Iceland",
    role:"Field Cryo Specialist",
    lat: 64.1466,
    lng: -21.9426,
    status:"alert",
    timeStr:"13:45 UTC",
    bpm: 104,
    battery: 29,
    gps:"±1.8m",
    avatar:
     "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"elena",
    name:"Elena Rostova",
    shortTag:"Elena",
    city:"Sydney",
    country:"Australia",
    role:"Autonomous Node Dispatch",
    lat: -33.8688,
    lng: 151.2093,
    status:"active",
    timeStr:"00:45 AEST",
    bpm: 70,
    battery: 84,
    gps:"±0.5m",
    avatar:
     "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80",
  },
  {
    id:"tariq",
    name:"Tariq Mansoor",
    shortTag:"Tariq",
    city:"Dubai",
    country:"UAE",
    role:"Infrastructure Lead",
    lat: 25.2048,
    lng: 55.2708,
    status:"active",
    timeStr:"17:45 GST",
    bpm: 73,
    battery: 92,
    gps:"±0.4m",
    avatar:
     "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80",
  },
];

type GlobeFilter ="all" |"active" |"alert";

function latLngToVector3(
  lat: number,
  lng: number,
  radius: number
): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function createLandmassTexture(): THREE.CanvasTexture {
  const texCanvas = document.createElement("canvas");
  texCanvas.width = 2048;
  texCanvas.height = 1024;
  const ctx = texCanvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, texCanvas.width, texCanvas.height);
    const landClusters = [
      { x: 420, y: 320, rx: 220, ry: 150 },
      { x: 340, y: 440, rx: 120, ry: 90 },
      { x: 620, y: 680, rx: 130, ry: 210 },
      { x: 1060, y: 310, rx: 150, ry: 110 },
      { x: 1080, y: 550, rx: 170, ry: 190 },
      { x: 1450, y: 340, rx: 290, ry: 190 },
      { x: 1360, y: 490, rx: 160, ry: 120 },
      { x: 1680, y: 720, rx: 140, ry: 110 },
      { x: 1710, y: 370, rx: 70, ry: 50 },
      { x: 990, y: 240, rx: 70, ry: 80 },
    ];

    ctx.fillStyle ="#6E8BB8";
    const dotDensity = 14;
    for (let py = 20; py < texCanvas.height - 20; py += dotDensity) {
      for (let px = 20; px < texCanvas.width - 20; px += dotDensity) {
        let inside = false;
        for (const c of landClusters) {
          const dx = (px - c.x) / c.rx;
          const dy = (py - c.y) / c.ry;
          if (dx * dx + dy * dy <= 1) {
            inside = true;
            break;
          }
        }
        if (inside) {
          const noise = Math.sin(px * 0.05) * Math.cos(py * 0.05);
          if (noise > -0.35) {
            ctx.beginPath();
            ctx.arc(px, py, 2.3, 0, Math.PI * 2);
            ctx.globalAlpha = 0.42 + 0.28 * Math.random();
            ctx.fill();
          }
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function createMarkerTexture(
  person: GlobeDirectoryNode,
  loadedImage: HTMLImageElement | null
): THREE.CanvasTexture {
  const markerCanvas = document.createElement("canvas");
  markerCanvas.width = 256;
  markerCanvas.height = 320;
  const ctx = markerCanvas.getContext("2d");

  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    const cx = 128;
    const cy = 110;
    const avatarR = 56;

    ctx.shadowColor ="rgba(15, 23, 42, 0.16)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;

    ctx.fillStyle ="#FFFFFF";
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR + 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor ="transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (loadedImage && loadedImage.complete && loadedImage.naturalWidth > 0) {
      ctx.drawImage(
        loadedImage,
        cx - avatarR,
        cy - avatarR,
        avatarR * 2,
        avatarR * 2
      );
    } else {
      const grad = ctx.createLinearGradient(
        cx - avatarR,
        cy - avatarR,
        cx + avatarR,
        cy + avatarR
      );
      grad.addColorStop(0,"#4E45DC");
      grad.addColorStop(1,"#0284C7");
      ctx.fillStyle = grad;
      ctx.fillRect(cx - avatarR, cy - avatarR, avatarR * 2, avatarR * 2);

      ctx.fillStyle ="#FFFFFF";
      ctx.font ="bold 2.25rem Inter, sans-serif";
      ctx.textAlign ="center";
      ctx.textBaseline ="middle";
      ctx.fillText(person.shortTag[0], cx, cy);
    }
    ctx.restore();

    ctx.strokeStyle ="rgba(0, 0, 0, 0.06)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
    ctx.stroke();

    const beaconX = cx + 38;
    const beaconY = cy + 38;
    ctx.fillStyle ="#FFFFFF";
    ctx.beginPath();
    ctx.arc(beaconX, beaconY, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = person.status ==="alert" ?"#DC2626" :"#0284C7";
    ctx.beginPath();
    ctx.arc(beaconX, beaconY, 10, 0, Math.PI * 2);
    ctx.fill();

    const pillY = 216;
    const text = `${person.shortTag} (${person.city})`;
    ctx.font ="600 1.5rem Inter, sans-serif";
    const textWidth = ctx.measureText(text).width;
    const pillW = Math.max(160, textWidth + 36);
    const pillH = 46;
    const pillX = cx - pillW / 2;

    ctx.shadowColor ="rgba(11, 33, 74, 0.14)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;

    ctx.fillStyle ="#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 23);
    ctx.fill();

    ctx.shadowColor ="transparent";
    ctx.strokeStyle ="#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle ="#0F172A";
    ctx.textAlign ="center";
    ctx.textBaseline ="middle";
    ctx.fillText(text, cx, pillY + pillH / 2 + 1);

    ctx.fillStyle ="#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(cx - 8, pillY + pillH - 1);
    ctx.lineTo(cx + 8, pillY + pillH - 1);
    ctx.lineTo(cx, pillY + pillH + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle ="#E2E8F0";
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(markerCanvas);
  texture.needsUpdate = true;
  return texture;
}

export function SpatialDirectoryGlobe() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [filter, setFilter] = useState<GlobeFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const filterRef = useRef<GlobeFilter>("all");
  const searchRef = useRef<string>("");
  const selectedIndexRef = useRef<number>(0);
  const targetRotRef = useRef<{ x: number; y: number; z: number }>({
    x: 0.35,
    y: -1.2,
    z: 12.8,
  });

  const markerItemsRef = useRef<
    Array<{
      sprite: THREE.Sprite;
      dotMesh: THREE.Mesh;
      stemLine: THREE.Line;
      person: GlobeDirectoryNode;
    }>
  >([]);

  const syncMarkerVisibility = (
    activeFilter: GlobeFilter,
    query: string
  ) => {
    filterRef.current = activeFilter;
    searchRef.current = query;
    const normalized = query.trim().toLowerCase();

    markerItemsRef.current.forEach((item) => {
      const matchesStatus =
        activeFilter ==="all" || item.person.status === activeFilter;
      const matchesSearch =
        !normalized ||
        item.person.name.toLowerCase().includes(normalized) ||
        item.person.city.toLowerCase().includes(normalized) ||
        item.person.country.toLowerCase().includes(normalized);
      const visible = matchesStatus && matchesSearch;
      item.sprite.visible = visible;
      item.dotMesh.visible = visible;
      item.stemLine.visible = visible;
    });
  };

  const handleFilterClick = (nextFilter: GlobeFilter) => {
    setFilter(nextFilter);
    syncMarkerVisibility(nextFilter, searchQuery);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    syncMarkerVisibility(filter, value);
    const normalized = value.trim().toLowerCase();
    if (normalized) {
      const matchIdx = GLOBE_NODES.findIndex(
        (n) =>
          n.name.toLowerCase().includes(normalized) ||
          n.city.toLowerCase().includes(normalized)
      );
      if (matchIdx >= 0) {
        focusNodeAt(matchIdx, 11.2);
      }
    }
  };

  const focusNodeAt = (idx: number, zoomDist = 11.2) => {
    const safeIdx =
      ((idx % GLOBE_NODES.length) + GLOBE_NODES.length) % GLOBE_NODES.length;
    const node = GLOBE_NODES[safeIdx];
    selectedIndexRef.current = safeIdx;
    setSelectedIndex(safeIdx);

    const phi = node.lat * (Math.PI / 180);
    const theta = -node.lng * (Math.PI / 180) - Math.PI / 2;
    targetRotRef.current.x = phi * 0.85;
    targetRotRef.current.y = theta;
    targetRotRef.current.z = zoomDist;
  };

  const handleZoom = (delta: number) => {
    targetRotRef.current.z = Math.max(
      7.5,
      Math.min(17.0, targetRotRef.current.z + delta)
    );
  };

  const handleReset = () => {
    setSearchQuery("");
    setFilter("all");
    syncMarkerVisibility("all","");
    targetRotRef.current = { x: 0.35, y: -1.2, z: 12.8 };
  };

  const handlePingChime = () => {
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextCtor) return;
      const ctx = new AudioContextCtor();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type ="sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        1760,
        ctx.currentTime + 0.12
      );
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } catch {
      // Ignore audio autoplay block
    }
  };

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const getSize = () => ({
      width: Math.max(host.clientWidth, 320),
      height: Math.max(host.clientHeight, 360),
    });

    const initial = getSize();
    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(
      38,
      initial.width / initial.height,
      0.1,
      100
    );
    camera.position.set(0, 0, targetRotRef.current.z);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference:"high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(initial.width, initial.height);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const GLOBE_RADIUS = 4.2;

    const sphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64),
      new THREE.MeshPhongMaterial({
        color: 0xfafcff,
        emissive: 0xf0f4fa,
        specular: 0xffffff,
        shininess: 45,
        transparent: true,
        opacity: 0.96,
      })
    );
    globeGroup.add(sphereMesh);

    const ringGroup = new THREE.Group();
    globeGroup.add(ringGroup);

    const gridMat = new THREE.LineBasicMaterial({
      color: 0xcce0f5,
      transparent: true,
      opacity: 0.45,
    });

    [-60, -30, 0, 30, 60].forEach((lat) => {
      const rad = (lat * Math.PI) / 180;
      const r = (GLOBE_RADIUS + 0.015) * Math.cos(rad);
      const y = (GLOBE_RADIUS + 0.015) * Math.sin(rad);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 90; i++) {
        const theta = (i / 90) * Math.PI * 2;
        pts.push(new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta)));
      }
      ringGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat)
      );
    });

    for (let l = 0; l < 12; l++) {
      const theta = (l / 12) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 90; i++) {
        const phi = (i / 90) * Math.PI - Math.PI / 2;
        pts.push(
          new THREE.Vector3(
            (GLOBE_RADIUS + 0.015) * Math.cos(phi) * Math.cos(theta),
            (GLOBE_RADIUS + 0.015) * Math.sin(phi),
            (GLOBE_RADIUS + 0.015) * Math.cos(phi) * Math.sin(theta)
          )
        );
      }
      ringGroup.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat)
      );
    }

    const landTexture = createLandmassTexture();
    const dotsSphere = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS + 0.02, 64, 64),
      new THREE.MeshBasicMaterial({
        map: landTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    globeGroup.add(dotsSphere);

    const atmosMesh = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_RADIUS * 1.05, 48, 48),
      new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          void main() {
            float intensity = pow(0.68 - dot(vNormal, vec3(0, 0, 1.0)), 2.2);
            gl_FragColor = vec4(0.30, 0.27, 0.86, intensity * 0.32);
          }
        `,
        blending: THREE.NormalBlending,
        side: THREE.BackSide,
        transparent: true,
      })
    );
    scene.add(atmosMesh);

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight1.position.set(10, 15, 12);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xcce2ff, 0.4);
    dirLight2.position.set(-10, -5, 5);
    scene.add(dirLight2);

    const markerGroup = new THREE.Group();
    globeGroup.add(markerGroup);

    const builtMarkers: Array<{
      sprite: THREE.Sprite;
      dotMesh: THREE.Mesh;
      stemLine: THREE.Line;
      person: GlobeDirectoryNode;
    }> = [];

    GLOBE_NODES.forEach((person, idx) => {
      const surfacePos = latLngToVector3(person.lat, person.lng, GLOBE_RADIUS);
      const elevatedPos = latLngToVector3(
        person.lat,
        person.lng,
        GLOBE_RADIUS + 0.65
      );

      const dotMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.04, 0.14, 28),
        new THREE.MeshBasicMaterial({
          color: person.status ==="alert" ? 0xdc2626 : 0x0284c7,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.8,
        })
      );
      dotMesh.position.copy(surfacePos);
      dotMesh.lookAt(surfacePos.clone().multiplyScalar(2));
      markerGroup.add(dotMesh);

      const stemLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([surfacePos, elevatedPos]),
        new THREE.LineBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.55,
        })
      );
      markerGroup.add(stemLine);

      const spriteMat = new THREE.SpriteMaterial({
        map: createMarkerTexture(person, null),
        transparent: true,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.copy(elevatedPos);
      sprite.scale.set(1.4, 1.75, 1.0);
      sprite.userData = {
        index: idx,
        basePos: elevatedPos.clone(),
        timeOffset: idx * 0.8,
      };
      markerGroup.add(sprite);

      const img = new Image();
      img.crossOrigin ="anonymous";
      img.onload = () => {
        sprite.material.map = createMarkerTexture(person, img);
        sprite.material.needsUpdate = true;
      };
      img.src = person.avatar;

      builtMarkers.push({ sprite, dotMesh, stemLine, person });
    });

    markerItemsRef.current = builtMarkers;

    const arcsGroup = new THREE.Group();
    globeGroup.add(arcsGroup);

    const arcPairs: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 5],
      [3, 6],
      [2, 7],
    ];

    const animatedArcs: THREE.Line[] = arcPairs.map(([idxA, idxB]) => {
      const pA = latLngToVector3(
        GLOBE_NODES[idxA].lat,
        GLOBE_NODES[idxA].lng,
        GLOBE_RADIUS + 0.02
      );
      const pB = latLngToVector3(
        GLOBE_NODES[idxB].lat,
        GLOBE_NODES[idxB].lng,
        GLOBE_RADIUS + 0.02
      );
      const mid = pA.clone().add(pB).multiplyScalar(0.5);
      const dist = pA.distanceTo(pB);
      mid.normalize().multiplyScalar(GLOBE_RADIUS + Math.min(2.2, dist * 0.38));

      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(45));
      const arcMat = new THREE.LineDashedMaterial({
        color: 0x4e45dc,
        dashSize: 0.25,
        gapSize: 0.12,
        transparent: true,
        opacity: 0.72,
      });
      const arcLine = new THREE.Line(arcGeo, arcMat);
      arcLine.computeLineDistances();
      arcsGroup.add(arcLine);
      return arcLine;
    });

    let isDragging = false;
    let didDragMove = false;
    let prevPos = { x: 0, y: 0 };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const updateMouseNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      didDragMove = false;
      prevPos = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) {
        updateMouseNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(mouse, camera);
        const visibleSprites = builtMarkers
          .filter((m) => m.sprite.visible)
          .map((m) => m.sprite);
        const hits = raycaster.intersectObjects(visibleSprites);
        canvas.style.cursor = hits.length > 0 ?"pointer" :"grab";
        return;
      }

      const dx = e.clientX - prevPos.x;
      const dy = e.clientY - prevPos.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) didDragMove = true;

      targetRotRef.current.y += dx * 0.0055;
      targetRotRef.current.x = Math.max(
        -1.1,
        Math.min(1.1, targetRotRef.current.x + dy * 0.0055)
      );
      prevPos = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onCanvasClick = (e: MouseEvent) => {
      if (didDragMove) return;
      updateMouseNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(mouse, camera);
      const visibleSprites = builtMarkers
        .filter((m) => m.sprite.visible)
        .map((m) => m.sprite);
      const hits = raycaster.intersectObjects(visibleSprites);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData.index as number;
        if (typeof hitIdx ==="number") {
          focusNodeAt(hitIdx, 11.2);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetRotRef.current.z = Math.max(
        7.5,
        Math.min(17.0, targetRotRef.current.z + e.deltaY * 0.005)
      );
    };

    const onResize = () => {
      const next = getSize();
      camera.aspect = next.width / next.height;
      camera.updateProjectionMatrix();
      renderer.setSize(next.width, next.height);
    };

    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("click", onCanvasClick);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);

    const clock = new THREE.Timer();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsed();

      if (!isDragging) {
        targetRotRef.current.y += 0.001;
      }

      globeGroup.rotation.y +=
        (targetRotRef.current.y - globeGroup.rotation.y) * 0.055;
      globeGroup.rotation.x +=
        (targetRotRef.current.x - globeGroup.rotation.x) * 0.055;
      camera.position.z +=
        (targetRotRef.current.z - camera.position.z) * 0.08;

      builtMarkers.forEach((item) => {
        if (!item.sprite.visible) return;
        const { timeOffset, basePos } = item.sprite.userData as {
          timeOffset: number;
          basePos: THREE.Vector3;
        };
        item.sprite.position.y =
          basePos.y + Math.sin(elapsed * 2.2 + timeOffset) * 0.06;

        if (item.person.status ==="alert") {
          const pulse = 1.4 + Math.sin(elapsed * 4.0) * 0.07;
          item.sprite.scale.set(pulse, pulse * 1.25, 1.0);
        }
      });

      animatedArcs.forEach((arc, i) => {
        const mat = arc.material as THREE.LineDashedMaterial;
        mat.dashSize = 0.28 + Math.sin(elapsed * 2 + i) * 0.06;
        mat.opacity = 0.65 + Math.sin(elapsed * 1.5 + i) * 0.15;
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("click", onCanvasClick);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      landTexture.dispose();
      builtMarkers.forEach((m) => {
        m.sprite.material.map?.dispose();
        m.sprite.material.dispose();
      });
      renderer.dispose();
    };
  }, []);

  const currentNode = GLOBE_NODES[selectedIndex] ?? GLOBE_NODES[0];
  const alertCount = GLOBE_NODES.filter((n) => n.status ==="alert").length;

  return (
    <div
      ref={hostRef}
      className="relative h-[35rem] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-[radial-gradient(120%_100%_at_50%_10%,#FFFFFF_0%,#F5F8FC_60%,#E8EEF8_100%)] dark:bg-[radial-gradient(120%_100%_at_50%_10%,#0F172A_0%,#090D16_65%,#060911_100%)] select-none"
    >
      {/* WebGL 3D Canvas */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full outline-none cursor-grab active:cursor-grabbing"
      />

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => focusNodeAt(selectedIndex, 9.8)}
              className="flex-1 rounded-lg bg-[#4E45DC] hover:bg-[#3F37B8] text-white text-xs font-semibold py-1.5 px-3 transition cursor-pointer"
            >
              Focus Pin
            </button>
            <button
              type="button"
              onClick={handlePingChime}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-mono py-1.5 px-2.5 transition cursor-pointer"
            >
              Chime
            </button>
            <button
              type="button"
              onClick={() => focusNodeAt(selectedIndex + 1, 11.2)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-mono py-1.5 px-2.5 transition cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>

  );
}