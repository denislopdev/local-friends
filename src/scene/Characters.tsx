import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildHuman, buildPet, HUMAN_SPECS, type HumanRig, type PetRig } from '../assets/builders/characters';
import { buildModel } from '../assets/registry';
import { sim } from '../sim/sim';
import type { Agent } from '../sim/agent';
import { applyHuman, applyPet, humanTarget, petTarget, zeroJoints, zeroPet } from './poses';
import { simBus } from '../sim/bus';
import { getGame } from '../core/store';

const bubbleCache = new Map<string, THREE.CanvasTexture>();
function bubbleTexture(text: string) {
  let t = bubbleCache.get(text);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#14323a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 86, 28);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(110, 92);
  ctx.lineTo(128, 120);
  ctx.lineTo(146, 92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(112, 88, 32, 8);
  ctx.fillStyle = /!|#|\$/.test(text) ? '#d9482f' : text === '♥' ? '#e6446f' : '#14323a';
  ctx.font = '800 54px system-ui, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 54;
  while (ctx.measureText(text).width > 210 && size > 20) {
    size -= 4;
    ctx.font = `800 ${size}px system-ui, "Segoe UI", sans-serif`;
  }
  ctx.fillText(text, 128, 52);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  bubbleCache.set(text, t);
  return t;
}

let shadowTex: THREE.CanvasTexture | null = null;
function blobShadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  return shadowTex;
}

interface View {
  agent: Agent;
  human?: HumanRig;
  pet?: PetRig;
  root: THREE.Group;
  outer: THREE.Group;
  bubble: THREE.Sprite;
  shadow: THREE.Mesh;
  j: ReturnType<typeof zeroJoints>;
  pj: ReturnType<typeof zeroPet>;
  bubbleText: string;
  hop: number;
  height: number;
}

function createView(agent: Agent): View {
  const outer = new THREE.Group();
  let human: HumanRig | undefined;
  let pet: PetRig | undefined;
  let root: THREE.Group;
  let height = 1.7;
  if (agent.pet) {
    pet = buildPet(agent.kind as 'dog' | 'cat');
    root = pet.root;
    height = agent.kind === 'dog' ? 0.9 : 0.6;
  } else {
    const spec = HUMAN_SPECS[agent.kind === 'tech' ? 'tech' : agent.kind];
    human = buildHuman(spec);
    root = human.root;
    height = human.height + 0.15;
    if (agent.kind === 'tech') {
      const c = buildModel('toolCase').root;
      c.name = 'case';
      c.position.set(0.02, -0.16, 0.05);
      c.rotation.y = Math.PI / 2;
      human.handR.add(c);
    }
  }
  outer.add(root);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.scale.setScalar(agent.pet ? 0.7 : 0.9);
  shadow.renderOrder = 1;
  outer.add(shadow);
  const sm = new THREE.SpriteMaterial({ map: bubbleTexture('!'), transparent: true, depthTest: false });
  const bubble = new THREE.Sprite(sm);
  bubble.scale.set(1.0, 0.5, 1);
  bubble.position.y = height + 0.4;
  bubble.visible = false;
  bubble.renderOrder = 20;
  outer.add(bubble);
  return { agent, human, pet, root, outer, bubble, shadow, j: zeroJoints(), pj: zeroPet(), bubbleText: '', hop: 0, height };
}

export function Characters() {
  const group = useRef<THREE.Group>(null);
  const views = useMemo(() => [...sim.agents, sim.tech].map(createView), []);

  useEffect(() => {
    const off = simBus.on((e) => {
      if (e.type === 'cheer') views.forEach((v) => (v.hop = 1));
    });
    return () => {
      off();
    };
  }, [views]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const g = getGame();
    const paused = g.speedMode === 'pause';
    const step = Math.min(dt, 0.05);
    const k = 1 - Math.exp(-step * 12);
    for (const v of views) {
      const a = v.agent;
      v.outer.visible = a.visible;
      if (!a.visible) continue;
      v.outer.position.set(a.x, a.y, a.z);
      v.outer.rotation.y = a.yaw;
      const anim = a.overlay ? a.overlay.anim : a.anim;
      const moving = a.moving && !a.overlay;
      const pin = { anim, moving, speed: a.speedNow, phase: a.phase, t: paused ? 0 : t, hasCase: a.hasCase };
      if (v.human) {
        applyHuman(v.human, humanTarget(v.human, pin), k, v.j);
        const c = v.human.handR.getObjectByName('case');
        if (c) c.visible = a.hasCase;
        v.shadow.visible = !a.ghost || anim === 'sit' || anim === 'tv' || anim === 'eat';
        if (anim === 'sleep' || anim === 'sunbathe') v.shadow.visible = false;
      } else if (v.pet) {
        applyPet(v.pet, petTarget(v.pet, pin), k, v.pj);
        v.shadow.visible = anim !== 'petSwim';
      }
      v.shadow.position.y = 0.03 - a.y;
      const b = a.bubble;
      if (b) {
        if (v.bubbleText !== b.text) {
          v.bubbleText = b.text;
          (v.bubble.material as THREE.SpriteMaterial).map = bubbleTexture(b.text);
          (v.bubble.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        v.bubble.visible = true;
        v.bubble.position.y = v.height + 0.4 + Math.sin(t * 5) * 0.03 - a.y * 0;
      } else if (v.bubble.visible) {
        v.bubble.visible = false;
        v.bubbleText = '';
      }
    }
  });

  return (
    <group ref={group} name="characters">
      {views.map((v) => (
        <primitive key={v.agent.id} object={v.outer} />
      ))}
    </group>
  );
}
