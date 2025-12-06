import "dotenv/config";
import express, {} from 'express';
const app = express();
// Allow the environment to set the port, or default to 3000
const port = process.env.PORT || 3000;
app.get('/', (req, res) => {
    console.log("Current Key:", process.env.OPENAI_API_KEY ? "Loaded" : "Missing");
    res.send("Server is up and running!");
});
app.listen(port, () => {
    console.log(`Express is listening at http://localhost:${port}`);
});
//# sourceMappingURL=index.js.map