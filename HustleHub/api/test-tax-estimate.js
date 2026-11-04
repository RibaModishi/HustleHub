const test = require('node:test');
const assert = require('node:assert/strict');
const { TAX_RATE, estimateTax, roundCents } = require('./utils/taxEstimate');

test('uses the documented 18% rate on positive net income', () => {
  const tax = estimateTax(1500);
  assert.equal(TAX_RATE, 0.18);
  assert.equal(tax.taxRate, 0.18);
  assert.equal(tax.estimatedTax, 270);
  assert.equal(tax.takeHome, 1230);
  assert.match(tax.disclaimer, /not tax advice/i);
});

test('rounds to the nearest cent', () => {
  assert.equal(roundCents(100 * 0.18), 18);
  const tax = estimateTax(100.15);
  assert.equal(tax.estimatedTax, 18.03);
  assert.equal(tax.takeHome, 82.12);
});

test('charges no tax when net income is zero or negative', () => {
  assert.deepEqual(
    { estimatedTax: estimateTax(0).estimatedTax, takeHome: estimateTax(0).takeHome },
    { estimatedTax: 0, takeHome: 0 }
  );
  const refunded = estimateTax(-400);
  assert.equal(refunded.estimatedTax, 0);
  assert.equal(refunded.takeHome, -400);
});

test('treats missing or non-numeric income as zero', () => {
  assert.equal(estimateTax(undefined).estimatedTax, 0);
  assert.equal(estimateTax('abc').estimatedTax, 0);
});
