import { Router } from 'express';
import oemRoute from './routes/oemRoute.js';

export default () => {
	const app = Router();

	// Register OEM routes with authentication
	oemRoute(app);

	return app
}
