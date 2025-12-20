import { Router } from 'express';
import oemRoute from './routes/oemRoute.js';
import operationPlanRoute from './routes/operationPlanRoute.js';

export default () => {
	const app = Router();

	// Register OEM routes with authentication
	oemRoute(app);

	// Register OperationPlan routes with authentication
	operationPlanRoute(app);

	return app
}
