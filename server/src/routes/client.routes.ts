import { Router } from 'express';
import { getTopClientsHandler } from '../controllers/client.controller.js';

export const clientRouter = Router();

clientRouter.get('/top', (req, res, next) => {
  void getTopClientsHandler(req, res).catch(next);
});
