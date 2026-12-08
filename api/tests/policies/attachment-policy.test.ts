import { describe, test, expect } from "vitest"

import { InformationSharingAgreement } from "@/models"
import {
  attachmentFactory,
  externalOrganizationFactory,
  informationSharingAgreementFactory,
  userFactory,
} from "@/tests/factories"

import AttachmentPolicy from "@/policies/attachment-policy"

describe("api/src/policies/attachment-policy.ts", () => {
  describe("AttachmentPolicy", () => {
    describe(".policyScope", () => {
      // The external agreement scope is spread into this include, which used to drop its
      // query replacements. See TK-24.
      test("when actor is external, returns attachments of their First Nation's agreements only", async () => {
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
        const ownAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupContactId: externalUser.id,
        })
        const otherAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupContactId: otherFirstNationContact.id,
        })
        const ownAttachment = await attachmentFactory.create({ targetId: ownAgreement.id })
        await attachmentFactory.create({ targetId: otherAgreement.id })

        // Act
        const scoped = AttachmentPolicy.applyScope([], externalUser)

        // Assert
        const ids = (await scoped.findAll()).map((attachment) => attachment.id)
        expect(ids).toEqual([ownAttachment.id])
      })
    })
  })
})
