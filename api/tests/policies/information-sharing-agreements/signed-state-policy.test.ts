import { User } from "@/models"

import {
  externalOrganizationFactory,
  groupFactory,
  informationSharingAgreementFactory,
  userFactory,
  userGroupFactory,
} from "@/tests/factories"

import SignedStatePolicy from "@/policies/information-sharing-agreements/signed-state-policy"

describe("api/src/policies/information-sharing-agreements/signed-state-policy.ts", () => {
  describe("SignedStatePolicy", () => {
    describe("#show", () => {
      test("when user is the creator, returns true", async () => {
        // Arrange
        const user1 = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user1.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(true)
      })

      test("when user is system admin, returns true", async () => {
        // Arrange
        const user1 = await userFactory.create({
          roles: [User.Roles.SYSTEM_ADMIN],
        })
        const user2 = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user2.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(true)
      })

      test("when user is member of internal group, returns true", async () => {
        // Arrange
        const user1 = await userFactory.create()
        const user2 = await userFactory.create()
        const internalGroup = await groupFactory.create({ isExternal: false })
        await userGroupFactory.create({
          userId: user1.id,
          groupId: internalGroup.id,
        })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user2.id,
          internalGroupId: internalGroup.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(true)
      })

      // External users see their own First Nation's agreements even outside the ISA Group.
      test("when user is external and the external contact is from their First Nation, returns true", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const firstNationContact = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          externalGroupContactId: firstNationContact.id,
        })

        const currentUser = await User.withScope(["asCurrentUser"]).findByPk(externalUser.id, {
          rejectOnEmpty: true,
        })

        // Act
        const policy = new SignedStatePolicy(currentUser, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(true)
      })

      // Agreement metadata is readable by every internal employee; the Traditional
      // Knowledge shared under it stays restricted. See TK-24.
      test("when user is internal but not a member of any group, returns true", async () => {
        // Arrange
        const user1 = await userFactory.create({ isExternal: false })
        const user2 = await userFactory.create()
        const internalGroup = await groupFactory.create({ isExternal: false })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user2.id,
          internalGroupId: internalGroup.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(true)
      })

      test("when user is external and the external contact is from another First Nation, returns false", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const otherFirstNationContact = await userFactory.create({
          isExternal: true,
          externalOrganizationId: (await externalOrganizationFactory.create()).id,
        })
        const externalGroup = await groupFactory.create({ isExternal: true })
        await userGroupFactory.create({
          userId: otherFirstNationContact.id,
          groupId: externalGroup.id,
        })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          externalGroupId: externalGroup.id,
          externalGroupContactId: otherFirstNationContact.id,
        })

        const currentUser = await User.withScope(["asCurrentUser"]).findByPk(externalUser.id, {
          rejectOnEmpty: true,
        })

        // Act
        const policy = new SignedStatePolicy(currentUser, informationSharingAgreement)

        // Assert
        expect(policy.show()).toBe(false)
      })
    })

    describe("#update", () => {
      test("returns false for all users", async () => {
        // Arrange
        const user1 = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user1.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.update()).toBe(false)
      })
    })

    describe("#destroy", () => {
      test("returns false for all users", async () => {
        // Arrange
        const user1 = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: user1.id,
        })

        await user1.reload({ include: ["groups", "adminGroups"] })

        // Act
        const policy = new SignedStatePolicy(user1, informationSharingAgreement)

        // Assert
        expect(policy.destroy()).toBe(false)
      })
    })
  })
})
