import { API_URL } from './config.js';

const app = document.querySelector('#app');
const currency = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });
const statuses = { PENDING: 'Pendiente', CONFIRMED: 'Confirmada', ATTENDED: 'Atendida', CANCELLED: 'Anulada', ISSUED: 'Emitida' };
let user;
let page;
let generation = 0;

function el(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, value);
  }
  element.append(...children.flat().filter(child => child != null));
  return element;
}

async function api(path, method = 'GET', data) {
  let response;
  try {
    response = await fetch(API_URL.replace(/\/$/, '') + '/' + path, {
      method, cache: 'no-store', signal: AbortSignal.timeout(12000),
      ...(data === undefined ? {} : {
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      }),
    });
  } catch {
    throw new Error('No se pudo conectar con el backend. Verifica la URL, el servidor y CORS.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result?.message;
    throw new Error(Array.isArray(message) ? message.join(' · ') : message || 'Error HTTP ' + response.status);
  }
  if (result === null && method === 'GET') throw new Error('La API no devolvió datos JSON.');
  return result;
}

const roleName = () => user.role.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const isAdmin = () => roleName() === 'administrador';
const fullName = person => [person?.firstName, person?.lastNamePaternal ?? person?.lastName, person?.lastNameMaternal].filter(Boolean).join(' ') || '—';
const date = value => value?.slice(0, 10) || '—';

function field(label, name, type = 'text', options = {}) {
  return el('label', {}, label, el('input', { name, type, ...options }));
}

function choices(label, name, values, options = {}) {
  return el('label', {}, label, el('select', { name, ...options },
    values.map(([id, title]) => el('option', { value: id }, title))));
}
const selectRecord = (label, name, records, display, required = true) =>
  choices(label, name, [['', 'Seleccionar…'], ...records.map(row => [row.id, display(row)])],
    required ? { required: '' } : {});
const button = (label, click, css = 'secondary') =>
  el('button', { type: 'button', class: css, onclick: click }, label);
const submit = label => el('button', { type: 'submit' }, label);
const panel = (...content) => el('section', { class: 'panel' }, content);

function notice(target, message, error = false) {
  target.replaceChildren(el('div', { class: 'notice' + (error ? ' error' : ''), role: error ? 'alert' : 'status' }, message));
}

function form(fields, label, action, target, after) {
  return el('form', { onsubmit: async event => {
    event.preventDefault();
    const node = event.currentTarget;
    const control = node.querySelector('[type=submit]');
    if (control.disabled) return;
    control.disabled = true;
    target.replaceChildren();
    try {
      await action(Object.fromEntries(new FormData(node)));
      await after?.();
    } catch (error) {
      notice(target, error.message, true);
    } finally {
      control.disabled = false;
    }
  } }, fields, submit(label));
}

function listing(headers, rows) {
  if (!rows.length) return el('p', { class: 'muted' }, 'Sin registros para mostrar.');
  return el('div', { class: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, headers.map(label => el('th', { scope: 'col' }, label)))),
    el('tbody', {}, rows.map(row => el('tr', {}, row.map(value => el('td', {}, value ?? '—')))))));
}

function searchable(headers, records, render) {
  const display = el('div');
  const search = el('input', { type: 'search', placeholder: 'Buscar en la lista', 'aria-label': 'Buscar en la lista' });
  function update() {
    const query = search.value.trim().toLowerCase();
    const rows = records.map(render).filter(row => row.some(value =>
      ['string', 'number'].includes(typeof value) && String(value).toLowerCase().includes(query)));
    display.replaceChildren(listing(headers, rows));
  }
  search.addEventListener('input', update);
  update();
  return panel(el('div', { class: 'toolbar' }, search), display);
}

const definitions = [
  ['Agenda', ['recepcion', 'odontologo'], agenda],
  ['Pacientes', ['recepcion'], patients],
  ['Inventario', ['farmacia'], inventory],
  ['Facturación', ['recepcion'], billing],
  ['Finanzas', [], finance],
];

function login() {
  generation++;
  const feedback = el('div');
  app.replaceChildren(el('div', { class: 'login' }, panel(
    el('div', { class: 'brand' }, 'Dent', el('span', {}, 'Art')),
    el('h1', {}, 'Clínica dental'),
    el('p', { class: 'muted' }, 'Ingresa con tu cuenta de la clínica.'),
    feedback,
    form([field('Usuario', 'username', 'text', { required: '', autocomplete: 'username' }),
      field('Contraseña', 'password', 'password', { required: '', autocomplete: 'current-password' })],
    'Iniciar sesión', async data => {
      const result = await api('auth/login', 'POST', data);
      if (typeof result?.role !== 'string' || !result.userId) throw new Error('Respuesta de inicio de sesión inválida.');
      user = result;
      page = null;
      await dashboard();
    }, feedback)
  )));
}

async function dashboard(message) {
  const current = ++generation;
  const allowed = definitions.filter(([, roles]) => isAdmin() || roles.includes(roleName()));
  const selected = allowed.find(([name]) => name === page) ?? allowed[0];
  page = selected?.[0];
  const content = el('div');
  const feedback = el('div');
  const nav = el('nav', { 'aria-label': 'Módulos' }, allowed.map(([name]) =>
    el('button', { type: 'button', ...(name === page ? { 'aria-current': 'page' } : {}),
      onclick: () => { page = name; dashboard(); } }, name)));
  app.replaceChildren(el('div', { class: 'shell' },
    el('aside', {}, el('div', { class: 'brand' }, 'Dent', el('span', {}, 'Art')), nav,
      el('div', { class: 'identity' }, el('div', {}, user.username, el('br'), user.role),
        button('Cerrar sesión', () => { user = undefined; login(); }))),
    el('main', {}, el('h1', {}, page ?? 'Acceso'), feedback, content)));
  if (message) notice(feedback, message);
  if (!selected) {
    content.append(panel('Este rol no tiene módulos asignados.'));
    return;
  }
  content.append(el('p', { role: 'status' }, 'Cargando…'));
  const refresh = text => current === generation && dashboard(text);
  try {
    const nodes = await selected[2](feedback, refresh);
    if (current === generation) content.replaceChildren(...nodes);
  } catch (error) {
    if (current === generation) content.replaceChildren(panel(
      el('p', { role: 'alert' }, error.message), button('Reintentar', () => dashboard())));
  }
}

async function patients(feedback, refresh) {
  const rows = await api('patients');
  return [panel(el('h2', {}, 'Registrar paciente'), form([
    field('Documento', 'documentId', 'text', { required: '', maxlength: 30 }),
    field('Nombres', 'firstName', 'text', { required: '', maxlength: 100 }),
    field('Apellido paterno', 'lastNamePaternal', 'text', { required: '', maxlength: 100 }),
    field('Apellido materno', 'lastNameMaternal', 'text', { maxlength: 100 }),
    field('Fecha de nacimiento', 'birthDate', 'date', { required: '' }),
    field('Teléfono', 'phone', 'tel', { maxlength: 30 }),
  ], 'Guardar paciente', data => api('patients', 'POST', data), feedback, () => refresh('Paciente registrado.'))),
  searchable(['Documento', 'Paciente', 'Nacimiento', 'Teléfono'], rows,
    row => [row.documentId, fullName(row), date(row.birthDate), row.phone])];
}

async function agenda(feedback, refresh) {
  const canBook = isAdmin() || roleName() === 'recepcion';
  const [rows, patients, doctors] = await Promise.all([
    api('appointments'), canBook ? api('patients') : [], canBook ? api('doctors') : [],
  ]);
  const booking = canBook ? panel(el('h2', {}, 'Agendar cita'), form([
    selectRecord('Paciente', 'patientId', patients, fullName),
    selectRecord('Odontólogo', 'doctorId', doctors, fullName),
    field('Fecha', 'date', 'date', { required: '' }),
    field('Hora', 'time', 'time', { required: '' }),
    field('Motivo', 'reason', 'text', { maxlength: 500 }),
  ], 'Agendar', data => api('appointments', 'POST', data), feedback, () => refresh('Cita agendada.'))) : null;
  return [booking, searchable(['Fecha', 'Hora', 'Paciente', 'Odontólogo', 'Estado', 'Actualizar'], rows, row => [
    date(row.date), row.time, fullName(row.patient), fullName(row.doctor),
    row.status === 'CANCELLED' ? 'Cancelada' : statuses[row.status] ?? row.status,
    ['CANCELLED', 'ATTENDED'].includes(row.status) ? '—' : form([
      choices('Nuevo estado', 'status', canBook
        ? [['CONFIRMED', 'Confirmar'], ['ATTENDED', 'Atender'], ['CANCELLED', 'Cancelar']]
        : [['ATTENDED', 'Atender']]),
    ], 'Aplicar', data => api('appointments/' + encodeURIComponent(row.id) + '/status', 'PATCH', data),
    feedback, () => refresh('Estado actualizado.')),
  ])].filter(Boolean);
}

async function inventory(feedback, refresh) {
  const rows = await api('inventory');
  return [searchable(['Código', 'Producto', 'Stock', 'Mínimo', 'Precio', 'Ajuste'], rows, row => [
    row.code, row.description, row.stock, row.minStock, currency.format(row.price),
    form([field('Unidades (+/−)', 'delta', 'number', { required: '', step: 1 })], 'Ajustar',
      data => api('inventory/' + encodeURIComponent(row.id) + '/stock', 'PATCH', { delta: Number(data.delta) }),
      feedback, () => refresh('Stock actualizado.')),
  ])];
}

async function billing(feedback, refresh) {
  const [invoices, patients, treatments, products, appointments] = await Promise.all([
    api('invoices'), api('patients'), api('treatment'), api('inventory'), api('appointments'),
  ]);
  const catalog = new Map();
  for (const row of treatments) catalog.set('t:' + row.id, [row.name, 'treatmentId', row.id, Number(row.basePrice)]);
  for (const row of products) catalog.set('p:' + row.id, [row.description, 'productId', row.id, Number(row.price)]);
  const available = [...catalog].filter(([, item]) => item[3] > 0);
  const items = el('div', { class: 'items' });
  let count = 0;
  function addLine() {
    const line = el('div', { class: 'line' },
      choices('Concepto', 'concept' + count, [['', 'Seleccionar…'], ...available.map(([key, item]) =>
        [key, item[0] + ' · ' + currency.format(item[3])])], { required: '' }),
      field('Cantidad', 'quantity' + count, 'number', { min: 1, step: 1, value: 1, required: '' }),
      button('Quitar', () => { if (items.children.length > 1) line.remove(); }));
    items.append(line);
    count++;
  }
  addLine();
  const patient = selectRecord('Paciente', 'patientId', patients, fullName);
  const appointment = selectRecord('Cita (opcional)', 'appointmentId', [], fullName, false);
  patient.querySelector('select').addEventListener('change', event => {
    const eligible = appointments.filter(row =>
      row.patient?.id === event.target.value && row.status === 'ATTENDED');
    appointment.querySelector('select').replaceChildren(
      el('option', { value: '' }, 'Sin cita'),
      ...eligible.map(row => el('option', { value: row.id }, date(row.date) + ' · ' + row.time)));
  });
  return [panel(el('h2', {}, 'Emitir factura'), form([
    field('Número de factura', 'invoiceNumber', 'text', { maxlength: 40, required: '' }),
    patient,
    field('Impuesto en Bs', 'tax', 'number', { min: 0, step: '0.01', value: 0, required: '' }),
    appointment,
    items, button('Añadir línea', addLine),
  ], 'Emitir factura', data => {
    const invoiceItems = Object.keys(data).filter(key => key.startsWith('concept')).map(key => {
      const [, idField, id, unitPrice] = catalog.get(data[key]);
      return { [idField]: id, unitPrice, quantity: Number(data['quantity' + key.slice(7)]) };
    });
    const { invoiceNumber, patientId, appointmentId, tax } = data;
    return api('invoices', 'POST', { invoiceNumber, patientId, tax: Number(tax),
      ...(appointmentId.trim() ? { appointmentId: appointmentId.trim() } : {}), items: invoiceItems });
  }, feedback, () => refresh('Factura emitida.'))),
  searchable(['Número', 'Total', 'Estado', 'Acción'], invoices, row => [
    row.invoiceNumber, currency.format(row.total), statuses[row.status] ?? row.status,
    isAdmin() && row.status === 'ISSUED' ? button('Anular', async event => {
      if (!window.confirm('¿Anular la factura ' + row.invoiceNumber + '?')) return;
      const control = event.currentTarget;
      control.disabled = true;
      try {
        await api('invoices/' + encodeURIComponent(row.id) + '/cancel', 'PATCH');
        await refresh('Factura anulada.');
      } catch (error) {
        notice(feedback, error.message, true);
      } finally {
        control.disabled = false;
      }
    }, 'danger') : '—',
  ])];
}

async function finance(feedback) {
  const cards = el('div', { class: 'cards' });
  return [panel(el('h2', {}, 'Reporte por fecha'), form([
    field('Desde', 'from', 'date', { required: '' }), field('Hasta', 'to', 'date', { required: '' }),
  ], 'Consultar', async ({ from, to }) => {
    if (from > to) throw new Error('La fecha inicial debe ser anterior o igual a la final.');
    cards.replaceChildren();
    const params = new URLSearchParams({ from, to: to + 'T23:59:59.999Z' });
    const result = await api('finance/report?' + params);
    cards.replaceChildren(...[['Ingresos', result.income], ['Egresos', result.expense], ['Saldo', result.balance]]
      .map(([label, value]) => panel(label, el('strong', {}, currency.format(value)))));
  }, feedback)), cards];
}

login();
