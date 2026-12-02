(() => {
  "use strict";

  const container = document.getElementById("museum-room");
  const hint = document.getElementById("room-hint");
  const modal = document.getElementById("artwork-modal");
  const modalImage = document.getElementById("modal-image");
  const modalCaption = document.getElementById("modal-caption");
  const artworks = JSON.parse(document.getElementById("artworks-json").textContent);
  const exhibitionTitle = JSON.parse(document.getElementById("room-title").textContent);
  const description = JSON.parse(document.getElementById("room-description").textContent);

  if (!window.THREE) {
    hint.textContent = "3D galereya yuklanmadi. Sahifani yangilab ko‘ring.";
    return;
  }

  const THREE = window.THREE;
  const ROOM_WIDTH = 30;
  const FLOOR_HEIGHT = 4.2;
  const STAIR_CENTER_Z = 0;
  const STAIR_CENTERS_X = [-5.25, 5.25];
  const STAIR_INNER_RADIUS = 2.4;
  const STAIR_OUTER_RADIUS = 4;
  const displayArtworks = artworks.length
    ? artworks
    : Array.from({ length: 6 }, (_, index) => ({
      title: "",
      image: "",
      order: index,
      placeholder: true
    }));
  const floorArtworkCounts = [
    Math.ceil(displayArtworks.length / 2),
    Math.floor(displayArtworks.length / 2)
  ];
  const longestSide = Math.ceil(Math.max(...floorArtworkCounts) / 2);
  const ROOM_LENGTH = Math.max(48, 30 + Math.max(0, longestSide - 1) * 9);
  const HALF_LENGTH = ROOM_LENGTH / 2;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  const scene = new THREE.Scene();
  const nightBackground = new THREE.Color(0x160d0d);
  const dayBackground = new THREE.Color(0xf6efe6);
  scene.background = dayBackground.clone();
  scene.fog = new THREE.Fog(dayBackground.clone(), ROOM_LENGTH * 0.9, ROOM_LENGTH * 2.2);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (error) {
    console.error("WebGL renderer could not be initialized:", error);
    hint.textContent = "3D xona bu qurilmada ochilmadi. WebGL qo‘llab-quvvatlanishini tekshiring.";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / window.innerHeight,
    0.1,
    ROOM_LENGTH * 2
  );
  const darkWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x493a31,
    roughness: 0.82
  });
  const brightWallMaterial = new THREE.MeshStandardMaterial({
    color: 0xf6efe6,
    roughness: 0.92
  });
  const wallMeshes = [];

  scene.add(new THREE.HemisphereLight(0xfff3dd, 0x817361, 1.65));
  const warmAmbient = new THREE.AmbientLight(0xfff1dc, 1.55);
  scene.add(warmAmbient);

  function makeWoodTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    const colors = ["#a8794e", "#bd9062", "#c79b6c", "#ad8057", "#d0a477"];
    const plankHeight = 64;

    for (let row = 0; row < 8; row += 1) {
      const y = row * plankHeight;
      context.fillStyle = colors[row % colors.length];
      context.fillRect(0, y, canvas.width, plankHeight - 3);
      context.fillStyle = "rgba(60, 35, 18, .24)";
      context.fillRect(0, y + plankHeight - 3, canvas.width, 3);

      const offset = row % 2 ? 110 : 0;
      for (let x = -offset; x < canvas.width; x += 220) {
        context.fillStyle = "rgba(69, 43, 24, .24)";
        context.fillRect(x, y, 2, plankHeight - 3);
        context.fillStyle = "rgba(255, 237, 203, .22)";
        context.fillRect(x + 5, y + 7, 1, plankHeight - 18);
        for (let grain = 0; grain < 7; grain += 1) {
          const grainY = y + 9 + grain * 7;
          context.strokeStyle = `rgba(79, 49, 26, ${0.06 + (grain % 3) * 0.02})`;
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(x + 12, grainY);
          context.bezierCurveTo(x + 54, grainY - 5, x + 120, grainY + 5, x + 198, grainY);
          context.stroke();
        }
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3.2, Math.max(3, ROOM_LENGTH / 7));
    return texture;
  }

  const floorMaterial = new THREE.MeshStandardMaterial({
    map: makeWoodTexture(),
    roughness: 0.52,
    metalness: 0.02
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_LENGTH),
    floorMaterial
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.035;
  scene.add(floor);

  function addFloorSection(width, length, x, z) {
    const section = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.24, length),
      floorMaterial
    );
    section.position.set(x, FLOOR_HEIGHT - 0.12, z);
    scene.add(section);
  }

  const stairOpeningLeft = STAIR_CENTERS_X[0] - STAIR_OUTER_RADIUS;
  const stairOpeningRight = STAIR_CENTERS_X[1] + STAIR_OUTER_RADIUS;
  addFloorSection(
    stairOpeningLeft + ROOM_WIDTH / 2,
    ROOM_LENGTH,
    (-ROOM_WIDTH / 2 + stairOpeningLeft) / 2,
    0
  );
  addFloorSection(
    ROOM_WIDTH / 2 - stairOpeningRight,
    ROOM_LENGTH,
    (stairOpeningRight + ROOM_WIDTH / 2) / 2,
    0
  );
  const stairOpeningWidth = stairOpeningRight - stairOpeningLeft;
  const mezzanineEndLength = HALF_LENGTH - 4.55;
  for (const side of [-1, 1]) {
    addFloorSection(
      stairOpeningWidth,
      mezzanineEndLength,
      (stairOpeningLeft + stairOpeningRight) / 2,
      side * (4.55 + mezzanineEndLength / 2)
    );
  }

  const stairRailMaterial = new THREE.MeshStandardMaterial({
    color: 0xa97749,
    roughness: 0.42,
    metalness: 0.08
  });
  const stairRampMaterial = new THREE.MeshStandardMaterial({
    map: makeWoodTexture(),
    roughness: 0.46,
    side: THREE.DoubleSide
  });
  for (const centerX of STAIR_CENTERS_X) {
    const stairSide = Math.sign(centerX);
    const stairVertices = [];
    const stairIndices = [];
    const stairSegments = 48;
    const radiusSegments = 3;
    for (let step = 0; step <= stairSegments; step += 1) {
      const angle = (Math.PI * step) / stairSegments;
      const y = FLOOR_HEIGHT * (step / stairSegments);
      for (let radial = 0; radial <= radiusSegments; radial += 1) {
        const radius = THREE.MathUtils.lerp(
          STAIR_INNER_RADIUS,
          STAIR_OUTER_RADIUS,
          radial / radiusSegments
        );
        stairVertices.push(
          centerX + stairSide * Math.sin(angle) * radius,
          y,
          STAIR_CENTER_Z - Math.cos(angle) * radius
        );
      }
    }
    for (let step = 0; step < stairSegments; step += 1) {
      for (let radial = 0; radial < radiusSegments; radial += 1) {
        const first = step * (radiusSegments + 1) + radial;
        const next = first + radiusSegments + 1;
        stairIndices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
    const stairGeometry = new THREE.BufferGeometry();
    stairGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(stairVertices, 3)
    );
    stairGeometry.setIndex(stairIndices);
    stairGeometry.computeVertexNormals();
    scene.add(new THREE.Mesh(stairGeometry, stairRampMaterial));

    for (const radius of [STAIR_INNER_RADIUS, STAIR_OUTER_RADIUS]) {
      const railPoints = [];
      for (let step = 0; step <= 48; step += 1) {
        const angle = (Math.PI * step) / 48;
        railPoints.push(new THREE.Vector3(
          centerX + stairSide * Math.sin(angle) * radius,
          FLOOR_HEIGHT * (step / 48) + 0.86,
          STAIR_CENTER_Z - Math.cos(angle) * radius
        ));
      }
      const railCurve = new THREE.CatmullRomCurve3(railPoints);
      scene.add(new THREE.Mesh(
        new THREE.TubeGeometry(railCurve, 72, 0.055, 8, false),
        stairRailMaterial
      ));
    }
    for (let step = 1; step < 24; step += 1) {
      const angle = (Math.PI * step) / 24;
      const radius = (STAIR_INNER_RADIUS + STAIR_OUTER_RADIUS) / 2;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(STAIR_OUTER_RADIUS - STAIR_INNER_RADIUS, 0.07, 0.28),
        stairRailMaterial
      );
      tread.position.set(
        centerX + stairSide * Math.sin(angle) * radius,
        FLOOR_HEIGHT * (step / 24),
        STAIR_CENTER_Z - Math.cos(angle) * radius
      );
      tread.rotation.y = Math.PI / 2 - angle;
      scene.add(tread);
    }
  }


  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0xf0e5d7, roughness: 0.92 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 8.5;
  scene.add(ceiling);

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4ad63,
    metalness: 0.83,
    roughness: 0.24
  });
  const sideWallGeometry = new THREE.PlaneGeometry(ROOM_LENGTH, 8.5);
  const leftWall = new THREE.Mesh(sideWallGeometry, brightWallMaterial);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-ROOM_WIDTH / 2, 4.2, 0);
  scene.add(leftWall);
  wallMeshes.push(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeometry, brightWallMaterial);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(ROOM_WIDTH / 2, 4.2, 0);
  scene.add(rightWall);
  wallMeshes.push(rightWall);

  const endWallGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, 8.5);
  const entranceWall = new THREE.Mesh(endWallGeometry, brightWallMaterial);
  entranceWall.rotation.y = Math.PI;
  entranceWall.position.set(0, 4.2, HALF_LENGTH);
  scene.add(entranceWall);
  wallMeshes.push(entranceWall);

  const galleryWall = new THREE.Mesh(endWallGeometry, brightWallMaterial);
  galleryWall.position.set(0, 4.2, -HALF_LENGTH);
  scene.add(galleryWall);
  wallMeshes.push(galleryWall);

  const panoramaCanvas = document.createElement("canvas");
  panoramaCanvas.width = 1600;
  panoramaCanvas.height = 800;
  const panoramaContext = panoramaCanvas.getContext("2d");
  const sunset = panoramaContext.createLinearGradient(0, 0, 0, 800);
  sunset.addColorStop(0, "#524d78");
  sunset.addColorStop(0.42, "#ef9b7a");
  sunset.addColorStop(0.72, "#f5c58b");
  sunset.addColorStop(1, "#543b37");
  panoramaContext.fillStyle = sunset;
  panoramaContext.fillRect(0, 0, 1600, 800);
  const sunGlow = panoramaContext.createRadialGradient(795, 380, 15, 795, 380, 260);
  sunGlow.addColorStop(0, "rgba(255,244,204,.9)");
  sunGlow.addColorStop(1, "rgba(255,201,146,0)");
  panoramaContext.fillStyle = sunGlow;
  panoramaContext.fillRect(500, 100, 600, 560);
  panoramaContext.fillStyle = "rgba(255,246,225,.8)";
  for (let star = 0; star < 70; star += 1) {
    const x = (star * 271 + 31) % 1600;
    const y = (star * 97 + 23) % 280;
    panoramaContext.globalAlpha = 0.2 + ((star * 13) % 7) * 0.08;
    panoramaContext.fillRect(x, y, 3, 3);
  }
  panoramaContext.globalAlpha = 1;
  panoramaContext.fillStyle = "#56494e";
  panoramaContext.beginPath();
  panoramaContext.moveTo(0, 500);
  for (let x = 0; x <= 1600; x += 100) {
    panoramaContext.lineTo(x, 460 + ((x * 17) % 70));
  }
  panoramaContext.lineTo(1600, 800);
  panoramaContext.lineTo(0, 800);
  panoramaContext.closePath();
  panoramaContext.fill();
  panoramaContext.fillStyle = "#f4e5cf";
  panoramaContext.fillRect(0, 565, 1600, 125);
  panoramaContext.fillStyle = "#e9dbc6";
  for (let tower = 0; tower < 6; tower += 1) {
    const x = 135 + tower * 255;
    panoramaContext.fillRect(x, 330 + (tower % 3) * 28, 29, 290);
    panoramaContext.fillRect(x - 15, 330 + (tower % 3) * 28, 59, 18);
    panoramaContext.beginPath();
    panoramaContext.moveTo(x - 11, 330 + (tower % 3) * 28);
    panoramaContext.lineTo(x + 14, 273 + (tower % 3) * 28);
    panoramaContext.lineTo(x + 39, 330 + (tower % 3) * 28);
    panoramaContext.closePath();
    panoramaContext.fill();
    panoramaContext.fillStyle = "#a98660";
    panoramaContext.fillRect(x + 12, 300 + (tower % 3) * 28, 4, 275);
    panoramaContext.fillStyle = "#e9dbc6";
  }
  panoramaContext.fillStyle = "#e7d8c0";
  panoramaContext.fillRect(460, 425, 690, 205);
  panoramaContext.fillStyle = "#c6aa87";
  for (let arch = 0; arch < 9; arch += 1) {
    const x = 485 + arch * 75;
    panoramaContext.fillRect(x, 464, 46, 166);
    panoramaContext.beginPath();
    panoramaContext.arc(x + 23, 464, 23, Math.PI, 0);
    panoramaContext.fill();
  }
  panoramaContext.fillStyle = "#17191d";
  panoramaContext.fillRect(704, 462, 190, 166);
  panoramaContext.fillStyle = "#d9b560";
  panoramaContext.fillRect(704, 487, 190, 15);
  panoramaContext.fillStyle = "#f1d584";
  panoramaContext.fillRect(704, 487, 190, 4);
  panoramaContext.strokeStyle = "rgba(255,248,225,.55)";
  panoramaContext.lineWidth = 3;
  panoramaContext.beginPath();
  panoramaContext.ellipse(800, 675, 530, 45, 0, 0, Math.PI * 2);
  panoramaContext.stroke();
  const panoramaTexture = new THREE.CanvasTexture(panoramaCanvas);
  panoramaTexture.colorSpace = THREE.SRGBColorSpace;
  const archShape = new THREE.Shape();
  archShape.moveTo(-5.3, 0);
  archShape.lineTo(-5.3, 2.35);
  archShape.bezierCurveTo(-5.3, 4.15, 5.3, 4.15, 5.3, 2.35);
  archShape.lineTo(5.3, 0);
  archShape.closePath();
  const archGeometry = new THREE.ShapeGeometry(archShape, 32);
  const panoramaWindow = new THREE.Mesh(
    archGeometry,
    new THREE.MeshBasicMaterial({ map: panoramaTexture, side: THREE.DoubleSide })
  );
  panoramaWindow.position.set(0, FLOOR_HEIGHT, -HALF_LENGTH + 0.09);
  scene.add(panoramaWindow);
  const windowOutline = new THREE.Mesh(
    new THREE.ShapeGeometry(archShape, 32),
    new THREE.MeshBasicMaterial({
      color: 0xd5ad64,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.16
    })
  );
  windowOutline.position.set(0, FLOOR_HEIGHT, -HALF_LENGTH + 0.055);
  windowOutline.scale.set(1.035, 1.035, 1);
  scene.add(windowOutline);
  const glass = new THREE.Mesh(
    archGeometry,
    new THREE.MeshPhysicalMaterial({
      color: 0xffe6ce,
      transparent: true,
      opacity: 0.12,
      roughness: 0.1,
      metalness: 0.06,
      side: THREE.DoubleSide
    })
  );
  glass.position.set(0, FLOOR_HEIGHT, -HALF_LENGTH + 0.015);
  scene.add(glass);
  for (const x of [-3.5, 0, 3.5]) {
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 3.25, 0.055),
      goldMaterial
    );
    mullion.position.set(x, FLOOR_HEIGHT + 1.62, -HALF_LENGTH + 0.035);
    scene.add(mullion);
  }
  const courtyard = new THREE.Mesh(
    new THREE.CircleGeometry(4.05, 48),
    new THREE.MeshStandardMaterial({
      color: 0xe9e0d2,
      roughness: 0.25,
      metalness: 0.08
    })
  );
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.set(0, FLOOR_HEIGHT + 0.035, -HALF_LENGTH + 1.55);
  scene.add(courtyard);
  const kaabaCenterZ = -HALF_LENGTH + 0.48;
  const kaaba = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 1.8, 1.52),
    new THREE.MeshStandardMaterial({
      color: 0x111216,
      roughness: 0.78,
      metalness: 0.04
    })
  );
  kaaba.position.set(0, FLOOR_HEIGHT + 1.06, kaabaCenterZ);
  scene.add(kaaba);
  const kaabaBelt = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.13, 1.55),
    new THREE.MeshStandardMaterial({
      color: 0xd7b75e,
      emissive: 0x4b3512,
      emissiveIntensity: 0.25,
      metalness: 0.82,
      roughness: 0.28
    })
  );
  kaabaBelt.position.set(0, FLOOR_HEIGHT + 1.55, kaabaCenterZ);
  scene.add(kaabaBelt);
  const kaabaDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.39, 0.82, 0.035),
    new THREE.MeshStandardMaterial({
      color: 0xb48a3c,
      metalness: 0.8,
      roughness: 0.32,
      emissive: 0x291b08,
      emissiveIntensity: 0.2
    })
  );
  kaabaDoor.position.set(-0.43, FLOOR_HEIGHT + 0.66, kaabaCenterZ + 0.78);
  scene.add(kaabaDoor);
  for (const x of [-3.15, 3.15]) {
    const minaret = new THREE.Group();
    minaret.position.set(x, FLOOR_HEIGHT, -HALF_LENGTH + 0.42);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 2.8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf0e3ce, roughness: 0.38 })
    );
    shaft.position.y = 1.42;
    minaret.add(shaft);
    const balcony = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.1, 18),
      goldMaterial
    );
    balcony.position.y = 2.18;
    minaret.add(balcony);
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.48, 18),
      new THREE.MeshStandardMaterial({
        color: 0xd2ad66,
        metalness: 0.72,
        roughness: 0.24,
        emissive: 0x5c3f19,
        emissiveIntensity: 0.18
      })
    );
    crown.position.y = 3.04;
    minaret.add(crown);
    scene.add(minaret);
  }
  const sacredGlow = new THREE.PointLight(0xffd49a, 18, 12, 1.8);
  sacredGlow.position.set(0, FLOOR_HEIGHT + 3.2, kaabaCenterZ + 1.2);
  scene.add(sacredGlow);

  const columnMaterial = new THREE.MeshStandardMaterial({
    color: 0xb58a61,
    roughness: 0.62,
    metalness: 0.02
  });
  const collisionObstacles = [];

  function addColumn(x, z) {
    const column = new THREE.Group();
    column.position.set(x, 0, z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.72, 0.28, 20),
      goldMaterial
    );
    base.position.y = 0.18;
    column.add(base);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.48, 5.65, 20),
      columnMaterial
    );
    shaft.position.y = 3.13;
    column.add(shaft);

    for (const y of [0.42, 5.73, 5.93]) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(y > 5 ? 0.58 : 0.48, y > 5 ? 0.58 : 0.48, 0.11, 20),
        goldMaterial
      );
      ring.position.y = y;
      column.add(ring);
    }

    const capital = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.5, 0.34, 20),
      goldMaterial
    );
    capital.position.y = 6.14;
    column.add(capital);
    scene.add(column);
    collisionObstacles.push(
      { x, z, y: 0, radius: 0.78 },
      { x, z, y: FLOOR_HEIGHT, radius: 0.78 }
    );
  }

  for (const side of [-1, 1]) {
    for (let z = -HALF_LENGTH + 4; z < HALF_LENGTH - 2; z += 10) {
      addColumn(side * (ROOM_WIDTH / 2 - 1.15), z);
    }
  }

  function addBalustradePost(x, z) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.92, 0.13),
      stairRailMaterial
    );
    post.position.set(x, FLOOR_HEIGHT + 0.48, z);
    scene.add(post);
  }

  function addBalustradeRail(start, end) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = Math.hypot(dx, dz);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.14, 0.18),
      stairRailMaterial
    );
    rail.position.set((start.x + end.x) / 2, FLOOR_HEIGHT + 1.02, (start.z + end.z) / 2);
    rail.rotation.y = -Math.atan2(dz, dx);
    scene.add(rail);
    const postCount = Math.ceil(length / 0.62);
    for (let index = 0; index <= postCount; index += 1) {
      const ratio = index / postCount;
      addBalustradePost(start.x + dx * ratio, start.z + dz * ratio);
    }
  }

  const mezzanineFront = 4.55;
  const mezzanineBack = -4.55;
  for (const edgeX of [stairOpeningLeft, stairOpeningRight]) {
    addBalustradeRail(
      { x: edgeX, z: mezzanineBack },
      { x: edgeX, z: mezzanineFront }
    );
  }
  addBalustradeRail(
    { x: stairOpeningLeft, z: mezzanineBack },
    { x: stairOpeningRight, z: mezzanineBack }
  );
  const staircaseGaps = STAIR_CENTERS_X
    .map((centerX) => [centerX - 1.9, centerX + 1.9])
    .sort((first, second) => first[0] - second[0]);
  let railStart = stairOpeningLeft;
  for (const [gapStart, gapEnd] of staircaseGaps) {
    if (gapStart > railStart) {
      addBalustradeRail(
        { x: railStart, z: mezzanineFront },
        { x: gapStart, z: mezzanineFront }
      );
    }
    railStart = gapEnd;
  }
  if (railStart < stairOpeningRight) {
    addBalustradeRail(
      { x: railStart, z: mezzanineFront },
      { x: stairOpeningRight, z: mezzanineFront }
    );
  }

  const sofaMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xe7d8c6, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.85 })
  ];
  function addSofa(x, z, y, facing = 0) {
    const sofa = new THREE.Group();
    sofa.position.set(x, y, z);
    sofa.rotation.y = facing;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 1.15), sofaMaterials[0]);
    base.position.y = 0.48;
    sofa.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.24), sofaMaterials[0]);
    back.position.set(0, 1.07, 0.45);
    sofa.add(back);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 1.08), sofaMaterials[0]);
      arm.position.set(side * 1.47, 0.77, 0);
      sofa.add(arm);
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.2, 0.83),
        sofaMaterials[1]
      );
      cushion.position.set(side * 0.72, 0.79, -0.035);
      sofa.add(cushion);
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.36, 0.12),
        stairRailMaterial
      );
      leg.position.set(side * 1.25, 0.18, side * 0.36);
      sofa.add(leg);
    }
    scene.add(sofa);
    collisionObstacles.push({ x, z, y, radius: 1.65 });
  }
  addSofa(-10.2, 1.7, 0, Math.PI / 2);
  addSofa(10.2, -1.7, 0, -Math.PI / 2);
  addSofa(-10.2, 1.7, FLOOR_HEIGHT, Math.PI / 2);
  addSofa(0, -HALF_LENGTH + 8.5, FLOOR_HEIGHT, 0);

  function addArmchair(x, z, y, facing) {
    const chair = new THREE.Group();
    chair.position.set(x, y, z);
    chair.rotation.y = facing;
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.34, 1.3),
      sofaMaterials[1]
    );
    seat.position.y = 0.58;
    chair.add(seat);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 1.15, 0.28),
      sofaMaterials[0]
    );
    back.position.set(0, 1.18, 0.5);
    chair.add(back);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.62, 1.15),
        sofaMaterials[0]
      );
      arm.position.set(side * 0.62, 0.82, 0.02);
      chair.add(arm);
    }
    scene.add(chair);
    collisionObstacles.push({ x, z, y, radius: 1.05 });
  }
  addArmchair(-5.3, 7.1, 0, Math.PI);
  addArmchair(5.3, -7.1, 0, 0);

  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(3.05, 64),
    new THREE.MeshStandardMaterial({ color: 0xd7c3a8, roughness: 0.96 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.035, 0);
  scene.add(rug);
  const coffeeTable = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0xb88a59, roughness: 0.42 })
  );
  coffeeTable.position.set(0, 0.65, 0);
  scene.add(coffeeTable);
  const coffeeTableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 0.09, 32),
    new THREE.MeshStandardMaterial({ color: 0xf1dfc7, roughness: 0.32 })
  );
  coffeeTableTop.position.set(0, 0.77, 0);
  scene.add(coffeeTableTop);
  collisionObstacles.push({ x: 0, z: 0, y: 0, radius: 1.2 });

  function addPlant(x, z, y) {
    const planter = new THREE.Group();
    planter.position.set(x, y, z);
    const potMaterial = new THREE.MeshStandardMaterial({
      color: 0xa8684b,
      roughness: 0.65
    });
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.32, 0.72, 18),
      potMaterial
    );
    pot.position.y = 0.36;
    planter.add(pot);
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.06, 18),
      new THREE.MeshStandardMaterial({ color: 0x493323 })
    );
    soil.position.y = 0.74;
    planter.add(soil);
    const leafMaterial = new THREE.MeshStandardMaterial({
      color: 0x567451,
      roughness: 0.72
    });
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const angle = (Math.PI * 2 * leaf) / 7;
      const frond = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 12, 10),
        leafMaterial
      );
      frond.scale.set(0.65, 2.2, 0.8);
      frond.position.set(Math.sin(angle) * 0.28, 1.35 + (leaf % 2) * 0.12, Math.cos(angle) * 0.28);
      frond.rotation.z = Math.cos(angle) * 0.48;
      frond.rotation.x = -Math.sin(angle) * 0.48;
      planter.add(frond);
    }
    scene.add(planter);
    collisionObstacles.push({ x, z, y, radius: 0.62 });
  }
  for (const level of [0, FLOOR_HEIGHT]) {
    addPlant(-12.2, -HALF_LENGTH + 5, level);
    addPlant(12.2, -HALF_LENGTH + 5, level);
    addPlant(-12.2, HALF_LENGTH - 5, level);
    addPlant(12.2, HALF_LENGTH - 5, level);
  }
  addPlant(-4.2, -HALF_LENGTH + 7, FLOOR_HEIGHT);
  addPlant(4.2, -HALF_LENGTH + 7, FLOOR_HEIGHT);

  function addChandelier(z) {
    const chandelier = new THREE.Group();
    chandelier.position.set(0, 7.72, z);

    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.82, 10),
      goldMaterial
    );
    chain.position.y = 0.42;
    chandelier.add(chain);

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 20, 14),
      goldMaterial
    );
    body.position.y = -0.08;
    body.scale.y = 0.62;
    chandelier.add(body);

    for (let index = 0; index < 6; index += 1) {
      const angle = (Math.PI * 2 * index) / 6;
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.055, 0.88, 10),
        goldMaterial
      );
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = angle;
      arm.position.set(Math.sin(angle) * 0.38, -0.16, Math.cos(angle) * 0.38);
      chandelier.add(arm);

      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 0.28, 12),
        new THREE.MeshStandardMaterial({
          color: 0xffe5b3,
          emissive: 0xffa53c,
          emissiveIntensity: 0.52,
          roughness: 0.35
        })
      );
      candle.position.set(Math.sin(angle) * 0.78, -0.13, Math.cos(angle) * 0.78);
      chandelier.add(candle);
    }

    scene.add(chandelier);
    const glow = new THREE.PointLight(0xffe6bd, 18, 18, 1.7);
    glow.position.set(0, 7.1, z);
    scene.add(glow);
  }

  for (let z = -HALF_LENGTH + 7; z < HALF_LENGTH; z += 13) {
    addChandelier(z);
  }

  function addSconce(x, z, y) {
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffe7b4,
        emissive: 0xffc46b,
        emissiveIntensity: 0.8
      })
    );
    shade.position.set(x, y, z);
    shade.scale.set(0.8, 1.15, 0.65);
    scene.add(shade);
    const light = new THREE.PointLight(0xffd69a, 8, 8, 1.8);
    light.position.set(x - Math.sign(x) * 0.6, y, z);
    scene.add(light);
  }
  for (const level of [2.8, FLOOR_HEIGHT + 2.8]) {
    for (const side of [-1, 1]) {
      for (let z = -HALF_LENGTH + 8; z < HALF_LENGTH - 4; z += 14) {
        addSconce(side * (ROOM_WIDTH / 2 - 0.16), z, level);
      }
    }
  }

  function addFloorLamp(x, z, y) {
    const lamp = new THREE.Group();
    lamp.position.set(x, y, z);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.07, 1.8, 12),
      stairRailMaterial
    );
    stem.position.y = 0.9;
    lamp.add(stem);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.48, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xf4e4cc,
        emissive: 0xffd08a,
        emissiveIntensity: 0.24,
        side: THREE.DoubleSide
      })
    );
    shade.position.y = 1.78;
    lamp.add(shade);
    scene.add(lamp);
    const light = new THREE.PointLight(0xffdca8, 6, 8, 1.8);
    light.position.set(x, y + 1.65, z);
    scene.add(light);
  }
  addFloorLamp(-8.1, 3.7, 0);
  addFloorLamp(8.1, -3.7, 0);

  function makeBlankArtworkTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, 320, 240);
    gradient.addColorStop(0, "#eee0c8");
    gradient.addColorStop(1, "#c8aa7b");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 320, 240);
    context.strokeStyle = "rgba(137, 95, 48, .55)";
    context.lineWidth = 5;
    context.strokeRect(14, 14, 292, 212);
    context.strokeStyle = "rgba(255, 246, 222, .8)";
    context.lineWidth = 2;
    context.strokeRect(24, 24, 272, 192);
    context.fillStyle = "rgba(143, 82, 52, .78)";
    context.font = "48px Georgia, serif";
    context.textAlign = "center";
    context.fillText("✿", 160, 150);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const blankTexture = makeBlankArtworkTexture();
  const imageLoader = new THREE.TextureLoader();
  imageLoader.setCrossOrigin("anonymous");
  const raycastArtworks = [];
  const artworkSlots = displayArtworks.map((artwork, index) => {
    const level = index % 2;
    const floorIndex = Math.floor(index / 2);
    const sideIndex = floorIndex % 2;
    const numberOnSide = Math.ceil(floorArtworkCounts[level] / 2);
    const positionInSide = Math.floor(floorIndex / 2);
    const spacing = numberOnSide > 1
      ? (ROOM_LENGTH - 18) / (numberOnSide - 1)
      : 0;
    return {
      level,
      side: sideIndex === 0 ? -1 : 1,
      z: numberOnSide > 1
        ? -HALF_LENGTH + 9 + positionInSide * spacing
        : 0
    };
  });

  function addArtworkFrame(artwork, index) {
    const slot = artworkSlots[index];
    const { level, side, z } = slot;
    const group = new THREE.Group();
    group.position.set(
      side * (ROOM_WIDTH / 2 - 0.2),
      level ? 6.35 : 2.35,
      z
    );
    group.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    const outer = new THREE.Mesh(
      new THREE.BoxGeometry(3.48, 2.72, 0.18),
      goldMaterial
    );
    group.add(outer);

    const innerMat = new THREE.Mesh(
      new THREE.BoxGeometry(3.22, 2.46, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x412c1e, roughness: 0.54 })
    );
    innerMat.position.z = 0.105;
    group.add(innerMat);

    for (const [x, y, width, height] of [
      [0, 1.27, 3.39, 0.065],
      [0, -1.27, 3.39, 0.065],
      [-1.66, 0, 0.065, 2.55],
      [1.66, 0, 0.065, 2.55]
    ]) {
      const fillet = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 0.23),
        new THREE.MeshStandardMaterial({
          color: 0xf1d28e,
          metalness: 0.86,
          roughness: 0.2
        })
      );
      fillet.position.set(x, y, 0.055);
      group.add(fillet);
    }

    const pictureMaterial = new THREE.MeshBasicMaterial({
      map: blankTexture,
      color: 0xffffff,
      side: THREE.DoubleSide
    });
    const picture = new THREE.Mesh(
      new THREE.PlaneGeometry(3.05, 2.29),
      pictureMaterial
    );
    picture.position.z = 0.16;
    group.add(picture);
    scene.add(group);

    if (artwork.image) {
      imageLoader.load(
        artwork.image,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
          pictureMaterial.map = texture;
          pictureMaterial.needsUpdate = true;
        },
        undefined,
        (error) => console.error("Artwork image could not be loaded:", error)
      );
      raycastArtworks.push({ mesh: picture, artwork });
    }

    const spotlight = new THREE.SpotLight(0xffd28b, 64, 15, Math.PI / 5, 0.7, 1.4);
    spotlight.position.set(
      side * (ROOM_WIDTH / 2 - 1.4),
      level ? 8.15 : 4.05,
      z - 0.5
    );
    spotlight.target.position.set(
      side * (ROOM_WIDTH / 2 - 0.1),
      level ? 6.35 : 2.35,
      z
    );
    scene.add(spotlight, spotlight.target);
  }

  displayArtworks.forEach(addArtworkFrame);

  const bannerCanvas = document.createElement("canvas");
  bannerCanvas.width = 1400;
  bannerCanvas.height = 560;
  const bannerContext = bannerCanvas.getContext("2d");
  const bannerGradient = bannerContext.createLinearGradient(0, 0, 1400, 560);
  bannerGradient.addColorStop(0, "#261513");
  bannerGradient.addColorStop(0.5, "#4c2920");
  bannerGradient.addColorStop(1, "#241312");
  bannerContext.fillStyle = bannerGradient;
  bannerContext.fillRect(0, 0, 1400, 560);
  bannerContext.strokeStyle = "#d5ad64";
  bannerContext.lineWidth = 14;
  bannerContext.strokeRect(22, 22, 1356, 516);
  bannerContext.strokeStyle = "rgba(255, 222, 155, .65)";
  bannerContext.lineWidth = 3;
  bannerContext.strokeRect(46, 46, 1308, 468);
  bannerContext.textAlign = "center";
  bannerContext.fillStyle = "#f3d48f";
  bannerContext.font = "600 96px Georgia, serif";
  bannerContext.fillText(exhibitionTitle || "Mehribon oilam", 700, 218, 1220);
  bannerContext.fillStyle = "#fff4df";
  bannerContext.font = "34px Georgia, serif";
  const words = (description || "Mehr va ezgu tilaklar bilan.").split(/\s+/);
  const bannerLines = [];
  let currentLine = "";
  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (bannerContext.measureText(candidate).width > 1120 && currentLine) {
      bannerLines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = candidate;
    }
  }
  if (currentLine) bannerLines.push(currentLine);
  bannerLines.slice(0, 4).forEach((line, index) => {
    bannerContext.fillText(line, 700, 302 + index * 49, 1160);
  });

  const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
  bannerTexture.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 3.8),
    new THREE.MeshStandardMaterial({
      map: bannerTexture,
      roughness: 0.5,
      metalness: 0.16
    })
  );
  banner.position.set(0, 2.1, HALF_LENGTH - 0.16);
  banner.rotation.y = Math.PI;
  scene.add(banner);

  const penguin = new THREE.Group();
  penguin.position.set(0, 0, HALF_LENGTH - 7);
  const penguinVisual = new THREE.Group();
  penguin.add(penguinVisual);

  const blackMaterial = new THREE.MeshStandardMaterial({
    color: 0x11151c,
    metalness: 0.38,
    roughness: 0.24
  });
  const bellyMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff4df,
    roughness: 0.68
  });
  const orangeMaterial = new THREE.MeshStandardMaterial({
    color: 0xf08c27,
    roughness: 0.36
  });
  const eyeWhiteMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2
  });
  const pupilMaterial = new THREE.MeshStandardMaterial({
    color: 0x08090c,
    roughness: 0.1
  });
  const bowMaterial = new THREE.MeshStandardMaterial({
    color: 0x8c1f2c,
    metalness: 0.28,
    roughness: 0.28
  });

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.69, 32, 24),
    blackMaterial
  );
  body.position.y = 0.96;
  body.scale.set(0.83, 1.12, 0.72);
  penguinVisual.add(body);

  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 32, 24),
    bellyMaterial
  );
  belly.position.set(0, 0.94, -0.38);
  belly.scale.set(0.82, 0.91, 0.22);
  penguinVisual.add(belly);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 32, 24),
    blackMaterial
  );
  head.position.set(0, 1.79, -0.025);
  penguinVisual.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 20, 16),
      eyeWhiteMaterial
    );
    eye.position.set(side * 0.17, 1.86, -0.405);
    penguinVisual.add(eye);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 14),
      pupilMaterial
    );
    pupil.position.set(side * 0.17 + 0.018, 1.85, -0.475);
    penguinVisual.add(pupil);

    const eyeGlint = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 8),
      eyeWhiteMaterial
    );
    eyeGlint.position.set(side * 0.17 - 0.005, 1.88, -0.526);
    penguinVisual.add(eyeGlint);
  }

  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.31, 6),
    orangeMaterial
  );
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 1.61, -0.51);
  penguinVisual.add(beak);

  const wingPivots = [];
  for (const side of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.name = side < 0 ? "wing-left" : "wing-right";
    wingPivot.position.set(side * 0.49, 1.25, -0.01);
    const wing = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 24, 18),
      blackMaterial
    );
    wing.position.set(side * 0.11, -0.06, 0.01);
    wing.scale.set(0.48, 1.13, 0.5);
    wing.rotation.z = side * -0.28;
    wingPivot.add(wing);
    penguinVisual.add(wingPivot);
    wingPivots.push({ pivot: wingPivot, side });
  }

  const boyBow = new THREE.Group();
  const bowLeft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), bowMaterial);
  bowLeft.scale.set(1.15, 0.7, 0.45);
  bowLeft.position.set(-0.115, 1.38, -0.48);
  boyBow.add(bowLeft);
  const bowRight = bowLeft.clone();
  bowRight.position.x = 0.115;
  boyBow.add(bowRight);
  const bowCenter = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 12),
    goldMaterial
  );
  bowCenter.position.set(0, 1.38, -0.51);
  boyBow.add(bowCenter);
  boyBow.name = "boy-bow";
  penguinVisual.add(boyBow);

  const girlBow = new THREE.Group();
  const pinkMaterial = new THREE.MeshStandardMaterial({
    color: 0xf076a5,
    roughness: 0.38
  });
  for (const side of [-1, 1]) {
    const bowLoop = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 12),
      pinkMaterial
    );
    bowLoop.scale.set(1.1, 0.7, 0.45);
    bowLoop.position.set(side * 0.12, 2.19, -0.1);
    bowLoop.rotation.z = side * -0.3;
    girlBow.add(bowLoop);
  }
  const bowKnot = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffc4d8, roughness: 0.3 })
  );
  bowKnot.position.set(0, 2.18, -0.17);
  girlBow.add(bowKnot);
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.31, 0.035, 8, 24, Math.PI),
    pinkMaterial
  );
  headband.position.set(0, 2.08, -0.04);
  headband.rotation.x = Math.PI / 2;
  girlBow.add(headband);
  girlBow.name = "girl-bow";
  girlBow.visible = false;
  penguinVisual.add(girlBow);

  const feet = [];
  for (const side of [-1, 1]) {
    const footPivot = new THREE.Group();
    footPivot.position.set(side * 0.23, 0.19, -0.09);
    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 20, 14),
      orangeMaterial
    );
    foot.scale.set(0.8, 0.48, 1.35);
    footPivot.add(foot);
    penguinVisual.add(footPivot);
    feet.push({ pivot: footPivot, side });
  }

  scene.add(penguin);

  function makeTextSprite(text, bubble = false) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = bubble ? 128 : 96;
    const context = canvas.getContext("2d");
    context.fillStyle = bubble ? "rgba(255,249,239,.96)" : "rgba(35,25,20,.91)";
    context.beginPath();
    context.roundRect(8, 8, 496, canvas.height - 16, 38);
    context.fill();
    context.strokeStyle = bubble ? "#d2ae76" : "rgba(245,211,148,.85)";
    context.lineWidth = 5;
    context.stroke();
    context.fillStyle = bubble ? "#493427" : "#fff5e3";
    context.font = bubble ? "600 34px sans-serif" : "600 38px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(String(text).slice(0, bubble ? 50 : 32), 256, canvas.height / 2, 450);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    }));
    sprite.scale.set(bubble ? 2.8 : 2.45, bubble ? 0.7 : 0.46, 1);
    return sprite;
  }

  const nameBadge = makeTextSprite("Mehmon");
  nameBadge.position.set(0, 2.8, 0);
  penguin.add(nameBadge);
  const localBubble = makeTextSprite("", true);
  localBubble.position.set(0, 3.48, 0);
  localBubble.visible = false;
  penguin.add(localBubble);
  let localBubbleUntil = 0;
  const remotePlayers = new Map();
  let followTargetId = null;
  let selectedPlayerId = null;
  let localReactionUntil = 0;

  function createRemotePlayer(participant) {
    const group = new THREE.Group();
    const visual = penguinVisual.clone(true);
    visual.getObjectByName("boy-bow").visible = participant.gender === "boy";
    visual.getObjectByName("girl-bow").visible = participant.gender === "girl";
    group.add(visual);
    const badge = makeTextSprite(participant.name);
    badge.position.set(0, 2.8, 0);
    group.add(badge);
    const bubble = makeTextSprite("", true);
    bubble.position.set(0, 3.48, 0);
    bubble.visible = false;
    group.add(bubble);
    scene.add(group);
    return {
      group,
      badge,
      bubble,
      target: new THREE.Vector3(),
      targetYaw: 0,
      name: participant.name,
      gender: participant.gender,
      lastReactionAt: participant.reaction_at,
      reactionUntil: 0,
      bubbleUntil: 0
    };
  }

  function syncRemotePlayers(participants, ownId) {
    const activeIds = new Set();
    for (const participant of participants) {
      const id = String(participant.id);
      if (id === ownId) continue;
      activeIds.add(id);
      let avatar = remotePlayers.get(id);
      if (!avatar) {
        avatar = createRemotePlayer(participant);
        remotePlayers.set(id, avatar);
      }
      if (avatar.gender !== participant.gender) {
        avatar.group.getObjectByName("boy-bow").visible = participant.gender === "boy";
        avatar.group.getObjectByName("girl-bow").visible = participant.gender === "girl";
        avatar.gender = participant.gender;
      }
      avatar.target.set(participant.x, participant.y, participant.z);
      avatar.targetYaw = participant.yaw;
      if (avatar.name !== participant.name) {
        avatar.badge.material.map.dispose();
        const newBadge = makeTextSprite(participant.name);
        avatar.badge.material.map = newBadge.material.map;
        avatar.badge.material.needsUpdate = true;
        newBadge.material.dispose();
        avatar.name = participant.name;
      }
      if (participant.reaction_at && participant.reaction_at !== avatar.lastReactionAt) {
        avatar.lastReactionAt = participant.reaction_at;
        avatar.reactionUntil = performance.now() + 900;
        const reactionText = {
          wave: "👋",
          heart: "💛",
          happy: "🎉"
        }[participant.reaction];
        if (reactionText) {
          setChatBubble(id, reactionText);
        }
      }
    }
    for (const [id, avatar] of remotePlayers) {
      if (activeIds.has(id)) continue;
      scene.remove(avatar.group);
      avatar.group.traverse((object) => {
        if (object.isSprite && object.material.map) object.material.map.dispose();
      });
      remotePlayers.delete(id);
      if (followTargetId === id) followTargetId = null;
    }
  }

  function setChatBubble(participantId, text) {
    const avatar = participantId === "self" ? null : remotePlayers.get(String(participantId));
    const bubble = avatar ? avatar.bubble : localBubble;
    bubble.material.map.dispose();
    const nextBubble = makeTextSprite(text, true);
    bubble.material.map = nextBubble.material.map;
    bubble.material.needsUpdate = true;
    nextBubble.material.dispose();
    bubble.visible = true;
    if (avatar) avatar.bubbleUntil = performance.now() + 5000;
    else localBubbleUntil = performance.now() + 5000;
  }

  const playerProfile = { name: "Mehmon", gender: "boy" };
  function setPlayerProfile(name, gender) {
    playerProfile.name = name;
    playerProfile.gender = gender;
    boyBow.visible = gender === "boy";
    girlBow.visible = gender === "girl";
    nameBadge.material.map.dispose();
    const nextBadge = makeTextSprite(name);
    nameBadge.material.map = nextBadge.material.map;
    nameBadge.material.needsUpdate = true;
    nextBadge.material.dispose();
  }

  function setFollowTarget(participantId) {
    followTargetId = participantId ? String(participantId) : null;
  }

  function playReaction(reaction) {
    const reactionText = { wave: "👋", heart: "💛", happy: "🎉" }[reaction];
    if (!reactionText) return;
    localReactionUntil = performance.now() + 900;
    setChatBubble("self", reactionText);
  }

  window.MuseumGame = {
    setPlayerProfile,
    syncRemotePlayers,
    setChatBubble,
    setFollowTarget,
    playReaction,
    getState: () => ({
      x: penguin.position.x,
      y: penguin.position.y,
      z: penguin.position.z,
      yaw: penguin.rotation.y,
      floor: penguin.position.y >= FLOOR_HEIGHT / 2 ? 2 : 1
    })
  };

  const softShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.74, 32),
    new THREE.MeshBasicMaterial({
      color: 0x100807,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    })
  );
  softShadow.rotation.x = -Math.PI / 2;
  softShadow.position.set(0, 0.008, penguin.position.z);
  scene.add(softShadow);

  let cameraYaw = 0;
  let cameraPitch = 0.16;
  const keys = new Set();
  const joystickInput = { x: 0, y: 0 };
  let pointerDown = false;
  let pointerDragged = false;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let previousPointerX = 0;
  let previousPointerY = 0;
  let pointerId = null;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const cameraTarget = new THREE.Vector3();
  const desiredCameraPosition = new THREE.Vector3();

  function updateCamera() {
    const distance = 6.8;
    const horizontalDistance = distance * Math.cos(cameraPitch);
    cameraTarget.set(
      penguin.position.x,
      penguin.position.y + 1.22,
      penguin.position.z
    );
    desiredCameraPosition.set(
      THREE.MathUtils.clamp(
        penguin.position.x + Math.sin(cameraYaw) * horizontalDistance,
        -ROOM_WIDTH / 2 + 1.5,
        ROOM_WIDTH / 2 - 1.5
      ),
      THREE.MathUtils.clamp(
        penguin.position.y + 2.05 + Math.sin(cameraPitch) * distance,
        1,
        7.8
      ),
      THREE.MathUtils.clamp(
        penguin.position.z + Math.cos(cameraYaw) * horizontalDistance,
        -HALF_LENGTH + 1.5,
        HALF_LENGTH - 1.5
      )
    );
    camera.position.lerp(desiredCameraPosition, 0.14);
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -ROOM_WIDTH / 2 + 1.5, ROOM_WIDTH / 2 - 1.5);
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1, 7.8);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -HALF_LENGTH + 1.5, HALF_LENGTH - 1.5);
    camera.lookAt(cameraTarget);
    softShadow.position.set(
      penguin.position.x,
      penguin.position.y + 0.008,
      penguin.position.z
    );
  }

  updateCamera();

  function onPointerDown(event) {
    if (
      event.target.closest
      && event.target.closest(
        ".museum-hud, .artwork-modal, .invite-modal, .social-bar, .chat-panel, .entry-screen, .participant-card"
      )
    ) return;
    if (isTouch && event.clientX < window.innerWidth * 0.4) return;
    pointerDown = true;
    pointerDragged = false;
    pointerId = event.pointerId;
    pointerStartX = previousPointerX = event.clientX;
    pointerStartY = previousPointerY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const deltaX = event.clientX - previousPointerX;
    const deltaY = event.clientY - previousPointerY;
    if (
      Math.abs(event.clientX - pointerStartX) > 5
      || Math.abs(event.clientY - pointerStartY) > 5
    ) {
      pointerDragged = true;
    }
    if (pointerDragged) {
      cameraYaw -= deltaX * 0.005;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch - deltaY * 0.003, -0.04, 0.6);
    }
    previousPointerX = event.clientX;
    previousPointerY = event.clientY;
  }

  function onPointerUp(event) {
    if (!pointerDown || event.pointerId !== pointerId) return;
    pointerDown = false;
    if (renderer.domElement.hasPointerCapture(event.pointerId)) {
      renderer.domElement.releasePointerCapture(event.pointerId);
    }

    if (!pointerDragged) {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const remoteHit = raycaster.intersectObjects(
        Array.from(remotePlayers.values()).map((avatar) => avatar.group),
        true
      )[0];
      if (remoteHit) {
        let selectedGroup = remoteHit.object;
        while (selectedGroup.parent && selectedGroup.parent !== scene) {
          selectedGroup = selectedGroup.parent;
        }
        const selected = Array.from(remotePlayers.entries()).find(
          ([, avatar]) => avatar.group === selectedGroup
        );
        if (selected) {
          selectedPlayerId = selected[0];
          window.dispatchEvent(new CustomEvent("museum:player-selected", {
            detail: { id: selectedPlayerId, name: selected[1].name }
          }));
          pointerId = null;
          return;
        }
      }
      selectedPlayerId = null;
      window.dispatchEvent(new CustomEvent("museum:player-deselected"));
      const intersected = raycaster.intersectObjects(
        raycastArtworks.map((item) => item.mesh),
        false
      )[0];
      if (intersected) {
        const selected = raycastArtworks.find((item) => item.mesh === intersected.object);
        modalImage.src = selected.artwork.image;
        modalImage.alt = selected.artwork.title || "Oilaviy xotira surati";
        modalCaption.textContent = selected.artwork.title || "";
        modal.showModal();
      }
    }
    pointerId = null;
  }

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointercancel", () => {
    pointerDown = false;
    pointerId = null;
  });

  const movementKeys = new Set([
    "KeyW", "KeyA", "KeyS", "KeyD",
    "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"
  ]);
  window.addEventListener("keydown", (event) => {
    if (movementKeys.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
      if (followTargetId) {
        followTargetId = null;
        window.dispatchEvent(new CustomEvent("museum:follow-stopped"));
      }
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  if (window.nipplejs && isTouch) {
    const joystick = window.nipplejs.create({
      zone: document.getElementById("joystick-zone"),
      mode: "static",
      position: { left: "70px", bottom: "70px" },
      color: "#f1d28e",
      size: 112,
      restOpacity: 0.75
    });
    joystick.on("move", (event, data) => {
      if (followTargetId) {
        followTargetId = null;
        window.dispatchEvent(new CustomEvent("museum:follow-stopped"));
      }
      joystickInput.x = data.vector.x;
      joystickInput.y = data.vector.y;
    });
    joystick.on("end", () => {
      joystickInput.x = 0;
      joystickInput.y = 0;
    });
  }

  let isDayMode = true;
  const themeToggle = document.getElementById("theme-toggle");
  themeToggle.addEventListener("click", () => {
    isDayMode = !isDayMode;
    document.body.classList.toggle("day-mode", isDayMode);
    const targetBackground = isDayMode ? dayBackground : nightBackground;
    scene.background.copy(targetBackground);
    scene.fog.color.copy(targetBackground);
    wallMeshes.forEach((wall) => {
      wall.material = isDayMode ? brightWallMaterial : darkWallMaterial;
    });
    warmAmbient.intensity = isDayMode ? 1.55 : 0.72;
    themeToggle.setAttribute("aria-pressed", String(isDayMode));
    themeToggle.querySelector(".hud-label").textContent = isDayMode
      ? "Tungi rejim"
      : "Kunduzgi rejim";
    themeToggle.querySelector(".hud-icon").textContent = isDayMode ? "☾" : "☼";
  });

  const music = document.getElementById("background-music");
  const musicToggle = document.getElementById("music-toggle");
  if (music && musicToggle) {
    musicToggle.addEventListener("click", async () => {
      if (music.paused) {
        try {
          await music.play();
          musicToggle.setAttribute("aria-pressed", "true");
          musicToggle.querySelector(".hud-label").textContent = "Musiqani o‘chirish";
        } catch (error) {
          console.error("Fon musiqasini ijro etib bo‘lmadi:", error);
          musicToggle.querySelector(".hud-label").textContent = "Musiqa yuklanmadi";
        }
      } else {
        music.pause();
        musicToggle.setAttribute("aria-pressed", "false");
        musicToggle.querySelector(".hud-label").textContent = "Musiqani yoqish";
      }
    });
  }

  const modalClose = modal.querySelector(".modal-close");
  modalClose.addEventListener("click", () => modal.close());
  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.close();
  });

  const clock = new THREE.Clock();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDirection = new THREE.Vector3();
  const floorIndicator = document.getElementById("floor-indicator");

  function getStairLocation(x, z) {
    const dz = STAIR_CENTER_Z - z;
    for (const centerX of STAIR_CENTERS_X) {
      const side = Math.sign(centerX);
      const dx = (x - centerX) * side;
      const radius = Math.hypot(dx, dz);
      let angle = Math.atan2(dx, dz);
      if (angle < 0) angle += Math.PI * 2;
      if (
        angle <= Math.PI
        && radius >= STAIR_INNER_RADIUS
        && radius <= STAIR_OUTER_RADIUS
      ) {
        return { centerX, side, radius, angle };
      }
    }
    return null;
  }

  function getFloorHeight(x, z, currentHeight) {
    const stair = getStairLocation(x, z);
    if (stair) return FLOOR_HEIGHT * (stair.angle / Math.PI);
    return currentHeight >= FLOOR_HEIGHT / 2 ? FLOOR_HEIGHT : 0;
  }

  function isUpperFloorOpening(x, z) {
    return (
      x > stairOpeningLeft
      && x < stairOpeningRight
      && Math.abs(z) < 4.55
      && !getStairLocation(x, z)
    );
  }

  function getFollowWaypoint(target) {
    const targetFloor = target.target.y >= FLOOR_HEIGHT / 2 ? 2 : 1;
    const currentFloor = penguin.position.y >= FLOOR_HEIGHT / 2 ? 2 : 1;
    const stair = getStairLocation(penguin.position.x, penguin.position.z);
    if (
      stair
      && (
        (targetFloor === 2 && stair.angle < Math.PI - 0.15)
        || (targetFloor === 1 && stair.angle > 0.15)
      )
    ) {
      const nextAngle = THREE.MathUtils.clamp(
        stair.angle + (targetFloor === 2 ? 0.45 : -0.45),
        0,
        Math.PI
      );
      return new THREE.Vector3(
        stair.centerX + stair.side * Math.sin(nextAngle) * stair.radius,
        FLOOR_HEIGHT * (nextAngle / Math.PI),
        STAIR_CENTER_Z - Math.cos(nextAngle) * stair.radius
      );
    }
    if (targetFloor !== currentFloor) {
      const centerX = STAIR_CENTERS_X.reduce((closest, candidate) => (
        Math.abs(candidate - penguin.position.x) < Math.abs(closest - penguin.position.x)
          ? candidate
          : closest
      ), STAIR_CENTERS_X[0]);
      return new THREE.Vector3(
        centerX,
        targetFloor > currentFloor ? 0 : FLOOR_HEIGHT,
        targetFloor > currentFloor
          ? STAIR_CENTER_Z - (STAIR_INNER_RADIUS + STAIR_OUTER_RADIUS) / 2
          : STAIR_CENTER_Z + (STAIR_INNER_RADIUS + STAIR_OUTER_RADIUS) / 2
      );
    }
    return new THREE.Vector3(
      target.target.x + Math.sin(target.targetYaw) * 1.55,
      target.target.y,
      target.target.z + Math.cos(target.targetYaw) * 1.55
    );
  }

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.04);
    const time = clock.elapsedTime;
    const forwardInput = (
      (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0)
      - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0)
      + joystickInput.y
    );
    const sideInput = (
      (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0)
      - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0)
      + joystickInput.x
    );
    const hasManualInput = Math.abs(forwardInput) + Math.abs(sideInput) > 0.04;

    if (hasManualInput) {
      forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
      moveDirection
        .copy(forward)
        .multiplyScalar(forwardInput)
        .addScaledVector(right, sideInput);
    } else {
      const target = followTargetId ? remotePlayers.get(followTargetId) : null;
      if (target) {
        const waypoint = getFollowWaypoint(target);
        moveDirection.set(
          waypoint.x - penguin.position.x,
          0,
          waypoint.z - penguin.position.z
        );
        if (moveDirection.lengthSq() < 1.45) moveDirection.set(0, 0, 0);
      } else {
        moveDirection.set(0, 0, 0);
      }
    }

    const isMoving = moveDirection.lengthSq() > 0.015;
    if (isMoving) {
      if (moveDirection.lengthSq() > 1) moveDirection.normalize();
      const previousX = penguin.position.x;
      const previousY = penguin.position.y;
      const previousZ = penguin.position.z;
      const nextX = THREE.MathUtils.clamp(
        previousX + moveDirection.x * delta * 3.25,
        -ROOM_WIDTH / 2 + 1.55,
        ROOM_WIDTH / 2 - 1.55
      );
      const nextZ = THREE.MathUtils.clamp(
        previousZ + moveDirection.z * delta * 3.25,
        -HALF_LENGTH + 2,
        HALF_LENGTH - 2
      );
      const nextY = getFloorHeight(nextX, nextZ, previousY);
      const previousStair = getStairLocation(previousX, previousZ);
      const candidateStair = getStairLocation(nextX, nextZ);
      const enteringStairMidway = !previousStair
        && candidateStair
        && (
          (previousY < FLOOR_HEIGHT / 2 && candidateStair.angle > 0.2)
          || (previousY >= FLOOR_HEIGHT / 2 && candidateStair.angle < Math.PI - 0.2)
        );
      const leavingStairMidway = previousStair
        && previousStair.angle > 0.2
        && previousStair.angle < Math.PI - 0.2
        && (
          !candidateStair
          || candidateStair.centerX !== previousStair.centerX
        );
      const blockingObstacle = collisionObstacles.some((obstacle) => (
        Math.abs(obstacle.y - previousY) < 1
        && Math.hypot(nextX - obstacle.x, nextZ - obstacle.z) < obstacle.radius + 0.48
      ));
      if (
        !enteringStairMidway
        && !leavingStairMidway
        && !blockingObstacle
        && !(nextY >= FLOOR_HEIGHT / 2 && isUpperFloorOpening(nextX, nextZ))
      ) {
        penguin.position.set(nextX, nextY, nextZ);
        penguin.rotation.y = Math.atan2(-moveDirection.x, -moveDirection.z);
      }
    }

    if (isMoving) {
      const step = Math.sin(time * 11);
      penguinVisual.position.y = Math.abs(step) * 0.065;
      feet.forEach(({ pivot, side }) => {
        pivot.rotation.x = Math.sin(time * 11 + (side < 0 ? Math.PI : 0)) * 0.48;
      });
      wingPivots.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * (-0.12 + Math.sin(time * 11 + side) * 0.16);
      });
    } else {
      penguinVisual.position.y = Math.sin(time * 2.2) * 0.018;
      feet.forEach(({ pivot }) => {
        pivot.rotation.x *= 0.82;
      });
      wingPivots.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * -0.1 + Math.sin(time * 1.8) * 0.025;
      });
    }

    const now = performance.now();
    if (localReactionUntil > now) {
      penguinVisual.position.y = Math.abs(
        Math.sin((localReactionUntil - now) / 900 * Math.PI)
      ) * 0.48;
      wingPivots.forEach(({ pivot, side }) => {
        pivot.rotation.z = side * Math.sin(now / 70) * 0.38;
      });
    }
    if (localBubbleUntil < now) localBubble.visible = false;
    for (const avatar of remotePlayers.values()) {
      avatar.group.position.lerp(avatar.target, 1 - Math.exp(-delta * 9));
      let yawDelta = avatar.targetYaw - avatar.group.rotation.y;
      yawDelta = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
      avatar.group.rotation.y += yawDelta * Math.min(1, delta * 9);
      const visual = avatar.group.children[0];
      if (avatar.reactionUntil > now) {
        visual.position.y = Math.abs(Math.sin((avatar.reactionUntil - now) / 900 * Math.PI)) * 0.48;
        const wingAngle = Math.sin(now / 70) * 0.38;
        visual.children.forEach((child) => {
          if (child.name.startsWith("wing-")) child.rotation.z = wingAngle;
        });
      } else {
        visual.position.y = Math.sin(time * 2.2) * 0.018;
      }
      if (avatar.bubbleUntil < now) avatar.bubble.visible = false;
    }
    floorIndicator.textContent = penguin.position.y >= FLOOR_HEIGHT / 2
      ? "2-QAVAT · ESDALIKLAR GALEREYASI"
      : "1-QAVAT · ESDALIKLAR GALEREYASI";
    updateCamera();
    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
