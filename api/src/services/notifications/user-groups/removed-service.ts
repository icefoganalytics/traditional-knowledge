import { isEmpty } from "lodash"

import { NotifyAdminsOfRemovedUserMailer, NotifyUserOfRemovalMailer } from "@/mailers/groups"
import { Group, Notification, User } from "@/models"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

type RemovedNotificationAttributes = {
  title: string
  subtitle: string
}

export class RemovedService extends BaseNotificationService {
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

  private async notifyMember(): Promise<Notification[]> {
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled([this.user])

    const notifications = await this.createInAppNotifications(usersWithInAppNotificationsEnabled, {
      title: `Group Removed: ${this.group.name}`,
      subtitle: "You have been removed from a group.",
    })

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyUserOfRemovalMailer.perform(this.group, this.user)
    }

    return notifications
  }

  private async notifyAdmins(): Promise<Notification[]> {
    const admins = await this.buildAdminRecipients()
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(admins)

    const notifications = await this.createInAppNotifications(usersWithInAppNotificationsEnabled, {
      title: `User Removed from Group: ${this.group.name}`,
      subtitle: "A user has been removed from a group.",
    })

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyAdminsOfRemovedUserMailer.perform(
        this.group,
        this.user,
        usersWithEmailNotificationsEnabled
      )
    }

    return notifications
  }

  /** Group admins and system admins, excluding the removed user. */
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
    attributes: RemovedNotificationAttributes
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

export default RemovedService
