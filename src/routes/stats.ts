import { Router, Request, Response } from "express";
import { allQuery, getQuery } from "../db/connection";
import { validateFormula } from "../services/formulaValidator";
import { getProductApprovalStatus } from "../services/approvalService";

export const statsRoutes = Router();

statsRoutes.get("/dashboard", async (req: Request, res: Response) => {
  try {
    const productCount = await getQuery<{ count: number }>(
      "SELECT COUNT(*) as count FROM products",
    );

    const formulaCount = await getQuery<{ count: number }>(
      "SELECT COUNT(*) as count FROM formulas",
    );

    const ingredientCount = await getQuery<{ count: number }>(
      "SELECT COUNT(*) as count FROM ingredients",
    );

    const highAllergenCount = await getQuery<{ count: number }>(
      "SELECT COUNT(*) as count FROM ingredients WHERE is_high_allergen = 1",
    );

    const replacementCount = await getQuery<{ count: number }>(
      "SELECT COUNT(*) as count FROM ingredient_replacements",
    );

    const productStageStats = await allQuery<any>(
      `SELECT p.id, p.name, p.category, p.status as product_status,
              st.name as current_stage_name, st.order_index,
              ps.status as stage_status
       FROM products p
       JOIN product_stages ps ON p.id = ps.product_id
       JOIN stage_types st ON ps.stage_type_id = st.id
       WHERE ps.status IN ('进行中', '未达标', '未开始')
       AND st.order_index = (
         SELECT MIN(st2.order_index)
         FROM product_stages ps2
         JOIN stage_types st2 ON ps2.stage_type_id = st2.id
         WHERE ps2.product_id = p.id
         AND ps2.status IN ('进行中', '未达标', '未开始')
       )
       ORDER BY st.order_index, p.created_at DESC`,
    );

    const productsByStage: Record<string, any[]> = {};
    productStageStats.forEach((p) => {
      const key =
        p.stage_status === "进行中"
          ? `进行中 - ${p.current_stage_name}`
          : p.stage_status === "未达标"
            ? `未达标 - ${p.current_stage_name}`
            : `未开始 - ${p.current_stage_name}`;
      if (!productsByStage[key]) {
        productsByStage[key] = [];
      }
      productsByStage[key].push({
        id: p.id,
        name: p.name,
        category: p.category,
        product_status: p.product_status,
      });
    });

    const approvalStats = await allQuery<any>(
      `SELECT p.id, p.name, p.category, p.status as product_status,
              f.version as formula_version,
              fa.status as approval_status,
              ar.name as current_approval_role,
              ar.order_index as approval_order_index,
              (SELECT COUNT(*) FROM approval_records apr 
               WHERE apr.approval_id = fa.id AND apr.action = '通过') as approved_count
       FROM products p
       JOIN formulas f ON p.id = f.product_id
       LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
       LEFT JOIN approval_roles ar ON fa.current_role_id = ar.id
       WHERE f.version = (
         SELECT MAX(version) FROM formulas WHERE product_id = p.id
       )
       ORDER BY 
         CASE fa.status 
           WHEN '会签中' THEN 1
           WHEN '已驳回' THEN 2
           WHEN '待会签' THEN 3
           WHEN '已通过' THEN 4
           WHEN '已定稿' THEN 5
           ELSE 6
         END,
         ar.order_index, p.created_at DESC`,
    );

    const productsByApproval: Record<string, any[]> = {};
    approvalStats.forEach((p) => {
      let key: string;
      if (!p.approval_status) {
        key = "待会签";
      } else if (p.approval_status === "会签中") {
        key = `会签中 - ${p.current_approval_role}`;
      } else if (p.approval_status === "已驳回") {
        key = "已驳回";
      } else {
        key = p.approval_status;
      }
      if (!productsByApproval[key]) {
        productsByApproval[key] = [];
      }
      productsByApproval[key].push({
        id: p.id,
        name: p.name,
        category: p.category,
        product_status: p.product_status,
        formula_version: p.formula_version,
        approved_count: p.approved_count || 0,
        total_roles: 3,
      });
    });

    res.json({
      summary: {
        total_products: productCount?.count || 0,
        total_formulas: formulaCount?.count || 0,
        total_ingredients: ingredientCount?.count || 0,
        high_allergen_ingredients: highAllergenCount?.count || 0,
        total_replacements: replacementCount?.count || 0,
      },
      products_by_stage: productsByStage,
      stage_distribution: productStageStats,
      products_by_approval: productsByApproval,
      approval_distribution: approvalStats,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

statsRoutes.get("/products-progress", async (req: Request, res: Response) => {
  try {
    const products = await allQuery<any>(
      "SELECT * FROM products ORDER BY created_at DESC",
    );

    const productStats = await Promise.all(
      products.map(async (product) => {
        const formulas = await allQuery<any>(
          `SELECT f.*,
                  (SELECT COUNT(*) FROM formula_ingredients fi WHERE fi.formula_id = f.id) as ingredient_count,
                  (SELECT COUNT(*) FROM formula_ingredients fi
                   JOIN ingredients i ON fi.ingredient_id = i.id
                   WHERE fi.formula_id = f.id AND i.is_high_allergen = 1) as allergen_count,
                  fa.status as approval_status
           FROM formulas f
           LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
           WHERE f.product_id = ?
           ORDER BY f.version ASC`,
          [product.id],
        );

        const stages = await allQuery<any>(
          `SELECT ps.*, st.name, st.order_index
           FROM product_stages ps
           JOIN stage_types st ON ps.stage_type_id = st.id
           WHERE ps.product_id = ?
           ORDER BY st.order_index ASC`,
          [product.id],
        );

        const currentStage =
          stages.find((s) => s.status === "进行中") ||
          stages.find((s) => s.status === "未达标") ||
          stages.find((s) => s.status === "未开始");

        const completedStages = stages.filter(
          (s) => s.status === "达标",
        ).length;

        const firstFormula = formulas[0];
        const latestFormula = formulas[formulas.length - 1];

        const approvedFormulas = formulas.filter((f) => {
          const approvalStatus = (f as any).approval_status;
          return approvalStatus === "已通过" || approvalStatus === "已定稿";
        });

        const baselineFormula =
          approvedFormulas.length > 0
            ? approvedFormulas[approvedFormulas.length - 1]
            : firstFormula;

        const ingredientReduction =
          baselineFormula && latestFormula
            ? Math.max(
                0,
                baselineFormula.ingredient_count -
                  latestFormula.ingredient_count,
              )
            : 0;

        const allergenReduction =
          baselineFormula && latestFormula
            ? Math.max(
                0,
                baselineFormula.allergen_count - latestFormula.allergen_count,
              )
            : 0;

        const latestValidation = latestFormula
          ? validateFormula(
              await allQuery<any>(
                `SELECT fi.*, i.name, i.function, i.is_high_allergen
               FROM formula_ingredients fi
               JOIN ingredients i ON fi.ingredient_id = i.id
               WHERE fi.formula_id = ?`,
                [latestFormula.id],
              ).then((ings) =>
                ings.map((ing: any) => ({
                  id: ing.id,
                  formula_id: ing.formula_id,
                  ingredient_id: ing.ingredient_id,
                  amount: ing.amount,
                  unit: ing.unit,
                  ingredient: {
                    id: ing.ingredient_id,
                    name: ing.name,
                    function: ing.function,
                    is_high_allergen: ing.is_high_allergen,
                    created_at: "",
                    updated_at: "",
                  },
                })),
              ),
            )
          : null;

        const approvalStatus = latestFormula
          ? await getProductApprovalStatus(product.id)
          : null;

        return {
          product: {
            id: product.id,
            name: product.name,
            category: product.category,
            status: product.status,
          },
          current_stage: currentStage
            ? {
                name: currentStage.name,
                status: currentStage.status,
                notes: currentStage.notes,
              }
            : null,
          approval_status: approvalStatus
            ? {
                formula_id: approvalStatus.formula_id,
                version: approvalStatus.version,
                status: approvalStatus.approval_status,
                current_role: approvalStatus.current_role,
                approved_count: approvalStatus.approved_count,
                total_roles: approvalStatus.total_roles,
                records: approvalStatus.records,
              }
            : null,
          stage_progress: {
            completed: completedStages,
            total: stages.length,
            percentage:
              stages.length > 0
                ? Math.round((completedStages / stages.length) * 100)
                : 0,
          },
          formula_iterations: {
            total_versions: formulas.length,
            first_version_date: firstFormula?.created_at,
            latest_version_date: latestFormula?.created_at,
            baseline_version: baselineFormula?.version,
            baseline_ingredient_count: baselineFormula?.ingredient_count,
            ingredient_reduction: ingredientReduction,
            allergen_reduction: allergenReduction,
            latest_validation: latestValidation
              ? {
                  ingredient_count: latestValidation.ingredientCount,
                  allergen_count: latestValidation.allergenCount,
                  allergen_ratio: latestValidation.allergenRatio,
                  is_passing: latestValidation.isPassing,
                  warnings: latestValidation.warnings,
                }
              : null,
          },
          versions: formulas.map((f, i) => ({
            version: f.version,
            created_at: f.created_at,
            ingredient_count: f.ingredient_count,
            allergen_count: f.allergen_count,
            notes: f.notes,
            approval_status: (f as any).approval_status || null,
            is_baseline:
              approvedFormulas.length > 0
                ? f.id === baselineFormula?.id
                : i === 0,
          })),
        };
      }),
    );

    res.json(productStats);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

statsRoutes.get(
  "/replacement-adoption",
  async (req: Request, res: Response) => {
    try {
      const replacements = await allQuery<any>(
        `SELECT ir.*,
              o.name as original_name,
              r.name as replacement_name
       FROM ingredient_replacements ir
       JOIN ingredients o ON ir.original_ingredient_id = o.id
       JOIN ingredients r ON ir.replacement_ingredient_id = r.id`,
      );

      const formulaCount = await getQuery<{ count: number }>(
        "SELECT COUNT(*) as count FROM formulas WHERE version > 1",
      );

      const replacementUsagePromises = replacements.map(async (rep) => {
        const formulasWithOriginal = await getQuery<{ count: number }>(
          `SELECT COUNT(DISTINCT f.id) as count
         FROM formulas f
         JOIN formula_ingredients fi ON f.id = fi.formula_id
         WHERE fi.ingredient_id = ?`,
          [rep.original_ingredient_id],
        );

        const formulasWithReplacement = await getQuery<{ count: number }>(
          `SELECT COUNT(DISTINCT f.id) as count
         FROM formulas f
         JOIN formula_ingredients fi ON f.id = fi.formula_id
         WHERE fi.ingredient_id = ?`,
          [rep.replacement_ingredient_id],
        );

        const originalCount = formulasWithOriginal?.count || 0;
        const replacementCount = formulasWithReplacement?.count || 0;
        const adoptionRate =
          originalCount > 0 ? replacementCount / originalCount : 0;

        return {
          id: rep.id,
          original: {
            id: rep.original_ingredient_id,
            name: rep.original_name,
          },
          replacement: {
            id: rep.replacement_ingredient_id,
            name: rep.replacement_name,
          },
          reason: rep.reason,
          safety_score: rep.safety_score,
          usage_stats: {
            formulas_with_original: originalCount,
            formulas_with_replacement: replacementCount,
            adoption_rate: adoptionRate,
            adoption_percentage: Math.round(adoptionRate * 100),
          },
        };
      });

      const replacementUsage = await Promise.all(replacementUsagePromises);

      const totalAdoptionRate =
        replacementUsage.length > 0
          ? replacementUsage.reduce(
              (sum, r) => sum + r.usage_stats.adoption_rate,
              0,
            ) / replacementUsage.length
          : 0;

      res.json({
        summary: {
          total_replacements: replacements.length,
          total_formulas_with_updates: formulaCount?.count || 0,
          average_adoption_rate: totalAdoptionRate,
          average_adoption_percentage: Math.round(totalAdoptionRate * 100),
        },
        replacements: replacementUsage.sort(
          (a, b) => b.usage_stats.adoption_rate - a.usage_stats.adoption_rate,
        ),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  },
);

statsRoutes.get("/formula-slimming", async (req: Request, res: Response) => {
  try {
    const products = await allQuery<any>(
      "SELECT * FROM products ORDER BY created_at DESC",
    );

    const slimmingStats = await Promise.all(
      products.map(async (product) => {
        const formulas = await allQuery<any>(
          `SELECT f.*,
                  (SELECT COUNT(*) FROM formula_ingredients fi WHERE fi.formula_id = f.id) as ingredient_count,
                  (SELECT COUNT(*) FROM formula_ingredients fi
                   JOIN ingredients i ON fi.ingredient_id = i.id
                   WHERE fi.formula_id = f.id AND i.is_high_allergen = 1) as allergen_count,
                  fa.status as approval_status
           FROM formulas f
           LEFT JOIN formula_approvals fa ON f.id = fa.formula_id
           WHERE f.product_id = ?
           ORDER BY f.version ASC`,
          [product.id],
        );

        if (formulas.length < 2) {
          return {
            product: {
              id: product.id,
              name: product.name,
              category: product.category,
            },
            has_multiple_versions: false,
            slimming: null,
          };
        }

        const first = formulas[0];
        const latest = formulas[formulas.length - 1];

        const approvedFormulas = formulas.filter((f) => {
          const approvalStatus = (f as any).approval_status;
          return approvalStatus === "已通过" || approvalStatus === "已定稿";
        });

        const baseline =
          approvedFormulas.length > 0
            ? approvedFormulas[approvedFormulas.length - 1]
            : first;

        const ingredientsSlimmed = Math.max(
          0,
          baseline.ingredient_count - latest.ingredient_count,
        );
        const allergensSlimmed = Math.max(
          0,
          baseline.allergen_count - latest.allergen_count,
        );
        const slimPercentage =
          baseline.ingredient_count > 0
            ? Math.round((ingredientsSlimmed / baseline.ingredient_count) * 100)
            : 0;

        const versionHistory = formulas.map((f, i) => {
          const prev = i > 0 ? formulas[i - 1] : null;
          return {
            version: f.version,
            created_at: f.created_at,
            ingredient_count: f.ingredient_count,
            allergen_count: f.allergen_count,
            approval_status: (f as any).approval_status || null,
            is_baseline:
              approvedFormulas.length > 0 ? f.id === baseline.id : i === 0,
            change_from_previous: prev
              ? {
                  ingredients_changed:
                    f.ingredient_count - prev.ingredient_count,
                  allergens_changed: f.allergen_count - prev.allergen_count,
                }
              : null,
          };
        });

        return {
          product: {
            id: product.id,
            name: product.name,
            category: product.category,
          },
          has_multiple_versions: true,
          slimming: {
            baseline_version: baseline.version,
            baseline_ingredient_count: baseline.ingredient_count,
            baseline_allergen_count: baseline.allergen_count,
            original_ingredient_count: first.ingredient_count,
            latest_ingredient_count: latest.ingredient_count,
            ingredients_slimmed: ingredientsSlimmed,
            slim_percentage: slimPercentage,
            original_allergen_count: first.allergen_count,
            latest_allergen_count: latest.allergen_count,
            allergens_slimmed: allergensSlimmed,
            version_history: versionHistory,
          },
        };
      }),
    );

    const totalBaseline = slimmingStats.reduce(
      (sum, s) => sum + (s.slimming?.baseline_ingredient_count || 0),
      0,
    );
    const totalLatest = slimmingStats.reduce(
      (sum, s) => sum + (s.slimming?.latest_ingredient_count || 0),
      0,
    );
    const totalSlimmed = Math.max(0, totalBaseline - totalLatest);
    const avgSlimPercentage =
      totalBaseline > 0 ? Math.round((totalSlimmed / totalBaseline) * 100) : 0;

    res.json({
      summary: {
        products_with_updates: slimmingStats.filter(
          (s) => s.has_multiple_versions,
        ).length,
        total_ingredients_slimmed: totalSlimmed,
        average_slim_percentage: avgSlimPercentage,
      },
      products: slimmingStats,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
