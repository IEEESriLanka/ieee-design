// A live deployment of design.ieee.lk (Task 17), checked as csp.spec.js checks dist/ locally:
//
//   DEPLOY_URL=https://design.ieee.lk npx playwright test deployed
//
// Skipped when DEPLOY_URL is not set, so the normal suite never reaches the network.
import { test } from '@playwright/test';
import { deploymentTests } from './helpers/deployment.js';

const DEPLOY_URL = process.env.DEPLOY_URL?.replace(/\/+$/, '');

test.skip(!DEPLOY_URL, 'set DEPLOY_URL, such as https://design.ieee.lk, to check a deployment');

deploymentTests(() => DEPLOY_URL);
