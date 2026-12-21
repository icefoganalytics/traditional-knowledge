import { isEmpty, isNil } from "lodash"

import { NotifyOfDestroyedAttachmentMailer } from "@/mailers/attachments"
import { Attachment, InformationSharingAgreement, Notification, User } from "@/models"
import { AttachmentTargetTypes } from "@/models/attachment"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

export type DestroyedAttachmentDetails = Pick<
  Attachment,
  "id" | "name" | "targetId" | "targetType" | "associationName"
>

export class DestroyedService extends BaseNotificationService {
  constructor(
    private attachment: DestroyedAttachmentDetails,
    private currentUser: User,
    options: NotificationDeliveryOptions = {}
  ) {
    super(options)
  }

  async perform(): Promise<Notification[]> {
    const informationSharingAgreement = await this.loadInformationSharingAgreement()
    if (isNil(informationSharingAgreement)) return []

    const recipients = this.buildRecipients(informationSharingAgreement)
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(recipients)

    const notifications = await this.createInAppNotifications(
      informationSharingAgreement,
      usersWithInAppNotificationsEnabled
    )

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyOfDestroyedAttachmentMailer.perform(
        this.attachment,
        informationSharingAgreement,
        usersWithEmailNotificationsEnabled,
        this.currentUser
      )
    }

    return notifications
  }

  /** Attachments are polymorphic; only agreements carry them today. */
  private async loadInformationSharingAgreement(): Promise<InformationSharingAgreement | null> {
    if (this.attachment.targetType !== AttachmentTargetTypes.InformationSharingAgreement) {
      return null
    }

    return InformationSharingAgreement.findByPk(this.attachment.targetId, {
      include: ["creator", "externalGroupContact", "internalGroupContact"],
    })
  }

  /** The people named on the agreement, excluding whoever performed the deletion. */
  private buildRecipients(informationSharingAgreement: InformationSharingAgreement): User[] {
    const named = [
      informationSharingAgreement.creator,
      informationSharingAgreement.externalGroupContact,
      informationSharingAgreement.internalGroupContact,
    ].filter((recipient): recipient is User => !isNil(recipient))

    return this.buildEligibleRecipients(named, [this.currentUser])
  }

  private async createInAppNotifications(
    informationSharingAgreement: InformationSharingAgreement,
    users: User[]
  ): Promise<Notification[]> {
    const { id: informationSharingAgreementId } = informationSharingAgreement
    const title = Notification.sanitizeAttribute(
      "title",
      `Attachment Removed: ${this.attachment.name}`
    )
    const subtitle = `Removed from agreement #ISA-${informationSharingAgreementId} by ${this.currentUser.displayName}.`

    const notifications: Notification[] = []
    for (const user of users) {
      const notification = await Notifications.CreateService.perform(
        {
          title,
          subtitle,
          href: `/information-sharing-agreements/${informationSharingAgreementId}`,
          userId: user.id,
          sourceType: Notification.SourceTypes.ATTACHMENT,
          sourceId: this.attachment.id,
          sourceKey: "destroyed",
        },
        this.currentUser
      )
      notifications.push(notification)
    }

    return notifications
  }
}

export default DestroyedService
