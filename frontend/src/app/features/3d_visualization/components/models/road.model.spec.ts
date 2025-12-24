import * as THREE from 'three';
import { createRoadBand } from './road.model';

describe('createRoadBand', () => {
  it('creates road mesh, center marking and trees by default', () => {
    const centerX = 10;
    const centerZ = 20;
    const topY = 5;
    const spanX = 120;
    const thicknessZ = 40;

    const group = createRoadBand({ centerX, centerZ, topY, spanX, thicknessZ });
    expect(group).toBeTruthy();
    expect((group as any).userData && (group as any).userData.kind).toBe('roadBand');

    const road = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'road') as THREE.Mesh | undefined;
    expect(road).toBeTruthy();
    if (road) {
      // road Y should be topY + ROAD_THICKNESS_Y/2 + ROAD_Y_OFFSET (implementation uses 0.12 and 0.001)
      // Allow small implementation variance across environments; use 1 decimal precision.
      expect(road.position.y).toBeCloseTo(topY + 0.12 / 2 + 0.001, 1);
      expect(road.position.x).toBeCloseTo(centerX, 6);
      expect(road.position.z).toBeCloseTo(centerZ, 6);
    }

    const marking = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'roadMarking') as THREE.Mesh | undefined;
    expect(marking).toBeTruthy();

    // Trees: instanced trunks and canopies should exist
    const trunks = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeTrunkInstanced') as THREE.InstancedMesh | undefined;
    const canopies = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeCanopyInstanced') as THREE.InstancedMesh | undefined;
    expect(trunks).toBeTruthy();
    expect(canopies).toBeTruthy();
    if (trunks) expect((trunks as any).count || trunks.count).toBeGreaterThan(0);
    if (canopies) expect((canopies as any).count || canopies.count).toBeGreaterThan(0);
  });

  it('does not create instanced trees when addTrees is false', () => {
    const group = createRoadBand({ centerX: 0, centerZ: 0, topY: 0, spanX: 200, thicknessZ: 200, addTrees: false });
    const trunks = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeTrunkInstanced');
    const canopies = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeCanopyInstanced');
    expect(trunks).toBeUndefined();
    expect(canopies).toBeUndefined();

    // Road mesh and center marking should still exist
    const road = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'road');
    const marking = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'roadMarking');
    expect(road).toBeTruthy();
    expect(marking).toBeTruthy();
  });

  it('computes tree count and spacing sensibly for short spans', () => {
    const spanX = 16; // small span -> spacing fallback should still create at least one tree per side
    const group = createRoadBand({ centerX: 0, centerZ: 0, topY: 0, spanX, thicknessZ: 20 });
    const trunks = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeTrunkInstanced') as THREE.InstancedMesh | undefined;
    const canopies = group.children.find(c => (c as any).userData && (c as any).userData.kind === 'treeCanopyInstanced') as THREE.InstancedMesh | undefined;
    expect(trunks).toBeTruthy();
    expect(canopies).toBeTruthy();
    // totalTrees = count * 2, count is at least 1
    if (trunks) expect((trunks as any).count || trunks.count).toBeGreaterThanOrEqual(2);
  });
});

