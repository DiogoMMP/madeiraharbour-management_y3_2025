import type { Request, Response, NextFunction } from 'express';
import { Service, Inject } from 'typedi';
import type IVveController from './IControllers/IVveController.js';
import type IVveService from '../services/IServices/IVveService.js';
import type IVVNService from '../services/IServices/IVVNService.js';
import type { IVveInputDTO } from '../dto/IVveDTO.js';

@Service()
export default class VveController implements IVveController {
  constructor(
    @Inject('VveService') private vveService: IVveService,
    @Inject('VVNService') private vvnService: IVVNService,
    @Inject('logger') private logger: any
  ) {}

  /**
   * POST /vessel-visit-executions
   * Creates a new Vessel Visit Execution (VVE) when a vessel arrives
   * Automatically extracts userId from authenticated user
   * Validates that the VVN exists and is approved
   */
  public async createVve(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.info('VveController: Creating new VVE for VVN: %s', req.body.vvnId);

      // Validate VVN ID is provided
      if (!req.body.vvnId || req.body.vvnId.trim().length === 0) {
        return res.status(400).json({
          error: 'VVN ID is required to create a VVE'
        });
      }

      // Validate arrival time is provided
      if (!req.body.arrivalTime) {
        return res.status(400).json({
          error: 'Arrival time is required'
        });
      }

      // Validate that the VVN exists by fetching from C# backend
      this.logger.debug('VveController: Validating VVN exists: %s', req.body.vvnId);
      const allVvnsResult = await this.vvnService.getAllVVNs();

      if (allVvnsResult.isFailure) {
        this.logger.error('VveController: Failed to fetch VVNs from main backend: %s', allVvnsResult.error);
        return res.status(503).json({
          error: 'Unable to validate VVN. Main backend service unavailable.',
          details: allVvnsResult.error
        });
      }

      const allVvns = allVvnsResult.getValue();
      const vvnExists = allVvns.some(vvn => vvn.vvnId === req.body.vvnId);

      if (!vvnExists) {
        this.logger.warn('VveController: VVN not found: %s', req.body.vvnId);
        return res.status(404).json({
          error: `Vessel Visit Notification '${req.body.vvnId}' not found`
        });
      }

      // Check if VVN is approved (optional but recommended)
      const vvn = allVvns.find(v => v.vvnId === req.body.vvnId);
      if (vvn && vvn.status && vvn.status.toLowerCase() !== 'approved') {
        this.logger.warn('VveController: VVN is not approved: %s (status: %s)', req.body.vvnId, vvn.status);
        return res.status(400).json({
          error: `VVN '${req.body.vvnId}' is not approved. Current status: ${vvn.status}`,
          suggestion: 'Only approved VVNs can have execution records created.'
        });
      }

      // Extract vessel IMO from VVN (AC requirement: vessel identifier must be recorded)
      const vesselIMO = vvn?.imo || vvn?.vesselIMO;
      if (!vesselIMO) {
        this.logger.error('VveController: VVN does not have vessel IMO: %s', req.body.vvnId);
        return res.status(400).json({
          error: `VVN '${req.body.vvnId}' does not have a valid vessel identifier (IMO)`
        });
      }

      // Build input DTO with extracted userName and vesselIMO
      const inputDTO: IVveInputDTO = {
        vvnId: req.body.vvnId,
        vesselIMO: vesselIMO,
        arrivalTime: new Date(req.body.arrivalTime),
        userId: req.body.userId, // Store user name in userId field
        status: req.body.status || 'InProgress' // Default to InProgress as per acceptance criteria
      };

      this.logger.debug('VveController: Creating VVE with data: %o', {
        vvnId: inputDTO.vvnId,
        vesselIMO: inputDTO.vesselIMO,
        userName: inputDTO.userId, // userId field contains the user name
        status: inputDTO.status
      });

      const result = await this.vveService.createVve(inputDTO);

      if (result.isFailure) {
        this.logger.error('VveController: Failed to create VVE: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const createdVve = result.getValue();
      this.logger.info('VveController: Successfully created VVE: %s for VVN: %s (Vessel: %s)', createdVve.vveId, createdVve.vvnId, createdVve.vesselIMO);

      return res.status(201).json({
        message: 'Vessel Visit Execution created successfully',
        data: createdVve
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error creating VVE: %o', e);
      next(e);
    }
  }

  /**
   * GET /vessel-visit-executions/:id
   * Gets a specific VVE by its ID
   */
  public async getVveById(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'VVE ID is required' });
      }

      this.logger.debug('VveController: Fetching VVE by ID: %s', id);
      const result = await this.vveService.getVveById(id);

      if (result.isFailure) {
        this.logger.warn('VveController: VVE not found: %s', id);
        return res.status(404).json({ error: result.error });
      }

      return res.status(200).json(result.getValue());
    } catch (e) {
      this.logger.error('VveController: Error fetching VVE by ID: %o', e);
      next(e);
    }
  }

  /**
   * GET /vessel-visit-executions
   * Gets all VVEs with optional filtering
   */
  public async getAllVves(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      this.logger.debug('VveController: Fetching all VVEs');
      const result = await this.vveService.getAllVves();

      if (result.isFailure) {
        this.logger.error('VveController: Error fetching all VVEs: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const vves = result.getValue();
      this.logger.info('VveController: Retrieved %d VVEs', vves.length);

      return res.status(200).json({
        count: vves.length,
        data: vves
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error fetching VVEs: %o', e);
      next(e);
    }
  }

  /**
   * GET /vessel-visit-executions/by-vvn/:vvnId
   * Gets all VVEs associated with a specific VVN
   */
  public async getVvesByVvnId(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vvnId = req.params.vvnId;
      if (!vvnId) {
        return res.status(400).json({ error: 'VVN ID is required' });
      }

      this.logger.debug('VveController: Fetching VVEs for VVN: %s', vvnId);
      const result = await this.vveService.getVvesByVvnId(vvnId);

      if (result.isFailure) {
        this.logger.error('VveController: Error fetching VVEs by VVN ID: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const vves = result.getValue();
      this.logger.info('VveController: Found %d VVEs for VVN: %s', vves.length, vvnId);

      return res.status(200).json({
        vvnId: vvnId,
        count: vves.length,
        data: vves
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error fetching VVEs by VVN: %o', e);
      next(e);
    }
  }

  /**
   * PUT /vessel-visit-executions/:id/complete
   * Marks a VVE as completed
   */
  public async completeVve(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'VVE ID is required' });
      }

      this.logger.info('VveController: Marking VVE as completed: %s', id);
      const result = await this.vveService.updateVveStatus(id, 'Completed');

      if (result.isFailure) {
        this.logger.error('VveController: Failed to complete VVE: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const updatedVve = result.getValue();
      this.logger.info('VveController: Successfully completed VVE: %s', id);

      return res.status(200).json({
        message: 'Vessel Visit Execution marked as completed',
        data: updatedVve
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error completing VVE: %o', e);
      next(e);
    }
  }

  /**
   * PATCH /vessel-visit-executions/:vveId/berth-info
   * Updates the berth information for a specific VesselVisitExecution
   */
  public async updateBerthInfo(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vveId = req.params.vveId;
      const { dockId, actualArrive, userId, notes } = req.body;

      if (!vveId) {
        return res.status(400).json({ error: 'VVE ID is required' });
      }

      if (!dockId || !actualArrive || !userId) {
        return res.status(400).json({ error: 'dockId, actualArrive and userId are required' });
      }

      const timestamp = new Date().toISOString();

      this.logger.info('VveController: Updating berth info for VVE: %s', vveId);
      const result = await this.vveService.updateBerthInfo(vveId, dockId, actualArrive, timestamp, userId, notes);

      if (result.isFailure) {
        this.logger.error('VveController: Failed to update berth info for VVE: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const updatedVve = result.getValue();
      this.logger.info('VveController: Successfully updated berth info for VVE: %s', vveId);

      return res.status(200).json({
        message: 'Berth information updated successfully',
        data: updatedVve
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error updating berth info: %o', e);
      next(e);
    }
  }

  /**
   * PATCH /vessel-visit-executions/:vveId/operations
   * Update executed operations for an in-progress VVE. Records operator in VVE log and resolves conflicts with other VVEs (delays/cancels) when necessary.
   */
  public async updateOperations(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const vveId = req.params.vveId;
      const operatorId = (req as any).currentUser?.name || req.body.operatorId || req.body.userId;
      const operations = req.body.operations;
      const notes = req.body.notes as string | undefined;

      if (!vveId) return res.status(400).json({ error: 'VVE ID is required' });
      if (!operatorId) return res.status(401).json({ error: 'Operator identity required' });
      if (!operations || !Array.isArray(operations)) return res.status(400).json({ error: 'operations array is required in body' });

      this.logger.info('VveController: Updating operations for VVE %s by operator %s', vveId, operatorId);
      const result = await this.vveService.updateVveOperations(vveId, operations, operatorId, notes);

      if (result.isFailure) {
        this.logger.warn('VveController: Failed to update operations: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      return res.status(200).json({ message: 'Operations updated', data: result.getValue() });
    } catch (e) {
      this.logger.error('VveController.updateOperations error: %o', e);
      next(e);
    }
  }

  /**
   * GET /vessel-visit-executions/filter/date-range
   * Gets VVEs filtered by date range
   */
  public async getVvesByDateRange(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate query parameters are required' });
      }

      this.logger.debug('VveController: Fetching VVEs between %s and %s', startDate, endDate);
      const result = await this.vveService.getVvesByDateRange(startDate as string, endDate as string);

      if (result.isFailure) {
        this.logger.error('VveController: Error fetching VVEs by date range: %s', result.error);
        return res.status(500).json({ error: result.error });
      }

      const vves = result.getValue();
      this.logger.info('VveController: Found %d VVEs between %s and %s', vves.length, startDate, endDate);

      return res.status(200).json({
        count: vves.length,
        startDate,
        endDate,
        data: vves
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error fetching VVEs by date range: %o', e);
      next(e);
    }
  }

  /**
   * PATCH /vessel-visit-executions/:vveId/status
   * Updates the status of a specific VVE
   */
  public async updateStatusVVe(req: Request, res: Response, next: NextFunction): Promise<Response | void> {
    try {
      const id = req.params.id;
      if (!id) {
        return res.status(400).json({ error: 'VVE ID is required' });
      }

      this.logger.info('VveController: Marking VVE as completed: %s', id);
      const result = await this.vveService.completeVve(id);

      if (result.isFailure) {
        this.logger.error('VveController: Failed to complete VVE: %s', result.error);
        return res.status(400).json({ error: result.error });
      }

      const updatedVve = result.getValue();
      this.logger.info('VveController: Successfully completed VVE: %s', id);

      return res.status(200).json({
        message: 'Vessel Visit Execution marked as completed',
        data: updatedVve
      });
    } catch (e) {
      this.logger.error('VveController: Unexpected error completing VVE: %o', e);
      next(e);
    }
  }
}
