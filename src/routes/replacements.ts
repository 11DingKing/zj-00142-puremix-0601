import { Router, Request, Response } from 'express';
import { IngredientReplacement, FormulaIngredient } from '../types';
import { runQuery, getQuery, allQuery } from '../db/connection';

export const replacementRoutes = Router();

replacementRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { original_ingredient_id, replacement_ingredient_id } = req.query;
    let sql = `
      SELECT ir.*,
             o.name as original_name, o.function as original_function, o.is_high_allergen as original_is_high_allergen,
             r.name as replacement_name, r.function as replacement_function, r.is_high_allergen as replacement_is_high_allergen
      FROM ingredient_replacements ir
      JOIN ingredients o ON ir.original_ingredient_id = o.id
      JOIN ingredients r ON ir.replacement_ingredient_id = r.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (original_ingredient_id) {
      sql += ' AND ir.original_ingredient_id = ?';
      params.push(original_ingredient_id);
    }
    if (replacement_ingredient_id) {
      sql += ' AND ir.replacement_ingredient_id = ?';
      params.push(replacement_ingredient_id);
    }
    sql += ' ORDER BY ir.safety_score DESC';

    const rows = await allQuery<any>(sql, params);

    const replacements: IngredientReplacement[] = rows.map((row) => ({
      id: row.id,
      original_ingredient_id: row.original_ingredient_id,
      replacement_ingredient_id: row.replacement_ingredient_id,
      reason: row.reason,
      safety_score: row.safety_score,
      created_at: row.created_at,
      original: {
        id: row.original_ingredient_id,
        name: row.original_name,
        function: row.original_function,
        is_high_allergen: row.original_is_high_allergen,
        created_at: '',
        updated_at: ''
      },
      replacement: {
        id: row.replacement_ingredient_id,
        name: row.replacement_name,
        function: row.replacement_function,
        is_high_allergen: row.replacement_is_high_allergen,
        created_at: '',
        updated_at: ''
      }
    }));

    res.json(replacements);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

replacementRoutes.get('/for-ingredient/:ingredientId', async (req: Request, res: Response) => {
  try {
    const rows = await allQuery<any>(
      `SELECT ir.*,
             o.name as original_name, o.function as original_function, o.is_high_allergen as original_is_high_allergen,
             r.name as replacement_name, r.function as replacement_function, r.is_high_allergen as replacement_is_high_allergen
      FROM ingredient_replacements ir
      JOIN ingredients o ON ir.original_ingredient_id = o.id
      JOIN ingredients r ON ir.replacement_ingredient_id = r.id
      WHERE ir.original_ingredient_id = ?
      ORDER BY ir.safety_score DESC`,
      [req.params.ingredientId]
    );

    const replacements: IngredientReplacement[] = rows.map((row) => ({
      id: row.id,
      original_ingredient_id: row.original_ingredient_id,
      replacement_ingredient_id: row.replacement_ingredient_id,
      reason: row.reason,
      safety_score: row.safety_score,
      created_at: row.created_at,
      original: {
        id: row.original_ingredient_id,
        name: row.original_name,
        function: row.original_function,
        is_high_allergen: row.original_is_high_allergen,
        created_at: '',
        updated_at: ''
      },
      replacement: {
        id: row.replacement_ingredient_id,
        name: row.replacement_name,
        function: row.replacement_function,
        is_high_allergen: row.replacement_is_high_allergen,
        created_at: '',
        updated_at: ''
      }
    }));

    res.json(replacements);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

replacementRoutes.get('/:id', async (req: Request, res: Response) => {
  try {
    const row = await getQuery<any>(
      `SELECT ir.*,
             o.name as original_name, o.function as original_function, o.is_high_allergen as original_is_high_allergen,
             r.name as replacement_name, r.function as replacement_function, r.is_high_allergen as replacement_is_high_allergen
      FROM ingredient_replacements ir
      JOIN ingredients o ON ir.original_ingredient_id = o.id
      JOIN ingredients r ON ir.replacement_ingredient_id = r.id
      WHERE ir.id = ?`,
      [req.params.id]
    );

    if (!row) {
      res.status(404).json({ error: 'Replacement not found' });
      return;
    }

    const replacement: IngredientReplacement = {
      id: row.id,
      original_ingredient_id: row.original_ingredient_id,
      replacement_ingredient_id: row.replacement_ingredient_id,
      reason: row.reason,
      safety_score: row.safety_score,
      created_at: row.created_at,
      original: {
        id: row.original_ingredient_id,
        name: row.original_name,
        function: row.original_function,
        is_high_allergen: row.original_is_high_allergen,
        created_at: '',
        updated_at: ''
      },
      replacement: {
        id: row.replacement_ingredient_id,
        name: row.replacement_name,
        function: row.replacement_function,
        is_high_allergen: row.replacement_is_high_allergen,
        created_at: '',
        updated_at: ''
      }
    };

    res.json(replacement);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

replacementRoutes.post('/', async (req: Request, res: Response) => {
  try {
    const { original_ingredient_id, replacement_ingredient_id, reason, safety_score } = req.body;

    if (!original_ingredient_id || !replacement_ingredient_id || !reason || !safety_score) {
      res.status(400).json({ error: 'All fields are required' });
      return;
    }

    if (original_ingredient_id === replacement_ingredient_id) {
      res.status(400).json({ error: 'Original and replacement ingredients must be different' });
      return;
    }

    if (safety_score < 1 || safety_score > 10) {
      res.status(400).json({ error: 'Safety score must be between 1 and 10' });
      return;
    }

    const original = await getQuery('SELECT * FROM ingredients WHERE id = ?', [original_ingredient_id]);
    const replacement = await getQuery('SELECT * FROM ingredients WHERE id = ?', [replacement_ingredient_id]);

    if (!original || !replacement) {
      res.status(404).json({ error: 'One or both ingredients not found' });
      return;
    }

    const result = await runQuery(
      'INSERT INTO ingredient_replacements (original_ingredient_id, replacement_ingredient_id, reason, safety_score) VALUES (?, ?, ?, ?)',
      [original_ingredient_id, replacement_ingredient_id, reason, safety_score]
    );

    const newReplacement = await getQuery<any>(
      `SELECT ir.*,
             o.name as original_name, o.function as original_function, o.is_high_allergen as original_is_high_allergen,
             r.name as replacement_name, r.function as replacement_function, r.is_high_allergen as replacement_is_high_allergen
      FROM ingredient_replacements ir
      JOIN ingredients o ON ir.original_ingredient_id = o.id
      JOIN ingredients r ON ir.replacement_ingredient_id = r.id
      WHERE ir.id = ?`,
      [(result as any).lastID]
    );

    res.status(201).json(newReplacement);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

replacementRoutes.post('/apply-to-formula', async (req: Request, res: Response) => {
  try {
    const { formula_id, original_ingredient_id, replacement_ingredient_id, new_amount, created_by } = req.body;

    if (!formula_id || !original_ingredient_id || !replacement_ingredient_id) {
      res.status(400).json({ error: 'Formula ID, original and replacement ingredient IDs are required' });
      return;
    }

    const formula = await getQuery<any>(
      `SELECT f.*, fi.id as fi_id, fi.amount
       FROM formulas f
       JOIN formula_ingredients fi ON f.id = fi.formula_id
       WHERE f.id = ? AND fi.ingredient_id = ?`,
      [formula_id, original_ingredient_id]
    );

    if (!formula) {
      res.status(404).json({ error: 'Formula or ingredient not found in formula' });
      return;
    }

    const allFormulaIngredients = await allQuery<FormulaIngredient & { ingredient_id: number; amount: number }>(
      'SELECT ingredient_id, amount FROM formula_ingredients WHERE formula_id = ?',
      [formula_id]
    );

    const newIngredients = allFormulaIngredients
      .filter((fi) => fi.ingredient_id !== original_ingredient_id)
      .map((fi) => ({
        ingredient_id: fi.ingredient_id,
        amount: fi.amount
      }));

    newIngredients.push({
      ingredient_id: replacement_ingredient_id,
      amount: new_amount || formula.amount
    });

    const newVersion = formula.version + 1;

    const newFormulaResult = await runQuery(
      'INSERT INTO formulas (product_id, version, notes, created_by) VALUES (?, ?, ?, ?)',
      [formula.product_id, newVersion, `替换原料: ${original_ingredient_id} -> ${replacement_ingredient_id}`, created_by || null]
    );

    const newFormulaId = (newFormulaResult as any).lastID;

    const insertPromises = newIngredients.map((ing) =>
      runQuery(
        'INSERT INTO formula_ingredients (formula_id, ingredient_id, amount, unit) VALUES (?, ?, ?, ?)',
        [newFormulaId, ing.ingredient_id, ing.amount, '%']
      )
    );

    await Promise.all(insertPromises);

    res.status(201).json({
      message: 'Replacement applied successfully',
      new_formula_id: newFormulaId,
      new_version: newVersion
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

replacementRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const existing = await getQuery('SELECT * FROM ingredient_replacements WHERE id = ?', [req.params.id]);
    if (!existing) {
      res.status(404).json({ error: 'Replacement not found' });
      return;
    }

    await runQuery('DELETE FROM ingredient_replacements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Replacement deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
