import { Router, Request, Response } from 'express';
import { allQuery, getQuery } from '../db/connection';
import { validateFormula } from '../services/formulaValidator';

export const statsRoutes = Router();

statsRoutes.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const productCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM products'
    );

    const formulaCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM formulas'
    );

    const ingredientCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM ingredients'
    );

    const highAllergenCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM ingredients WHERE is_high_allergen = 1'
    );

    const replacementCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM ingredient_replacements'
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
       ORDER BY st.order_index, p.created_at DESC`
    );

    const productsByStage: Record<string, any[]> = {};
    productStageStats.forEach((p) => {
      const key = p.stage_status === '进行中' ? `进行中 - ${p.current_stage_name}` :
                  p.stage_status === '未达标' ? `未达标 - ${p.current_stage_name}` :
                  `未开始 - ${p.current_stage_name}`;
      if (!productsByStage[key]) {
        productsByStage[key] = [];
      }
      productsByStage[key].push({
        id: p.id,
        name: p.name,
        category: p.category,
        product_status: p.product_status
      });
    });

    res.json({
      summary: {
        total_products: productCount?.count || 0,
        total_formulas: formulaCount?.count || 0,
        total_ingredients: ingredientCount?.count || 0,
        high_allergen_ingredients: highAllergenCount?.count || 0,
        total_replacements: replacementCount?.count || 0
      },
      products_by_stage: productsByStage,
      stage_distribution: productStageStats
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

statsRoutes.get('/products-progress', async (req: Request, res: Response) => {
  try {
    const products = await allQuery<any>(
      'SELECT * FROM products ORDER BY created_at DESC'
    );

    const productStats = await Promise.all(
      products.map(async (product) => {
        const formulas = await allQuery<any>(
          `SELECT f.*,
                  (SELECT COUNT(*) FROM formula_ingredients fi WHERE fi.formula_id = f.id) as ingredient_count,
                  (SELECT COUNT(*) FROM formula_ingredients fi
                   JOIN ingredients i ON fi.ingredient_id = i.id
                   WHERE fi.formula_id = f.id AND i.is_high_allergen = 1) as allergen_count
           FROM formulas f
           WHERE f.product_id = ?
           ORDER BY f.version ASC`,
          [product.id]
        );

        const stages = await allQuery<any>(
          `SELECT ps.*, st.name, st.order_index
           FROM product_stages ps
           JOIN stage_types st ON ps.stage_type_id = st.id
           WHERE ps.product_id = ?
           ORDER BY st.order_index ASC`,
          [product.id]
        );

        const currentStage = stages.find((s) => s.status === '进行中') ||
          stages.find((s) => s.status === '未达标') ||
          stages.find((s) => s.status === '未开始');

        const completedStages = stages.filter((s) => s.status === '达标').length;

        const firstFormula = formulas[0];
        const latestFormula = formulas[formulas.length - 1];

        const ingredientReduction = firstFormula && latestFormula
          ? firstFormula.ingredient_count - latestFormula.ingredient_count
          : 0;

        const allergenReduction = firstFormula && latestFormula
          ? firstFormula.allergen_count - latestFormula.allergen_count
          : 0;

        const latestValidation = latestFormula
          ? validateFormula(
            await allQuery<any>(
              `SELECT fi.*, i.name, i.function, i.is_high_allergen
               FROM formula_ingredients fi
               JOIN ingredients i ON fi.ingredient_id = i.id
               WHERE fi.formula_id = ?`,
              [latestFormula.id]
            ).then(ings => ings.map((ing: any) => ({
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
                created_at: '',
                updated_at: ''
              }
            })))
          )
          : null;

        return {
          product: {
            id: product.id,
            name: product.name,
            category: product.category,
            status: product.status
          },
          current_stage: currentStage ? {
            name: currentStage.name,
            status: currentStage.status,
            notes: currentStage.notes
          } : null,
          stage_progress: {
            completed: completedStages,
            total: stages.length,
            percentage: stages.length > 0 ? Math.round((completedStages / stages.length) * 100) : 0
          },
          formula_iterations: {
            total_versions: formulas.length,
            first_version_date: firstFormula?.created_at,
            latest_version_date: latestFormula?.created_at,
            ingredient_reduction: ingredientReduction,
            allergen_reduction: allergenReduction,
            latest_validation: latestValidation ? {
              ingredient_count: latestValidation.ingredientCount,
              allergen_count: latestValidation.allergenCount,
              allergen_ratio: latestValidation.allergenRatio,
              is_passing: latestValidation.isPassing,
              warnings: latestValidation.warnings
            } : null
          },
          versions: formulas.map((f) => ({
            version: f.version,
            created_at: f.created_at,
            ingredient_count: f.ingredient_count,
            allergen_count: f.allergen_count,
            notes: f.notes
          }))
        };
      })
    );

    res.json(productStats);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

statsRoutes.get('/replacement-adoption', async (req: Request, res: Response) => {
  try {
    const replacements = await allQuery<any>(
      `SELECT ir.*,
              o.name as original_name,
              r.name as replacement_name
       FROM ingredient_replacements ir
       JOIN ingredients o ON ir.original_ingredient_id = o.id
       JOIN ingredients r ON ir.replacement_ingredient_id = r.id`
    );

    const formulaCount = await getQuery<{ count: number }>(
      'SELECT COUNT(*) as count FROM formulas WHERE version > 1'
    );

    const replacementUsagePromises = replacements.map(async (rep) => {
      const formulasWithOriginal = await getQuery<{ count: number }>(
        `SELECT COUNT(DISTINCT f.id) as count
         FROM formulas f
         JOIN formula_ingredients fi ON f.id = fi.formula_id
         WHERE fi.ingredient_id = ?`,
        [rep.original_ingredient_id]
      );

      const formulasWithReplacement = await getQuery<{ count: number }>(
        `SELECT COUNT(DISTINCT f.id) as count
         FROM formulas f
         JOIN formula_ingredients fi ON f.id = fi.formula_id
         WHERE fi.ingredient_id = ?`,
        [rep.replacement_ingredient_id]
      );

      const originalCount = formulasWithOriginal?.count || 0;
      const replacementCount = formulasWithReplacement?.count || 0;
      const adoptionRate = originalCount > 0 ? replacementCount / originalCount : 0;

      return {
        id: rep.id,
        original: {
          id: rep.original_ingredient_id,
          name: rep.original_name
        },
        replacement: {
          id: rep.replacement_ingredient_id,
          name: rep.replacement_name
        },
        reason: rep.reason,
        safety_score: rep.safety_score,
        usage_stats: {
          formulas_with_original: originalCount,
          formulas_with_replacement: replacementCount,
          adoption_rate: adoptionRate,
          adoption_percentage: Math.round(adoptionRate * 100)
        }
      };
    });

    const replacementUsage = await Promise.all(replacementUsagePromises);

    const totalAdoptionRate = replacementUsage.length > 0
      ? replacementUsage.reduce((sum, r) => sum + r.usage_stats.adoption_rate, 0) / replacementUsage.length
      : 0;

    res.json({
      summary: {
        total_replacements: replacements.length,
        total_formulas_with_updates: formulaCount?.count || 0,
        average_adoption_rate: totalAdoptionRate,
        average_adoption_percentage: Math.round(totalAdoptionRate * 100)
      },
      replacements: replacementUsage.sort((a, b) => b.usage_stats.adoption_rate - a.usage_stats.adoption_rate)
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

statsRoutes.get('/formula-slimming', async (req: Request, res: Response) => {
  try {
    const products = await allQuery<any>(
      'SELECT * FROM products ORDER BY created_at DESC'
    );

    const slimmingStats = await Promise.all(
      products.map(async (product) => {
        const formulas = await allQuery<any>(
          `SELECT f.*,
                  (SELECT COUNT(*) FROM formula_ingredients fi WHERE fi.formula_id = f.id) as ingredient_count,
                  (SELECT COUNT(*) FROM formula_ingredients fi
                   JOIN ingredients i ON fi.ingredient_id = i.id
                   WHERE fi.formula_id = f.id AND i.is_high_allergen = 1) as allergen_count
           FROM formulas f
           WHERE f.product_id = ?
           ORDER BY f.version ASC`,
          [product.id]
        );

        if (formulas.length < 2) {
          return {
            product: { id: product.id, name: product.name, category: product.category },
            has_multiple_versions: false,
            slimming: null
          };
        }

        const first = formulas[0];
        const latest = formulas[formulas.length - 1];

        const ingredientsSlimmed = first.ingredient_count - latest.ingredient_count;
        const allergensSlimmed = first.allergen_count - latest.allergen_count;
        const slimPercentage = first.ingredient_count > 0
          ? Math.round((ingredientsSlimmed / first.ingredient_count) * 100)
          : 0;

        const versionHistory = formulas.map((f, i) => {
          const prev = i > 0 ? formulas[i - 1] : null;
          return {
            version: f.version,
            created_at: f.created_at,
            ingredient_count: f.ingredient_count,
            allergen_count: f.allergen_count,
            change_from_previous: prev ? {
              ingredients_changed: f.ingredient_count - prev.ingredient_count,
              allergens_changed: f.allergen_count - prev.allergen_count
            } : null
          };
        });

        return {
          product: { id: product.id, name: product.name, category: product.category },
          has_multiple_versions: true,
          slimming: {
            original_ingredient_count: first.ingredient_count,
            latest_ingredient_count: latest.ingredient_count,
            ingredients_slimmed: ingredientsSlimmed,
            slim_percentage: slimPercentage,
            original_allergen_count: first.allergen_count,
            latest_allergen_count: latest.allergen_count,
            allergens_slimmed: allergensSlimmed,
            version_history: versionHistory
          }
        };
      })
    );

    const totalOriginal = slimmingStats.reduce((sum, s) => sum + (s.slimming?.original_ingredient_count || 0), 0);
    const totalLatest = slimmingStats.reduce((sum, s) => sum + (s.slimming?.latest_ingredient_count || 0), 0);
    const totalSlimmed = totalOriginal - totalLatest;
    const avgSlimPercentage = totalOriginal > 0 ? Math.round((totalSlimmed / totalOriginal) * 100) : 0;

    res.json({
      summary: {
        products_with_updates: slimmingStats.filter((s) => s.has_multiple_versions).length,
        total_ingredients_slimmed: totalSlimmed,
        average_slim_percentage: avgSlimPercentage
      },
      products: slimmingStats
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
