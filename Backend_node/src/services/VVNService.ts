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

                // Helper function to convert ISO date string to IDateDTO
                const toDateDTO = (dateString: string | undefined) => {
                    if (!dateString) return undefined;
                    const date = new Date(dateString);
                    return {
                        day: date.getDate(),
                        month: date.getMonth() + 1,
                        year: date.getFullYear()
                    };
                };

                // Map the response from the main backend to our DTO format
                const vvnDTOs: IVVNDTO[] = allVvns.map(vvn => ({
                    vvnId: vvn.vesselVisitNotificationId ?? vvn.vvnId ?? vvn.id,
                    imo: vvn.vessel?.imo ?? vvn.imo ?? vvn.imoNumber ?? vvn.vesselImo,
                    vesselName: vvn.vessel?.name ?? vvn.vesselName,
                    expectedArrivalDate: toDateDTO(vvn.expectedArrivalDate),
                    expectedDepartureDate: toDateDTO(vvn.expectedDepartureDate),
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
                const arrivalDate = vvn.expectedArrivalDate;
                return arrivalDate.day === day &&
                    arrivalDate.month === month &&
                    arrivalDate.year === year;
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

      // Fetch all VVNs from main backend
      const allVvns = await this.fetchAllVVNsFromMainBackend();
      this.logger.info('VVNService: Fetched %d VVNs', allVvns.length);

      // Get all operation plans from repository
      const allPlans = await this.operationPlanRepo.findAll();
      this.logger.info('VVNService: Found %d operation plans', allPlans.length);

      // Create a Set of composite keys (IMO + Date) for operation plans that exist
      // Format: "IMO_YYYY-MM-DD"
      const planKeys = new Set<string>();
      allPlans.forEach((plan) => {
        const dayVO = plan.day;
        const key = `${plan.imo}_${dayVO.year}-${dayVO.month}-${dayVO.day}`;
        planKeys.add(key);
      });

      // Filter VVNs that do NOT have a matching operation plan
      // A VVN has an operation plan if there exists a plan with matching IMO AND expectedArrivalDate
      const vvnIdsWithoutPlans: string[] = [];
      
      allVvns.forEach((vvn) => {
        // Skip VVNs without required data
        if (!vvn.imo || !vvn.vvnId || !vvn.expectedArrivalDate) {
          this.logger.debug('VVNService: Skipping VVN %s - missing imo, vvnId, or expectedArrivalDate', vvn.vvnId || 'unknown');
          return;
        }

        // Create the composite key for this VVN using expectedArrivalDate
        const arrivalDate = vvn.expectedArrivalDate;
        const key = `${vvn.imo}_${arrivalDate.year}-${arrivalDate.month}-${arrivalDate.day}`;
        
        // If this VVN's key is NOT in the planKeys set, it doesn't have an operation plan
        if (!planKeys.has(key)) {
          vvnIdsWithoutPlans.push(vvn.vvnId);
          this.logger.debug('VVNService: VVN %s (IMO: %s, Date: %d-%d-%d) has NO operation plan', 
            vvn.vvnId, vvn.imo, arrivalDate.year, arrivalDate.month, arrivalDate.day);
        } else {
          this.logger.debug('VVNService: VVN %s (IMO: %s, Date: %d-%d-%d) HAS operation plan', 
            vvn.vvnId, vvn.imo, arrivalDate.year, arrivalDate.month, arrivalDate.day);
        }
      });

      this.logger.info('VVNService: Found %d VVNs without operation plans (out of %d total VVNs)', 
        vvnIdsWithoutPlans.length, allVvns.length);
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

            // Fetch all VVNs from main backend
            const allVvns = await this.fetchAllVVNsFromMainBackend();

            // Filter VVNs for the specific day
            const vvnsForDay = allVvns.filter(vvn => {
                if (!vvn.expectedArrivalDate) return false;
                const arrivalDate = vvn.expectedArrivalDate;
                return arrivalDate.day === day &&
                    arrivalDate.month === month &&
                    arrivalDate.year === year;
            });

            this.logger.info('VVNService: Found %d VVNs for date %d-%d-%d', vvnsForDay.length, year, month, day);

            // Get all operation plans for this specific day from repository
            const plansForDay = await this.operationPlanRepo.findByDay(day, month, year);
            this.logger.info('VVNService: Found %d operation plans for date %d-%d-%d', plansForDay.length, year, month, day);

            // Create a Set of IMOs that have operation plans for this day
            const imosWithPlans = new Set<string>();
            plansForDay.forEach((plan) => {
                imosWithPlans.add(plan.imo);
            });

            // Filter VVNs that do NOT have a matching operation plan
            // A VVN has an operation plan if there exists a plan with matching IMO for this specific day
            const vvnIdsWithoutPlans: string[] = [];
            vvnsForDay.forEach((vvn) => {
                if (!vvn.imo || !vvn.vvnId) {
                    return;
                }

                // If this VVN's IMO is NOT in the imosWithPlans set, it doesn't have an operation plan
                if (!imosWithPlans.has(vvn.imo)) {
                    vvnIdsWithoutPlans.push(vvn.vvnId);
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
