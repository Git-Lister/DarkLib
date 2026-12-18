import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  createToonGradient,
  createWindowSheenTexture,
  createToonMaterial,
  applyAestheticMaterials
} from '../src/engine/map/AestheticMaterials.js';
import { EXTERIOR_PALETTE } from '../src/engine/map/AestheticPalette.js';

describe('AestheticMaterials', () => {
  describe('EXTERIOR_PALETTE window colours (6D.5)', () => {
    it('uses slate blue-grey dark glass and nicotine-yellow lit glass', () => {
      expect(EXTERIOR_PALETTE.window_dark).toBe(0x2b3c47);
      expect(EXTERIOR_PALETTE.window_lit).toBe(0xc8b04a);
    });
  });

  describe('EXTERIOR_PALETTE interior colours (6F)', () => {
    it('declares the institutional interior palette keys', () => {
      expect(EXTERIOR_PALETTE.carpet_brown).toBe(0x5a3e2b);
      expect(EXTERIOR_PALETTE.wall_offwhite).toBe(0xc9c5b8);
      expect(EXTERIOR_PALETTE.accent_green).toBe(0x4f6b52);
      expect(EXTERIOR_PALETTE.ceiling_tile).toBe(0xb8b4a6);
      expect(EXTERIOR_PALETTE.desk_wood).toBe(0x4a3828);
      expect(EXTERIOR_PALETTE.metal_dark).toBe(0x3a3d3f);
      expect(EXTERIOR_PALETTE.screen_green).toBe(0x7a9a5a);
      expect(EXTERIOR_PALETTE.door_green).toBe(0x455e48);
    });
  });

  describe('createWindowSheenTexture', () => {
    it('creates a shared 64x64 RGBA linear-filtered DataTexture without mipmaps', () => {
      const texture = createWindowSheenTexture();

      expect(texture).toBeInstanceOf(THREE.DataTexture);
      expect(texture.image.width).toBe(64);
      expect(texture.image.height).toBe(64);
      expect(texture.image.data).toBeInstanceOf(Uint8Array);
      expect(texture.image.data.length).toBe(64 * 64 * 4);
      expect(texture.format).toBe(THREE.RGBAFormat);
      expect(texture.minFilter).toBe(THREE.LinearFilter);
      expect(texture.magFilter).toBe(THREE.LinearFilter);
      expect(texture.generateMipmaps).toBe(false);
      expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(texture.version).toBeGreaterThan(0);
      expect(createWindowSheenTexture()).toBe(texture);
    });

    it('draws bright blue-white reflection streaks and opaque alpha', () => {
      const { data } = createWindowSheenTexture().image;
      let hasBrightStreak = false;
      let allOpaque = true;

      for (let offset = 0; offset < data.length; offset += 4) {
        if (data[offset + 3] !== 255) allOpaque = false;
        if (
          data[offset] > 240 &&
          data[offset + 1] > 245 &&
          data[offset + 2] > 250
        ) {
          hasBrightStreak = true;
        }
      }

      expect(allOpaque).toBe(true);
      expect(hasBrightStreak).toBe(true);
    });
  });

  describe('createToonGradient', () => {
    it('creates a 3-step DataTexture with nearest filtering and no mipmaps', () => {
      const texture = createToonGradient(3);

      expect(texture).toBeInstanceOf(THREE.DataTexture);
      expect(texture.image.width).toBe(3);
      expect(texture.image.height).toBe(1);
      expect(texture.image.data.length).toBe(3 * 4);
      expect(texture.format).toBe(THREE.RGBAFormat);
      expect(texture.minFilter).toBe(THREE.NearestFilter);
      expect(texture.magFilter).toBe(THREE.NearestFilter);
      expect(texture.generateMipmaps).toBe(false);
      expect(texture.version).toBeGreaterThan(0);

      texture.dispose();
    });
  });

  describe('createToonMaterial', () => {
    it('returns a MeshToonMaterial with a gradient map, never Standard or Physical', () => {
      const material = createToonMaterial(EXTERIOR_PALETTE.trunk);

      expect(material).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(material.isMeshToonMaterial).toBe(true);
      expect(material.isMeshStandardMaterial).toBeUndefined();
      expect(material.isMeshPhysicalMaterial).toBeUndefined();
      expect(material.gradientMap).toBeInstanceOf(THREE.DataTexture);
      expect(material.gradientMap.image.width).toBe(3);
      expect(material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.trunk).getHex()
      );

      material.dispose();
    });

    it('emits lit windows but leaves concrete non-emissive', () => {
      const lit = createToonMaterial(EXTERIOR_PALETTE.window_lit, {
        paletteKey: 'window_lit'
      });
      const concrete = createToonMaterial(EXTERIOR_PALETTE.concrete, {
        paletteKey: 'concrete'
      });

      expect(lit).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(lit.emissive.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.window_lit).getHex()
      );
      expect(lit.emissive.getHex()).not.toBe(0x000000);
      expect(lit.emissiveIntensity).toBeCloseTo(0.8);
      expect(lit.paletteKey).toBeUndefined();

      expect(concrete.emissive.getHex()).toBe(0x000000);
      expect(concrete.emissiveIntensity).toBe(1);

      lit.dispose();
      concrete.dispose();
    });

    it('applies the shared sheen map only to window materials', () => {
      const dark = createToonMaterial(EXTERIOR_PALETTE.window_dark, {
        paletteKey: 'window_dark'
      });
      const lit = createToonMaterial(EXTERIOR_PALETTE.window_lit, {
        paletteKey: 'window_lit'
      });
      const concrete = createToonMaterial(EXTERIOR_PALETTE.concrete, {
        paletteKey: 'concrete'
      });
      const trunk = createToonMaterial(EXTERIOR_PALETTE.trunk, {
        paletteKey: 'trunk'
      });
      const roof = createToonMaterial(EXTERIOR_PALETTE.roof, {
        paletteKey: 'roof'
      });
      const sheen = createWindowSheenTexture();

      expect(dark.map).toBe(sheen);
      expect(lit.map).toBe(sheen);
      expect(lit.emissiveMap).toBe(sheen);
      expect(dark.emissiveMap).toBeNull();
      expect(lit.emissive.getHex()).not.toBe(0x000000);
      expect(lit.emissiveIntensity).toBeCloseTo(0.8);

      expect(concrete.map).toBeNull();
      expect(trunk.map).toBeNull();
      expect(roof.map).toBeNull();

      dark.dispose();
      lit.dispose();
      concrete.dispose();
      trunk.dispose();
      roof.dispose();
    });

    it('maps DL_Screen to soft emissive screen_green without the window sheen', () => {
      const root = new THREE.Group();
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Screen' })
      );
      root.add(screen);

      applyAestheticMaterials(root);

      expect(screen.material).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(screen.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.screen_green).getHex()
      );
      expect(screen.material.emissive.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.screen_green).getHex()
      );
      expect(screen.material.emissiveIntensity).toBeCloseTo(0.6);
      expect(screen.material.map).toBeNull();
      expect(screen.material.emissiveMap).toBeNull();
    });

    it('recognizes window materials from materialName as well as paletteKey', () => {
      const dark = createToonMaterial(EXTERIOR_PALETTE.window_dark, {
        materialName: 'DL_Window_Dark'
      });
      const lit = createToonMaterial(EXTERIOR_PALETTE.window_lit, {
        materialName: 'DL_Window_Lit'
      });
      const sheen = createWindowSheenTexture();

      expect(dark.map).toBe(sheen);
      expect(dark.emissiveMap).toBeNull();
      expect(lit.map).toBe(sheen);
      expect(lit.emissiveMap).toBe(sheen);
      expect(lit.emissive.getHex()).not.toBe(0x000000);

      dark.dispose();
      lit.dispose();
    });
  });

  describe('applyAestheticMaterials', () => {
    it('maps DL_Trunk and DL_Canopy to their palette colours', () => {
      const root = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Trunk' })
      );
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Canopy' })
      );
      root.add(trunk, canopy);

      const result = applyAestheticMaterials(root);

      expect(result).toBe(root);
      expect(trunk.material).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(trunk.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.trunk).getHex()
      );
      expect(canopy.material).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(canopy.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.canopy).getHex()
      );
      expect(trunk.material.map).toBeNull();
      expect(canopy.material.map).toBeNull();
    });

    it('maps DL_Concrete and DL_Roof to their palette colours', () => {
      const root = new THREE.Group();
      const concrete = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Concrete' })
      );
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Roof' })
      );
      root.add(concrete, roof);

      applyAestheticMaterials(root);

      expect(concrete.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.concrete).getHex()
      );
      expect(roof.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.roof).getHex()
      );
      expect(concrete.material.map).toBeNull();
      expect(roof.material.map).toBeNull();
    });

    it('maps DL_Window_Lit to an emissive toon material', () => {
      const root = new THREE.Group();
      const lit = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Window_Lit' })
      );
      const dark = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Window_Dark' })
      );
      root.add(lit, dark);

      applyAestheticMaterials(root);

      expect(lit.material).toBeInstanceOf(THREE.MeshToonMaterial);
      expect(lit.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.window_lit).getHex()
      );
      expect(lit.material.emissive.getHex()).not.toBe(0x000000);
      expect(lit.material.emissiveIntensity).toBeCloseTo(0.8);
      expect(lit.material.map).toBeInstanceOf(THREE.DataTexture);
      expect(lit.material.emissiveMap).toBe(lit.material.map);

      expect(dark.material.color.getHex()).toBe(
        new THREE.Color(EXTERIOR_PALETTE.window_dark).getHex()
      );
      expect(dark.material.emissive.getHex()).toBe(0x000000);
      expect(dark.material.map).toBeInstanceOf(THREE.DataTexture);
      expect(dark.material.map).toBe(lit.material.map);
      expect(dark.material.emissiveMap).toBeNull();
    });

    it('falls back to concrete when a material name is missing or unknown', () => {
      const root = new THREE.Group();
      const unnamed = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial()
      );
      const unknown = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'Unknown_Material' })
      );
      root.add(unnamed, unknown);

      applyAestheticMaterials(root);

      const concreteHex = new THREE.Color(EXTERIOR_PALETTE.concrete).getHex();
      expect(unnamed.material.color.getHex()).toBe(concreteHex);
      expect(unknown.material.color.getHex()).toBe(concreteHex);
    });

    it('disposes the replaced materials after traversal', () => {
      const oldMaterial = new THREE.MeshLambertMaterial({ name: 'DL_Concrete' });
      const disposeSpy = vi.spyOn(oldMaterial, 'dispose');
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), oldMaterial);

      applyAestheticMaterials(mesh);

      expect(disposeSpy).toHaveBeenCalledTimes(1);
      expect(mesh.material).not.toBe(oldMaterial);
      expect(mesh.material).toBeInstanceOf(THREE.MeshToonMaterial);
    });

    it('adds an outline only when outline is true', () => {
      const withOutline = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Concrete' })
      );
      const withoutOutline = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ name: 'DL_Trunk' })
      );

      applyAestheticMaterials(withOutline, { outline: true });
      applyAestheticMaterials(withoutOutline);

      expect(
        withOutline.children.filter((child) => child.userData.isOutline).length
      ).toBe(1);
      expect(
        withoutOutline.children.filter((child) => child.userData.isOutline).length
      ).toBe(0);
    });
  });
});
