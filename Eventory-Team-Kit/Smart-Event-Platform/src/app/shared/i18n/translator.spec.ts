import * as ar from './ar-dictionary';
import { createTranslator } from './translator';

const translate = createTranslator(ar);

describe('Page translator with the Arabic dictionary (brief 31)', () => {
  it('translates exact text and keeps the surrounding spaces', () => {
    expect(translate('Log in')).toBe('تسجيل الدخول');
    expect(translate('  Log in ')).toBe(' تسجيل الدخول ');
  });

  it('fills patterns and translates known values inside them', () => {
    expect(translate('Step 2 of 3')).toBe('الخطوة 2 من 3');
    expect(translate('450 JOD / day')).toBe('450 د.أ / يوم');
  });

  it('translates month names in bare dates only', () => {
    expect(translate('11 Dec 2026')).toBe('11 ديسمبر 2026');
    expect(translate('Open-air tent')).toBeNull();
  });

  it('leaves product names alone when a short pattern would split them', () => {
    expect(translate('Set of Lights')).toBeNull();
    expect(translate('5 of 12')).toBe('5 من 12');
  });

  it('matches raw status words only in their own case', () => {
    expect(translate('Pending request')).toBe('طلب قيد الانتظار');
    expect(translate('pending')).toBe('قيد الانتظار');
  });
});

describe('Page translator guards (brief 31)', () => {
  const t = createTranslator(ar);

  it("doesn't split a seller's word to fit a pattern", () => {
    expect(t('Rental days are inclusive. Return the items clean.')).toBeNull();
    expect(t('Rent (2 days)')).not.toBeNull();
  });

  it('keeps names inside short patterns but not whole sentences', () => {
    expect(t('by ComanyA')).toBe('من ComanyA');
    expect(t('by the sea with lots of space for a big wedding party')).toBeNull();
  });
});
