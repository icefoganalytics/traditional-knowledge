# Notification Services

Notification event services translate a business event into delivery to its recipients. They own
the event's recipient selection, notification content, links, and coordination of in-app and email
delivery.

## When to Use an Event Service

Use an event service when one business event may create both an in-app notification and an email.
Callers make one call — `Notifications.UserGroups.AddedService.perform(user, group, currentUser)` —
rather than assembling separate notification and mailer calls.

For a simple in-app-only notification with no event-level coordination, call
`Notifications.CreateService.perform(...)` directly instead of adding a forwarding service.

## Naming

Group services by the resource that changed and name them for the event:
`notifications/user-groups/added-service.ts` → `Notifications.UserGroups.AddedService`.
One event service covers every audience for that event (e.g. the member and the admins).

## Writing Notification Messages

- Use a short title that tells the recipient what happened.
- Include the context needed to understand the event and decide what to do next.
- Link to the relevant resource when the recipient needs to review it or take action.
- Pass titles built from user-provided values through `Notification.sanitizeAttribute`.

## Writing an Event Service

- Extend `BaseNotificationService` and accept `options: NotificationDeliveryOptions = {}` as the
  final constructor argument, passed to `super(options)`.
- Keep `perform()` readable: select recipients, split them by channel with
  `buildUsersWithNotificationsEnabled(...)`, then create in-app notifications and send email.
- Use `buildEligibleRecipients(users, excludedUsers)` to deduplicate and drop people who do not need
  telling (usually the acting user or the subject of the event).
- Select recipients once, in the event service. Mailers receive the recipient list; they do not
  query for recipients themselves.
- Separate delivery-specific work into clearly named methods (`createInAppNotifications`, mailer
  call). Do not make callers coordinate the two channels.
- Load required associations in the caller or at the top of `perform()`; pass models and the acting
  user as separate constructor arguments.

Notification failures should not undo completed business work. Where the caller must not roll back
on a notification error, it wraps the event-service call in a `safeAttempt…` method that logs.

## Verification

Exercise the event's recipient-selection rules, including an excluded recipient, and the
`notificationTypes` option when a caller restricts delivery to one channel. Callers' tests mock the
event service module (e.g. `@/services/notifications/user-groups/added-service`) instead of
individual mailers.

## Reference Implementations

- `user-groups/added-service.ts` — two audiences, each with in-app and email delivery
- `information-sharing-agreements/upcoming-expiry-service.ts` — idempotent reminders keyed by `sourceKey`
