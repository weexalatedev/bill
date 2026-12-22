import { Router } from 'express';
import {
  clerkEnabled,
  devSignupEnabled,
  r2Enabled,
  env,
  llmEnabled,
  geminiEnabled,
  stripeEnabled,
  testPaymentsEnabled,
} from '../env.js';
import { requireUser } from '../auth.js';
import { requireActiveSubscription } from '../middleware/subscription.js';
import { authRouter } from './auth.js';
import { workspaceRouter } from './workspace.js';
import { invoicesRouter } from './invoices.js';
import { actionsRouter } from './actions.js';
import { uploadsRouter } from './uploads.js';
import { analysisRouter, priceCapHandler } from './analysis.js';
import { accountRouter } from './account.js';
import { liveRouter } from './live.js';
import { copilotRouter } from './copilot.js';
import { publicRouter } from './public.js';
import { billingRouter } from './billing.js';
import { plansRouter } from './plans.js';
import { subscriptionRouter } from './subscription.js';
import { consumptionRouter } from './consumption.js';
import { connectorRouter } from './connector.js';
import { alertsRouter, budgetsRouter, carbonRouter, contractsRouter, reportsRouter } from './insights.js';

export const apiRouter = Router();

// ── Public: no account, or account-only (no entitlement) ─────────────────────
apiRouter.use('/auth', authRouter);
apiRouter.use('/plans', plansRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/live', liveRouter);
apiRouter.use('/billing', billingRouter);
apiRouter.use('/subscription', subscriptionRouter);

// Published Ofgem data, needed by the public bill check and the auth screens
// before an account exists. Declared ahead of the guarded /analysis mount.
apiRouter.get('/analysis/price-cap', priceCapHandler);

// ── Product surface: requires an authenticated, paid-up workspace ────────────
//
// One guard, applied once, for every product route. Individual handlers no
// longer have to remember the check — and a new route added below is protected
// by default rather than by discipline.
apiRouter.use('/workspace', requireUser, requireActiveSubscription, workspaceRouter);
apiRouter.use('/invoices', requireUser, requireActiveSubscription, invoicesRouter);
apiRouter.use('/actions', requireUser, requireActiveSubscription, actionsRouter);
apiRouter.use('/uploads', requireUser, requireActiveSubscription, uploadsRouter);
apiRouter.use('/analysis', requireUser, requireActiveSubscription, analysisRouter);
apiRouter.use('/account', requireUser, requireActiveSubscription, accountRouter);
apiRouter.use('/consumption', requireUser, requireActiveSubscription, consumptionRouter);
apiRouter.use('/copilot', requireUser, requireActiveSubscription, copilotRouter);
apiRouter.use('/connector', requireUser, requireActiveSubscription, connectorRouter);
apiRouter.use('/carbon', requireUser, requireActiveSubscription, carbonRouter);
apiRouter.use('/budgets', requireUser, requireActiveSubscription, budgetsRouter);
apiRouter.use('/contracts', requireUser, requireActiveSubscription, contractsRouter);
apiRouter.use('/alerts', requireUser, requireActiveSubscription, alertsRouter);
apiRouter.use('/reports', requireUser, requireActiveSubscription, reportsRouter);

/**
 * Public bootstrap config. Lets the web and mobile apps discover the auth mode,
 * the Clerk publishable key and which optional features are live, so secrets and
 * keys only ever live in one place (the API).
 */
apiRouter.get('/config', (_req, res) => {
  res.json({
    authMode: clerkEnabled ? 'clerk' : 'dev',
    clerkPublishableKey: clerkEnabled ? env.clerkPublishableKey : null,
    r2Enabled,
    llmEnabled,
    liveEnabled: true,
    geminiEnabled,
    stripeEnabled,
    /** True when a visitor can create an account (Clerk, or dev sign-up when allowed). */
    registrationEnabled: clerkEnabled || devSignupEnabled,
    /** True when a plan may activate through a test-mode payment (no Stripe). */
    testPaymentsEnabled,
    demo: clerkEnabled ? { email: env.demo.email } : { email: env.demo.email, password: env.demo.password },
  });
});
