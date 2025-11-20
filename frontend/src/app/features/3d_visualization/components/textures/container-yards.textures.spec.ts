import { createContainerYardTextures } from './container-yards.textures';

describe('Container yard textures', () => {
  it('should create ground and containerStripe textures', () => {
    const t = createContainerYardTextures();
    expect(t).toBeTruthy();
    expect(t.ground).toBeTruthy();
    expect(t.containerStripe).toBeTruthy();
  });
});

