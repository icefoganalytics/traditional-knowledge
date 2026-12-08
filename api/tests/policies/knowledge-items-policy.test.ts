import { describe, test, expect } from "vitest"

import {
  KnowledgeItem,
  InformationSharingAgreement,
  InformationSharingAgreementAccessGrant,
  User,
} from "@/models"
import {
  knowledgeItemFactory,
  externalOrganizationFactory,
  groupFactory,
  informationSharingAgreementAccessGrantFactory,
  informationSharingAgreementKnowledgeItemFactory,
  informationSharingAgreementFactory,
  userFactory,
} from "@/tests/factories"

import KnowledgeItemsPolicy from "@/policies/knowledge-items-policy"

describe("api/src/policies/knowledge-items-policy.ts", () => {
  describe("KnowledgeItemsPolicy", () => {
    async function grantAccess(
      knowledgeItem: KnowledgeItem,
      userId: number,
      accessLevel: (typeof InformationSharingAgreementAccessGrant.AccessLevels)[keyof typeof InformationSharingAgreementAccessGrant.AccessLevels]
    ) {
      const group = await groupFactory.create({ isExternal: false })
      const informationSharingAgreement = await informationSharingAgreementFactory.create({
        status: InformationSharingAgreement.Status.SIGNED,
        internalGroupId: group.id,
      })
      await informationSharingAgreementKnowledgeItemFactory.create({
        informationSharingAgreementId: informationSharingAgreement.id,
        knowledgeItemId: knowledgeItem.id,
      })
      await informationSharingAgreementAccessGrantFactory.create({
        informationSharingAgreementId: informationSharingAgreement.id,
        groupId: group.id,
        userId,
        accessLevel,
      })
      await knowledgeItem.reload({ include: ["accessGrants"] })
    }

    describe("#show", () => {
      // Not even the creator may view it outside the ISA Group. See TK-24.
      test("when actor is the owner without an access grant, returns false", async () => {
        // Arrange
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(owner, knowledgeItem).show()).toBe(false)
      })

      // The Knowledge Item itself is for the ISA Group Admins; regular members see only
      // its attachments. See TK-24.
      test("when actor has an admin-level access grant on the item's agreement, returns true", async () => {
        // Arrange
        const groupAdmin = await userFactory.create()
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await grantAccess(
          knowledgeItem,
          groupAdmin.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )

        // Act, Assert
        expect(new KnowledgeItemsPolicy(groupAdmin, knowledgeItem).show()).toBe(true)
      })

      test("when actor has only a read-level access grant, returns false", async () => {
        // Arrange
        const member = await userFactory.create()
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await grantAccess(
          knowledgeItem,
          member.id,
          InformationSharingAgreementAccessGrant.AccessLevels.READ
        )

        // Act, Assert
        expect(new KnowledgeItemsPolicy(member, knowledgeItem).show()).toBe(false)
      })

      // If a user is not part of the ISA Group, they should not be able to open any
      // Knowledge Item from the ISA.
      test("when actor is not the owner and has no access grant, returns false", async () => {
        // Arrange
        const stranger = await userFactory.create()
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(stranger, knowledgeItem).show()).toBe(false)
      })

      // Not even Sys Admins should be allowed to view the knowledge if they are not part
      // of the ISA Group -- and the internal/external admin roles govern user
      // administration, not ISA Group membership, so they must not act as a bypass either.
      test("when actor holds the internal admin role but has no access grant, returns false", async () => {
        // Arrange
        const admin = await userFactory.create({ roles: [User.Roles.ADMIN] })
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(admin, knowledgeItem).show()).toBe(false)
      })

      test("when actor holds the external admin role but has no access grant, returns false", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const admin = await userFactory.create({
          roles: [User.Roles.EXTERNAL_ADMIN],
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(admin, knowledgeItem).show()).toBe(false)
      })

      // Not even Sys Admins should be allowed to view the knowledge if they are not part
      // of the ISA Group.
      test("when actor is a system admin with no access grant, returns false", async () => {
        // Arrange
        const systemAdmin = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(systemAdmin, knowledgeItem).show()).toBe(false)
      })
    })

    describe("#update", () => {
      test("when actor is the owner without an access grant, returns false", async () => {
        // Arrange
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await knowledgeItem.reload({ include: ["accessGrants"] })

        // Act, Assert
        expect(new KnowledgeItemsPolicy(owner, knowledgeItem).update()).toBe(false)
      })

      // Only Group Admins can add attachments to Knowledge Items. Admin-level ISA access
      // is what makes someone a Group Admin for this agreement's Knowledge Items.
      test("when actor has an admin-level access grant, returns true", async () => {
        // Arrange
        const admin = await userFactory.create({ isExternal: false })
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await grantAccess(
          knowledgeItem,
          admin.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )

        // Act, Assert
        expect(new KnowledgeItemsPolicy(admin, knowledgeItem).update()).toBe(true)
      })

      // External Group Admins can attach files: access level, not internal/external
      // status, is what grants the ability.
      test("when actor is external with an admin-level access grant, returns true", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const admin = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await grantAccess(
          knowledgeItem,
          admin.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )

        // Act, Assert
        expect(new KnowledgeItemsPolicy(admin, knowledgeItem).update()).toBe(true)
      })

      test("when actor has only a read-level access grant, returns false", async () => {
        // Arrange
        const reader = await userFactory.create()
        const owner = await userFactory.create()
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await grantAccess(
          knowledgeItem,
          reader.id,
          InformationSharingAgreementAccessGrant.AccessLevels.READ
        )

        // Act, Assert
        expect(new KnowledgeItemsPolicy(reader, knowledgeItem).update()).toBe(false)
      })
    })

    describe(".policyScope", () => {
      test("returns items the actor administers, not those they are only a member of", async () => {
        // Arrange
        const actor = await userFactory.create()
        const administeredKnowledgeItem = await knowledgeItemFactory.create()
        await grantAccess(
          administeredKnowledgeItem,
          actor.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )
        const memberKnowledgeItem = await knowledgeItemFactory.create()
        await grantAccess(
          memberKnowledgeItem,
          actor.id,
          InformationSharingAgreementAccessGrant.AccessLevels.READ
        )

        // Act
        const scoped = KnowledgeItemsPolicy.applyScope([], actor)

        // Assert
        const ids = (await scoped.findAll()).map((knowledgeItem) => knowledgeItem.id)
        expect(ids).toEqual([administeredKnowledgeItem.id])
      })
    })
  })
})
