const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TAX_YEAR,
  PRIMARY_REBATE,
  TAX_THRESHOLD_UNDER_65,
  estimateTax,
  roundCents
} = require('./utils/taxEstimate');

test('uses the 2026/2027 SARS statutory rates and primary rebate', () => {
  assert.equal(TAX_YEAR, '2026/2027');
  assert.equal(PRIMARY_REBATE, 17820);
  assert.equal(TAX_THRESHOLD_UNDER_65, 99000);
});

test('income at the under-65 threshold owes no tax after the primary rebate', () => {
  const tax = estimateTax(99000);
  assert.equal(tax.statutoryTax, 17820);
  assert.equal(tax.estimatedTax, 0);
  assert.equal(tax.takeHome, 99000);
  assert.equal(tax.taxRate, 0.18);
});

test('applies the first-bracket rate after the rebate on modest income above the threshold', () => {
  const tax = estimateTax(100000);
  assert.equal(tax.statutoryTax, 18000);
  assert.equal(tax.estimatedTax, 180);
  assert.equal(tax.takeHome, 99820);
  assert.equal(tax.taxRate, 0.18);
  assert.match(tax.disclaimer, /not tax advice/i);
});

test('uses the second bracket above R245 100', () => {
  const tax = estimateTax(245101);
  assert.equal(tax.statutoryTax, 44118.26);
  assert.equal(tax.estimatedTax, 26298.26);
  assert.equal(tax.taxRate, 0.26);
});

test('demo-scale marketplace income stays below the rebate so estimated tax is 0', () => {
  const tax = estimateTax(1500);
  assert.equal(tax.estimatedTax, 0);
  assert.equal(tax.takeHome, 1500);
  assert.equal(tax.statutoryTax, 270);
});

test('rounds to the nearest cent', () => {
  assert.equal(roundCents(18.034), 18.03);
});

test('charges no tax when net income is zero or negative', () => {
  assert.equal(estimateTax(0).estimatedTax, 0);
  assert.equal(estimateTax(0).takeHome, 0);
  const refunded = estimateTax(-400);
  assert.equal(refunded.estimatedTax, 0);
  assert.equal(refunded.takeHome, -400);
});

test('treats missing or non-numeric income as zero', () => {
  assert.equal(estimateTax(undefined).estimatedTax, 0);
  assert.equal(estimateTax('abc').estimatedTax, 0);
});
