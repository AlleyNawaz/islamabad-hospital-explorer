/**
 * Scroll-driven, pointer-damped Three.js Camera Choreography.
 * Uses native scroll progress across DOM story sections without scroll hijacking.
 */

const CHAPTER_KEYFRAMES = [
  {
    id: 'hero',
    // Sculptural 3/4 view placing Islamabad city & Margalla Hills cleanly on the right of hero copy
    pos: [8.4, 8.6, 13.8],
    target: [-3.4, 1.15, -2.4],
    markerEmphasis: 0.72,
    contourBoost: 1.15
  },
  {
    id: 'the-problem',
    // Higher basin survey highlighting geographic spread across sectors and outer zones
    pos: [15.4, 14.5, 13.4],
    target: [2.2, 0.4, 1.5],
    markerEmphasis: 0.80,
    contourBoost: 1.1
  },
  {
    id: 'connected-city',
    // Low intimate glide over central G-6 / G-8 / H-8 corridor framed cleanly to the left of right-docked text
    pos: [-8.2, 6.2, 9.2],
    target: [3.6, 0.75, -1.6],
    markerEmphasis: 1.0,
    contourBoost: 1.18
  },
  {
    id: 'features',
    // Balanced diagonal orbit displaying Public vs Private spatial distribution
    pos: [9.2, 11.2, 11.8],
    target: [1.0, 0.5, 0.4],
    markerEmphasis: 0.95,
    contourBoost: 1.05
  },
  {
    id: 'pipeline',
    // High near-cartographic top-down view emphasizing WGS84 graticule & contours
    pos: [2.2, 21.5, 7.6],
    target: [1.6, 0.0, 0.6],
    markerEmphasis: 0.85,
    contourBoost: 1.45
  },
  {
    id: 'preview',
    // Calm recessed altitude behind real Explorer preview screenshot
    pos: [11.5, 15.8, 17.5],
    target: [1.5, 0.4, 0.5],
    markerEmphasis: 0.5,
    contourBoost: 0.9
  },
  {
    id: 'about',
    // Gentle side elevation toward the northern foothills
    pos: [-11.0, 12.2, 15.2],
    target: [1.2, 0.9, -1.6],
    markerEmphasis: 0.55,
    contourBoost: 1.0
  },
  {
    id: 'launch',
    // Dramatic low twilight vista looking across the illuminated city toward Margalla Hills
    pos: [4.2, 6.2, 16.4],
    target: [0.6, 1.6, -4.6],
    markerEmphasis: 1.0,
    contourBoost: 1.2
  }
];

const REGION_OVERRIDES = {
  central: { pos: [-5.4, 5.4, 5.8], target: [1.1, 0.7, -2.0] },
  corridor: { pos: [-7.2, 6.4, 11.2], target: [-1.4, 0.4, 2.2] },
  outer: { pos: [17.5, 11.2, 16.8], target: [8.4, 0.5, 3.8] }
};

function smooth(t) {
  return t * t * (3 - 2 * t);
}

export function createCameraRig(THREE, camera, options = {}) {
  const isMobile = Boolean(options.isMobile);
  const mobileScale = isMobile ? 1.24 : 1.0;

  // Pre-allocated vectors (zero per-frame heap allocations)
  const currentPos = new THREE.Vector3(
    CHAPTER_KEYFRAMES[0].pos[0] * mobileScale,
    CHAPTER_KEYFRAMES[0].pos[1] * mobileScale,
    CHAPTER_KEYFRAMES[0].pos[2] * mobileScale
  );
  const currentTarget = new THREE.Vector3(...CHAPTER_KEYFRAMES[0].target);
  const desiredPos = currentPos.clone();
  const desiredTarget = currentTarget.clone();
  const focusPos = new THREE.Vector3();
  const focusTarget = new THREE.Vector3();

  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;

  let activeChapter = 'hero';
  let regionOverride = null;
  let launching = false;
  let markerEmphasis = CHAPTER_KEYFRAMES[0].markerEmphasis;
  let contourBoost = CHAPTER_KEYFRAMES[0].contourBoost;

  const sectionEls = CHAPTER_KEYFRAMES.map((kf) => ({
    kf,
    el: document.getElementById(kf.id)
  })).filter((entry) => Boolean(entry.el));

  function computeScrollPose() {
    if (sectionEls.length === 0) {
      return {
        pos: CHAPTER_KEYFRAMES[0].pos,
        target: CHAPTER_KEYFRAMES[0].target,
        markerEmphasis: CHAPTER_KEYFRAMES[0].markerEmphasis,
        contourBoost: CHAPTER_KEYFRAMES[0].contourBoost,
        chapterId: 'hero'
      };
    }

    const viewportMid = window.scrollY + window.innerHeight * 0.44;
    let idxA = 0;
    let idxB = 0;
    let blend = 0;

    for (let i = 0; i < sectionEls.length; i += 1) {
      const top = sectionEls[i].el.offsetTop;
      if (viewportMid >= top) {
        idxA = i;
      }
    }

    idxB = Math.min(sectionEls.length - 1, idxA + 1);
    if (idxB > idxA) {
      const topA = sectionEls[idxA].el.offsetTop;
      const topB = sectionEls[idxB].el.offsetTop;
      const span = Math.max(1, topB - topA);
      blend = smooth(Math.max(0, Math.min(1, (viewportMid - topA) / span)));
    }

    const a = sectionEls[idxA].kf;
    const b = sectionEls[idxB].kf;
    const dominant = blend > 0.52 ? b : a;

    const outPos = [
      (a.pos[0] + (b.pos[0] - a.pos[0]) * blend) * mobileScale,
      (a.pos[1] + (b.pos[1] - a.pos[1]) * blend) * mobileScale,
      (a.pos[2] + (b.pos[2] - a.pos[2]) * blend) * mobileScale
    ];
    const outTarget = [
      a.target[0] + (b.target[0] - a.target[0]) * blend,
      a.target[1] + (b.target[1] - a.target[1]) * blend,
      a.target[2] + (b.target[2] - a.target[2]) * blend
    ];

    return {
      pos: outPos,
      target: outTarget,
      markerEmphasis: a.markerEmphasis + (b.markerEmphasis - a.markerEmphasis) * blend,
      contourBoost: a.contourBoost + (b.contourBoost - a.contourBoost) * blend,
      chapterId: dominant.id
    };
  }

  function setPointer(nx, ny) {
    pointerX = Math.max(-1, Math.min(1, nx));
    pointerY = Math.max(-1, Math.min(1, ny));
  }

  function setRegionOverride(regionKey) {
    regionOverride = REGION_OVERRIDES[regionKey] || null;
  }

  function triggerLaunchDive() {
    launching = true;
  }

  function update(elapsed, dt, reducedMotion) {
    const pose = computeScrollPose();
    activeChapter = pose.chapterId;

    if (launching) {
      // Brief forward glide into central Islamabad before navigating to /explore/
      desiredPos.set(1.2, 3.2, 3.6);
      desiredTarget.set(0.8, 0.4, -1.6);
      markerEmphasis = 1.0;
      contourBoost = 1.4;
    } else if (regionOverride && activeChapter === 'connected-city') {
      focusPos.set(
        regionOverride.pos[0] * mobileScale,
        regionOverride.pos[1] * mobileScale,
        regionOverride.pos[2] * mobileScale
      );
      focusTarget.set(...regionOverride.target);
      desiredPos.copy(focusPos);
      desiredTarget.copy(focusTarget);
      markerEmphasis = 1.0;
      contourBoost = 1.15;
    } else {
      desiredPos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
      desiredTarget.set(pose.target[0], pose.target[1], pose.target[2]);
      markerEmphasis = pose.markerEmphasis;
      contourBoost = pose.contourBoost;
    }

    // Restrained idle drift + subtle bounded desktop pointer parallax
    if (!reducedMotion && !launching) {
      const idleX = Math.sin(elapsed * 0.24) * 0.48;
      const idleY = Math.cos(elapsed * 0.19) * 0.22;
      const pointerDamp = 1 - Math.exp(-5.0 * dt);
      smoothPointerX += (pointerX - smoothPointerX) * pointerDamp;
      smoothPointerY += (pointerY - smoothPointerY) * pointerDamp;

      const parallaxScale = isMobile ? 0 : 1;
      desiredPos.x += idleX + smoothPointerX * 0.72 * parallaxScale;
      desiredPos.y += idleY - smoothPointerY * 0.34 * parallaxScale;
    }

    const damp = reducedMotion ? 1 : 1 - Math.exp(-(launching ? 9.5 : 5.4) * dt);
    currentPos.lerp(desiredPos, damp);
    currentTarget.lerp(desiredTarget, damp);

    camera.position.copy(currentPos);
    camera.lookAt(currentTarget);

    return {
      chapterId: activeChapter,
      markerEmphasis,
      contourBoost
    };
  }

  return {
    update,
    setPointer,
    setRegionOverride,
    triggerLaunchDive,
    getActiveChapter: () => activeChapter
  };
}
