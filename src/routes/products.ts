import { Router, Request, Response } from 'express';
import { Product } from '../types';
import { runQuery, getQuery, allQuery } from '../db/connection';

export const productRoutes = Router();

productRoutes.get('/', async (req: Request, res: Response) => {
  try {
    const { status, category } = req.query;
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params: any[] = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    sql += ' ORDER BY created_at DESC';

    const products = await allQuery<Product>(sql, params);
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

productRoutes.get('/:id', async (req: Request, res: Response) => {
  try {
    const product = await getQuery<Product>(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

productRoutes.post('/', async (req: Request, res: Response) => {
  try {
    const { name, category, description, status } = req.body;

    if (!name || !category) {
      res.status(400).json({ error: 'Name and category are required' });
      return;
    }

    const result = await runQuery(
      'INSERT INTO products (name, category, description, status) VALUES (?, ?, ?, ?)',
      [name, category, description || null, status || '研发中']
    );

    const productId = (result as any).lastID;

    await runQuery(
      `INSERT INTO product_stages (product_id, stage_type_id, status)
       SELECT ?, id, '未开始' FROM stage_types ORDER BY order_index`,
      [productId]
    );

    const product = await getQuery<Product>(
      'SELECT * FROM products WHERE id = ?',
      [productId]
    );
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

productRoutes.put('/:id', async (req: Request, res: Response) => {
  try {
    const { name, category, description, status } = req.body;

    const existing = await getQuery<Product>(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    await runQuery(
      'UPDATE products SET name = COALESCE(?, name), category = COALESCE(?, category), description = COALESCE(?, description), status = COALESCE(?, status), updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [
        name || null,
        category || null,
        description || null,
        status || null,
        req.params.id
      ]
    );

    const updated = await getQuery<Product>(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

productRoutes.delete('/:id', async (req: Request, res: Response) => {
  try {
    const existing = await getQuery<Product>(
      'SELECT * FROM products WHERE id = ?',
      [req.params.id]
    );
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    await runQuery('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});
