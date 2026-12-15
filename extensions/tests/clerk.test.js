import { hasClerkPublishableKey } from '../src/lib/clerk.js';

test.each(['test', 'live'])('accepts a Clerk %s publishable key', (type) => {
  expect(hasClerkPublishableKey(`pk_${type}_${btoa('clerk.example.com$')}`)).toBe(true);
});

test.each([undefined, '', 'pk_test_your_key_here', 'pk_test_a', `pk_test_${btoa('clerk.example.com')}`])(
  'rejects missing or malformed Clerk configuration (%s)',
  (key) => {
    expect(hasClerkPublishableKey(key)).toBe(false);
  },
);
