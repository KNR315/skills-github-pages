'use strict';

// Pure intake logic shared by the browser and regression tests.
(function (root) {
  const TIME_ZONE = 'America/Chicago';
  const SITE_URL = 'https://knr315.github.io/skills-github-pages/neuroKare/';
  const PRESSURE = ['Light', 'Light-medium', 'Firm', 'Firm-deep', 'Intense'];
  // Scent names from MAYJAM's matching 20-piece listing (product_id=220).
  // Families organize the menu; they are not medical or safety classifications.
  const SCENTS = [
    ['lavender', 'Lavender', 'Floral'], ['jasmine', 'Jasmine', 'Floral'],
    ['ylang_ylang', 'Ylang Ylang', 'Floral'], ['rose', 'Rose', 'Floral'],
    ['geranium', 'Geranium', 'Floral'], ['chamomile', 'Chamomile', 'Floral'],
    ['sweet_orange', 'Sweet Orange', 'Citrus & grassy'], ['bergamot', 'Bergamot', 'Citrus & grassy'],
    ['lemongrass', 'Lemongrass', 'Citrus & grassy'], ['citronella', 'Citronella', 'Citrus & grassy'],
    ['sandalwood', 'Sandalwood', 'Woody & earthy'], ['frankincense', 'Frankincense', 'Woody & earthy'],
    ['patchouli', 'Patchouli', 'Woody & earthy'], ['peppermint', 'Peppermint', 'Fresh & herbal'],
    ['eucalyptus', 'Eucalyptus', 'Fresh & herbal'], ['tea_tree', 'Tea Tree', 'Fresh & herbal'],
    ['rosemary', 'Rosemary', 'Fresh & herbal'], ['clary_sage', 'Clary Sage', 'Fresh & herbal'],
    ['vanilla', 'Vanilla', 'Sweet & spicy'], ['cinnamon', 'Cinnamon', 'Sweet & spicy']
  ].map(([id, name, family]) => ({ id, name, family }));
  function scentChoices(values) {
    const fragranceFree = !values.scent || values.scent === 'No added fragrance';
    return Object.fromEntries(SCENTS.map(({ id }) => {
      const state = values.scentMap?.[id];
      return [id, ['interested', 'discuss', 'avoid'].includes(state) && (!fragranceFree || state === 'avoid') ? state : 'neutral'];
    }));
  }

  function todayISO(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now);
    const value = type => parts.find(p => p.type === type).value;
    return `${value('year')}-${value('month')}-${value('day')}`;
  }
  function validDate(value) {
    return /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
      !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) &&
      new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
  }
  function validate(values, today = todayISO()) {
    const errors = [];
    const fail = (field, message) => errors.push({ field, message });
    if (!values.name?.trim()) fail('name', 'Please provide your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email?.trim() || '')) fail('email', 'A valid email is required for confirmation.');
    if (!['30', '60', '90'].includes(values.length)) fail('length', 'Please choose a session length.');
    if (!validDate(values.date1) || values.date1 < today) fail('date1', 'Please select an earliest date of today or later.');
    if (values.date2 && (!validDate(values.date2) || values.date2 < today)) fail('date2', 'Please select a secondary date of today or later.');
    if (!values.times?.length && !values.flexible) fail('times', 'Select at least one time window, or choose flexible.');
    if (!values.days?.length && !values.flexible) fail('days', 'Select at least one day, or choose flexible.');
    if (!['Clothed', 'Draped', 'Clothed (sports bra / shorts)', 'Undressed to comfort with full draping', 'Discuss at arrival'].includes(values.drape)) fail('drape', 'Clothing and draping boundaries are required.');
    for (const key of ['ack1','ack2','ack3']) if (!values[key]) fail(key, 'Please acknowledge each required agreement.');
    if (!values.ackDelivery) fail('ackDelivery', 'Please agree to email delivery of your responses before sending.');
    return errors;
  }
  function buildData(values, zones, now = new Date(), requestId = '') {
    const clean = value => String(value || '').trim();
    return {
      meta: { schemaVersion: 5, requestId, submittedAt: now.toISOString(), status: 'prepared' },
      contact: { name: clean(values.name), pronouns: clean(values.pronouns), email: clean(values.email), phone: clean(values.phone), preferredContact: values.contactPref || 'email', emergencyContact: clean(values.ecName) },
      visit: { address: clean(values.visitAddress) },
      availability: { length: values.length, date1: values.date1, date2: values.date2 || '', days: [...(values.days || [])], times: [...(values.times || [])], flexible: Boolean(values.flexible), cancellationList: Boolean(values.waitlist), groupBooking: Boolean(values.group), timeZone: TIME_ZONE, trainingContext: values.timing || '' },
      preferences: { pressure: Number(values.pressure), pressureLabel: PRESSURE[Number(values.pressure) - 1], style: Array.isArray(values.style) ? [...values.style] : [values.style || 'No preference'], atmosphereNotes: clean(values.atmosphereNotes), scent: values.scent || 'No added fragrance', scentMap: scentChoices(values), scentIntensity: !values.scent || values.scent === 'No added fragrance' ? 'None' : (['Light', 'Medium', 'Strong'].includes(values.scentIntensity) ? values.scentIntensity : 'Light'), bodyRequests: clean(values.bodyRequests), techniqueInterests: clean(values.techniqueInterests), bodyMap: { ...zones } },
      boundaries: { drape: values.drape, notes: clean(values.notes), stopWord: clean(values.stopWord), supportPerson: values.chaperone || '' },
      health: { flags: [...(values.health || [])], notes: clean(values.notes) },
      agreements: { restorativeBodywork: Boolean(values.ack1), answersAccurate: Boolean(values.ack2), boundariesConfirmed: Boolean(values.ack3), reminderAndAftercareOptIn: Boolean(values.ack4), emailDelivery: Boolean(values.ackDelivery) }
    };
  }
  function payload(data, names) {
    const groups = { focus: [], include: [], ask: [], skip: [] };
    for (const [id, state] of Object.entries(data.preferences.bodyMap)) groups[state]?.push(names[id] || id);
    return {
      name: data.contact.name, email: data.contact.email,
      _subject: 'NeuroKare — appointment request', _template: 'table',
      _url: SITE_URL,
      'Form URL': SITE_URL,
      'Request ID': data.meta.requestId,
      'Pronouns': data.contact.pronouns, 'Phone': data.contact.phone,
      'Preferred contact': data.contact.preferredContact, 'Emergency contact': data.contact.emergencyContact,
      'Visit address': data.visit?.address || '',
      'Session length': `${data.availability.length} minutes`,
      'Earliest date': data.availability.date1, 'Secondary date': data.availability.date2,
      'Time windows': data.availability.times.join(', ') || 'No preference',
      'Days': data.availability.days.join(', ') || 'Flexible',
      'Cancellation list': data.availability.cancellationList ? 'Yes' : 'No',
      'Group booking': data.availability.groupBooking ? 'Yes' : 'No',
      'Flexible': data.availability.flexible ? 'Yes' : 'No',
      'Time zone': data.availability.timeZone, 'Training context': data.availability.trainingContext,
      'Pressure': `${data.preferences.pressure} · ${data.preferences.pressureLabel}`,
      'Atmosphere': (Array.isArray(data.preferences.style) ? data.preferences.style.join(', ') : data.preferences.style) || 'No preference', 'Atmosphere notes': data.preferences.atmosphereNotes || '', 'Scent preference': data.preferences.scent || 'No added fragrance', 'Requested scent intensity': data.preferences.scentIntensity || 'None', 'Fragrance preferences': ['interested', 'discuss', 'avoid'].map(state => `${{interested:'Interested in',discuss:'Discuss with me',avoid:'Avoid'}[state]}: ${SCENTS.filter(s => data.preferences.scentMap?.[s.id] === state).map(s => s.name).join(', ') || '—'}`).join('\n'), 'Specific bodywork requests': data.preferences.bodyRequests || '', 'Massage styles or technique interests': data.preferences.techniqueInterests || '', 'Draping': data.boundaries.drape,
      'Stop signal': data.boundaries.stopWord, 'Notes': data.boundaries.notes,
      'Support person': data.boundaries.supportPerson, 'Health flags': data.health.flags.join(', ') || 'None shared',
      'Body map': Object.entries(groups).map(([state, zones]) => `${state}: ${zones.join(', ') || '—'}`).join('\n'),
      'Agreements': JSON.stringify(data.agreements),
      'Complete record': JSON.stringify(data)
    };
  }

  // Human-readable sections for the printable session plan. Pure, so the
  // wording and grouping are covered by the regression tests.
  function sessionPlan(data, names = {}) {
    const list = value => (Array.isArray(value) ? value : [value]).filter(Boolean).join(', ');
    const zones = state => Object.entries(data.preferences.bodyMap || {}).filter(([, s]) => s === state).map(([id]) => names[id] || id).join(', ') || '—';
    const scents = state => SCENTS.filter(s => data.preferences.scentMap?.[s.id] === state).map(s => s.name).join(', ') || '—';
    const yes = value => value ? 'Yes' : 'No';
    const a = data.agreements;
    const sections = [
      ['About you', [['Name', data.contact.name], ['Pronouns', data.contact.pronouns], ['Email', data.contact.email], ['Phone', data.contact.phone], ['Preferred contact', data.contact.preferredContact], ['Emergency contact', data.contact.emergencyContact]]],
      ['Visit & timing', [['Session length', `${data.availability.length} minutes`], ['Earliest date', data.availability.date1], ['Secondary date', data.availability.date2], ['Days', list(data.availability.days) || (data.availability.flexible ? 'Flexible' : '')], ['Time windows', list(data.availability.times)], ['Flexible', yes(data.availability.flexible)], ['Cancellation list', yes(data.availability.cancellationList)], ['Training context', data.availability.trainingContext], ['Visit address', data.visit?.address]]],
      ['Focus & pressure', [['Pressure', `${data.preferences.pressure} · ${data.preferences.pressureLabel}`], ['Focus', zones('focus')], ['Include', zones('include')], ['Ask me first', zones('ask')], ['Skip', zones('skip')], ['Specific requests', data.preferences.bodyRequests], ['Technique interests', data.preferences.techniqueInterests]]],
      ['Atmosphere', [['Atmosphere', list(data.preferences.style)], ['Atmosphere notes', data.preferences.atmosphereNotes], ['Scent', data.preferences.scent], ['Scent intensity', data.preferences.scentIntensity], ['Interested in', scents('interested')], ['Discuss with me', scents('discuss')], ['Avoid', scents('avoid')]]],
      ['Comfort & boundaries', [['Clothing & draping', data.boundaries.drape], ['Stop signal', data.boundaries.stopWord], ['Support person', data.boundaries.supportPerson], ['Notes', data.boundaries.notes]]],
      ['Health check', [['Shared flags', list(data.health.flags) || 'None shared']]],
      ['Agreements', [['Supports recovery and relaxation; does not replace medical diagnosis or treatment', yes(a.restorativeBodywork)], ['Answers accurate; changes will be shared', yes(a.answersAccurate)], ['Plan confirmed together first; Skip stays out, Ask me first needs my yes; I can pause or stop at any time', yes(a.boundariesConfirmed)], ['Reminder & aftercare note', yes(a.reminderAndAftercareOptIn)], ['Email delivery', yes(a.emailDelivery)]]]
    ];
    return sections.map(([title, rows]) => ({ title, rows: rows.filter(([, value]) => String(value ?? '').trim() !== '').map(([label, value]) => [label, String(value)]) }));
  }
  // Honest delivery wording for the printed plan header.
  function planStatus(status) {
    if (status === 'accepted-by-delivery-service') return 'Request sent; time not yet confirmed';
    if (status === 'delivery-unconfirmed') return 'Delivery not confirmed; check with the practitioner before sending again';
    return 'Not sent yet';
  }
  async function send(endpoint, data, names, fetchFn = root.fetch.bind(root), timeoutMs = 15000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        // Share only the canonical public form address, never a visitor's query or fragment.
        referrer: SITE_URL, referrerPolicy: 'no-referrer-when-downgrade',
        body: JSON.stringify(payload(data, names)), signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || ![true, 'true'].includes(result.success)) throw new Error('Delivery was not accepted.');
      return result;
    } finally { clearTimeout(timeout); }
  }
  const api = { TIME_ZONE, SITE_URL, PRESSURE, SCENTS, scentChoices, todayISO, validDate, validate, buildData, payload, sessionPlan, planStatus, send };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RecoveryIntake = api;
})(globalThis);
