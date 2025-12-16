import * as THREE from 'three';
import { of } from 'rxjs';
import { ColorVesselStatus } from './color-vessel-status';

describe('ColorVesselStatus', () => {
  it('does nothing when no vessels present in rootGroup', async () => {
    const root = new THREE.Group();
    const svc = { GetVesselStatus: jasmine.createSpy('GetVesselStatus').and.returnValue(of({ operationalStatus: 'OPERATIONAL_STATUS.UNLOADING' })) } as any;
    const cvs = new ColorVesselStatus(root, svc, 'file1', 1000);

    // call private method directly to avoid timers (allowed for unit tests)
    await (cvs as any).fetchAndApply();

    expect(svc.GetVesselStatus).not.toHaveBeenCalled();
  });

  it('applies color to vessel meshes and updates userData.operationalStatus', async () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000 }));
    const vessel = new THREE.Group();
    (vessel as any).userData = { kind: 'vessel', id: 'V1' };
    vessel.add(mesh);

    const root = new THREE.Group();
    root.add(vessel);

    const svc = { GetVesselStatus: jasmine.createSpy('GetVesselStatus').and.callFake((_file: string, id: string) => {
      expect(id).toBe('V1');
      return of({ operationalStatus: 'OPERATIONAL_STATUS.UNLOADING' });
    }) } as any;

    const cvs = new ColorVesselStatus(root, svc, 'file1', 1000);

    const originalMaterial = mesh.material;

    await (cvs as any).fetchAndApply();

    // material should have been replaced with a cloned/modified material
    expect(mesh.material).not.toBe(originalMaterial);

    const expectedColor = new THREE.Color('#FFC107');
    const mat: any = mesh.material;
    // either color or emissive may have been set; check at least one matches expected
    const hasColorMatch = mat.color && mat.color.equals && mat.color.equals(expectedColor);
    const hasEmissiveMatch = mat.emissive && mat.emissive.equals && mat.emissive.equals(expectedColor);
    expect(hasColorMatch || hasEmissiveMatch).toBeTrue();

    // userData should be updated
    expect(((vessel as any).userData || {}).operationalStatus).toBe('OPERATIONAL_STATUS.UNLOADING');
  });

  it('restores original material when status becomes empty', async () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x123456 }));
    const vessel = new THREE.Group();
    (vessel as any).userData = { kind: 'vessel', id: 'V2' };
    vessel.add(mesh);

    const root = new THREE.Group();
    root.add(vessel);

    const svc = {
      GetVesselStatus: jasmine.createSpy('GetVesselStatus')
        .and.callFake((_file: string, _id: string) => of({ operationalStatus: 'OPERATIONAL_STATUS.LOADING' }))
    } as any;

    const cvs = new ColorVesselStatus(root, svc, 'file1', 1000);

    const original = mesh.material;
    await (cvs as any).fetchAndApply();

    // ensure applied
    expect(mesh.material).not.toBe(original);

    // change service to return empty status now
    svc.GetVesselStatus.and.callFake((_file: string, _id: string) => of({ operationalStatus: '' }));

    // call update again
    await (cvs as any).fetchAndApply();

    // material should be restored to original reference
    expect(mesh.material).toBe(original);
    // userData operationalStatus should be empty/undefined after restore
    expect(((vessel as any).userData || {}).operationalStatus === '' || ((vessel as any).userData || {}).operationalStatus === undefined).toBeTrue();
  });
});

