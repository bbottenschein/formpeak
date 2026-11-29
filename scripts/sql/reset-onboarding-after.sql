-- FormPeak – nach dem neuen Onboarding einmal ausführen (optional).
-- Das Onboarding legt deine festen Termine ab heute neu an. Ist heute schon ein erledigter Termin
-- aus der alten Zeit erhalten, stünde er doppelt da. Dieses Skript entfernt nur den neuen,
-- noch offenen Doppelgänger (gleicher Tag, gleiche Art).

delete from formpeak.sessions n
using auth.users u
where u.email = 'DEINE-EMAIL@BEISPIEL.DE'
  and n.user_id = u.id
  and n.series_id is not null
  and n.status = 'planned'
  and n.rpe is null
  and exists (
    select 1 from formpeak.sessions o
    where o.user_id = n.user_id and o.date = n.date and o.type = n.type
      and o.series_id is null and o.id <> n.id
      and (o.status = 'done' or o.rpe is not null)
  );
