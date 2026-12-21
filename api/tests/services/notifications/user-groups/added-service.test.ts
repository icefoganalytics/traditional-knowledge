import { Notification, User } from "@/models"
import { NotifyAdminsOfAddedUserMailer, NotifyUserOfMembershipMailer } from "@/mailers/groups"
import {
  groupFactory,
  informationSharingAgreementFactory,
  userFactory,
  userGroupFactory,
} from "@/tests/factories"

import AddedService from "@/services/notifications/user-groups/added-service"

vi.mock("@/mailers/groups/notify-user-of-membership-mailer", () => {
  const NotifyUserOfMembershipMailerMock = { perform: vi.fn() }
  return {
    NotifyUserOfMembershipMailer: NotifyUserOfMembershipMailerMock,
    default: NotifyUserOfMembershipMailerMock,
  }
})
vi.mock("@/mailers/groups/notify-admins-of-added-user-mailer", () => {
  const NotifyAdminsOfAddedUserMailerMock = { perform: vi.fn() }
  return {
    NotifyAdminsOfAddedUserMailer: NotifyAdminsOfAddedUserMailerMock,
    default: NotifyAdminsOfAddedUserMailerMock,
  }
})

describe("api/src/services/notifications/user-groups/added-service.ts", () => {
  describe("AddedService", () => {
    describe("#perform", () => {
      beforeEach(() => {
        vi.clearAllMocks()
      })

      async function buildGroupWithAdmins() {
        const currentUser = await userFactory.create()
        const member = await userFactory.create({ emailNotificationsEnabled: true })
        const groupAdmin = await userFactory.create({ emailNotificationsEnabled: true })
        const systemAdmin = await userFactory.create({
          roles: [User.Roles.SYSTEM_ADMIN],
          emailNotificationsEnabled: false,
        })
        const group = await groupFactory.create({ isExternal: false })
        await userGroupFactory
          .associations({ user: groupAdmin, group, creator: currentUser })
          .create({ isAdmin: true })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: currentUser.id,
          internalGroupId: group.id,
        })

        return { currentUser, member, groupAdmin, systemAdmin, group, informationSharingAgreement }
      }

      test("notifies the member of the agreement they can now access and every admin in-app, and emails only email-enabled recipients", async () => {
        // Arrange
        const { currentUser, member, groupAdmin, systemAdmin, group, informationSharingAgreement } =
          await buildGroupWithAdmins()

        // Act
        await AddedService.perform(member, group, currentUser)

        // Assert
        const notifications = await Notification.findAll({ order: [["userId", "ASC"]] })
        expect(notifications).toEqual([
          expect.objectContaining({
            userId: member.id,
            title: `Access Granted: #ISA-${informationSharingAgreement.id} - ${informationSharingAgreement.title}`,
          }),
          expect.objectContaining({
            userId: groupAdmin.id,
            title: `User Added to Group: ${group.name}`,
          }),
          expect.objectContaining({
            userId: systemAdmin.id,
            title: `User Added to Group: ${group.name}`,
          }),
        ])
        expect(NotifyUserOfMembershipMailer.perform).toHaveBeenCalledWith(
          expect.objectContaining({ id: informationSharingAgreement.id }),
          member,
          currentUser
        )
        expect(NotifyAdminsOfAddedUserMailer.perform).toHaveBeenCalledWith(group, member, [
          expect.objectContaining({ id: groupAdmin.id }),
        ])
      })

      test("when the member is also a group admin, does not send them the admin notification", async () => {
        // Arrange
        const { currentUser, member, group, informationSharingAgreement } =
          await buildGroupWithAdmins()
        await userGroupFactory
          .associations({ user: member, group, creator: currentUser })
          .create({ isAdmin: true })

        // Act
        await AddedService.perform(member, group, currentUser)

        // Assert
        const memberNotifications = await Notification.findAll({ where: { userId: member.id } })
        expect(memberNotifications).toEqual([
          expect.objectContaining({
            title: `Access Granted: #ISA-${informationSharingAgreement.id} - ${informationSharingAgreement.title}`,
          }),
        ])
      })

      // Only an agreement grants access to protected content. See TK-6.
      test("when the group belongs to no agreement, does not notify the member", async () => {
        // Arrange
        const currentUser = await userFactory.create()
        const member = await userFactory.create()
        const group = await groupFactory.create()

        // Act
        await AddedService.perform(member, group, currentUser)

        // Assert
        const memberNotifications = await Notification.findAll({ where: { userId: member.id } })
        expect(memberNotifications).toEqual([])
        expect(NotifyUserOfMembershipMailer.perform).not.toHaveBeenCalled()
      })

      test("when restricted to in-app delivery, sends no email", async () => {
        // Arrange
        const { currentUser, member, group } = await buildGroupWithAdmins()

        // Act
        await AddedService.perform(member, group, currentUser, {
          notificationTypes: [Notification.Types.IN_APP],
        })

        // Assert
        expect(await Notification.count()).toEqual(3)
        expect(NotifyUserOfMembershipMailer.perform).not.toHaveBeenCalled()
        expect(NotifyAdminsOfAddedUserMailer.perform).not.toHaveBeenCalled()
      })
    })
  })
})
