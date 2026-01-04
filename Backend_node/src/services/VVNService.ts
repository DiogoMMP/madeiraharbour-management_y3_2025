import { Service, Inject } from 'typedi';
import type IVVNService from './IServices/IVVNService.js';
import type IOperationPlanRepo from './IRepos/IOperationPlanRepo.js';
import type { IVVNDTO } from '../dto/IVVNDTO.js';
import { Result } from '../core/logic/Result.js';
import nodeFetch from 'node-fetch';

// Prefer built-in fetch (Node 18+) to make testing/mocking easier; fall back to node-fetch.
// (Resolved at call-time so tests can install a mock fetch after module import.)
const getFetchFn = (): any => (globalThis as any).fetch ?? (nodeFetch as any);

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

    private isApprovedVVN(vvn: IVVNDTO): boolean {
        const status = (vvn as any)?.status;
        return typeof status === 'string' && status.trim().toLowerCase() === 'approved';
    }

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
                const response = await getFetchFn()(url, fetchOptions as any);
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

                // Helper function to convert ISO date string OR date VO to IDateDTO
                const toDateDTO = (dateInput: any) => {
                    if (!dateInput) return undefined;
                    
                    // If it's already a date VO object with day, month, year
                    if (typeof dateInput === 'object' && 'day' in dateInput && 'month' in dateInput && 'year' in dateInput) {
                        return {
                            day: dateInput.day,
                            month: dateInput.month,
                            year: dateInput.year
                        };
                    }
                    
                    // If it's an ISO string, parse it
                    if (typeof dateInput === 'string') {
                        const date = new Date(dateInput);
                        return {
                            day: date.getDate(),
                            month: date.getMonth() + 1,
                            year: date.getFullYear()
                        };
                    }
                    
                    return undefined;
                };

                // Map the response from the main backend to our DTO format
                const vvnDTOs: IVVNDTO[] = allVvns.map(vvn => ({
                    // Keep raw fields, but ensure our normalized fields win.
                    ...vvn,
                    vvnId: vvn.vesselVisitNotificationId ?? vvn.vvnId ?? vvn.id,
                    // Try all possible IMO field names from C# backend
                    imo: vvn.vesselIMO ?? vvn.vessel?.imo ?? vvn.imo ?? vvn.imoNumber ?? vvn.vesselImo,
                    vesselName: vvn.vessel?.name ?? vvn.vesselName,
                    // Try both dateArrival (C# VO) and expectedArrivalDate (ISO string)
                    expectedArrivalDate: toDateDTO(vvn.dateArrival ?? vvn.expectedArrivalDate),
                    expectedDepartureDate: toDateDTO(vvn.dateDeparture ?? vvn.expectedDepartureDate),
                    status: vvn.vvnStatus ?? vvn.status,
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
            const approved = vvns.filter(v => this.isApprovedVVN(v));
            this.logger.info('VVNService: Retrieved %d approved VVNs out of %d total', approved.length, vvns.length);
            return Result.ok<IVVNDTO[]>(approved);
        } catch (e) {
            this.logger.error('VVNService: Error getting all VVNs: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting all VVNs';
            return Result.fail<IVVNDTO[]>(errorMessage);
        }
    }

    public async getApprovedVVNs(): Promise<Result<IVVNDTO[]>> {
        try {
            this.logger.silly('VVNService: Getting approved VVNs');
            const allVvns = await this.fetchAllVVNsFromMainBackend();
            const approvedVvns = allVvns.filter(v => this.isApprovedVVN(v));
            this.logger.info('VVNService: Retrieved %d approved VVNs out of %d total', approvedVvns.length, allVvns.length);
            return Result.ok<IVVNDTO[]>(approvedVvns);
        } catch (e) {
            this.logger.error('VVNService: Error getting approved VVNs: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error getting approved VVNs';
            return Result.fail<IVVNDTO[]>(errorMessage);
        }
    }

    public async getVVNsByDay(day: number, month: number, year: number): Promise<Result<IVVNDTO[]>> {
        try {
            this.logger.silly('VVNService: Getting VVNs for day: %d-%d-%d', year, month, day);

            const allVvns = await this.fetchAllVVNsFromMainBackend();

            const vvnsForDay = allVvns
                .filter(v => this.isApprovedVVN(v))
                .filter(vvn => {
                    if (!vvn.expectedArrivalDate) return false;
                    const arrivalDate = vvn.expectedArrivalDate;
                    return arrivalDate.day === day &&
                        arrivalDate.month === month &&
                        arrivalDate.year === year;
                });

            this.logger.info('VVNService: Retrieved %d approved VVNs for date %d-%d-%d', vvnsForDay.length, year, month, day);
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

      // Fetch all VVNs from main backend (only Approved)
      const allVvns = (await this.fetchAllVVNsFromMainBackend()).filter(v => this.isApprovedVVN(v));
      this.logger.info('VVNService: Fetched %d approved VVNs', allVvns.length);

      // DEBUG: Log first VVN structure
      if (allVvns.length > 0) {
        this.logger.info('VVNService: Sample VVN structure: %o', allVvns[0]);
      }

      // Get all operation plans from repository
      const allPlans = await this.operationPlanRepo.findAll();
      this.logger.info('VVNService: Found %d operation plans', allPlans.length);

      // DEBUG: Log first operation plan structure
      if (allPlans.length > 0) {
        const samplePlan = allPlans[0];
        if (samplePlan) {
          this.logger.info('VVNService: Sample OperationPlan structure: { imo: %s, day: %o }', samplePlan.imo, samplePlan.day);
        }
      }

      // Filter VVNs that do NOT have a matching operation plan
      // A VVN has an operation plan if there exists a plan with matching IMO AND expectedArrivalDate
      const vvnIdsWithoutPlans: string[] = [];
      let skippedCount = 0;
      let matchedCount = 0;
      
      allVvns.forEach((vvn) => {
        // Skip VVNs without required data
        if (!vvn.imo || !vvn.vvnId || !vvn.expectedArrivalDate) {
          skippedCount++;
          this.logger.debug('VVNService: Skipping VVN %s - missing imo=%s, vvnId=%s, expectedArrivalDate=%o', 
            vvn.vvnId || 'unknown', vvn.imo || 'null', vvn.vvnId || 'null', vvn.expectedArrivalDate);
          return;
        }

        // Check if this VVN has a matching operation plan
        let hasOperationPlan = false;
        
        for (const plan of allPlans) {
          const dayVO = plan.day;
          
          // Compare IMO and expectedArrivalDate
          if (vvn.imo === plan.imo && 
              vvn.expectedArrivalDate.day === dayVO.day &&
              vvn.expectedArrivalDate.month === dayVO.month &&
              vvn.expectedArrivalDate.year === dayVO.year) {
            hasOperationPlan = true;
            matchedCount++;
            this.logger.debug('VVNService: ✓ VVN %s (IMO: %s, Date: %d-%d-%d) HAS operation plan', 
              vvn.vvnId, vvn.imo, vvn.expectedArrivalDate.year, vvn.expectedArrivalDate.month, vvn.expectedArrivalDate.day);
            break;
          }
        }
        
        // If no matching operation plan was found, add to the list
        if (!hasOperationPlan) {
          vvnIdsWithoutPlans.push(vvn.vvnId);
          this.logger.info('VVNService: ✗ VVN %s (IMO: %s, Date: %d-%d-%d) has NO operation plan', 
            vvn.vvnId, vvn.imo, vvn.expectedArrivalDate.year, vvn.expectedArrivalDate.month, vvn.expectedArrivalDate.day);
        }
      });

      this.logger.info('VVNService: Summary - Total VVNs: %d, Skipped: %d, With Plans: %d, Without Plans: %d', 
        allVvns.length, skippedCount, matchedCount, vvnIdsWithoutPlans.length);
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

            // Fetch all VVNs from main backend (only Approved)
            const allVvns = (await this.fetchAllVVNsFromMainBackend()).filter(v => this.isApprovedVVN(v));

            // Filter VVNs for the specific day
            const vvnsForDay = allVvns.filter(vvn => {
                if (!vvn.expectedArrivalDate) return false;
                const arrivalDate = vvn.expectedArrivalDate;
                return arrivalDate.day === day &&
                    arrivalDate.month === month &&
                    arrivalDate.year === year;
            });

            this.logger.info('VVNService: Found %d approved VVNs for date %d-%d-%d', vvnsForDay.length, year, month, day);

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

    /**
     * Checks if the number of VVNs for a specific day and dock is greater than the number of VVNs without operation plans.
     * If true, deletes all operation plans for that day and dock.
     * @param day - Day of month (1-31).
     * @param month - Month (1-12).
     * @param year - Year (e.g., 2025).
     * @param dockId - The dock ID to filter by.
     * @returns Result containing number of deleted operation plans, or 0 if no deletion occurred.
     */
    public async checkAndCleanupOperationPlans(
        day: number,
        month: number,
        year: number,
        dockId: string
    ): Promise<Result<{ deleted: number; message: string }>> {
        try {
            this.logger.silly('VVNService: Checking and cleaning up operation plans for day %d-%d-%d and dock %s', year, month, day, dockId);

            // Fetch all VVNs from main backend (only Approved)
            const allVvns = (await this.fetchAllVVNsFromMainBackend()).filter(v => this.isApprovedVVN(v));

            // Filter VVNs for the specific day and dock
            const vvnsForDayAndDock = allVvns.filter(vvn => {
                if (!vvn.expectedArrivalDate) return false;
                const arrivalDate = vvn.expectedArrivalDate;
                const matchesDate = arrivalDate.day === day &&
                    arrivalDate.month === month &&
                    arrivalDate.year === year;
                
                // Check if VVN is assigned to the specified dock
                const assignedDock = (vvn as any).assignedDock || (vvn as any).dockId;
                const matchesDock = assignedDock === dockId;
                
                return matchesDate && matchesDock;
            });

            this.logger.info('VVNService: Found %d approved VVNs for date %d-%d-%d and dock %s', vvnsForDayAndDock.length, year, month, day, dockId);

            // Get all operation plans for this specific day from repository
            const plansForDay = await this.operationPlanRepo.findByDay(day, month, year);
            
            // Filter operation plans for the specific dock
            const plansForDayAndDock = plansForDay.filter(plan => {
                const planDock = (plan as any).props?.docks?.[0] || (plan as any).docks?.[0];
                return planDock === dockId;
            });

            this.logger.info('VVNService: Found %d operation plans for date %d-%d-%d and dock %s', plansForDayAndDock.length, year, month, day, dockId);

            // Create a Set of IMOs that have operation plans for this day and dock
            const imosWithPlans = new Set<string>();
            plansForDayAndDock.forEach((plan) => {
                imosWithPlans.add(plan.imo);
            });

            // Count VVNs without operation plans for this day and dock
            const vvnsWithoutPlans = vvnsForDayAndDock.filter((vvn) => {
                if (!vvn.imo) return false;
                return !imosWithPlans.has(vvn.imo);
            });

            this.logger.info('VVNService: Found %d VVNs without operation plans for date %d-%d-%d and dock %s', vvnsWithoutPlans.length, year, month, day, dockId);

            // Check if number of VVNs is greater than number of VVNs without plans
            // This means some VVNs have plans, so we should check if we need to cleanup
            const totalVvns = vvnsForDayAndDock.length;
            const vvnsWithoutPlansCount = vvnsWithoutPlans.length;

            if (totalVvns > vvnsWithoutPlansCount && vvnsWithoutPlansCount > 0) {
                // Some VVNs have plans, but not all. This indicates incomplete planning.
                // Delete all operation plans for this day and dock to allow regeneration.
                this.logger.info('VVNService: Total VVNs (%d) > VVNs without plans (%d). Deleting all operation plans for date %d-%d-%d and dock %s', 
                    totalVvns, vvnsWithoutPlansCount, year, month, day, dockId);
                
                const deletedCount = await this.operationPlanRepo.deleteByDayAndDock(day, month, year, dockId);
                
                return Result.ok<{ deleted: number; message: string }>({
                    deleted: deletedCount,
                    message: `Deleted ${deletedCount} operation plans for date ${year}-${month}-${day} and dock ${dockId} because planning was incomplete (${totalVvns} VVNs total, ${vvnsWithoutPlansCount} without plans).`
                });
            } else {
                // Either all VVNs have plans, or none have plans, or there are no VVNs. No cleanup needed.
                this.logger.info('VVNService: No cleanup needed. Total VVNs: %d, VVNs without plans: %d', totalVvns, vvnsWithoutPlansCount);
                return Result.ok<{ deleted: number; message: string }>({
                    deleted: 0,
                    message: `No cleanup needed for date ${year}-${month}-${day} and dock ${dockId}. Total VVNs: ${totalVvns}, VVNs without plans: ${vvnsWithoutPlansCount}.`
                });
            }
        } catch (e) {
            this.logger.error('VVNService: Error checking and cleaning up operation plans: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error checking and cleaning up operation plans';
            return Result.fail<{ deleted: number; message: string }>(errorMessage);
        }
    }
}
