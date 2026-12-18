import { isEmpty, isNil } from "lodash"

import { NotifyOfUpcomingExpiryMailer } from "@/mailers/information-sharing-agreements"
import { InformationSharingAgreement, Notification, User } from "@/models"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

/**
 * Warns the people named on an agreement, plus system admins, that it is about to expire.
 *
 * Expects creator and contact associations to be preloaded. Each reminder is recorded
 * as an in-app notification keyed by `sourceKey`, so recipients who already have this
 * reminder are skipped on both channels. See TK-6.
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
    const recipients = await this.buildRecipients()
    const pendingRecipients = await this.rejectAlreadyNotified(recipients)
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(pendingRecipients)

    const notifications = await this.createInAppNotifications(usersWithInAppNotificationsEnabled)

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyOfUpcomingExpiryMailer.perform(
        this.informationSharingAgreement,
        usersWithEmailNotificationsEnabled,
        this.daysBeforeExpiry
      )
    }

    return notifications
  }

  private get sourceKey(): string {
    return `expiry-${this.daysBeforeExpiry}`
  }

  private async buildRecipients(): Promise<User[]> {
    const systemAdmins = await User.withScope("isSystemAdmin").findAll()

    const named = [
      this.informationSharingAgreement.creator,
      this.informationSharingAgreement.externalGroupContact,
      this.informationSharingAgreement.internalGroupContact,
      this.informationSharingAgreement.internalGroupSecondaryContact,
    ].filter((recipient): recipient is User => !isNil(recipient))

    return this.buildEligibleRecipients([...named, ...systemAdmins])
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

  private async createInAppNotifications(users: User[]): Promise<Notification[]> {
    const { id, title: agreementTitle } = this.informationSharingAgreement
    const title = Notification.sanitizeAttribute(
      "title",
      `Agreement Expiring: #ISA-${id} - ${agreementTitle}`
    )
    const subtitle =
      this.daysBeforeExpiry === 0
        ? "This agreement expires today. Its Traditional Knowledge will be permanently removed."
        : `This agreement expires in ${this.daysBeforeExpiry} days. Its Traditional Knowledge will then be permanently removed.`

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
