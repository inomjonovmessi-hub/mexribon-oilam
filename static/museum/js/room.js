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
  const ROOM_WIDTH = 22;
  const displayArtworks = artworks.length
    ? artworks
    : Array.from({ length: 6 }, (_, index) => ({
      title: "",
      image: "",
      order: index,
      placeholder: true
    }));
  const sideCounts = [
    Math.ceil(displayArtworks.length / 2),
    Math.floor(displayArtworks.length / 2)
  ];
  const longestSide = Math.max(...sideCounts);
  const ROOM_LENGTH = Math.max(36, 20 + Math.max(0, longestSide - 1) * 9);
  const HALF_LENGTH = ROOM_LENGTH / 2;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  const scene = new THREE.Scene();
  const nightBackground = new THREE.Color(0x160d0d);
  const dayBackground = new THREE.Color(0xd8c6a9);
  scene.background = nightBackground.clone();
  scene.fog = new THREE.Fog(nightBackground.clone(), ROOM_LENGTH * 0.75, ROOM_LENGTH * 1.8);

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
    color: 0x302020,
    roughness: 0.82
  });
  const brightWallMaterial = new THREE.MeshStandardMaterial({
    color: 0xf0dfc0,
    roughness: 0.92
  });
  const wallMeshes = [];

  scene.add(new THREE.HemisphereLight(0xffe6c1, 0x30201a, 1.25));
  const warmAmbient = new THREE.AmbientLight(0xffd5a0, 0.72);
  scene.add(warmAmbient);

  function makeWoodTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    const colors = ["#59311f", "#714228", "#805032", "#633720", "#8b5a38"];
    const plankHeight = 64;

    for (let row = 0; row < 8; row += 1) {
      const y = row * plankHeight;
      context.fillStyle = colors[row % colors.length];
      context.fillRect(0, y, canvas.width, plankHeight - 3);
      context.fillStyle = "rgba(25, 10, 5, .42)";
      context.fillRect(0, y + plankHeight - 3, canvas.width, 3);

      const offset = row % 2 ? 110 : 0;
      for (let x = -offset; x < canvas.width; x += 220) {
        context.fillStyle = "rgba(32, 13, 7, .35)";
        context.fillRect(x, y, 2, plankHeight - 3);
        context.fillStyle = "rgba(236, 173, 101, .12)";
        context.fillRect(x + 5, y + 7, 1, plankHeight - 18);
        for (let grain = 0; grain < 7; grain += 1) {
          const grainY = y + 9 + grain * 7;
          context.strokeStyle = `rgba(27, 11, 6, ${0.08 + (grain % 3) * 0.025})`;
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
    roughness: 0.29,
    metalness: 0.12
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_LENGTH),
    floorMaterial
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.035;
  scene.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x33231d, roughness: 0.92 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 8.5;
  scene.add(ceiling);

  const carpetMaterial = new THREE.MeshStandardMaterial({
    color: 0x681b21,
    roughness: 0.88
  });
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, ROOM_LENGTH - 2),
    carpetMaterial
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.025, 0);
  scene.add(carpet);

  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4ad63,
    metalness: 0.83,
    roughness: 0.24
  });
  const carpetBorderMaterial = new THREE.MeshStandardMaterial({
    color: 0xe4c477,
    metalness: 0.78,
    roughness: 0.27
  });
  for (const x of [-2.08, 2.08]) {
    const carpetBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.035, ROOM_LENGTH - 2),
      carpetBorderMaterial
    );
    carpetBorder.position.set(x, 0.045, 0);
    scene.add(carpetBorder);
  }

  const sideWallGeometry = new THREE.PlaneGeometry(ROOM_LENGTH, 8.5);
  const leftWall = new THREE.Mesh(sideWallGeometry, darkWallMaterial);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-ROOM_WIDTH / 2, 4.2, 0);
  scene.add(leftWall);
  wallMeshes.push(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeometry, darkWallMaterial);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(ROOM_WIDTH / 2, 4.2, 0);
  scene.add(rightWall);
  wallMeshes.push(rightWall);

  const endWallGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, 8.5);
  const entranceWall = new THREE.Mesh(endWallGeometry, darkWallMaterial);
  entranceWall.rotation.y = Math.PI;
  entranceWall.position.set(0, 4.2, HALF_LENGTH);
  scene.add(entranceWall);
  wallMeshes.push(entranceWall);

  const galleryWall = new THREE.Mesh(endWallGeometry, darkWallMaterial);
  galleryWall.position.set(0, 4.2, -HALF_LENGTH);
  scene.add(galleryWall);
  wallMeshes.push(galleryWall);

  const columnMaterial = new THREE.MeshStandardMaterial({
    color: 0xe4d2b2,
    roughness: 0.48,
    metalness: 0.08
  });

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
  }

  for (const side of [-1, 1]) {
    for (let z = -HALF_LENGTH + 4; z < HALF_LENGTH - 2; z += 10) {
      addColumn(side * (ROOM_WIDTH / 2 - 0.82), z);
    }
  }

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
    const glow = new THREE.PointLight(0xffc66e, 22, 14, 1.7);
    glow.position.set(0, 7.1, z);
    scene.add(glow);
  }

  for (let z = -HALF_LENGTH + 7; z < HALF_LENGTH; z += 13) {
    addChandelier(z);
  }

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

  function addArtworkFrame(artwork, index) {
    const side = index % 2 === 0 ? -1 : 1;
    const positionInSide = Math.floor(index / 2);
    const numberOnSide = sideCounts[side === -1 ? 0 : 1];
    const spacing = numberOnSide > 1
      ? (ROOM_LENGTH - 18) / (numberOnSide - 1)
      : 0;
    const z = numberOnSide > 1
      ? -HALF_LENGTH + 9 + positionInSide * spacing
      : 0;
    const group = new THREE.Group();
    group.position.set(side * (ROOM_WIDTH / 2 - 0.2), 3.72, z);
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
    spotlight.position.set(side * (ROOM_WIDTH / 2 - 1.4), 7.65, z - 0.5);
    spotlight.target.position.set(side * (ROOM_WIDTH / 2 - 0.1), 3.72, z);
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
    new THREE.PlaneGeometry(12, 4.8),
    new THREE.MeshStandardMaterial({
      map: bannerTexture,
      roughness: 0.5,
      metalness: 0.16
    })
  );
  banner.position.set(0, 4.65, -HALF_LENGTH + 0.16);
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

  const bowLeft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), bowMaterial);
  bowLeft.scale.set(1.15, 0.7, 0.45);
  bowLeft.position.set(-0.115, 1.38, -0.48);
  penguinVisual.add(bowLeft);
  const bowRight = bowLeft.clone();
  bowRight.position.x = 0.115;
  penguinVisual.add(bowRight);
  const bowCenter = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 12),
    goldMaterial
  );
  bowCenter.position.set(0, 1.38, -0.51);
  penguinVisual.add(bowCenter);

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
      1.22,
      penguin.position.z
    );
    desiredCameraPosition.set(
      penguin.position.x + Math.sin(cameraYaw) * horizontalDistance,
      penguin.position.y + 2.05 + Math.sin(cameraPitch) * distance,
      penguin.position.z + Math.cos(cameraYaw) * horizontalDistance
    );
    camera.position.lerp(desiredCameraPosition, 0.14);
    camera.lookAt(cameraTarget);
    softShadow.position.x = penguin.position.x;
    softShadow.position.z = penguin.position.z;
  }

  updateCamera();

  function onPointerDown(event) {
    if (event.target.closest && event.target.closest(".museum-hud, .artwork-modal")) return;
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

    if (!pointerDragged && raycastArtworks.length) {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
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
      joystickInput.x = data.vector.x;
      joystickInput.y = data.vector.y;
    });
    joystick.on("end", () => {
      joystickInput.x = 0;
      joystickInput.y = 0;
    });
  }

  let isDayMode = false;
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

    forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    moveDirection
      .copy(forward)
      .multiplyScalar(forwardInput)
      .addScaledVector(right, sideInput);

    const isMoving = moveDirection.lengthSq() > 0.015;
    if (isMoving) {
      if (moveDirection.lengthSq() > 1) moveDirection.normalize();
      penguin.position.addScaledVector(moveDirection, delta * 3.25);
      penguin.position.x = THREE.MathUtils.clamp(
        penguin.position.x,
        -ROOM_WIDTH / 2 + 1.55,
        ROOM_WIDTH / 2 - 1.55
      );
      penguin.position.z = THREE.MathUtils.clamp(
        penguin.position.z,
        -HALF_LENGTH + 2,
        HALF_LENGTH - 2
      );
      penguin.rotation.y = Math.atan2(-moveDirection.x, -moveDirection.z);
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
