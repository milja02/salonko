import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, type Absence } from '../../api';
import { Alert, Button, Field, PageTitle, Panel, type Message } from '../../components/ui';
import { dateLong, fromDateKey, toDateKey } from '../../format';

/** US-16: frizer vnese proste dni in dopust; v tem času stranke ne morejo rezervirati. */
export default function AbsencesPage() {
  const today = toDateKey(new Date());
  const [list, setList] = useState<Absence[]>([]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const load = () => api.get<Absence[]>('/hairdresser/absences').then(setList);
  useEffect(() => {
    load();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setFieldErrors({});
    setBusy(true);
    try {
      await api.post('/hairdresser/absences', { startDate, endDate, reason });
      setReason('');
      setMessage({ kind: 'ok', text: 'Odsotnost je shranjena.' });
      load();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        // 409 ne vsebuje polj, zato sporočilo (npr. seznam terminov v sporu) prikažemo v opozorilu
        if (Object.keys(err.fieldErrors).length === 0) setMessage({ kind: 'bad', text: err.message });
      } else {
        setMessage({ kind: 'bad', text: 'Shranjevanje ni uspelo' });
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(a: Absence) {
    if (!window.confirm(`Izbrišem odsotnost ${dateLong(fromDateKey(a.startDate))} – ${dateLong(fromDateKey(a.endDate))}?`)) return;
    setMessage(null);
    try {
      await api.delete(`/hairdresser/absences/${a.id}`);
      setMessage({ kind: 'ok', text: 'Odsotnost je izbrisana.' });
    } catch (err) {
      setMessage({ kind: 'bad', text: err instanceof ApiError ? err.message : 'Brisanje ni uspelo' });
    }
    load();
  }

  return (
    <div className="space-y-6">
      <PageTitle>Odsotnosti</PageTitle>
      <p className="-mt-4 text-sm text-muted">
        Na dneve odsotnosti stranke ne morejo rezervirati pri vas. Razloga stranke ne vidijo.
      </p>
      {message && <Alert kind={message.kind}>{message.text}</Alert>}

      <Panel title="Nova odsotnost">
        <form onSubmit={submit} className="grid items-start gap-4 sm:grid-cols-[1fr_1fr_2fr_auto]">
          <Field
            label="Od"
            type="date"
            min={today}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            error={fieldErrors.startDate}
            required
          />
          <Field
            label="Do"
            type="date"
            min={startDate || today}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            error={fieldErrors.endDate}
            required
          />
          <Field
            label="Razlog"
            placeholder="Letni dopust"
            maxLength={100}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={fieldErrors.reason}
          />
          <Button type="submit" variant="primary" disabled={busy} className="sm:mt-6">
            Dodaj odsotnost
          </Button>
        </form>
      </Panel>

      <Panel>
        {list.length === 0 ? (
          <p className="text-muted">Nimate vnesenih odsotnosti.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="cap">
              <tr>
                <th className="py-2">Od</th>
                <th>Do</th>
                <th>Razlog</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className="border-t border-line">
                  <td className="py-3">{dateLong(fromDateKey(a.startDate))}</td>
                  <td>{dateLong(fromDateKey(a.endDate))}</td>
                  <td>{a.reason}</td>
                  <td className="text-right">
                    {a.deletable && (
                      <Button small variant="danger" onClick={() => remove(a)}>
                        Izbriši
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
