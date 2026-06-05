import { Router, Request, Response } from 'express';
import { Ingredient } from '../types';
import { runQuery, getQuery, allQuery } from '../db/connection';

export const ingredientRoutes = Router();

ingredientRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { function: func, is_high_allergen } = req.query;
    let sql = 'SELECT * FROM ingredients WHERE 1=1';
    const params: any[] = [];

    if (func) {
      sql += ' AND function = ?';
      params.push(func);
    }
    if (is_high_allergen !== undefined) {
      sql += ' AND is_high_allergen = ?';
      params.push(is_high_allergen === 'true' ? 1 : 0);
    }
    sql += ' ORDER BY name ASC';

    const ingredients = await allQuery<Ingredient>(sql, params);
    res.json(ingredients);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

ingredientRoutes.get('/high-allergen', async (req: Request, res: Response) => {
  try {
    const ingredients = await allQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE is_high_allergen = 1 ORDER BY name ASC'
    );
    res.json(ingredients);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

ingredientRoutes.get('/:id', async (req: Request, res: Response) => {
  try {
    const ingredient = await getQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE id = ?',
      [req.params.id]
    );
    if (!ingredient) {
      res.status(404).json({ error: 'Ingredient not found' });
      return;
    }
    res.json(ingredient);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

ingredientRoutes.post('/', async (req: Request, res: Response) => {
  try {
    const { name, function: func, is_high_allergen, description } = req.body;

    if (!name || !func) {
      res.status(400).json({ error: 'Name and function are required' });
      return;
    }

    const validFunctions = ['着色', '保湿', '成膜', '防腐', '香精', '乳化', '增稠', '调理'];
    if (!validFunctions.includes(func)) {
      res.status(400).json({ error: `Invalid function. Must be one of: ${validFunctions.join(', ')}` });
      return;
    }

    const result = await runQuery(
      'INSERT INTO ingredients (name, function, is_high_allergen, description) VALUES (?, ?, ?, ?)',
      [name, func, is_high_allergen ? 1 : 0, description || null]
    );

    const ingredient = await getQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE id = ?',
      [(result as any).lastID]
    );
    res.status(201).json(ingredient);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

ingredientRoutes.put('/:id', async (req: Request, res: Response) => {
  try {
    const { name, function: func, is_high_allergen, description } = req.body;

    const existing = await getQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE id = ?',
      [req.params.id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Ingredient not found' });
      return;
    }

    const validFunctions = ['着色', '保湿', '成膜', '防腐', '香精', '乳化', '增稠', '调理'];
    if (func && !validFunctions.includes(func)) {
      res.status(400).json({ error: `Invalid function. Must be one of: ${validFunctions.join(', ')}` });
      return;
    }

    await runQuery(
      'UPDATE ingredients SET name = COALESCE(?, name), function = COALESCE(?, function), is_high_allergen = COALESCE(?, is_high_allergen), description = COALESCE(?, description), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [
        name || null,
        func || null,
        is_high_allergen !== undefined ? (is_high_allergen ? 1 : 0) : null,
        description || null,
        req.params.id
      ]
    );

    const updated = await getQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE id = ?',
      [req.params.id]
    );
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

ingredientRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const existing = await getQuery<Ingredient>(
      'SELECT * FROM ingredients WHERE id = ?',
      [req.params.id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Ingredient not found' });
      return;
    }

    await runQuery('DELETE FROM ingredients WHERE id = ?', [req.params.id]);
    res.json({ message: 'Ingredient deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
