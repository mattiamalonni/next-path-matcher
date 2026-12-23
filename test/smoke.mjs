// Runs on the oldest supported version of Node.js, where the development tools do not work
import assert from 'node:assert/strict';

import { createPathMatcher } from '../dist/index.js';

const matches = createPathMatcher(['/dashboard/:path*', /^\/user\/\d+$/g]);
assert.equal(matches(new Request('https://example.com/dashboard/a')), true);
assert.equal(matches('/user/42'), true);
assert.equal(matches({ nextUrl: { pathname: '/user/42' } }), true);
assert.equal(matches('/dashboard-public'), false);
console.log(`OK on Node.js ${process.version}`);
