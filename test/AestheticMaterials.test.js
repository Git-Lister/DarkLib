import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  createToonGradient,
  createToonMaterial,
  applyAestheticMaterials
} from '../src/engine/map/AestheticMaterials.js';
import { EXTERIOR_PALETTE } from '../src/engine/map/AestheticPalette.js';

describe('AestheticMaterials', () => {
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
