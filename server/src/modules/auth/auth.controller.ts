import { Request, Response } from 'express';
import { assertCsrfHeader, clearAuthCookies, readCookie, REFRESH_COOKIE, setAuthCookies } from './auth.cookies';
import { authService } from './auth.service';

/** Thin HTTP layer: delegates to the service and shapes the response. */
export const authController = {
  register: async (req: Request, res: Response) => {
    const { user, ...tokens } = await authService.register(req.body);
    setAuthCookies(res, tokens);
    res.status(201).json({ user });
  },
  login: async (req: Request, res: Response) => {
    const { user, ...tokens } = await authService.login(req.body);
    setAuthCookies(res, tokens);
    res.json({ user });
  },
  refresh: async (req: Request, res: Response) => {
    assertCsrfHeader(req);
    try {
      setAuthCookies(res, await authService.refresh(readCookie(req, REFRESH_COOKIE) ?? ''));
      res.status(204).end();
    } catch (err) {
      clearAuthCookies(res); // a dead session: stop the browser sending the cookies
      throw err;
    }
  },
  logout: async (req: Request, res: Response) => {
    assertCsrfHeader(req);
    await authService.logout(readCookie(req, REFRESH_COOKIE) ?? '');
    clearAuthCookies(res);
    res.status(204).end();
  },
  me: async (req: Request, res: Response) => {
    res.json({ user: await authService.getUser(req.auth!.userId) });
  },
};
