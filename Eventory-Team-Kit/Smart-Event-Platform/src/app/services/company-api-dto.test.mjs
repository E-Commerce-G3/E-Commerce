import assert from 'node:assert/strict';
import test from 'node:test';
import { companyFromApiDto, companyToApiDto } from './company-api-dto.ts';

const apiCompany = {
  id: '42',
  userId: 'firebase-demo-cedar-001',
  name: 'Cedar & Sage Events',
  type: 'Event Planning',
  logo: '',
  coverImage: 'https://example.test/cover.jpg',
  description: 'A fictional company.',
  location: 'Amman, Jordan',
  contactInfo: '{"email":"hello@example.test","phone":"+96260000000"}',
  status: 'visible',
  gallery: '["https://example.test/one.jpg","https://example.test/two.jpg"]',
};

test('decodes MockAPI JSON string fields into the typed Company shape', () => {
  const company = companyFromApiDto(apiCompany);

  assert.deepEqual(company.contactInfo, { email: 'hello@example.test', phone: '+96260000000' });
  assert.deepEqual(company.gallery, ['https://example.test/one.jpg', 'https://example.test/two.jpg']);
  assert.equal(company.id, '42');
});

test('uses safe empty values for missing, blank, invalid, or wrong-shaped JSON strings', () => {
  const company = companyFromApiDto({
    ...apiCompany,
    contactInfo: '{invalid',
    gallery: 'not-json',
  });
  const missing = companyFromApiDto({ ...apiCompany, contactInfo: undefined, gallery: undefined });
  const wrongShape = companyFromApiDto({ ...apiCompany, contactInfo: '[]', gallery: '{"image":"x"}' });
  const blank = companyFromApiDto({ ...apiCompany, contactInfo: '', gallery: '  ' });

  for (const value of [company, missing, wrongShape, blank]) {
    assert.deepEqual(value.contactInfo, { email: '', phone: '' });
    assert.deepEqual(value.gallery, []);
  }
});

test('does not fail a companies response for unsupported, missing, or null visibility status', () => {
  const unsupported = companyFromApiDto({ ...apiCompany, status: 'pending' });
  const missing = companyFromApiDto({ ...apiCompany, status: undefined });
  const nullStatus = companyFromApiDto({ ...apiCompany, status: null });

  assert.equal(unsupported.status, 'unknown');
  assert.equal(missing.status, 'unknown');
  assert.equal(nullStatus.status, 'unknown');
});

test('converts every record in a companies response even when one status is unsupported', () => {
  const response = [apiCompany, { ...apiCompany, id: '43', status: 'pending' }];

  const companies = response.map(companyFromApiDto);

  assert.deepEqual(companies.map((company) => company.status), ['visible', 'unknown']);
});

test('classifies company lookup 404 separately from network and server failures', async () => {
  const { companyApiErrorKind } = await import('./company-api-dto.ts');

  assert.equal(companyApiErrorKind({ status: 404 }), 'not-found');
  assert.equal(companyApiErrorKind({ status: 0 }), 'network');
  assert.equal(companyApiErrorKind({ status: 503 }), 'server');
  assert.equal(companyApiErrorKind({ status: 400 }), 'request');
});

test('does not send an unsupported status back to MockAPI', () => {
  const payload = companyToApiDto({
    ...companyFromApiDto(apiCompany),
    status: 'unknown',
  });

  assert.equal('status' in payload, false);
});

test('serializes typed contact and gallery values as strings and never sends the generated id', () => {
  const payload = companyToApiDto({
    ...companyFromApiDto(apiCompany),
    contactInfo: { email: 'new@example.test', phone: '+96261111111' },
    gallery: ['https://example.test/new.jpg'],
  });

  assert.equal(payload.contactInfo, '{"email":"new@example.test","phone":"+96261111111"}');
  assert.equal(payload.gallery, '["https://example.test/new.jpg"]');
  assert.equal('id' in payload, false);
  assert.equal(typeof payload.contactInfo, 'string');
  assert.equal(typeof payload.gallery, 'string');
});
