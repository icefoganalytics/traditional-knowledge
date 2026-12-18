import { isEmpty, isNil } from "lodash"
import { DateTime } from "luxon"

import {
  NotifyOfUpcomingExpiryMailer,
  type UpcomingExpiryMailerAttributes,
} from "@/mailers/information-sharing-agreements"
import { InformationSharingAgreement, Notification, User } from "@/models"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

/**
 * Reminds an agreement's designated contacts — the Yukon First Nation or Indigenous
 * Government contact and the YG contact — that it is about to expire. See TK-74.
 *
 * Expects externalGroupContact (with externalOrganization) and internalGroupContact to be
 * preloaded. Each reminder is recorded as an in-app notification keyed by `sourceKey`, so
 * recipients who already have this reminder are skipped on both channels. See TK-6.
 */
export class UpcomingExpiryService extends BaseNotificationService {
  constructor(
    private informationSharingAgreement: InformationSharingAgreement,
    private daysBeforeExpiry: number,
    options: NotificationDeliveryOptions = {}
  ) {
    super(options)
  }

  async perform(): Promise<Notification[]> {
    const { endDate } = this.informationSharingAgreement
    if (isNil(endDate)) {
      throw new Error("Expected information sharing agreement to have an end date")
    }

    const recipients = this.buildRecipients()
    const pendingRecipients = await this.rejectAlreadyNotified(recipients)
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(pendingRecipients)

    const { id, title } = this.informationSharingAgreement
    const attributes: UpcomingExpiryMailerAttributes = {
      title: `${this.daysBeforeExpiry}-Day Reminder: #ISA-${id}: ${title} - Upcoming Expiry - Review Required`,
      expiresOn: DateTime.fromJSDate(endDate, { zone: "utc" }).toFormat("MMMM d, yyyy"),
    }

    const notifications = await this.createInAppNotifications(
      usersWithInAppNotificationsEnabled,
      attributes
    )

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyOfUpcomingExpiryMailer.perform(
        this.informationSharingAgreement,
        usersWithEmailNotificationsEnabled,
        this.daysBeforeExpiry,
        attributes
      )
    }

    return notifications
  }

  private get sourceKey(): string {
    return `expiry-${this.daysBeforeExpiry}`
  }

  private buildRecipients(): User[] {
    const designatedContacts = [
      this.informationSharingAgreement.externalGroupContact,
      this.informationSharingAgreement.internalGroupContact,
    ].filter((recipient): recipient is User => !isNil(recipient))

    return this.buildEligibleRecipients(designatedContacts)
  }

  private async rejectAlreadyNotified(recipients: User[]): Promise<User[]> {
    const pendingRecipients: User[] = []
    for (const recipient of recipients) {
      const alreadyNotified = await Notification.findOne({
        where: {
          userId: recipient.id,
          sourceType: Notification.SourceTypes.INFORMATION_SHARING_AGREEMENT,
          sourceId: this.informationSharingAgreement.id,
          sourceKey: this.sourceKey,
        },
      })
      if (!isNil(alreadyNotified)) continue

      pendingRecipients.push(recipient)
    }

    return pendingRecipients
  }

  private async createInAppNotifications(
    users: User[],
    attributes: UpcomingExpiryMailerAttributes
  ): Promise<Notification[]> {
    const { id } = this.informationSharingAgreement
    const title = Notification.sanitizeAttribute("title", attributes.title)
    const subtitle = `Expires in ${this.daysBeforeExpiry} days, on ${attributes.expiresOn}. Its Traditional Knowledge will then be removed from the Vault.`

    const notifications: Notification[] = []
    for (const user of users) {
      const notification = await Notifications.CreateService.perform(
        {
          title,
          subtitle,
          href: `/information-sharing-agreements/${id}`,
          userId: user.id,
          sourceType: Notification.SourceTypes.INFORMATION_SHARING_AGREEMENT,
          sourceId: id,
          sourceKey: this.sourceKey,
        },
        user
      )
      notifications.push(notification)
    }

    return notifications
  }
}

export default UpcomingExpiryService
