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
                    vvnId: vvn.vesselVisitNotificationId ?? vvn.vvnId ?? vvn.id,
                    // Try all possible IMO field names from C# backend
                    imo: vvn.vesselIMO ?? vvn.vessel?.imo ?? vvn.imo ?? vvn.imoNumber ?? vvn.vesselImo,
                    vesselName: vvn.vessel?.name ?? vvn.vesselName,
                    // Try both dateArrival (C# VO) and expectedArrivalDate (ISO string)
                    expectedArrivalDate: toDateDTO(vvn.dateArrival ?? vvn.expectedArrivalDate),
                    expectedDepartureDate: toDateDTO(vvn.dateDeparture ?? vvn.expectedDepartureDate),
                    status: vvn.vvnStatus ?? vvn.status,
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

    public async getApprovedVVNs(): Promise<Result<IVVNDTO[]>> {
        try {
            this.logger.silly('VVNService: Getting approved VVNs');
            const allVvns = await this.fetchAllVVNsFromMainBackend();
            const approvedVvns = allVvns.filter(vvn => vvn.status && vvn.status.toLowerCase() === 'approved');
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

    /**
     * Regenerates all Operation Plans for a specific day (US 4.1.5).
     * WARNING: This will DELETE all existing plans for that day and create new ones.
     * Calls the DockingSchedule API from the main backend to generate optimized plans.
     * Automatically fetches all VVNs for the specified day.
     */
    public async regeneratePlansForDay(
        day: { day: number; month: number; year: number },
        author: string,
        algorithm: string,
        dockId: string = 'D00001',
        craneIds?: string[],
        staffIds?: string[]
    ): Promise<Result<import('../dto/IOperationPlanDTO.js').default[]>> {
        try {
            const craneCount = craneIds?.length || 2;
            const staffCount = staffIds?.length || 2;
            
            this.logger.info('VVNService: Regenerating operation plans for day %d-%d-%d using algorithm: %s, dock: %s, cranes: %o, staff: %o', 
                day.year, day.month, day.day, algorithm, dockId, craneIds || 'default', staffIds || 'default');

            // Step 1: Delete all existing plans for the specified day
            const deletedCount = await this.operationPlanRepo.deleteByDay(day.day, day.month, day.year);
            this.logger.info('VVNService: Deleted %d existing operation plans for day %d-%d-%d', 
                deletedCount, day.year, day.month, day.day);

            // Check if there are VVNs without operation plans for this day (after deletion)
            const vvnsWithoutPlansResult = await this.getVVNsWithoutOperationPlanByDay(day.day, day.month, day.year);
            if (vvnsWithoutPlansResult.isFailure || vvnsWithoutPlansResult.getValue().length === 0) {
                this.logger.warn('VVNService: No VVNs found without operation plans for day %d-%d-%d', day.year, day.month, day.day);
                return Result.fail<import('../dto/IOperationPlanDTO.js').default[]>('No VVNs without operation plans found for the specified day');
            }

            // Step 2: Get all VVNs for the specified day
            const vvnsResult = await this.getVVNsByDay(day.day, day.month, day.year);
            
            if (vvnsResult.isFailure) {
                return Result.fail(`Failed to fetch VVNs for day: ${vvnsResult.error}`);
            }

            const selectedVvns = vvnsResult.getValue();

            if (selectedVvns.length === 0) {
                this.logger.warn('VVNService: No VVNs found for day %d-%d-%d', day.year, day.month, day.day);
                return Result.ok<import('../dto/IOperationPlanDTO.js').default[]>([]);
            }

            this.logger.info('VVNService: Found %d VVNs to generate plans for', selectedVvns.length);

            // Step 3: Call the C# backend DockingSchedule API
            const config = (await import('../config/index.js')).default;
            const mainApiUrl = config.mainApi.baseUrl;
            const internalApiKey = process.env.INTERNAL_API_KEY;

            if (!mainApiUrl || !internalApiKey) {
                return Result.fail('Main API configuration is missing');
            }

            // Map algorithm name to the correct endpoint
            let algorithmEndpoint = 'auto'; // default
            const alg = algorithm.toLowerCase();
            if (alg === 'greedy' || alg === 'bruteforce' || alg === 'genetic' || alg === 'auto') {
                algorithmEndpoint = alg;
            }

            // Transform VVNs to the format expected by DockingSchedule API (ISchedulingRequestDTO[])
            const vessels = selectedVvns.map((vvn, index) => {
                const cargoManifest = (vvn as any).cargoManifest || {};
                const loadContainers = cargoManifest.loading ? (cargoManifest.containers?.length || 0) : 0;
                const unloadContainers = cargoManifest.unloading ? (cargoManifest.containers?.length || 0) : 0;
                
                // Estimate hours based on container count (assuming 1 hour per container, minimum 1 hour if operation exists)
                const unloadHours = cargoManifest.unloading ? Math.max(1, unloadContainers) : 0;
                const loadHours = cargoManifest.loading ? Math.max(1, loadContainers) : 0;
                
                // Calculate expected departure hour based on total work hours
                const totalWorkHours = unloadHours + loadHours;
                const expectedDepartureHour = totalWorkHours > 0 ? totalWorkHours : 2; // Minimum 2 hours if no work
                
                return {
                    vesselImo: vvn.imo,
                    unloadHours: unloadHours,
                    loadHours: loadHours,
                    assignedDockId: dockId, // Use the provided dockId parameter
                    assignedStaffIds: staffIds || [],
                    assignedCraneIds: craneIds || [],
                    expectedArrivalHour: 0, // Start of day
                    actualArrivalHour: 0, // Default to expected arrival
                    expectedDepartureHour: expectedDepartureHour,
                    actualDepartureHour: 0, // Will be calculated by algorithm
                    delayHours: 0,
                    sequenceOrder: index
                };
            });

            // Create the complete MultiCraneSchedulingPayloadDTO
            const cranes = [];
            if (craneIds && craneIds.length > 0) {
                // Use the provided crane IDs
                for (const craneId of craneIds) {
                    cranes.push({
                        craneId: craneId,
                        availableFromHour: 0,
                        availableUntilHour: 24,
                        maxConcurrentJobs: 1
                    });
                }
            } else {
                // Fallback to generating generic crane IDs
                for (let i = 1; i <= craneCount; i++) {
                    cranes.push({
                        craneId: `CRANE-${String(i).padStart(3, '0')}`,
                        availableFromHour: 0,
                        availableUntilHour: 24,
                        maxConcurrentJobs: 1
                    });
                }
            }

            const scheduleRequest = {
                request: {
                    vessels: vessels,
                    dockId: dockId,
                    staffIds: staffIds || [],
                    craneIds: craneIds || cranes.map(c => c.craneId),
                    availableStaffCount: staffCount,
                    maxHorizonHours: 24
                },
                vessels: vessels,
                craneCount: craneCount,
                cranes: cranes,
                staffIds: staffIds || [],
                availableStaffCount: staffCount,
                maxHorizonHours: 24
            };

            // Build the API URL based on algorithm - use internal endpoint
            const scheduleUrl = `${mainApiUrl}/api/DockingSchedule/internal/run/multicrane/${algorithmEndpoint}`;
            const queryParams = new URLSearchParams({
                dockId: dockId
            });
            
            // Add genetic algorithm parameters if using genetic or auto
            if (algorithmEndpoint === 'genetic' || algorithmEndpoint === 'auto') {
                queryParams.append('popSize', '20');
                queryParams.append('maxGen', '100');
                queryParams.append('timeLimit', '5');
            }

            this.logger.info('VVNService: Calling internal DockingSchedule API: %s?%s', scheduleUrl, queryParams.toString());
            this.logger.debug('VVNService: Request body: %o', scheduleRequest);
            this.logger.debug('VVNService: Number of vessels: %d', vessels.length);

            // Make the request to the DockingSchedule API
            const https = await import('https');
            
            const response = await fetch(`${scheduleUrl}?${queryParams}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-Internal-Api-Key': internalApiKey
                },
                body: JSON.stringify(scheduleRequest),
                agent: new https.Agent({
                    rejectUnauthorized: false // Allow self-signed certificates in development
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                this.logger.error('VVNService: DockingSchedule API error %d: %s', response.status, errorText);
                return Result.fail(`Failed to generate schedule: ${response.status} ${errorText}`);
            }

            const scheduleResponse = await response.json() as any;
            this.logger.info('VVNService: DockingSchedule API returned schedule with %d assignments', 
                scheduleResponse.assignments?.length || 0);
            this.logger.debug('VVNService: Full schedule response: %o', scheduleResponse);

            // Step 4: Transform the schedule response into OperationPlan DTOs
            const newPlans: any[] = [];
            const currentDate = new Date();
            const createdAtDate = {
                day: currentDate.getDate(),
                month: currentDate.getMonth() + 1,
                year: currentDate.getFullYear()
            };

            // Group assignments by vessel (IMO)
            const assignmentsByVessel = new Map<string, any[]>();
            if (scheduleResponse.assignments) {
                for (const assignment of scheduleResponse.assignments) {
                    const vesselId = assignment.vesselId;
                    if (!assignmentsByVessel.has(vesselId)) {
                        assignmentsByVessel.set(vesselId, []);
                    }
                    assignmentsByVessel.get(vesselId)!.push(assignment);
                }
            }

            // Create one operation plan per vessel
            for (const [imo, assignments] of assignmentsByVessel) {
                // Find the corresponding VVN
                const vvn = selectedVvns.find(v => v.imo === imo);
                if (!vvn) {
                    this.logger.warn('VVNService: No VVN found for IMO %s, skipping', imo);
                    continue;
                }

                const cargoManifest = (vvn as any).cargoManifest || {};
                
                // Generate operations from the schedule assignments
                const operations: any[] = [];
                
                for (const assignment of assignments) {
                    const startTime = assignment.startTime || 0;
                    const endTime = assignment.endTime || (startTime + 1);
                    
                    // Determine operation type based on cargo manifest
                    let operationType = 'Preparing';
                    if (cargoManifest.loading && cargoManifest.unloading) {
                        operationType = 'LoadingUnloading';
                    } else if (cargoManifest.loading) {
                        operationType = 'Loading';
                    } else if (cargoManifest.unloading) {
                        operationType = 'Unloading';
                    }
                    
                    operations.push({
                        imo: imo,
                        operationType: operationType,
                        timeWindow: {
                            startHour: Math.floor(startTime),
                            endHour: Math.ceil(endTime)
                        },
                        dockId: assignment.dockId || 'D00001',
                        assignedResourceId: assignment.craneId || 'CRANE-001',
                        assignedStaffId: 'STAFF-001', // Default staff
                        cargoContainerIds: cargoManifest.containers?.map((c: any) => c.containerId) || []
                    });
                }

                // Create the operation plan DTO
                const planDTO: any = {
                    id: '', // Will be auto-generated by repository
                    imo: imo,
                    day: day,
                    author: author,
                    algorithm: algorithm,
                    docks: [{ dockId: 'D00001' }], // Default dock configuration
                    resources: [{ resourceId: 'CRANE-001', dockId: 'D00001', assignedStaffId: 'STAFF-001' }],
                    staff: [{ staffId: 'STAFF-001', dockId: 'D00001', assignedResourceId: 'CRANE-001' }],
                    operations: operations,
                    createdAt: createdAtDate,
                    changeLogs: []
                };

                newPlans.push(planDTO);
            }

            if (newPlans.length === 0) {
                this.logger.warn('VVNService: No plans could be generated from the schedule response');
                return Result.ok<import('../dto/IOperationPlanDTO.js').default[]>([]);
            }

            // Step 5: Save all new plans as a batch with a shared groupId
            this.logger.info('VVNService: Saving %d operation plans to database', newPlans.length);
            
            // Import OperationPlanService to save the plans
            const OperationPlanService = (await import('./OperationPlanService.js')).default;
            const Container = (await import('typedi')).Container;
            const opPlanService = Container.get('OperationPlanService') as typeof OperationPlanService.prototype;
            
            const saveResult = await opPlanService.createOperationPlans(newPlans);
            
            if (saveResult.isFailure) {
                return Result.fail(`Failed to save regenerated plans: ${saveResult.error}`);
            }

            const savedPlans = saveResult.getValue();
            this.logger.info('VVNService: Successfully regenerated %d operation plans for day %d-%d-%d using %s algorithm', 
                savedPlans.length, day.year, day.month, day.day, algorithm);

            return Result.ok(savedPlans);
        } catch (e) {
            this.logger.error('VVNService: Error regenerating plans for day: %o', e);
            const errorMessage = e instanceof Error ? e.message : 'Error regenerating plans for day';
            return Result.fail(errorMessage);
        }
    }
}
