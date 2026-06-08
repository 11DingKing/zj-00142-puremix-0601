import express from "express";
import cors from "cors";
import helmet from "helmet";
import { initDb } from "./db/connection";
import { ingredientRoutes } from "./routes/ingredients";
import { productRoutes } from "./routes/products";
import { formulaRoutes } from "./routes/formulas";
import { replacementRoutes } from "./routes/replacements";
import { stageRoutes } from "./routes/stages";
import { statsRoutes } from "./routes/stats";
import { approvalRoutes } from "./routes/approvals";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/ingredients", ingredientRoutes);
app.use("/api/products", productRoutes);
app.use("/api/formulas", formulaRoutes);
app.use("/api/replacements", replacementRoutes);
app.use("/api/stages", stageRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/approvals", approvalRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "PureMix Formula Server is running" });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
