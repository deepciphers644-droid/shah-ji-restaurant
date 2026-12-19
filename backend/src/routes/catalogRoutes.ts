import { Router } from 'express';
import { getPublicCatalog, getStore } from '../db/store.ts';

const catalogRoutes = Router();

catalogRoutes.get('/menu', (_req, res) => {
  const catalog = getPublicCatalog();
  res.json({
    success: true,
    data: {
      categories: catalog.categories,
      products: catalog.products,
      promotions: catalog.promotions,
      updatedAt: catalog.updatedAt,
    },
  });
});

catalogRoutes.get('/categories', (_req, res) => {
  const catalog = getPublicCatalog();
  res.json({ success: true, data: catalog.categories });
});

catalogRoutes.get('/promotions', (_req, res) => {
  const catalog = getPublicCatalog();
  res.json({ success: true, data: catalog.promotions });
});

catalogRoutes.get('/branches', (_req, res) => {
  const catalog = getPublicCatalog();
  res.json({ success: true, data: catalog.branches });
});

catalogRoutes.get('/zones', (_req, res) => {
  const catalog = getPublicCatalog();
  res.json({ success: true, data: catalog.zones });
});

catalogRoutes.get('/content', (_req, res) => {
  const store = getStore();
  res.json({ success: true, data: store.websiteContent });
});

export { catalogRoutes };
