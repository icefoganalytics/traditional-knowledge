import { differenceBy, uniqBy } from "lodash"

import { User } from "@/models"
import { NotificationTypes } from "@/models/notification"
import BaseService from "@/services/base-service"

const DEFAULT_NOTIFICATION_TYPES = [NotificationTypes.IN_APP, NotificationTypes.EMAIL]

export type NotificationDeliveryOptions = {
  notificationTypes?: NotificationTypes[]
}

export abstract class BaseNotificationService extends BaseService {
  protected notificationTypes: NotificationTypes[]

  constructor(options: NotificationDeliveryOptions = {}) {
    super()
    this.notificationTypes = options.notificationTypes ?? DEFAULT_NOTIFICATION_TYPES
  }

  protected buildEligibleRecipients(users: User[], excludedUsers: User[] = []): User[] {
    return differenceBy(uniqBy(users, "id"), excludedUsers, "id")
  }

  /**
   * Splits recipients by delivery channel. In-app goes to everyone when enabled; email only
   * to users who have email notifications turned on.
   */
  protected buildUsersWithNotificationsEnabled(users: User[]): {
    usersWithInAppNotificationsEnabled: User[]
    usersWithEmailNotificationsEnabled: User[]
  } {
    const usersWithInAppNotificationsEnabled = this.notificationTypes.includes(
      NotificationTypes.IN_APP
    )
      ? users
      : []
    const usersWithEmailNotificationsEnabled = this.notificationTypes.includes(
      NotificationTypes.EMAIL
    )
      ? users.filter((user) => user.emailNotificationsEnabled)
      : []

    return {
      usersWithInAppNotificationsEnabled,
      usersWithEmailNotificationsEnabled,
    }
  }
}

export default BaseNotificationService
