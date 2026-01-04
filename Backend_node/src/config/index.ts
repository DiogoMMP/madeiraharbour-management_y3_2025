import dotenv from 'dotenv';

// Set the NODE_ENV to 'development' by default
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const envFound = dotenv.config();
if (envFound.error) {
    // This error should crash whole process

    throw new Error("⚠️  Couldn't find .env file  ⚠️");
}

export default {
    port: parseInt(process.env.PORT || '3000', 10),

    // You can add your database URI, JWT secret, etc here
    databaseURL: process.env.MONGODB_URI,
    logs: {
        level: process.env.LOG_LEVEL || 'silly',
    },
    api: {
        prefix: '/api',
    },

    /**
     * ID generation configuration.
     * IDs follow the format: PREFIX-YEAR-NNNNN (e.g., OP-2025-00001)
     */
    idGeneration: {
        operationPlan: {
            prefix: process.env.OPERATION_PLAN_ID_PREFIX || 'OP',
        },
        complementaryTask: {
            prefix: process.env.COMPLEMENTARY_TASK_ID_PREFIX || 'CT',
        },
        incident: {
            prefix: process.env.INCIDENT_ID_PREFIX || 'INC',
        },
        incidentType: {
            prefix: process.env.INCIDENT_TYPE_ID_PREFIX || 'T-INC',
        }
    },

    /**
     * Main API configuration for inter-module communication.
     * The OEM module communicates with the main C# backend via REST API calls
     * for authentication and authorization (IAM-based, RBAC/ABAC approach).
     */
    mainApi: {
        baseUrl: process.env.MAIN_API_URL || 'http://localhost:5137',
    },

    repos: {
        operationPlan: {
            name: 'OperationPlanRepo',
            path: '../repos/OperationPlanRepo.js'
        },
        incident: {
            name: 'IncidentRepo',
            path: '../repos/IncidentRepo.js'
        },
        incidentType: {
            name: 'IncidentTypeRepo',
            path: '../repos/IncidentTypeRepo.js'
        },
        vve: {
            name: 'VveRepo',
            path: '../repos/VveRepo.js'
        },
        complementaryTaskCategory: {
            name: 'ComplementaryTaskCategoryRepo',
            path: '../repos/ComplementaryTaskCategoryRepo.js'
        },
        complementaryTaskRecord: {
            name: 'ComplementaryTaskRecordRepo',
            path: '../repos/ComplementaryTaskRecordRepo.js'
        }
    },

    services: {
        operationPlan: {
            name: 'OperationPlanService',
            path: '../services/OperationPlanService.js'
        },
        incident: {
            name: 'IncidentService',
            path: '../services/IncidentService.js'
        },
        incidentType: {
            name: 'IncidentTypeService',
            path: '../services/IncidentTypeService.js'
        },
        complementaryTaskCategory: {
            name: 'ComplementaryTaskCategoryService',
            path: '../services/ComplementaryTaskCategoryService.js'
        },
        complementaryTaskRecord: {
            name: 'ComplementaryTaskRecordService',
            path: '../services/ComplementaryTaskRecordService.js'
        },
        // VVN Service does not have a repository because it fetches data from the main backend via API
        vvnService: {
            name: 'VVNService',
            path: '../services/VVNService.js'
        },
        vve: {
            name: 'VveService',
            path: '../services/VveService.js'
        }
    },

    controllers: {
        operationPlan: {
            name: 'OperationPlanController',
            path: '../controllers/OperationPlanController.js'
        },
        incident: {
            name: 'IncidentController',
            path: '../controllers/IncidentController.js'
        },
        incidentType: {
            name: 'IncidentTypeController',
            path: '../controllers/IncidentTypeController.js'
        },
        complementaryTaskCategory: {
            name: 'ComplementaryTaskCategoryController',
            path: '../controllers/ComplementaryTaskCategoryController.js'
        },
        complementaryTaskRecord: {
            name: 'ComplementaryTaskRecordController',
            path: '../controllers/ComplementaryTaskRecordController.js'
        },
        vvn: {
            name: 'VVNController',
            path: '../controllers/VVNController.js'
        },
        vve: {
            name: 'VveController',
            path: '../controllers/VveController.js'
        }
    },


};
