import { Op } from "@sequelize/core"
import { isEmpty } from "lodash"

import { NotifyAdminsOfCreatedUserMailer, WelcomeMailer } from "@/mailers/users"
import { Notification, User } from "@/models"
import { UserRoles } from "@/models/user"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

export class CreatedService extends BaseNotificationService {
  constructor(
    private user: User,
    private currentUser: User,
    options: NotificationDeliveryOptions = {}
  ) {
    super(options)
  }

  async perform(): Promise<Notification[]> {
    await this.welcomeUser()

    return this.notifyAdmins()
  }

  /** The new user gets a welcome email only: they have not signed in to see anything in-app. */
  private async welcomeUser(): Promise<void> {
    const { usersWithEmailNotificationsEnabled } = this.buildUsersWithNotificationsEnabled([
      this.user,
    ])
    if (isEmpty(usersWithEmailNotificationsEnabled)) return

    await WelcomeMailer.perform(this.user)
  }

  private async notifyAdmins(): Promise<Notification[]> {
    const recipients = await this.buildRecipients()
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(recipients)

    const notifications = await this.createInAppNotifications(usersWithInAppNotificationsEnabled)

    if (!isEmpty(usersWithEmailNotificationsEnabled)) {
      await NotifyAdminsOfCreatedUserMailer.perform(
        this.user,
        usersWithEmailNotificationsEnabled,
        this.currentUser
      )
    }

    return notifications
  }

  /**
   * System admins always, plus whichever admin role covers this kind of user. The new
   * user and whoever created them are excluded: neither needs telling. See TK-6.
   */
  private async buildRecipients(): Promise<User[]> {
    const excludedUserIds = [this.user.id, this.currentUser.id]
    const managingRole = this.user.isExternal === true ? UserRoles.EXTERNAL_ADMIN : UserRoles.ADMIN

    const [systemAdmins, managingAdmins] = await Promise.all([
      User.withScope("isSystemAdmin").findAll({
        where: { id: { [Op.notIn]: excludedUserIds } },
      }),
      User.withScope({ method: ["withRole", managingRole] }).findAll({
        where: { id: { [Op.notIn]: excludedUserIds } },
      }),
    ])

    return this.buildEligibleRecipients([...systemAdmins, ...managingAdmins])
  }

  private async createInAppNotifications(users: User[]): Promise<Notification[]> {
    const { displayName, isExternal } = this.user
    const userType = isExternal === true ? "External" : "Yukon Government"
    const title = Notification.sanitizeAttribute("title", `New ${userType} User: ${displayName}`)
    const subtitle = `${displayName} was added by ${this.currentUser.displayName}.`
    const href = this.buildHref()

    const notifications: Notification[] = []
    for (const user of users) {
      const notification = await Notifications.CreateService.perform(
        {
          title,
          subtitle,
          href,
          userId: user.id,
          sourceType: Notification.SourceTypes.USER,
          sourceId: this.user.id,
          sourceKey: "created",
        },
        this.currentUser
      )
      notifications.push(notification)
    }

    return notifications
  }

  private buildHref(): string {
    const path = this.user.isExternal === true ? "external-edit" : "internal-edit"
    return `/administration/users/${this.user.id}/${path}`
  }
}

export default CreatedService
