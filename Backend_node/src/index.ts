import "dotenv/config";
import express, { type Request, type Response } from 'express';

const app = express();
// Allow the environment to set the port, or default to 3000
const port = process.env.PORT || 3000;

app.get('/', (req: Request, res: Response) => {
    
    console.log("Current Key:", process.env.OPENAI_API_KEY ? "Loaded" : "Missing");

    res.send("Server is up and running!");
});

app.listen(port, () => {
    console.log(`Express is listening at http://localhost:${port}`);
});