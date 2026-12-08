import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { requireAdminOrStaff } from '@/lib/auth-guard';
import { fetchAllRows } from '@/lib/crm';

/**
 * Le candidature a socio da leggere.
 *
 * Solo quelle vive: le trentotto storiche stanno nella stessa
 * tabella con `archived = true` e hanno la loro scheda, perche' sono
 * due lavori diversi. Qui si decide; la', si recupera.
 *
 * Di ciascuna si dice anche se quella persona ha gia' una tessera.
 * Succede quando qualcuno si candida due volte a mesi di distanza, e
 * accettarla una seconda volta vorrebbe dire creare una tessera
 * doppia: meglio saperlo prima di premere il pulsante.
 */
export async function GET(request: Request) {
  const auth = await requireAdminOrStaff(request);
  if (!auth.ok) return auth.response;

  try {
    const db = getSupabaseAdmin();

    const [applications, memberships] = await Promise.all([
      fetchAllRows<{ id: string; email: string }>(db, (q) =>
        q
          .from('applications')
          .select(
            'id, name, email, phone, city, date_of_birth, age, source, motivation, experience, '
              + 'status, locale, decided_at, decided_by, created_at',
          )
          .eq('archived', false)
          .order('created_at', { ascending: false }),
      ),
      fetchAllRows<{ email: string; member_id: string | null }>(db, (q) =>
        q.from('memberships').select('email, member_id').order('created_at', { ascending: true }),
      ),
    ]);

    const byEmail = new Map(
      memberships.map((m) => [(m.email ?? '').trim().toLowerCase(), m.member_id]),
    );

    return NextResponse.json({
      applications: applications.map((a) => ({
        ...a,
        member_id: byEmail.get((a.email ?? '').trim().toLowerCase()) ?? null,
      })),
    });
  } catch (err) {
    console.error('[applications GET]', err);
    return NextResponse.json({ error: 'DB error' }, { status: 500 });
  }
}
