import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { requireAdminOrStaff } from '@/lib/auth-guard';

/**
 * La decisione su una candidatura.
 *
 * Solo lo stato, e chi l'ha deciso. Accettare qualcuno non si fa qui:
 * lo fa `/api/memberships/from-application`, che crea la tessera e
 * manda la mail, e che da qui passa a segnare `approved`. Due posti
 * che creano tessere vorrebbero dire due posti da tenere allineati.
 *
 * Mettere da parte una candidatura non manda niente a nessuno. Una
 * volta partiva una mail di rifiuto in inglese, scritta quando il
 * club valutava le iscrizioni e rimasta appesa a una rotta che nessuno
 * chiamava piu'. Chi non entra adesso merita una risposta scritta a
 * mano, se gliela vogliamo dare, non un modulo automatico tradotto a
 * meta'.
 */

const STATI = ['pending', 'approved', 'rejected'];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminOrStaff(request);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const status = String(body.status ?? '');

    if (!STATI.includes(status)) {
      return NextResponse.json({ error: 'Stato non valido.' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = getSupabaseAdmin() as any;

    const { data: updated, error } = await db
      .from('applications')
      .update({
        status,
        // Chi torna domani deve capire se una candidatura e' ferma
        // perche' nessuno l'ha vista o perche' qualcuno ci sta
        // pensando. Tornare a 'pending' cancella la firma.
        decided_at: status === 'pending' ? null : new Date().toISOString(),
        decided_by: status === 'pending' ? null : auth.email,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!updated) return NextResponse.json({ error: 'Candidatura non trovata.' }, { status: 404 });

    return NextResponse.json({ application: updated });
  } catch (err) {
    console.error('[applications PATCH]', err);
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 });
  }
}
