import { isNil, isUndefined, partition } from "lodash"

import {
  NotifyAdminsOfDestroyedKnowledgeItemMailer,
  NotifyUsersOfDestroyedKnowledgeItemMailer,
} from "@/mailers/knowledge-items"
import {
  InformationSharingAgreement,
  InformationSharingAgreementAccessGrant,
  KnowledgeItem,
  Notification,
  User,
} from "@/models"
import { Notifications } from "@/services"
import BaseNotificationService, {
  type NotificationDeliveryOptions,
} from "@/services/notifications/base-notification-service"

type DestroyedNotificationAttributes = {
  title: string
  subtitle: string
}

type AgreementAccessGrants = {
  informationSharingAgreement: InformationSharingAgreement
  agreementAccessGrants: InformationSharingAgreementAccessGrant[]
}

/**
 * Tells the Yukon Government side of each agreement that Traditional Knowledge was deleted
 * before the agreement expired: its group admins must follow up with the First Nation, and
 * staff who had access should pause work that relied on it. See TK-6.
 *
 * Expects accessGrants, with each grant's user and informationSharingAgreement, to be
 * preloaded before the knowledge item was destroyed.
 */
export class DestroyedService extends BaseNotificationService {
  constructor(
    private knowledgeItem: KnowledgeItem,
    private currentUser: User,
    options: NotificationDeliveryOptions = {}
  ) {
    super(options)
  }

  async perform(): Promise<Notification[]> {
    const { accessGrants } = this.knowledgeItem
    if (isUndefined(accessGrants)) {
      throw new Error("Expected accessGrants association to be preloaded.")
    }

    const notifications: Notification[] = []
    const agreementsWithAccessGrants =
      this.groupYukonGovernmentAccessGrantsByAgreement(accessGrants)
    for (const {
      informationSharingAgreement,
      agreementAccessGrants,
    } of agreementsWithAccessGrants) {
      const [adminAccessGrants, staffAccessGrants] = partition(
        agreementAccessGrants,
        (accessGrant) =>
          accessGrant.accessLevel === InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
      )
      const admins = this.buildEligibleRecipients(this.buildUsers(adminAccessGrants), [
        this.currentUser,
      ])
      const staff = this.buildEligibleRecipients(this.buildUsers(staffAccessGrants), [
        this.currentUser,
        ...admins,
      ])

      const adminNotifications = await this.notifyAdmins(informationSharingAgreement, admins)
      const staffNotifications = await this.notifyStaff(informationSharingAgreement, staff)
      notifications.push(...adminNotifications, ...staffNotifications)
    }

    return notifications
  }

  private async notifyAdmins(
    informationSharingAgreement: InformationSharingAgreement,
    admins: User[]
  ): Promise<Notification[]> {
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(admins)

    const notifications = await this.createInAppNotifications(
      informationSharingAgreement,
      usersWithInAppNotificationsEnabled,
      {
        title: `ACTION NEEDED: TK Deleted from #ISA-${informationSharingAgreement.id} - ${informationSharingAgreement.title}`,
        subtitle:
          "Deleted before the agreement's expiry date. Please verify with the Yukon First Nation or Indigenous government contact.",
      }
    )

    for (const admin of usersWithEmailNotificationsEnabled) {
      await NotifyAdminsOfDestroyedKnowledgeItemMailer.perform(informationSharingAgreement, admin)
    }

    return notifications
  }

  private async notifyStaff(
    informationSharingAgreement: InformationSharingAgreement,
    staff: User[]
  ): Promise<Notification[]> {
    const { usersWithInAppNotificationsEnabled, usersWithEmailNotificationsEnabled } =
      this.buildUsersWithNotificationsEnabled(staff)

    const notifications = await this.createInAppNotifications(
      informationSharingAgreement,
      usersWithInAppNotificationsEnabled,
      {
        title: `TK Deleted: #ISA-${informationSharingAgreement.id} - ${informationSharingAgreement.title}`,
        subtitle: "Please pause any work with this TK until the YG designated contact follows up.",
      }
    )

    for (const user of usersWithEmailNotificationsEnabled) {
      await NotifyUsersOfDestroyedKnowledgeItemMailer.perform(informationSharingAgreement, user)
    }

    return notifications
  }

  /** Yukon Government access is granted through each agreement's internal group. */
  private groupYukonGovernmentAccessGrantsByAgreement(
    accessGrants: InformationSharingAgreementAccessGrant[]
  ): AgreementAccessGrants[] {
    const agreementsById = new Map<number, AgreementAccessGrants>()

    for (const accessGrant of accessGrants) {
      const { informationSharingAgreement } = accessGrant
      if (isUndefined(informationSharingAgreement)) {
        throw new Error("Expected accessGrants.informationSharingAgreement to be preloaded.")
      }
      if (accessGrant.groupId !== informationSharingAgreement.internalGroupId) continue

      const agreement = agreementsById.get(informationSharingAgreement.id) ?? {
        informationSharingAgreement,
        agreementAccessGrants: [],
      }
      agreement.agreementAccessGrants.push(accessGrant)
      agreementsById.set(informationSharingAgreement.id, agreement)
    }

    return [...agreementsById.values()]
  }

  private buildUsers(accessGrants: InformationSharingAgreementAccessGrant[]): User[] {
    return accessGrants
      .map((accessGrant) => {
        if (isUndefined(accessGrant.user)) {
          throw new Error("Expected accessGrants.user to be preloaded.")
        }

        return accessGrant.user
      })
      .filter((user): user is User => !isNil(user))
  }

  private async createInAppNotifications(
    informationSharingAgreement: InformationSharingAgreement,
    users: User[],
    attributes: DestroyedNotificationAttributes
  ): Promise<Notification[]> {
    const title = Notification.sanitizeAttribute("title", attributes.title)

    const notifications: Notification[] = []
    for (const user of users) {
      const notification = await Notifications.CreateService.perform(
        {
          title,
          subtitle: attributes.subtitle,
          href: `/information-sharing-agreements/${informationSharingAgreement.id}`,
          userId: user.id,
          sourceType: Notification.SourceTypes.KNOWLEDGE_ITEM,
          sourceId: this.knowledgeItem.id,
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
