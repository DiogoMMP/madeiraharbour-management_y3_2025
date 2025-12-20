# US 4.1.5 - Identify VVNs Without Operation Plans

## User Story
**As a** Logistics Operator  
**I want to** identify Vessel Visit Notifications (VVNs) that do not yet have an Operation Plan  
**So that** missing plans can be easily detected and generated

## Acceptance Criteria

✅ The REST API must include an endpoint returning VVNs without an associated Operation Plan  
✅ The SPA must display these VVNs in a dedicated section or tab ("Missing Plans")  
✅ If one or more VVNs of a given day are missing an Operation Plan, the operator must be able to trigger regeneration of all Operation Plans for that day using the selected scheduling algorithm  
✅ For regenerated plans, the system must record metadata such as creation date, author, algorithm used  
✅ Operators must be warned that regenerating plans will overwrite any existing plans for that day

## Implementation

### Backend (Node.js)

#### New Endpoints

1. **GET /api/operationplans/day**
   - Query params: `day`, `month`, `year`
   - Returns: Array of Operation Plans for the specified day
   - Auth: LogisticsOperator or Admin

2. **POST /api/operationplans/missing**
   - Query params: `day`, `month`, `year`
   - Body: `{ imos: ["1234567", "7654321"] }`
   - Returns: `{ day, month, year, missingImos: ["7654321"] }`
   - Auth: LogisticsOperator or Admin

3. **POST /api/operationplans/regenerate**
   - Body:
     ```json
     {
       "day": 17,
       "month": 12,
       "year": 2025,
       "author": "user-123",
       "algorithm": "GreedyAlgorithm",
       "cargoManifests": [
         {
           "imo": "1234567",
           "dockId": "DockA",
           "resourceId": "Crane01",
           "staffId": "Staff001",
           "totalTimeHours": 8,
           "preparingTimeHours": 1,
           "unloadingTimeHours": 3,
           "loadingTimeHours": 4,
           "startHour": 8
         }
       ]
     }
     ```
   - Returns: `{ message, regeneratedPlans: [...] }`
   - Auth: LogisticsOperator or Admin
   - ⚠️ **WARNING**: Deletes all existing plans for that day

#### Service Methods

**IOperationPlanService**
- `getOperationPlansByDay(day: IDateDTO): Promise<Result<IOperationPlanDTO[]>>`
- `getVvnsWithoutPlan(day: IDateDTO, allVvnImos: string[]): Promise<Result<string[]>>`
- `regeneratePlansForDay(day: IDateDTO, author: string, algorithm: string, cargoManifests: ICargoManifestDTO[]): Promise<Result<IOperationPlanDTO[]>>`

#### Repository Methods

**IOperationPlanRepo**
- `findByDay(day: number, month: number, year: number): Promise<OperationPlan[]>`
- `deleteByDay(day: number, month: number, year: number): Promise<number>`

### Domain

No changes to domain entities. Uses existing:
- `OperationPlan` aggregate
- `DateVO` value object
- `AuthorID` value object
- `Algorithm` value object

### Frontend (Angular)

#### Components to Create

1. **Missing Plans Component** (`missing-plans.component.ts`)
   - Display list of VVNs without operation plans
   - Filter by date
   - Button to trigger regeneration

2. **Regenerate Plans Dialog** (`regenerate-plans-dialog.component.ts`)
   - Warning message about overwriting existing plans
   - Selection of algorithm
   - Confirmation buttons

#### Service Methods

**OperationPlanService** (Angular)
```typescript
getOperationPlansByDay(day: number, month: number, year: number): Observable<IOperationPlanDTO[]>
getVvnsWithoutPlan(day: number, month: number, year: number, imos: string[]): Observable<{ missingImos: string[] }>
regeneratePlansForDay(data: RegeneratePlansRequest): Observable<{ message: string, regeneratedPlans: IOperationPlanDTO[] }>
```

## Usage Examples

### 1. Get Operation Plans for a Specific Day

```bash
GET /api/operationplans/day?day=17&month=12&year=2025
Authorization: Bearer <token>
```

**Response:**
```json
[
  {
    "id": "OP-2025-00001",
    "imo": "1234567",
    "day": { "day": 17, "month": 12, "year": 2025 },
    "author": "user-123",
    "algorithm": "GreedyAlgorithm",
    "docks": [...],
    "resources": [...],
    "staff": [...],
    "operations": [...]
  }
]
```

### 2. Identify VVNs Without Plans

```bash
POST /api/operationplans/missing?day=17&month=12&year=2025
Authorization: Bearer <token>
Content-Type: application/json

{
  "imos": ["1234567", "7654321", "9876543"]
}
```

**Response:**
```json
{
  "day": 17,
  "month": 12,
  "year": 2025,
  "missingImos": ["7654321", "9876543"]
}
```

### 3. Regenerate Plans for a Day

```bash
POST /api/operationplans/regenerate
Authorization: Bearer <token>
Content-Type: application/json

{
  "day": 17,
  "month": 12,
  "year": 2025,
  "author": "user-123",
  "algorithm": "GreedyAlgorithm",
  "cargoManifests": [
    {
      "imo": "7654321",
      "dockId": "DockA",
      "resourceId": "Crane01",
      "staffId": "Staff001",
      "totalTimeHours": 6,
      "unloadingTimeHours": 3,
      "loadingTimeHours": 3,
      "startHour": 14
    }
  ]
}
```

**Response:**
```json
{
  "message": "Plans regenerated successfully",
  "regeneratedPlans": [
    {
      "id": "OP-2025-00005",
      "imo": "7654321",
      ...
    }
  ]
}
```

## Business Rules

1. **Missing Plans Detection**
   - Compare all VVN IMOs for a day against existing operation plans
   - Return only IMOs that don't have plans

2. **Regeneration Process**
   - Delete ALL existing plans for the day (atomic operation)
   - Generate new plans from provided cargo manifests
   - Record metadata: creation timestamp, author, algorithm
   - If any manifest fails, continue with others and return warnings

3. **Metadata Recording**
   - `createdAt`: Current date (when regeneration triggered)
   - `author`: User ID who triggered regeneration
   - `algorithm`: Selected scheduling algorithm

4. **Warning System**
   - Frontend must show confirmation dialog
   - Clear message that existing plans will be deleted
   - User must explicitly confirm

## Testing

### Unit Tests
- `OperationPlanService_US4.1.5.spec.ts`
  - Test getOperationPlansByDay
  - Test getVvnsWithoutPlan with various scenarios
  - Test regeneratePlansForDay with success and failure cases

### Integration Tests
To be created:
- Test complete flow from missing plans detection to regeneration
- Test authorization (only LogisticsOperator and Admin)
- Test concurrent regeneration attempts

## Security

- All endpoints require authentication (`isAuth` middleware)
- Only `LogisticsOperator` and `Admin` roles can access
- Audit trail via `author` field in regenerated plans

## Performance Considerations

- `findByDay` uses indexed query on `day.day`, `day.month`, `day.year`
- `deleteByDay` is atomic operation
- Regeneration processes manifests sequentially to avoid conflicts

## Error Handling

1. **Invalid Date**: 400 Bad Request
2. **Missing IMOs Array**: 400 Bad Request
3. **Invalid Cargo Manifest**: Continues with valid ones, returns warning
4. **Database Error**: 500 Internal Server Error with error message

## Future Enhancements

1. Add batch regeneration for multiple days
2. Add preview mode (show what would be generated without saving)
3. Add rollback capability (restore previous plans)
4. Add notification system when plans are regenerated
5. Add conflict detection between concurrent regeneration attempts

