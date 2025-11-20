import { createVesselTextures } from './vessels.textures';

describe('Vessel textures', () => {
  it('should create hull and deck textures', () => {
    const t = createVesselTextures();
    expect(t).toBeTruthy();
    expect(t.hull).toBeTruthy();
    expect(t.deck).toBeTruthy();
    // basic surface checks
    expect((t.hull as any).image || (t.hull as any).image !== undefined).toBeTruthy();
    expect((t.deck as any).image || (t.deck as any).image !== undefined).toBeTruthy();
  });
});

