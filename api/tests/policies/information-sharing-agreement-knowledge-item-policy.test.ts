import { describe, test, expect } from "vitest"

import {
  InformationSharingAgreement,
  InformationSharingAgreementKnowledgeItem,
  User,
} from "@/models"
import {
  externalOrganizationFactory,
  knowledgeItemFactory,
  groupFactory,
  informationSharingAgreementKnowledgeItemFactory,
  informationSharingAgreementFactory,
  informationSharingAgreementAccessGrantFactory,
  userFactory,
  userGroupFactory,
} from "@/tests/factories"

import InformationSharingAgreementKnowledgeItemPolicy from "@/policies/information-sharing-agreement-knowledge-item-policy"

describe("api/src/policies/information-sharing-agreement-knowledge-item-policy.ts", () => {
  describe("InformationSharingAgreementKnowledgeItemPolicy", () => {
    describe(".applyScope", () => {
      /**
       * TK-24 widened agreement visibility to every internal Yukon Government employee.
       * This asserts the Traditional Knowledge shared under those agreements did NOT
       * widen with it: without an access grant, the link rows must stay invisible.
       */
      test("given an internal user who can see the agreement but has no access grant, returns nothing", async () => {
        // Arrange
        const internalUser = await userFactory.create({ isExternal: false })
        const owner = await userFactory.create({ isExternal: false })
        const internalGroup = await groupFactory.create({ isExternal: false })

        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: owner.id,
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: internalGroup.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: owner.id,
        })

        // Act
        const scoped = InformationSharingAgreementKnowledgeItemPolicy.applyScope([], internalUser)

        // Assert
        const results = await scoped.findAll()
        expect(results).toEqual([])
      })

      test("given a user with an access grant for the knowledge item, returns the link", async () => {
        // Arrange
        const grantee = await userFactory.create({ isExternal: false })
        const owner = await userFactory.create({ isExternal: false })
        const internalGroup = await groupFactory.create({ isExternal: false })

        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: owner.id,
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: internalGroup.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        const link = await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: owner.id,
        })
        await informationSharingAgreementAccessGrantFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          groupId: internalGroup.id,
          userId: grantee.id,
          creatorId: owner.id,
        })

        // Act
        const scoped = InformationSharingAgreementKnowledgeItemPolicy.applyScope([], grantee)

        // Assert
        const results = await scoped.findAll()
        expect(results).toEqual([expect.objectContaining({ id: link.id })])
      })

      // The external agreement scope is spread into this include, which used to drop its
      // query replacements. See TK-24.
      test("given an external user with an access grant on their First Nation's agreement, returns the link", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const grantee = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const owner = await userFactory.create({ isExternal: false })
        const externalGroup = await groupFactory.create({ isExternal: true })

        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: owner.id,
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupId: externalGroup.id,
          externalGroupContactId: grantee.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        const link = await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: owner.id,
        })
        await informationSharingAgreementAccessGrantFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          groupId: externalGroup.id,
          userId: grantee.id,
          creatorId: owner.id,
        })

        // Act
        const scoped = InformationSharingAgreementKnowledgeItemPolicy.applyScope([], grantee)

        // Assert
        const results = await scoped.findAll()
        expect(results).toEqual([expect.objectContaining({ id: link.id })])
      })

      // Not even the creator may see the knowledge outside the ISA Group. See TK-24.
      test("given the owner of the knowledge item without an access grant, returns nothing", async () => {
        // Arrange
        const owner = await userFactory.create({ isExternal: false })
        const internalGroup = await groupFactory.create({ isExternal: false })

        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: owner.id,
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: internalGroup.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: owner.id })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: owner.id,
        })

        // Act
        const scoped = InformationSharingAgreementKnowledgeItemPolicy.applyScope([], owner)

        // Assert
        const results = await scoped.findAll()
        expect(results).toEqual([])
      })
    })

    // Only the group admin of the associated ISA creates its Knowledge Items. See TK-24.
    describe("#create", () => {
      function buildLinkFor(informationSharingAgreement: InformationSharingAgreement) {
        const link = InformationSharingAgreementKnowledgeItem.build()
        link.informationSharingAgreement = informationSharingAgreement
        return link
      }

      async function asCurrentUser(user: User) {
        return User.withScope(["asCurrentUser"]).findByPk(user.id, { rejectOnEmpty: true })
      }

      test("when actor is the admin of the agreement's internal group, returns true", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const internalGroup = await groupFactory.create({ isExternal: false })
        await userGroupFactory.create({ userId: user.id, groupId: internalGroup.id, isAdmin: true })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: internalGroup.id,
        })
        const actor = await asCurrentUser(user)

        // Act, Assert
        const link = buildLinkFor(informationSharingAgreement)
        expect(new InformationSharingAgreementKnowledgeItemPolicy(actor, link).create()).toBe(true)
      })

      test("when actor is an internal group admin of a different group, returns false", async () => {
        // Arrange
        const user = await userFactory.create({ isExternal: false })
        const otherGroup = await groupFactory.create({ isExternal: false })
        await userGroupFactory.create({ userId: user.id, groupId: otherGroup.id, isAdmin: true })
        const internalGroup = await groupFactory.create({ isExternal: false })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: internalGroup.id,
        })
        const actor = await asCurrentUser(user)

        // Act, Assert
        const link = buildLinkFor(informationSharingAgreement)
        expect(new InformationSharingAgreementKnowledgeItemPolicy(actor, link).create()).toBe(false)
      })

      test("when actor is the admin of the agreement's external group, returns false", async () => {
        // Arrange
        const externalOrganization = await externalOrganizationFactory.create()
        const user = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const externalGroup = await groupFactory.create({ isExternal: true })
        await userGroupFactory.create({ userId: user.id, groupId: externalGroup.id, isAdmin: true })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: (await groupFactory.create({ isExternal: false })).id,
          externalGroupId: externalGroup.id,
        })
        const actor = await asCurrentUser(user)

        // Act, Assert
        const link = buildLinkFor(informationSharingAgreement)
        expect(new InformationSharingAgreementKnowledgeItemPolicy(actor, link).create()).toBe(false)
      })

      test("when actor is the agreement's creator or a system admin outside the group, returns false", async () => {
        // Arrange
        const creator = await userFactory.create({ isExternal: false })
        const systemAdmin = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: creator.id,
          status: InformationSharingAgreement.Status.SIGNED,
          internalGroupId: (await groupFactory.create({ isExternal: false })).id,
        })
        const link = buildLinkFor(informationSharingAgreement)

        // Act, Assert
        expect(
          new InformationSharingAgreementKnowledgeItemPolicy(
            await asCurrentUser(creator),
            link
          ).create()
        ).toBe(false)
        expect(
          new InformationSharingAgreementKnowledgeItemPolicy(
            await asCurrentUser(systemAdmin),
            link
          ).create()
        ).toBe(false)
      })
    })
  })
})
