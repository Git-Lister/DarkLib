import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createOutlineMaterial,
  addInvertedHullOutline
} from '../src/engine/map/Outline.js';
import { applyAestheticMaterials } from '../src/engine/map/AestheticMaterials.js';
import { EXTERIOR_PALETTE } from '../src/engine/map/AestheticPalette.js';

const makeMesh = () =>
  new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ name: 'DL_Concrete' })
  );

describe('Outline', () => {
  it('createOutlineMaterial returns a dark BackSide MeshBasicMaterial with no texture', () => {
    const material = createOutlineMaterial();

    expect(material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(material.side).toBe(THREE.BackSide);
    expect(material.color.getHex()).toBe(
      new THREE.Color(EXTERIOR_PALETTE.outline).getHex()
    );
    expect(material.map).toBeNull();

    material.dispose();
  });

  it('adds one BackSide outline child that shares geometry and is scaled 1.02', () => {
    const mesh = makeMesh();
    mesh.name = 'Library_Main';

    addInvertedHullOutline(mesh);

    expect(mesh.children.length).toBe(1);
    const outline = mesh.children[0];
    expect(outline).toBeInstanceOf(THREE.Mesh);
    expect(outline.material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(outline.material.side).toBe(THREE.BackSide);
    expect(outline.geometry).toBe(mesh.geometry);
    expect(outline.scale.x).toBe(1.02);
    expect(outline.scale.y).toBe(1.02);
    expect(outline.scale.z).toBe(1.02);
    expect(outline.name).toBe('Library_Main_Outline');
    expect(outline.userData.isOutline).toBe(true);
  });

  it('disables raycasting on the outline child', () => {
    const mesh = makeMesh();
    addInvertedHullOutline(mesh);
    const outline = mesh.children[0];

    const raycaster = new THREE.Raycaster();
    const intersects = [];
    outline.raycast(raycaster, intersects);

    expect(intersects.length).toBe(0);
    expect(outline.raycast).not.toBe(THREE.Mesh.prototype.raycast);
  });

  it('is idempotent and does not duplicate the outline', () => {
    const mesh = makeMesh();

    addInvertedHullOutline(mesh);
    addInvertedHullOutline(mesh);

    expect(mesh.children.length).toBe(1);
    expect(
      mesh.children.filter((child) => child.userData.isOutline).length
    ).toBe(1);
  });

  it('does not outline a mesh that is itself an outline', () => {
    const mesh = makeMesh();
    const outline = addInvertedHullOutline(mesh);

    addInvertedHullOutline(outline);

    expect(outline.children.length).toBe(0);
    expect(mesh.children.length).toBe(1);
  });

  it('a tree with outline: false gets no outline child', () => {
    const tree = new THREE.Group();
    const mesh = makeMesh();
    mesh.name = 'Tree';
    mesh.material.name = 'DL_Trunk';
    tree.add(mesh);

    applyAestheticMaterials(tree, { outline: false });

    expect(mesh.children.length).toBe(0);
    expect(
      tree.children.filter((child) => child.userData.isOutline).length
    ).toBe(0);
  });
});
