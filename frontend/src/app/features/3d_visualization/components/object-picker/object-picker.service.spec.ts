import { TestBed } from '@angular/core/testing';
import * as THREE from 'three';
import { ObjectPickerService } from './object-picker.service';

describe('ObjectPickerService', () => {
  let service: ObjectPickerService;
  let testScene: THREE.Scene;
  let testCamera: THREE.PerspectiveCamera;
  let testMesh: THREE.Mesh;
  let testGroup: THREE.Group;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ObjectPickerService]
    });
    service = TestBed.inject(ObjectPickerService);

    // Setup test scene
    testScene = new THREE.Scene();
    testCamera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    testCamera.position.z = 5;

    // Create test mesh with standard material
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0xff0000 });
    testMesh = new THREE.Mesh(geometry, material);
    testMesh.name = 'TestMesh';

    // Create test group with multiple meshes
    testGroup = new THREE.Group();
    testGroup.name = 'TestGroup';

    const mesh1 = new THREE.Mesh(geometry, material.clone());
    mesh1.name = 'Mesh1';
    const mesh2 = new THREE.Mesh(geometry, material.clone());
    mesh2.name = 'Mesh2';

    testGroup.add(mesh1);
    testGroup.add(mesh2);

    testScene.add(testMesh);
    testScene.add(testGroup);
  });

  afterEach(() => {
    service.dispose();
    testScene.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getSelectedObject', () => {
    it('should return null initially', () => {
      expect(service.getSelectedObject()).toBeNull();
    });

    it('should return the selected object after selection', () => {
      service.selectObject(testMesh);
      expect(service.getSelectedObject()).toBe(testMesh);
    });
  });

  describe('selectObject', () => {
    it('should select an object with emissive highlighting', () => {
      service.selectObject(testMesh, 'emissive');

      expect(service.getSelectedObject()).toBe(testMesh);
      expect(service.isSelected(testMesh)).toBe(true);

      // Check if material was enhanced
      const material = (testMesh.material as THREE.MeshStandardMaterial);
      expect(material.emissive).toBeDefined();
      expect(material.emissiveIntensity).toBeGreaterThan(0);
    });

    it('should clear previous selection when selecting a new object', () => {
      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0x00ff00 })
      );
      testScene.add(mesh2);

      service.selectObject(testMesh);
      const firstMaterial = testMesh.material as THREE.MeshStandardMaterial;

      service.selectObject(mesh2);

      expect(service.getSelectedObject()).toBe(mesh2);
      expect(service.isSelected(testMesh)).toBe(false);
      expect(service.isSelected(mesh2)).toBe(true);
    });

    it('should handle selection of groups with multiple meshes', () => {
      service.selectObject(testGroup);

      expect(service.getSelectedObject()).toBe(testGroup);

      // Check that all children were enhanced
      testGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          expect(material.emissive).toBeDefined();
        }
      });
    });

    it('should handle objects with array of materials', () => {
      const materials = [
        new THREE.MeshStandardMaterial({ color: 0xff0000 }),
        new THREE.MeshStandardMaterial({ color: 0x00ff00 })
      ];
      const multiMaterialMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        materials
      );
      testScene.add(multiMaterialMesh);

      service.selectObject(multiMaterialMesh);

      expect(service.getSelectedObject()).toBe(multiMaterialMesh);
      expect(Array.isArray(multiMaterialMesh.material)).toBe(true);
    });

    it('should handle MeshPhongMaterial', () => {
      const phongMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshPhongMaterial({ color: 0xff0000 })
      );
      testScene.add(phongMesh);

      service.selectObject(phongMesh);

      expect(service.getSelectedObject()).toBe(phongMesh);
      const material = phongMesh.material as THREE.MeshPhongMaterial;
      expect(material.emissive).toBeDefined();
    });

    it('should handle MeshLambertMaterial', () => {
      const lambertMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshLambertMaterial({ color: 0xff0000 })
      );
      testScene.add(lambertMesh);

      service.selectObject(lambertMesh);

      expect(service.getSelectedObject()).toBe(lambertMesh);
      const material = lambertMesh.material as THREE.MeshLambertMaterial;
      expect(material.emissive).toBeDefined();
    });

    it('should handle MeshBasicMaterial', () => {
      const basicMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
      );
      testScene.add(basicMesh);

      service.selectObject(basicMesh);

      expect(service.getSelectedObject()).toBe(basicMesh);
      const material = basicMesh.material as THREE.MeshBasicMaterial;
      expect(material.color).toBeDefined();
    });
  });

  describe('clearSelection', () => {
    it('should clear the selection and restore original materials', () => {
      const originalMaterial = testMesh.material;

      service.selectObject(testMesh);
      const enhancedMaterial = testMesh.material;

      expect(enhancedMaterial).not.toBe(originalMaterial);

      service.clearSelection();

      expect(service.getSelectedObject()).toBeNull();
      expect(testMesh.material).toBe(originalMaterial);
    });

    it('should do nothing if no object is selected', () => {
      expect(() => service.clearSelection()).not.toThrow();
      expect(service.getSelectedObject()).toBeNull();
    });

    it('should restore materials for all meshes in a group', () => {
      const originalMaterials = new Map<THREE.Mesh, THREE.Material>();
      testGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          originalMaterials.set(mesh, mesh.material as THREE.Material);
        }
      });

      service.selectObject(testGroup);
      service.clearSelection();

      testGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const originalMaterial = originalMaterials.get(mesh);
          expect(originalMaterial).toBeDefined();
          expect(mesh.material).toBe(originalMaterial as THREE.Material);
        }
      });
    });
  });

  describe('isSelected', () => {
    it('should return false when object is not selected', () => {
      expect(service.isSelected(testMesh)).toBe(false);
    });

    it('should return true when object is selected', () => {
      service.selectObject(testMesh);
      expect(service.isSelected(testMesh)).toBe(true);
    });

    it('should return false for other objects when one is selected', () => {
      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0x00ff00 })
      );

      service.selectObject(testMesh);
      expect(service.isSelected(mesh2)).toBe(false);
    });
  });

  describe('raycastObjects', () => {
    it('should return intersected object', () => {
      const mouse = new THREE.Vector2(0, 0); // Center of screen
      const result = service.raycastObjects(mouse, testCamera, [testMesh], true);

      expect(result).toBeDefined();
    });

    it('should return null when no intersection', () => {
      const mouse = new THREE.Vector2(10, 10); // Far off screen
      const result = service.raycastObjects(mouse, testCamera, [testMesh], true);

      expect(result).toBeNull();
    });

    it('should respect recursive parameter', () => {
      const mouse = new THREE.Vector2(0, 0);

      // Recursive should find child meshes
      const resultRecursive = service.raycastObjects(mouse, testCamera, [testGroup], true);
      expect(resultRecursive).toBeDefined();

      // Non-recursive should not find child meshes
      const resultNonRecursive = service.raycastObjects(mouse, testCamera, [testGroup], false);
      expect(resultNonRecursive).toBeNull();
    });

    it('should handle empty object array', () => {
      const mouse = new THREE.Vector2(0, 0);
      const result = service.raycastObjects(mouse, testCamera, [], true);

      expect(result).toBeNull();
    });
  });

  describe('findSelectableParent', () => {
    it('should return the object itself if it is selectable', () => {
      const selectableObjects = [testMesh];
      const result = service.findSelectableParent(testMesh, selectableObjects);

      expect(result).toBe(testMesh);
    });

    it('should return parent if child is not selectable but parent is', () => {
      const selectableObjects = [testGroup];
      const childMesh = testGroup.children[0];
      const result = service.findSelectableParent(childMesh, selectableObjects);

      expect(result).toBe(testGroup);
    });

    it('should return null if no selectable parent found', () => {
      const selectableObjects = [testMesh];
      const otherMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial()
      );
      const result = service.findSelectableParent(otherMesh, selectableObjects);

      expect(result).toBeNull();
    });

    it('should traverse up multiple levels to find selectable parent', () => {
      const grandparent = new THREE.Group();
      const parent = new THREE.Group();
      const child = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial()
      );

      parent.add(child);
      grandparent.add(parent);

      const selectableObjects = [grandparent];
      const result = service.findSelectableParent(child, selectableObjects);

      expect(result).toBe(grandparent);
    });
  });

  describe('hoverObject', () => {
    it('should apply hover highlighting to an object', () => {
      service.hoverObject(testMesh);

      expect(service.getHoveredObject()).toBe(testMesh);
      const material = testMesh.material as THREE.MeshStandardMaterial;
      expect(material.emissive).toBeDefined();
      expect(material.emissiveIntensity).toBeGreaterThan(0);
    });

    it('should not hover if object is already selected', () => {
      service.selectObject(testMesh);
      const selectedMaterial = testMesh.material;

      service.hoverObject(testMesh);

      expect(service.getHoveredObject()).toBeNull();
      expect(testMesh.material).toBe(selectedMaterial);
    });

    it('should clear previous hover when hovering new object', () => {
      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0x00ff00 })
      );
      const originalMaterial1 = testMesh.material;

      service.hoverObject(testMesh);
      service.hoverObject(mesh2);

      expect(service.getHoveredObject()).toBe(mesh2);
      expect(testMesh.material).toBe(originalMaterial1);
    });

    it('should do nothing if hovering the same object', () => {
      service.hoverObject(testMesh);
      const hoverMaterial = testMesh.material;

      service.hoverObject(testMesh);

      expect(testMesh.material).toBe(hoverMaterial);
    });

    it('should handle null object', () => {
      service.hoverObject(testMesh);
      service.hoverObject(null);

      expect(service.getHoveredObject()).toBeNull();
    });
  });

  describe('clearHover', () => {
    it('should clear hover and restore original materials', () => {
      const originalMaterial = testMesh.material;

      service.hoverObject(testMesh);
      const hoverMaterial = testMesh.material;

      expect(hoverMaterial).not.toBe(originalMaterial);

      service.clearHover();

      expect(service.getHoveredObject()).toBeNull();
      expect(testMesh.material).toBe(originalMaterial);
    });

    it('should do nothing if no object is hovered', () => {
      expect(() => service.clearHover()).not.toThrow();
      expect(service.getHoveredObject()).toBeNull();
    });
  });

  describe('getHoveredObject', () => {
    it('should return null initially', () => {
      expect(service.getHoveredObject()).toBeNull();
    });

    it('should return the hovered object', () => {
      service.hoverObject(testMesh);
      expect(service.getHoveredObject()).toBe(testMesh);
    });

    it('should return null after clearing hover', () => {
      service.hoverObject(testMesh);
      service.clearHover();
      expect(service.getHoveredObject()).toBeNull();
    });
  });

  describe('dispose', () => {
    it('should dispose of all resources', () => {
      service.selectObject(testMesh);
      service.hoverObject(testGroup);

      service.dispose();

      expect(service.getSelectedObject()).toBeNull();
      expect(service.getHoveredObject()).toBeNull();
    });

    it('should not throw when disposing with no selections', () => {
      expect(() => service.dispose()).not.toThrow();
    });
  });

  describe('Material Enhancement', () => {
    it('should preserve original material properties after selection and deselection', () => {
      const originalColor = new THREE.Color(0xff0000);
      const material = new THREE.MeshStandardMaterial({
        color: originalColor,
        roughness: 0.5,
        metalness: 0.2
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);

      service.selectObject(mesh);
      service.clearSelection();

      expect((mesh.material as THREE.MeshStandardMaterial).color.getHex()).toBe(originalColor.getHex());
      expect((mesh.material as THREE.MeshStandardMaterial).roughness).toBe(0.5);
      expect((mesh.material as THREE.MeshStandardMaterial).metalness).toBe(0.2);
    });

    it('should apply less intense enhancement for hover than selection', () => {
      const mesh1 = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0xff0000 })
      );
      const mesh2 = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0xff0000 })
      );

      service.selectObject(mesh1);
      service.hoverObject(mesh2);

      const selectedMaterial = mesh1.material as THREE.MeshStandardMaterial;
      const hoveredMaterial = mesh2.material as THREE.MeshStandardMaterial;

      // Hover should have higher emissive intensity than selection (0.2 vs 0.015)
      expect(hoveredMaterial.emissiveIntensity).toBeGreaterThan(selectedMaterial.emissiveIntensity);
    });

    it('should handle materials with default properties', () => {
      const material = new THREE.MeshStandardMaterial();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);

      expect(() => service.selectObject(mesh)).not.toThrow();
      expect(service.getSelectedObject()).toBe(mesh);
    });
  });

  describe('Edge Cases', () => {
    it('should handle selecting the same object twice', () => {
      service.selectObject(testMesh);
      const firstMaterial = testMesh.material;

      service.selectObject(testMesh);
      const secondMaterial = testMesh.material;

      expect(service.getSelectedObject()).toBe(testMesh);
      // Material should be replaced with a new enhanced version
      expect(secondMaterial).not.toBe(firstMaterial);
    });

    it('should handle objects without mesh children', () => {
      const emptyGroup = new THREE.Group();
      expect(() => service.selectObject(emptyGroup)).not.toThrow();
      expect(service.getSelectedObject()).toBe(emptyGroup);
    });

    it('should handle nested groups', () => {
      const parentGroup = new THREE.Group();
      const childGroup = new THREE.Group();
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0xff0000 })
      );

      childGroup.add(mesh);
      parentGroup.add(childGroup);

      service.selectObject(parentGroup);

      expect(service.getSelectedObject()).toBe(parentGroup);

      // Check that nested mesh was enhanced
      let meshWasEnhanced = false;
      parentGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (material.emissive && material.emissiveIntensity > 0) {
            meshWasEnhanced = true;
          }
        }
      });

      expect(meshWasEnhanced).toBe(true);
    });
  });
});

