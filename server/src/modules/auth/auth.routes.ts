import { Router } from 'express';
import { validateBody } from '../../common/middleware/validate';
import { authController } from './auth.controller';
import { authenticate } from './auth.middleware';
import { loginSchema, refreshSchema, registerSchema } from './auth.validation';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), authController.register);
authRouter.post('/login', validateBody(loginSchema), authController.login);
authRouter.post('/refresh', validateBody(refreshSchema), authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', authenticate, authController.me);
