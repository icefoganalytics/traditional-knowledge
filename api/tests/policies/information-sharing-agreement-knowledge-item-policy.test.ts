import { describe, test, expect } from "vitest"

import { InformationSharingAgreement } from "@/models"
import {
  externalOrganizationFactory,
  knowledgeItemFactory,
  groupFactory,
  informationSharingAgreementKnowledgeItemFactory,
  informationSharingAgreementFactory,
  informationSharingAgreementAccessGrantFactory,
  userFactory,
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

      test("given the owner of the knowledge item, returns the link", async () => {
        // Arrange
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

        // Act
        const scoped = InformationSharingAgreementKnowledgeItemPolicy.applyScope([], owner)

        // Assert
        const results = await scoped.findAll()
        expect(results).toEqual([expect.objectContaining({ id: link.id })])
      })
    })
  })
})
