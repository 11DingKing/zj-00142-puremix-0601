import { Router, Request, Response } from "express";
import { FormulaWithIngredients } from "../types";
import { runQuery, getQuery, serialize } from "../db/connection";
import {
  validateFormula,
  diffFormulas,
  getFormulaWithIngredients,
  calculateValidationImprovements,
  getLastApprovedBaselineVersion,
} from "../services/formulaCalculationService";
import {
  createApproval,
  getApprovalWithDetails,
} from "../services/approvalService";

export const formulaRoutes = Router();

formulaRoutes.get(
  "/product/:productId",
  async (req: Request, res: Response) => {
    try {
      const formulas = await getQuery<any[]>(
        "SELECT id FROM formulas WHERE product_id = ? ORDER BY version DESC",
        [req.params.productId],
      );

      const formulasWithIngredients = await Promise.all(
        (formulas || []).map((f) => getFormulaWithIngredients(f.id)),
      );

      res.json(formulasWithIngredients.filter(Boolean));
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

formulaRoutes.get("/:id", async (req: Request, res: Response) => {
  try {
    const formula = await getFormulaWithIngredients(parseInt(req.params.id));
    if (!formula) {
      res.status(404).json({ error: "Formula not found" });
      return;
    }
    res.json(formula);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

formulaRoutes.get("/:id/validate", async (req: Request, res: Response) => {
  try {
    const formula = await getFormulaWithIngredients(parseInt(req.params.id));
    if (!formula) {
      res.status(404).json({ error: "Formula not found" });
      return;
    }

    const validation = validateFormula(formula.ingredients);
    res.json({ formula, validation });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

formulaRoutes.get(
  "/:id/diff/:compareId",
  async (req: Request, res: Response) => {
    try {
      const formula1 = await getFormulaWithIngredients(parseInt(req.params.id));
      const formula2 = await getFormulaWithIngredients(
        parseInt(req.params.compareId),
      );

      if (!formula1 || !formula2) {
        res.status(404).json({ error: "One or both formulas not found" });
        return;
      }

      const diff = diffFormulas(formula2.ingredients, formula1.ingredients);
      const validation1 = validateFormula(formula1.ingredients);
      const validation2 = validateFormula(formula2.ingredients);
      const improvements = calculateValidationImprovements(
        validation2,
        validation1,
      );

      res.json({
        formula: formula1,
        compareTo: formula2,
        diff,
        validation: validation1,
        previousValidation: validation2,
        improvements,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

formulaRoutes.post(
  "/product/:productId",
  async (req: Request, res: Response) => {
    try {
      const { productId } = req.params;
      const { ingredients, notes, created_by } = req.body;

      if (
        !ingredients ||
        !Array.isArray(ingredients) ||
        ingredients.length === 0
      ) {
        res.status(400).json({ error: "At least one ingredient is required" });
        return;
      }

      const product = await getQuery("SELECT * FROM products WHERE id = ?", [
        productId,
      ]);
      if (!product) {
        res.status(404).json({ error: "Product not found" });
        return;
      }

      const lastVersion = await getQuery<{ max: number }>(
        "SELECT MAX(version) as max FROM formulas WHERE product_id = ?",
        [productId],
      );
      const newVersion = (lastVersion?.max || 0) + 1;

      serialize(() => {
        runQuery(
          "INSERT INTO formulas (product_id, version, notes, created_by) VALUES (?, ?, ?, ?)",
          [productId, newVersion, notes || null, created_by || null],
        )
          .then((result: any) => {
            const formulaId = result.lastID;
            const insertPromises = ingredients.map(
              (ing: { ingredient_id: number; amount: number; unit?: string }) =>
                runQuery(
                  "INSERT INTO formula_ingredients (formula_id, ingredient_id, amount, unit) VALUES (?, ?, ?, ?)",
                  [formulaId, ing.ingredient_id, ing.amount, ing.unit || "%"],
                ),
            );

            Promise.all(insertPromises)
              .then(async () => {
                const formula = await getFormulaWithIngredients(formulaId);
                const validation = validateFormula(formula!.ingredients);

                const baselineVersion =
                  await getLastApprovedBaselineVersion(
                    parseInt(productId),
                    newVersion,
                  );
                await createApproval(
                  formulaId,
                  created_by || "研发员",
                  baselineVersion ?? undefined,
                );
                const approvalDetails = await getApprovalWithDetails(formulaId);

                res
                  .status(201)
                  .json({ formula, validation, approval: approvalDetails });
              })
              .catch((err) => {
                res.status(500).json({ error: (err as Error).message });
              });
          })
          .catch((err) => {
            res.status(500).json({ error: (err as Error).message });
          });
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

formulaRoutes.post("/:id/new-version", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { ingredients, notes, created_by } = req.body;

    const oldFormula = await getFormulaWithIngredients(parseInt(id));
    if (!oldFormula) {
      res.status(404).json({ error: "Formula not found" });
      return;
    }

    if (
      !ingredients ||
      !Array.isArray(ingredients) ||
      ingredients.length === 0
    ) {
      res.status(400).json({ error: "At least one ingredient is required" });
      return;
    }

    const newVersion = oldFormula.version + 1;

    serialize(() => {
      runQuery(
        "INSERT INTO formulas (product_id, version, notes, created_by) VALUES (?, ?, ?, ?)",
        [oldFormula.product_id, newVersion, notes || null, created_by || null],
      )
        .then((result: any) => {
          const formulaId = result.lastID;
          const insertPromises = ingredients.map(
            (ing: { ingredient_id: number; amount: number; unit?: string }) =>
              runQuery(
                "INSERT INTO formula_ingredients (formula_id, ingredient_id, amount, unit) VALUES (?, ?, ?, ?)",
                [formulaId, ing.ingredient_id, ing.amount, ing.unit || "%"],
              ),
          );

          Promise.all(insertPromises)
            .then(async () => {
              const formula = await getFormulaWithIngredients(formulaId);
              const validation = validateFormula(formula!.ingredients);
              const diff = diffFormulas(
                oldFormula.ingredients,
                formula!.ingredients,
              );

              const baselineVersion =
                await getLastApprovedBaselineVersion(
                  oldFormula.product_id,
                  newVersion,
                );
              await createApproval(
                formulaId,
                created_by || "研发员",
                baselineVersion ?? undefined,
              );
              const approvalDetails = await getApprovalWithDetails(formulaId);

              res
                .status(201)
                .json({ formula, validation, diff, approval: approvalDetails });
            })
            .catch((err) => {
              res.status(500).json({ error: (err as Error).message });
            });
        })
        .catch((err) => {
          res.status(500).json({ error: (err as Error).message });
        });
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

formulaRoutes.delete("/:id", async (req: Request, res: Response) => {
  try {
    const existing = await getQuery<{ id: number }>(
      "SELECT id FROM formulas WHERE id = ?",
      [req.params.id],
    );
    if (!existing) {
      res.status(404).json({ error: "Formula not found" });
      return;
    }

    await runQuery("DELETE FROM formulas WHERE id = ?", [req.params.id]);
    res.json({ message: "Formula deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
