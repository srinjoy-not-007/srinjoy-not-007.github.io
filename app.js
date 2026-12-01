const $ = (selector) => document.querySelector(selector);
let report = null;
let activeView = 'findings';
const scenarioDrafts = new Map();
let scenarioRequest = 0;
const scrollBehavior = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('motion-paused') ? 'auto' : 'smooth';

function el(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function evidenceButtons(ids) {
  const group = el('div', undefined, 'evidence-links');
  for (const id of ids || []) {
    const button = el('button', id);
    button.type = 'button';
    button.setAttribute('aria-label', `Inspect source event ${id}`);
    button.addEventListener('click', () => {
      selectView('timeline');
      const row = document.getElementById(`event-${id}`);
      if (row) {
        row.classList.add('focused');
        row.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
        row.querySelector('details')?.setAttribute('open', '');
        row.querySelector('summary')?.focus({ preventScroll: true });
        setTimeout(() => row.classList.remove('focused'), 3500);
      }
    });
    group.append(button);
  }
  return group;
}

function selectView(name) {
  activeView = name;
  for (const tab of document.querySelectorAll('.demo-tabs button')) {
    const selected = tab.dataset.view === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of document.querySelectorAll('.view')) panel.hidden = panel.id !== `${name}-view`;
}

function unknowns() {
  if (!report.import_unknowns?.length) return null;
  const box = el('div', undefined, 'unknown-box');
  box.append(el('strong', `${report.import_unknowns.length} import evidence gap${report.import_unknowns.length === 1 ? '' : 's'} in this invented export`));
  box.append(el('p', 'Grouped here for readability. The downloadable packet keeps every item. A real audit requires source and engineer reconciliation.'));
  const list = el('ul');
  const groups = new Map();
  for (const item of report.import_unknowns) {
    const label = /clock/i.test(item) ? 'Clock evidence' : /mapping/i.test(item) ? 'Mapping review' : /no records|coverage/i.test(item) ? 'Source coverage' : /export time/i.test(item) ? 'Export time' : /SHA-256|digest|hash/i.test(item) ? 'Record and file hashes' : 'Other provenance';
    groups.set(label, (groups.get(label) || 0) + 1);
  }
  for (const [label, count] of groups) list.append(el('li', `${label}: ${count} unresolved`));
  box.append(list);
  return box;
}

function renderFindings() {
  const view = $('#findings-view');
  const list = el('div', undefined, 'finding-list');
  for (const finding of report.findings) {
    const card = el('article', undefined, 'finding-card');
    const top = el('div', undefined, 'finding-top');
    top.append(el('span', finding.id), el('small', finding.level.replaceAll('_', ' ').toUpperCase(), finding.level));
    card.append(top, el('h4', finding.title), el('p', finding.description), evidenceButtons(finding.evidence_ids));
    const statusLabel = el('label', 'Review decision', 'review-field');
    const status = el('select');
    status.setAttribute('aria-label', `Review decision for ${finding.title}`);
    for (const value of ['unreviewed', 'accepted', 'rejected', 'needs_evidence']) {
      const option = el('option', value.replaceAll('_', ' ')); option.value = value; status.append(option);
    }
    status.value = report.review.decisions[finding.id]?.status || 'unreviewed';
    const noteLabel = el('label', 'Engineer note', 'review-field');
    const note = el('textarea');
    note.setAttribute('aria-label', `Engineer note for ${finding.title}`);
    note.placeholder = 'What else must be verified?';
    note.value = report.review.decisions[finding.id]?.note || '';
    const save = () => { report.review.decisions[finding.id] = { status: status.value, note: note.value.trim(), reviewer: $('#reviewer').value.trim() || null, reviewed_at: new Date().toISOString() }; };
    status.addEventListener('change', save); note.addEventListener('input', save);
    statusLabel.append(status); noteLabel.append(note); card.append(statusLabel, noteLabel); list.append(card);
  }
  view.replaceChildren(...(unknowns() ? [unknowns(), list] : [list]));
}

function renderTimeline() {
  const wrap = el('div', undefined, 'timeline-wrap');
  const table = el('table', undefined, 'timeline');
  const header = el('thead'); const headingRow = el('tr');
  for (const name of ['Adjusted UTC', 'Event ID', 'Source / actor', 'Reported event', 'Original record']) headingRow.append(el('th', name));
  header.append(headingRow); table.append(header);
  const body = el('tbody');
  for (const event of report.events) {
    const row = el('tr'); row.id = `event-${event.id}`;
    const time = event.clock_offset_ms == null ? `${event.ts} (provisional)` : event.ts;
    for (const value of [time, event.id, `${event.source} / ${event.actor || 'UNMAPPED'}`, event.kind.replaceAll('_', ' ')]) row.append(el('td', value));
    const rawCell = el('td');
    const details = el('details');
    details.append(el('summary', event.raw_record_ref || 'Legacy record'));
    details.append(el('pre', JSON.stringify(event.raw_record || {}, null, 2)));
    details.append(el('small', `Source time ${event.source_event_at || 'unknown'} · Observed ${event.observed_at || 'unknown'} · Offset ${event.clock_offset_ms ?? 'unknown'} ms ± ${event.clock_uncertainty_ms ?? 'unknown'} ms · SHA-256 ${event.raw_record_sha256 || 'unavailable'}`));
    rawCell.append(details); row.append(rawCell); body.append(row);
  }
  table.append(body); wrap.append(table); $('#timeline-view').replaceChildren(wrap);
}

function renderTests() {
  const grid = el('div', undefined, 'test-grid');
  for (const test of report.regression_tests) {
    const card = el('article', undefined, 'test-card');
    card.append(el('span', test.kind.replaceAll('_', ' ').toUpperCase(), 'overline'), el('h4', test.scenario), el('p', test.assertion));
    const definition = el('dl');
    for (const [label, value] of [
      ['Preconditions', test.preconditions?.join('; ')], ['Stimulus', test.stimulus],
      ['Expected records', test.expected_observations?.join('; ')],
      ['Timeout', test.timeout_s == null ? null : `${test.timeout_s} s`],
      ['Site', test.site], ['System version', test.system_version],
      ['Procedure version', test.procedure_version], ['Approver', test.approver],
    ]) definition.append(el('dt', label), el('dd', value || 'UNSPECIFIED — engineer input required'));
    card.append(definition, evidenceButtons(test.source_event_ids)); grid.append(card);
  }
  $('#tests-view').replaceChildren(grid);
}

function render() {
  $('#demo-dashboard').hidden = false;
  $('#run-title').textContent = report.title;
  $('#run-label').textContent = report.data_label;
  $('#event-count').textContent = report.summary.event_count;
  $('#source-count').textContent = report.summary.source_count;
  $('#unknown-count').textContent = report.summary.unknown_count;
  $('#reviewer').value = report.review.reviewer || '';
  renderFindings(); renderTimeline(); renderTests(); selectView(activeView);
}

async function loadScenario(filename) {
  const request = ++scenarioRequest;
  $('#demo-dashboard').setAttribute('aria-busy', 'true');
  $('#demo-dashboard').inert = true;
  $('#download').disabled = true;
  $('#demo-status').textContent = 'Loading invented scenario…';
  try {
    let next = scenarioDrafts.get(filename);
    if (!next) {
      const response = await fetch(`./${filename}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Scenario unavailable (${response.status})`);
      next = await response.json();
      if (!next.data_label?.includes('INVENTED')) throw new Error('Scenario lacks the invented-data label');
      next.review = { reviewer: '', decisions: {}, status: 'draft' };
    }
    if (request !== scenarioRequest) return;
    scenarioDrafts.set(filename, next);
    report = next;
    render();
    $('#demo-status').textContent = '';
  } catch (error) {
    if (request !== scenarioRequest) return;
    $('#demo-status').textContent = `Could not load example: ${error.message}`; $('#demo-dashboard').hidden = true;
  } finally {
    if (request === scenarioRequest) {
      $('#demo-dashboard').setAttribute('aria-busy', 'false');
      $('#demo-dashboard').inert = false;
      $('#download').disabled = false;
    }
  }
}

for (const button of document.querySelectorAll('.scenario-switch button')) button.addEventListener('click', () => {
  for (const other of document.querySelectorAll('.scenario-switch button')) {
    other.classList.toggle('selected', other === button);
    other.setAttribute('aria-pressed', String(other === button));
  }
  activeView = 'findings'; loadScenario(button.dataset.scenario);
});
for (const tab of document.querySelectorAll('.demo-tabs button')) tab.addEventListener('click', () => selectView(tab.dataset.view));
$('.demo-tabs').addEventListener('keydown', event => {
  const tabs = [...document.querySelectorAll('.demo-tabs button')];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  selectView(tabs[next].dataset.view); tabs[next].focus();
});
$('#reviewer').addEventListener('input', () => { if (report) report.review.reviewer = $('#reviewer').value.trim(); });

$('#download').addEventListener('click', () => {
  if (!report || $('#demo-dashboard').getAttribute('aria-busy') === 'true') return;
  report.review.reviewer = $('#reviewer').value.trim();
  const statuses = report.findings.map((finding) => report.review.decisions[finding.id]?.status || 'unreviewed');
  const attributed = report.findings.every(finding => {
    const decision = report.review.decisions[finding.id];
    return decision?.reviewer?.trim() && Number.isFinite(Date.parse(decision.reviewed_at));
  });
  report.review.status = !report.review.reviewer || !attributed || statuses.includes('unreviewed') ? 'draft' : statuses.includes('needs_evidence') ? 'reviewed_with_open_evidence' : 'reviewed';
  $('#demo-status').textContent = report.review.status === 'draft' ? 'Exported unsigned draft. Some decisions are unreviewed or lack a named reviewer and time.' : 'Exported unsigned review packet. This is not authenticated approval.';
  report.review.exported_at = new Date().toISOString();
  report.packet_type = 'aislesignal-review-v1';
  report.demo_only = true;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
  const link = el('a'); link.href = url; link.download = `${report.run_id}-invented-review.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

loadScenario('sample_report.json');
