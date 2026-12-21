import { isEmpty, isNil, isUndefined } from "lodash"
import { DateTime } from "luxon"

import {
  NotifyOfExpiryTomorrowMailer,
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
 * Government contact and the YG contact — that it is about to expire: a review reminder
 * at 60 and 30 days (TK-74), and a final notice the day before (TK-5).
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

    const { externalGroupContact, internalGroupContact } = this.informationSharingAgreement
    if (isUndefined(externalGroupContact) || isUndefined(internalGroupContact)) {
      throw new Error("Expected externalGroupContact and internalGroupContact to be preloaded.")
    }

    const attributes: UpcomingExpiryMailerAttributes = {
      title: this.buildTitle(),
      expiresOn: DateTime.fromJSDate(endDate, { zone: "utc" }).toFormat("MMMM d, yyyy"),
      firstNationName: this.buildFirstNationName(externalGroupContact),
      departmentName: internalGroupContact?.department ?? "the Government of Yukon",
    }

    const notifications = await this.createInAppNotifications(
      usersWithInAppNotificationsEnabled,
      attributes
    )

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await this.sendEmail(usersWithEmailNotificationsEnabled, attributes)
    }

    return notifications
  }

  private get isExpiringTomorrow(): boolean {
    return this.daysBeforeExpiry === 1
  }

  private buildTitle(): string {
    const { id, title } = this.informationSharingAgreement
    if (this.isExpiringTomorrow) {
      return `Reminder: ${title} Expires Tomorrow`
    }

    return `${this.daysBeforeExpiry}-Day Reminder: #ISA-${id}: ${title} - Upcoming Expiry - Review Required`
  }

  private buildFirstNationName(externalGroupContact: User | null): string {
    const externalOrganization = externalGroupContact?.externalOrganization
    if (isUndefined(externalOrganization) && !isNil(externalGroupContact)) {
      throw new Error("Expected externalGroupContact.externalOrganization to be preloaded.")
    }

    return externalOrganization?.name ?? "the Yukon First Nation or Indigenous Government"
  }

  private async sendEmail(users: User[], attributes: UpcomingExpiryMailerAttributes) {
    if (this.isExpiringTomorrow) {
      return NotifyOfExpiryTomorrowMailer.perform(
        this.informationSharingAgreement,
        users,
        attributes
      )
    }

    return NotifyOfUpcomingExpiryMailer.perform(
      this.informationSharingAgreement,
      users,
      this.daysBeforeExpiry,
      attributes
    )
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
    const expiresIn = this.isExpiringTomorrow ? "tomorrow" : `in ${this.daysBeforeExpiry} days`
    const subtitle = `Expires ${expiresIn}, on ${attributes.expiresOn}. Its Traditional Knowledge will then be removed from the Vault.`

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
