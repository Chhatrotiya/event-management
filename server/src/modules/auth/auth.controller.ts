import { Request, Response } from 'express';
import { authService } from './auth.service';

/** Thin HTTP layer: delegates to the service and shapes the response. */
export const authController = {
  register: async (req: Request, res: Response) => {
    res.status(201).json(await authService.register(req.body));
  },
  login: async (req: Request, res: Response) => {
    res.json(await authService.login(req.body));
  },
  refresh: async (req: Request, res: Response) => {
    res.json(await authService.refresh(req.body.refreshToken));
  },
  logout: async (req: Request, res: Response) => {
    await authService.logout(req.body.refreshToken ?? '');
    res.status(204).end();
  },
  me: async (req: Request, res: Response) => {
    res.json({ user: await authService.getUser(req.auth!.userId) });
  },
};
