import { Service, Inject } from 'typedi';
import type IVVNService from './IServices/IVVNService.js';
import type IOperationPlanRepo from './IRepos/IOperationPlanRepo.js';
import type { IVVNDTO } from '../dto/IVVNDTO.js';
import { Result } from '../core/logic/Result.js';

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
   * This method acts as a bridge to the VesselVisitNotification repository in the main backend.
   * Private helper method used by other public methods.
   */
  private async fetchAllVVNsFromMainBackend(): Promise<IVVNDTO[]> {
    try {
      this.logger.debug('VVNService: Fetching all VVNs from main backend VesselVisitNotification repository');

      const config = (await import('../config/index.js')).default;
      const mainApiUrl = config.mainApi.baseUrl;

      this.logger.debug('VVNService: Calling repository endpoint %s/api/VesselVisitNotifications', mainApiUrl);

      const response = await fetch(`${mainApiUrl}/api/VesselVisitNotifications`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error('VVNService: Failed to fetch VVNs from repository: %d %s - %s', response.status, response.statusText, errorText);
        throw new Error(`Failed to fetch VVNs from main backend repository: ${response.status} ${response.statusText}`);
      }

      const allVvns = await response.json() as any[];
      this.logger.info('VVNService: Successfully fetched %d VVNs from main backend repository', allVvns.length);

      // Map the response from the main backend to our DTO format
      const vvnDTOs: IVVNDTO[] = allVvns.map(vvn => ({
        vvnId: vvn.vesselVisitNotificationId || vvn.vvnId || vvn.id,
        imo: vvn.vessel?.imo || vvn.imo || vvn.imoNumber || vvn.vesselImo,
        vesselName: vvn.vessel?.name || vvn.vesselName,
        expectedArrivalDate: vvn.expectedArrivalDate ? new Date(vvn.expectedArrivalDate) : undefined,
        expectedDepartureDate: vvn.expectedDepartureDate ? new Date(vvn.expectedDepartureDate) : undefined,
        status: vvn.status || vvn.vvnStatus,
        ...vvn
      }));

      return vvnDTOs;
    } catch (error) {
      this.logger.error('VVNService: Exception while fetching VVNs: %o', error);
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
