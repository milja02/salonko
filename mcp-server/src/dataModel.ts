export const DATA_MODEL = `# Salonko data model

Salonko is a booking app for one hair salon. Data is stored in MongoDB.
All ids are MongoDB ObjectIds (24 hex characters).

## users
Everyone who can log in.
- firstName, lastName, email (unique), phone
- role: CLIENT, HAIRDRESSER or ADMIN

## clients
Profile of a user with role CLIENT.
- userId -> users
- noShowCount: number of appointments marked as no-show
- blocked: true when online booking is blocked

## hairdressers
Profile of a user with role HAIRDRESSER.
- userId -> users
- active: inactive hairdressers are not offered for booking
- serviceIds -> services the hairdresser performs
- workingHours: weekly list of { weekday 1-7 (1 = Monday), startTime "HH:MM", endTime "HH:MM" },
  several intervals per day are allowed, a day without intervals is a day off

## services
- name, description
- durationMin: length of the appointment in minutes
- price: price in cents (1800 = 18.00 EUR)
- active: inactive services are hidden from clients but kept for old appointments

## appointments
- clientId, hairdresserId, serviceId
- startsAt, endsAt (endsAt = startsAt + service duration at booking time)
- price: price in cents at booking time, later price changes do not affect it
- status: CONFIRMED, CANCELLED, COMPLETED or NO_SHOW
- clientNote, cancellationReason

## Rules the API enforces
- Free start times are on a 15 minute grid inside the hairdresser's working hours.
- Two non-cancelled appointments of the same hairdresser never overlap.
- A hairdresser is bookable for a service only if active, has working hours and performs the service.
- Clients can cancel or reschedule only 24 hours or more before the start.
- Changing a service price or duration does not change existing appointments.
- A service that appears in appointments cannot be deleted, only deactivated.

## Tools in this server
- Read: list_services, list_hairdressers, find_free_slots
- Write: update_service
Tools take and return prices in EUR and convert them to cents for the API.
`;
