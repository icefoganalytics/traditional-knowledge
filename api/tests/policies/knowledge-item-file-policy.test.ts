import { describe, test, expect } from "vitest"

import {
  InformationSharingAgreement,
  InformationSharingAgreementAccessGrant,
  KnowledgeItem,
  KnowledgeItemFile,
} from "@/models"
import {
  groupFactory,
  informationSharingAgreementAccessGrantFactory,
  informationSharingAgreementFactory,
  informationSharingAgreementKnowledgeItemFactory,
  knowledgeItemFactory,
  userFactory,
} from "@/tests/factories"

import KnowledgeItemFilePolicy from "@/policies/knowledge-item-file-policy"

describe("api/src/policies/knowledge-item-file-policy.ts", () => {
  describe("KnowledgeItemFilePolicy", () => {
    async function createKnowledgeItemWithGrant(
      userId: number,
      accessLevel: InformationSharingAgreementAccessGrant["accessLevel"]
    ): Promise<KnowledgeItem> {
      const group = await groupFactory.create({ isExternal: false })
      const informationSharingAgreement = await informationSharingAgreementFactory.create({
        status: InformationSharingAgreement.Status.SIGNED,
        internalGroupId: group.id,
      })
      const knowledgeItem = await knowledgeItemFactory.create()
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
      return knowledgeItem.reload({ include: ["accessGrants"] })
    }

    function buildFileOf(knowledgeItem: KnowledgeItem): KnowledgeItemFile {
      const knowledgeItemFile = KnowledgeItemFile.build()
      knowledgeItemFile.knowledgeItem = knowledgeItem
      return knowledgeItemFile
    }

    // Any ISA Group member can view attachments; only Group Admins add them. See TK-24.
    describe("when actor is a regular ISA Group member", () => {
      test("#show returns true and #create returns false", async () => {
        // Arrange
        const member = await userFactory.create()
        const knowledgeItem = await createKnowledgeItemWithGrant(
          member.id,
          InformationSharingAgreementAccessGrant.AccessLevels.READ
        )

        // Act
        const policy = new KnowledgeItemFilePolicy(member, buildFileOf(knowledgeItem))

        // Assert
        expect(policy.show()).toBe(true)
        expect(policy.create()).toBe(false)
      })
    })

    describe("when actor is an ISA Group Admin", () => {
      test("#create returns true", async () => {
        // Arrange
        const groupAdmin = await userFactory.create()
        const knowledgeItem = await createKnowledgeItemWithGrant(
          groupAdmin.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )

        // Act
        const policy = new KnowledgeItemFilePolicy(groupAdmin, buildFileOf(knowledgeItem))

        // Assert
        expect(policy.create()).toBe(true)
      })
    })

    describe("when actor is outside the ISA Group", () => {
      test("#show returns false", async () => {
        // Arrange
        const groupAdmin = await userFactory.create()
        const outsider = await userFactory.create()
        const knowledgeItem = await createKnowledgeItemWithGrant(
          groupAdmin.id,
          InformationSharingAgreementAccessGrant.AccessLevels.ADMIN
        )

        // Act
        const policy = new KnowledgeItemFilePolicy(outsider, buildFileOf(knowledgeItem))

        // Assert
        expect(policy.show()).toBe(false)
      })
    })
  })
})
