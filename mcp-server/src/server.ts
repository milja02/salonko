import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { ApiError, type Hairdresser, type SalonkoApi, type Service, type Slot } from './api';
import { DATA_MODEL } from './dataModel';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Must be a 24 character MongoDB id');
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');
const priceEur = z.number().min(0).max(1000).multipleOf(0.01);
const durationMin = z.number().int().min(5).max(480);

function result(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

function failure(err: unknown) {
  const text =
    err instanceof ApiError
      ? `Salonko API error ${err.status}: ${err.message}`
      : `Unexpected error: ${String(err)}`;
  return { content: [{ type: 'text' as const, text }], isError: true };
}

async function run(work: () => Promise<unknown>) {
  try {
    return result(await work());
  } catch (err) {
    return failure(err);
  }
}

function serviceDto(s: Service) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    durationMin: s.durationMin,
    priceEur: s.price / 100,
    active: s.active,
  };
}

const fullName = (h: Hairdresser) => `${h.firstName} ${h.lastName}`;

export function createServer(api: SalonkoApi) {
  const server = new McpServer({ name: 'salonko', version: '1.0.0' });

  server.registerResource(
    'data-model',
    'salonko://data-model',
    {
      title: 'Salonko data model',
      description:
        'Collections, fields, units and business rules of the Salonko app. Read it before using the tools.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: DATA_MODEL }] }),
  );

  server.registerTool(
    'list_services',
    {
      title: 'List services',
      description:
        'List salon services with id, duration in minutes, price in EUR and active flag. Use it to find a serviceId by name.',
      inputSchema: z.object({
        activeOnly: z.boolean().default(false).describe('Return only services that clients can book'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ activeOnly }) =>
      run(async () => {
        const services = await api.get<Service[]>('/admin/services');
        return services.filter((s) => !activeOnly || s.active).map(serviceDto);
      }),
  );

  server.registerTool(
    'list_hairdressers',
    {
      title: 'List hairdressers',
      description:
        'List hairdressers with id, name, active flag, the services they perform and their weekly working hours (weekday 1 = Monday).',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () =>
      run(async () => {
        const [hairdressers, services] = await Promise.all([
          api.get<Hairdresser[]>('/admin/hairdressers'),
          api.get<Service[]>('/admin/services'),
        ]);
        const serviceName = new Map(services.map((s) => [s.id, s.name]));
        return hairdressers.map((h) => ({
          id: h.id,
          name: fullName(h),
          active: h.active,
          services: h.serviceIds.map((id) => ({ id, name: serviceName.get(id) ?? 'unknown' })),
          workingHours: h.workingHours,
        }));
      }),
  );

  server.registerTool(
    'find_free_slots',
    {
      title: 'Find free slots',
      description:
        'Find free start times for a service on one day, the same list a client sees in the booking wizard. Times are local salon time.',
      inputSchema: z.object({
        serviceId: objectId.describe('Service id from list_services'),
        date: dateKey.describe('Day in YYYY-MM-DD format'),
        hairdresserId: z
          .union([z.literal('any'), objectId])
          .default('any')
          .describe('Hairdresser id from list_hairdressers, or "any" for any available hairdresser'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ serviceId, date, hairdresserId }) =>
      run(async () => {
        const query = new URLSearchParams({ serviceId, date, hairdresserId });
        const [slots, hairdressers] = await Promise.all([
          api.get<Slot[]>(`/booking/slots?${query}`),
          api.get<Hairdresser[]>('/admin/hairdressers'),
        ]);
        const name = new Map(hairdressers.map((h) => [h.id, fullName(h)]));
        return {
          date,
          count: slots.length,
          slots: slots.map((s) => ({
            time: s.time,
            hairdressers: s.hairdresserIds.map((id) => name.get(id) ?? id),
          })),
        };
      }),
  );

  server.registerTool(
    'update_service',
    {
      title: 'Update service',
      description:
        'Change one or more fields of an existing service. Fields that are not given stay the same. Existing appointments keep their price and duration.',
      inputSchema: z
        .object({
          serviceId: objectId.describe('Service id from list_services'),
          name: z.string().trim().min(1).max(80).optional(),
          durationMin: durationMin.optional(),
          priceEur: priceEur.optional(),
          description: z.string().trim().max(300).optional(),
          active: z.boolean().optional().describe('false hides the service from clients'),
        })
        .refine((v) => Object.keys(v).length > 1, 'Give at least one field to change'),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ serviceId, priceEur, ...changes }) =>
      run(async () => {
        const services = await api.get<Service[]>('/admin/services');
        const current = services.find((s) => s.id === serviceId);
        if (!current) throw new ApiError(404, 'Service does not exist');
        const updated = await api.put<Service>(`/admin/services/${serviceId}`, {
          name: changes.name ?? current.name,
          description: changes.description ?? current.description,
          durationMin: changes.durationMin ?? current.durationMin,
          price: priceEur === undefined ? current.price : Math.round(priceEur * 100),
          active: changes.active ?? current.active,
        });
        return { before: serviceDto(current), after: serviceDto(updated) };
      }),
  );

  return server;
}
