import { createDockTextures } from './docks.textures';

describe('Dock textures', () => {
  it('should create planks and concrete textures', () => {
    const t = createDockTextures();
    expect(t).toBeTruthy();
    expect(t.planks).toBeTruthy();
    expect(t.concrete).toBeTruthy();
  });
});

