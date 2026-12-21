import { type MockInstance } from "vitest"

import {
  InformationSharingAgreementAccessGrant,
  KnowledgeItem,
  KnowledgeItemAudit,
  Notification,
} from "@/models"
import BaseMailer from "@/mailers/base-mailer"
import {
  externalOrganizationFactory,
  groupFactory,
  informationSharingAgreementAccessGrantFactory,
  informationSharingAgreementFactory,
  informationSharingAgreementKnowledgeItemFactory,
  knowledgeItemFactory,
  userFactory,
} from "@/tests/factories"

import DestroyService from "@/services/knowledge-items/destroy-service"

describe("api/src/services/knowledge-items/destroy-service.ts", () => {
  describe("DestroyService", () => {
    describe("#perform", () => {
      let sendMailSpy: MockInstance<BaseMailer["sendMail"]>

      beforeEach(() => {
        sendMailSpy = vi.spyOn(BaseMailer.prototype, "sendMail").mockResolvedValue(undefined)
      })

      async function buildSharedKnowledgeItem() {
        const externalOrganization = await externalOrganizationFactory.create()
        const firstNationAdmin = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const firstNationMember = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const yukonGovernmentAdmin = await userFactory.create({ isExternal: false })
        const yukonGovernmentMember = await userFactory.create({ isExternal: false })
        const externalGroup = await groupFactory.create({ isExternal: true })
        const internalGroup = await groupFactory.create({ isExternal: false })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: yukonGovernmentAdmin.id,
          externalGroupId: externalGroup.id,
          internalGroupId: internalGroup.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: firstNationAdmin.id })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: firstNationAdmin.id,
        })

        const accessGrants = [
          { user: firstNationAdmin, group: externalGroup, accessLevel: "ADMIN" },
          { user: firstNationMember, group: externalGroup, accessLevel: "EDIT" },
          { user: yukonGovernmentAdmin, group: internalGroup, accessLevel: "ADMIN" },
          { user: yukonGovernmentMember, group: internalGroup, accessLevel: "READ" },
        ] as const
        for (const { user, group, accessLevel } of accessGrants) {
          await informationSharingAgreementAccessGrantFactory.create({
            informationSharingAgreementId: informationSharingAgreement.id,
            groupId: group.id,
            userId: user.id,
            creatorId: firstNationAdmin.id,
            accessLevel: InformationSharingAgreementAccessGrant.AccessLevels[accessLevel],
          })
        }

        const knowledgeItemWithAccessGrants = await KnowledgeItem.findByPk(knowledgeItem.id, {
          include: ["accessGrants"],
          rejectOnEmpty: true,
        })

        return {
          knowledgeItem: knowledgeItemWithAccessGrants,
          informationSharingAgreement,
          firstNationAdmin,
          yukonGovernmentAdmin,
          yukonGovernmentMember,
        }
      }

      test("when a First Nation admin deletes it, warns only the Yukon Government side of the agreement", async () => {
        // Arrange
        const {
          knowledgeItem,
          informationSharingAgreement,
          firstNationAdmin,
          yukonGovernmentAdmin,
          yukonGovernmentMember,
        } = await buildSharedKnowledgeItem()
        const { id, title } = informationSharingAgreement

        // Act
        await DestroyService.perform(knowledgeItem, firstNationAdmin)

        // Assert
        const notifications = await Notification.findAll({
          where: { sourceType: Notification.SourceTypes.KNOWLEDGE_ITEM },
          order: [["userId", "ASC"]],
        })
        expect(notifications).toEqual([
          expect.objectContaining({
            userId: yukonGovernmentAdmin.id,
            title: `ACTION NEEDED: TK Deleted from #ISA-${id} - ${title}`,
          }),
          expect.objectContaining({
            userId: yukonGovernmentMember.id,
            title: `TK Deleted: #ISA-${id} - ${title}`,
          }),
        ])
        expect(sendMailSpy.mock.calls.map(([{ to, subject }]) => ({ to, subject }))).toEqual([
          {
            to: yukonGovernmentAdmin.email,
            subject: "ACTION NEEDED: Unexpected Deletion of TK from the Vault",
          },
          {
            to: yukonGovernmentMember.email,
            subject: "NOTICE: Deletion of TK from the Vault",
          },
        ])
        expect(sendMailSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            text: expect.stringContaining(
              `The protected content corresponding to ISA ${title} has been deleted before the specified expiration date.`
            ),
          })
        )
      })

      test("when the Yukon Government admin deletes it, does not notify them", async () => {
        // Arrange
        const { knowledgeItem, yukonGovernmentAdmin, yukonGovernmentMember } =
          await buildSharedKnowledgeItem()

        // Act
        await DestroyService.perform(knowledgeItem, yukonGovernmentAdmin)

        // Assert
        const notifications = await Notification.findAll({
          where: { sourceType: Notification.SourceTypes.KNOWLEDGE_ITEM },
        })
        expect(notifications).toEqual([
          expect.objectContaining({ userId: yukonGovernmentMember.id }),
        ])
      })

      // Deletion removes the Traditional Knowledge, not the record of who accessed it. See TK-5.
      test("keeps the Knowledge Item's audit history and records the deletion", async () => {
        // Arrange
        const { knowledgeItem, firstNationAdmin } = await buildSharedKnowledgeItem()
        await KnowledgeItemAudit.create({
          knowledgeItemId: knowledgeItem.id,
          userId: firstNationAdmin.id,
          action: "Viewed",
          description: "Viewed the knowledge item",
        })

        // Act
        await DestroyService.perform(knowledgeItem, firstNationAdmin)

        // Assert
        const audits = await KnowledgeItemAudit.findAll({
          where: { knowledgeItemId: knowledgeItem.id },
          order: [["id", "ASC"]],
        })
        expect(audits).toEqual([
          expect.objectContaining({ action: "Viewed" }),
          expect.objectContaining({ action: "Deleted" }),
        ])
      })
    })
  })
})
