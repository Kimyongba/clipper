---
name: verify
description: Build, launch, and drive Clipper locally to verify booking changes at the real UI/API surface.
---

# Verify Clipper locally

## Launch
```sh
npm run db:migrate:local      # safe; "No migrations to apply!" is fine
npm run dev                   # http://localhost:3000, first render ~13s
```
- Check seed data without wiping: `npx wrangler d1 execute DB --local --json --command "select count(*) n from grooming_packages"`.
  Tables: `grooming_packages`, `groomers`, `groomer_schedules`, `groomer_service_areas`, `appointments`.
- Only run `npm run db:seed:local` if empty — it deletes all bookings.

## Flows worth driving (browser)
1. `/` → booking form (defaults prefilled: Luna, Itaewon). Pick package, slot, click **Confirm visit →**.
2. Redirects to `/appointments/CLP-XXXXXX` → check date/time KST, groomer, `₩` total.
3. `/appointments` lists the new booking.
4. `/appointments/CLP-NOPE00` → "We can't find that visit."

## API probes
- `GET /api/availability?neighborhood=Itaewon&packageId=pkg_bath_brush` — booked slot and overlapping starts must disappear.
- `POST /api/bookings` same `startsAt` twice → second returns 409.
- `POST /api/bookings` with `{}` → 400 listing missing fields.

## Gotchas
- `startsAt` is UTC ISO; KST = UTC+9.
- Itaewon appears served only by Ava Choi, so one booking blocks the slot.
