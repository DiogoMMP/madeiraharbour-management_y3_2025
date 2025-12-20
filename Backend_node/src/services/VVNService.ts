import { Service, Inject } from 'typedi';
import type IVVNService from './IServices/IVVNService.js';
import type IOperationPlanRepo from './IRepos/IOperationPlanRepo.js';
import type { IVVNDTO } from '../dto/IVVNDTO.js';
import { Result } from '../core/logic/Result.js';
import fetch from 'node-fetch';

/**
 * Service implementation for VVN (Vessel Visit Notification) operations.
 * This service fetches VVN data from the main C# backend API, which acts as
 * a bridge to the VesselVisitNotificationRepository in the main backend.
 * It compares VVN data with Operation Plans stored in MongoDB to identify
 * which VVNs need operation plans to be generated.
 */
@Service()
export default class VVNService implements IVVNService {
  constructor(
    @Inject('OperationPlanRepo') private operationPlanRepo: IOperationPlanRepo,
    @Inject('logger') private logger: any
  ) {}

  /**
   * Fetches all VVNs from the main C# backend API repository.
   * Uses the internal endpoint which requires API Key authentication.
   * This is for secure backend-to-backend communication with the OEM module.
   */
  private async fetchAllVVNsFromMainBackend(): Promise<IVVNDTO[]> {
    try {
      this.logger.debug('VVNService: Fetching all VVNs from main backend internal endpoint');

      const config = (await import('../config/index.js')).default;
      const mainApiUrl = config.mainApi.baseUrl;
      const internalApiKey = process.env.INTERNAL_API_KEY;

      if (!mainApiUrl) {
        throw new Error('Main API base URL is not defined in configuration');
      }

      if (!internalApiKey) {
        throw new Error('INTERNAL_API_KEY not configured in .env file - required for backend-to-backend communication');
      }

      // Use internal endpoint with API Key authentication
      const url = `${mainApiUrl}/api/VesselVisitNotification/internal`;
      this.logger.debug('VVNService: Calling main backend at URL: %s', url);

      // Add API Key header for authentication
      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'X-Internal-Api-Key': internalApiKey
      };

      // For HTTPS with self-signed certificates, disable SSL verification in development
      const isHttps = url.startsWith('https:');
      const fetchOptions: any = {
        method: 'GET',
        headers
      };

      if (isHttps) {
        const https = await import('https');
        fetchOptions.agent = new https.Agent({
          rejectUnauthorized: false // Allow self-signed certificates in development
        });
        this.logger.debug('VVNService: Using HTTPS agent with SSL verification disabled (development mode)');
      }

      // Add timeout to prevent hanging requests
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout
      fetchOptions.signal = controller.signal;

      try {
        const response = await fetch(url, fetchOptions);
        clearTimeout(timeout);

        this.logger.debug('VVNService: Response status: %d %s', response.status, response.statusText);

        if (!response.ok) {
          const errorText = await response.text();
          this.logger.error('VVNService: Main backend returned error %d: %s', response.status, errorText);
          
          if (response.status === 401) {
            throw new Error('Authentication failed: Invalid or missing Internal API Key. Check INTERNAL_API_KEY in .env file.');
          }
          
          throw new Error(`Main backend error ${response.status}: ${errorText}`);
        }

        const allVvns = await response.json() as any[];
        this.logger.info('VVNService: Successfully fetched %d VVNs from main backend', allVvns.length);

        // Map the response from the main backend to our DTO format
        const vvnDTOs: IVVNDTO[] = allVvns.map(vvn => ({
          vvnId: vvn.vesselVisitNotificationId ?? vvn.vvnId ?? vvn.id,
          imo: vvn.vessel?.imo ?? vvn.imo ?? vvn.imoNumber ?? vvn.vesselImo,
          vesselName: vvn.vessel?.name ?? vvn.vesselName,
          expectedArrivalDate: vvn.expectedArrivalDate ? new Date(vvn.expectedArrivalDate) : undefined,
          expectedDepartureDate: vvn.expectedDepartureDate ? new Date(vvn.expectedDepartureDate) : undefined,
          status: vvn.status ?? vvn.vvnStatus,
          ...vvn
        }));

        return vvnDTOs;
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      this.logger.error('VVNService: Exception while fetching VVNs from main backend: %o', error);
      if (error instanceof Error) {
        this.logger.error('VVNService: Error message: %s', error.message);
        if (error.name === 'AbortError') {
          throw new Error('Request to main backend timed out after 10 seconds');
        }
      }
      throw error;
    }
  }

  public async getAllVVNs(): Promise<Result<IVVNDTO[]>> {
    try {
      this.logger.silly('VVNService: Getting all VVNs');
      const vvns = await this.fetchAllVVNsFromMainBackend();
      this.logger.info('VVNService: Retrieved %d VVNs', vvns.length);
      return Result.ok<IVVNDTO[]>(vvns);
    } catch (e) {
      this.logger.error('VVNService: Error getting all VVNs: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting all VVNs';
      return Result.fail<IVVNDTO[]>(errorMessage);
    }
  }

  public async getVVNsByDay(day: number, month: number, year: number): Promise<Result<IVVNDTO[]>> {
    try {
      this.logger.silly('VVNService: Getting VVNs for day: %d-%d-%d', year, month, day);
      
      const allVvns = await this.fetchAllVVNsFromMainBackend();

      const vvnsForDay = allVvns.filter(vvn => {
        if (!vvn.expectedArrivalDate) return false;
        const arrivalDate = new Date(vvn.expectedArrivalDate);
        return arrivalDate.getDate() === day &&
               (arrivalDate.getMonth() + 1) === month &&
               arrivalDate.getFullYear() === year;
      });
      
      this.logger.info('VVNService: Retrieved %d VVNs for date %d-%d-%d', vvnsForDay.length, year, month, day);
      return Result.ok<IVVNDTO[]>(vvnsForDay);
    } catch (e) {
      this.logger.error('VVNService: Error getting VVNs by day: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting VVNs by day';
      return Result.fail<IVVNDTO[]>(errorMessage);
    }
  }

  public async getVVNsWithoutOperationPlan(): Promise<Result<string[]>> {
    try {
      this.logger.silly('VVNService: Getting VVNs without operation plans');

      const allVvns = await this.fetchAllVVNsFromMainBackend();
      this.logger.info('VVNService: Fetched %d VVNs', allVvns.length);

      const imoToVvnIdMap = new Map<string, string>();
      allVvns.forEach((vvn) => {
        if (vvn.imo && vvn.vvnId) {
          imoToVvnIdMap.set(vvn.imo, vvn.vvnId);
        }
      });

      const imosWithPlans = await this.operationPlanRepo.findAllDistinctIMOs();
      this.logger.info('VVNService: Found %d IMOs with operation plans', imosWithPlans.length);

      const vvnIdsWithoutPlans: string[] = [];
      imoToVvnIdMap.forEach((vvnId, imo) => {
        if (!imosWithPlans.includes(imo)) {
          vvnIdsWithoutPlans.push(vvnId);
        }
      });

      this.logger.info('VVNService: Found %d VVNs without operation plans', vvnIdsWithoutPlans.length);
      return Result.ok<string[]>(vvnIdsWithoutPlans);
    } catch (e) {
      this.logger.error('VVNService: Error getting VVNs without operation plans: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting VVNs without operation plans';
      return Result.fail<string[]>(errorMessage);
    }
  }

  public async getVVNsWithoutOperationPlanByDay(day: number, month: number, year: number): Promise<Result<string[]>> {
    try {
      this.logger.silly('VVNService: Getting VVNs without operation plans for day: %d-%d-%d', year, month, day);

      const allVvns = await this.fetchAllVVNsFromMainBackend();
      
      const vvnsForDay = allVvns.filter(vvn => {
        if (!vvn.expectedArrivalDate) return false;
        const arrivalDate = new Date(vvn.expectedArrivalDate);
        return arrivalDate.getDate() === day && 
               (arrivalDate.getMonth() + 1) === month && 
               arrivalDate.getFullYear() === year;
      });
      
      this.logger.info('VVNService: Found %d VVNs for date %d-%d-%d', vvnsForDay.length, year, month, day);

      const imoToVvnIdMap = new Map<string, string>();
      vvnsForDay.forEach((vvn) => {
        if (vvn.imo && vvn.vvnId) {
          imoToVvnIdMap.set(vvn.imo, vvn.vvnId);
        }
      });

      const operationPlansSchema = (await import('../persistence/schemas/operationPlanSchema.js')).default;
      const query = {
        'day.day': day,
        'day.month': month,
        'day.year': year
      };
      const planDocs = await operationPlansSchema.find(query).exec();
      const imosWithPlans = new Set(planDocs.map((doc: any) => doc.imo));
      this.logger.info('VVNService: Found %d operation plans for date %d-%d-%d', imosWithPlans.size, year, month, day);

      const vvnIdsWithoutPlans: string[] = [];
      imoToVvnIdMap.forEach((vvnId, imo) => {
        if (!imosWithPlans.has(imo)) {
          vvnIdsWithoutPlans.push(vvnId);
        }
      });

      this.logger.info('VVNService: Found %d VVNs without operation plans for %d-%d-%d', vvnIdsWithoutPlans.length, year, month, day);
      return Result.ok<string[]>(vvnIdsWithoutPlans);
    } catch (e) {
      this.logger.error('VVNService: Error getting VVNs without operation plans for day: %o', e);
      const errorMessage = e instanceof Error ? e.message : 'Error getting VVNs without operation plans for day';
      return Result.fail<string[]>(errorMessage);
    }
  }
}
