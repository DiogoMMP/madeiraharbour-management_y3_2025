import { createWarehouseTextures } from './warehouses.textures';

describe('Warehouse textures', () => {
  it('should create metal, wall and concrete textures', () => {
    const t = createWarehouseTextures();
    expect(t).toBeTruthy();
    expect(t.metal).toBeTruthy();
    expect(t.wall).toBeTruthy();
    expect(t.concrete).toBeTruthy();
  });
});
