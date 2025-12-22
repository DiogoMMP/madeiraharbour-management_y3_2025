import { OperationType, OperationTypeEnum, OPERATION_TYPE_ORDER } from '../../../../../domain/OperationPlan/ValueObjects/OperationType.js';

describe('OperationType', () => {
  describe('create', () => {
    it('should create valid OperationType for Preparing', () => {
      const result = OperationType.create('Preparing');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe(OperationTypeEnum.Preparing);
    });

    it('should create valid OperationType for Unloading', () => {
      const result = OperationType.create('Unloading');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe(OperationTypeEnum.Unloading);
    });

    it('should create valid OperationType for Loading', () => {
      const result = OperationType.create('Loading');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe(OperationTypeEnum.Loading);
    });

    it('should reject invalid operation type', () => {
      const result = OperationType.create('InvalidType');
      expect(result.isFailure).toBe(true);
      expect(result.error).toContain('Unsupported operation type');
    });

    it('should reject null operation type', () => {
      const result = OperationType.create(null as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject undefined operation type', () => {
      const result = OperationType.create(undefined as any);
      expect(result.isFailure).toBe(true);
    });

    it('should reject empty string', () => {
      const result = OperationType.create('');
      expect(result.isFailure).toBe(true);
    });

    it('should trim whitespace', () => {
      const result = OperationType.create('  Loading  ');
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe(OperationTypeEnum.Loading);
    });
  });

  describe('order', () => {
    it('should return correct order for Preparing (1)', () => {
      const operationType = OperationType.create('Preparing').getValue();
      expect(operationType.order).toBe(1);
    });

    it('should return correct order for Unloading (2)', () => {
      const operationType = OperationType.create('Unloading').getValue();
      expect(operationType.order).toBe(2);
    });

    it('should return correct order for Loading (3)', () => {
      const operationType = OperationType.create('Loading').getValue();
      expect(operationType.order).toBe(3);
    });
  });

  describe('isSupported', () => {
    it('should return true for supported types', () => {
      expect(OperationType.isSupported('Preparing')).toBe(true);
      expect(OperationType.isSupported('Unloading')).toBe(true);
      expect(OperationType.isSupported('Loading')).toBe(true);
    });

    it('should return false for unsupported types', () => {
      expect(OperationType.isSupported('InvalidType')).toBe(false);
      expect(OperationType.isSupported('')).toBe(false);
    });
  });

  describe('supportedTypes', () => {
    it('should return all supported operation types', () => {
      const types = OperationType.supportedTypes();
      expect(types).toContain('Preparing');
      expect(types).toContain('Unloading');
      expect(types).toContain('Loading');
      expect(types).toHaveLength(3);
    });
  });

  describe('OPERATION_TYPE_ORDER', () => {
    it('should have correct order values', () => {
      expect(OPERATION_TYPE_ORDER[OperationTypeEnum.Preparing]).toBe(1);
      expect(OPERATION_TYPE_ORDER[OperationTypeEnum.Unloading]).toBe(2);
      expect(OPERATION_TYPE_ORDER[OperationTypeEnum.Loading]).toBe(3);
    });
  });

  describe('toString', () => {
    it('should return the operation type value as string', () => {
      const loading = OperationType.create('Loading').getValue();
      expect(loading.toString()).toBe('Loading');
    });
  });

  describe('value comparison', () => {
    it('Preparing has lower order than Unloading', () => {
      const preparing = OperationType.create('Preparing').getValue();
      const unloading = OperationType.create('Unloading').getValue();
      expect(preparing.order < unloading.order).toBe(true);
    });

    it('Unloading has lower order than Loading', () => {
      const unloading = OperationType.create('Unloading').getValue();
      const loading = OperationType.create('Loading').getValue();
      expect(unloading.order < loading.order).toBe(true);
    });

    it('Preparing has lower order than Loading', () => {
      const preparing = OperationType.create('Preparing').getValue();
      const loading = OperationType.create('Loading').getValue();
      expect(preparing.order < loading.order).toBe(true);
    });
  });
});

