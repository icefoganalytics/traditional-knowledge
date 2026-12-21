import { Op } from "@sequelize/core"
import { isEmpty } from "lodash"

import { NotifyAdminsOfAddedUserMailer, NotifyUserOfMembershipMailer } from "@/mailers/groups"
import { Group, InformationSharingAgreement, Notification, User } from "@/models"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

type AddedNotificationAttributes = {
  title: string
  subtitle: string
}

export class AddedService extends BaseNotificationService {
  constructor(
    private user: User,
    private group: Group,
    private currentUser: User,
    options: NotificationDeliveryOptions = {}
  ) {
    super(options)
  }

  async perform(): Promise<Notification[]> {
    const memberNotifications = await this.notifyMember()
    const adminNotifications = await this.notifyAdmins()

    return [...memberNotifications, ...adminNotifications]
  }

  /**
   * Group membership is what grants access to an agreement's protected content, so the
   * member is told which agreement they can now see. A group with no agreement grants
   * nothing, so there is nothing to tell them. See TK-6.
   */
  private async notifyMember(): Promise<Notification[]> {
    const informationSharingAgreements = await InformationSharingAgreement.findAll({
      where: {
        [Op.or]: [{ internalGroupId: this.group.id }, { externalGroupId: this.group.id }],
      },
    })
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled([this.user])

    const notifications: Notification[] = []
    for (const informationSharingAgreement of informationSharingAgreements) {
      for (const user of usersWithInAppNotificationsEnabled) {
        const notification = await this.createAccessGrantedNotification(
          informationSharingAgreement,
          user
        )
        notifications.push(notification)
      }

      if (!isEmpty(usersWithEmailNotificationsEnabled)) {
        await NotifyUserOfMembershipMailer.perform(
          informationSharingAgreement,
          this.user,
          this.currentUser
        )
      }
    }

    return notifications
  }

  private async createAccessGrantedNotification(
    informationSharingAgreement: InformationSharingAgreement,
    user: User
  ): Promise<Notification> {
    const { id, title } = informationSharingAgreement

    return Notifications.CreateService.perform(
      {
        title: Notification.sanitizeAttribute("title", `Access Granted: #ISA-${id} - ${title}`),
        subtitle: `${this.currentUser.displayName} granted you access to view protected content under this agreement.`,
        href: `/information-sharing-agreements/${id}`,
        userId: user.id,
        sourceType: Notification.SourceTypes.INFORMATION_SHARING_AGREEMENT,
        sourceId: id,
        sourceKey: "access-granted",
      },
      this.currentUser
    )
  }

  private async notifyAdmins(): Promise<Notification[]> {
    const admins = await this.buildAdminRecipients()
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(admins)

    const notifications = await this.createInAppNotifications(usersWithInAppNotificationsEnabled, {
      title: `User Added to Group: ${this.group.name}`,
      subtitle: "A user has been added to a group.",
    })

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyAdminsOfAddedUserMailer.perform(
        this.group,
        this.user,
        usersWithEmailNotificationsEnabled
      )
    }

    return notifications
  }

  /** Group admins and system admins, excluding the added user. */
  private async buildAdminRecipients(): Promise<User[]> {
    await this.group.reload({ include: ["adminUsers"] })
    const systemAdmins = await User.withScope("isSystemAdmin").findAll()

    return this.buildEligibleRecipients(
      [...systemAdmins, ...(this.group.adminUsers ?? [])],
      [this.user]
    )
  }

  private async createInAppNotifications(
    users: User[],
    attributes: AddedNotificationAttributes
  ): Promise<Notification[]> {
    const title = Notification.sanitizeAttribute("title", attributes.title)

    const notifications: Notification[] = []
    for (const user of users) {
      const notification = await Notifications.CreateService.perform(
        {
          ...attributes,
          title,
          href: `/administration/groups/${this.group.id}`,
          userId: user.id,
          sourceType: Notification.SourceTypes.GROUP,
        },
        this.currentUser
      )
      notifications.push(notification)
    }

    return notifications
  }
}

export default AddedService
