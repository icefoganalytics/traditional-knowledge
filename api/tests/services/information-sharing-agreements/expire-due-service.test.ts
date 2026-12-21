import { DateTime } from "luxon"

import {
  InformationSharingAgreement,
  InformationSharingAgreementKnowledgeItem,
  KnowledgeItem,
  Notification,
  User,
} from "@/models"
import {
  informationSharingAgreementFactory,
  informationSharingAgreementKnowledgeItemFactory,
  knowledgeItemFactory,
  userFactory,
} from "@/tests/factories"

import ExpireDueService from "@/services/information-sharing-agreements/expire-due-service"

describe("api/src/services/information-sharing-agreements/expire-due-service.ts", () => {
  describe("ExpireDueService", () => {
    describe("#perform", () => {
      async function buildSignedAgreementWithKnowledgeItem(
        daysFromNow: number,
        attributes: Partial<Pick<InformationSharingAgreement, "expirationCondition">> = {}
      ) {
        await userFactory.create({
          email: "system.user@yukon.ca",
          roles: [User.Roles.SYSTEM_ADMIN],
        })
        const creator = await userFactory.create({ isExternal: false })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: creator.id,
          status: InformationSharingAgreement.Status.SIGNED,
          expirationCondition: InformationSharingAgreement.ExpirationConditions.EXPIRATION_DATE,
          endDate: DateTime.utc().startOf("day").plus({ days: daysFromNow }).toJSDate(),
          ...attributes,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: creator.id })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: creator.id,
        })

        return { informationSharingAgreement, knowledgeItem, creator }
      }

      test("when an agreement's end date is today, expires it and removes its Knowledge Item without warning of early deletion", async () => {
        // Arrange
        const { informationSharingAgreement, knowledgeItem } =
          await buildSignedAgreementWithKnowledgeItem(0)

        // Act
        await ExpireDueService.perform()

        // Assert
        await informationSharingAgreement.reload()
        expect(informationSharingAgreement.status).toEqual(
          InformationSharingAgreement.Status.EXPIRED
        )
        expect(await KnowledgeItem.findByPk(knowledgeItem.id)).toBe(null)
        expect(
          await Notification.count({
            where: { sourceType: Notification.SourceTypes.KNOWLEDGE_ITEM },
          })
        ).toEqual(0)
      })

      // Another agreement still authorizes this Traditional Knowledge.
      test("when the Knowledge Item is also shared under another agreement, only unlinks it", async () => {
        // Arrange
        const { informationSharingAgreement, knowledgeItem, creator } =
          await buildSignedAgreementWithKnowledgeItem(-1)
        const otherInformationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: creator.id,
          status: InformationSharingAgreement.Status.SIGNED,
        })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: otherInformationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: creator.id,
        })

        // Act
        await ExpireDueService.perform()

        // Assert
        expect(await KnowledgeItem.findByPk(knowledgeItem.id)).not.toBe(null)
        const links = await InformationSharingAgreementKnowledgeItem.findAll({
          where: { knowledgeItemId: knowledgeItem.id },
        })
        expect(links).toEqual([
          expect.objectContaining({
            informationSharingAgreementId: otherInformationSharingAgreement.id,
          }),
        ])
        await informationSharingAgreement.reload()
        expect(informationSharingAgreement.status).toEqual(
          InformationSharingAgreement.Status.EXPIRED
        )
      })

      test("when an agreement ends tomorrow, leaves it signed", async () => {
        // Arrange
        const { informationSharingAgreement, knowledgeItem } =
          await buildSignedAgreementWithKnowledgeItem(1)

        // Act
        await ExpireDueService.perform()

        // Assert
        await informationSharingAgreement.reload()
        expect(informationSharingAgreement.status).toEqual(
          InformationSharingAgreement.Status.SIGNED
        )
        expect(await KnowledgeItem.findByPk(knowledgeItem.id)).not.toBe(null)
      })

      // These agreements end on an event, not a date.
      test("when the agreement ends on completion of purpose, leaves it signed", async () => {
        // Arrange
        const { informationSharingAgreement } = await buildSignedAgreementWithKnowledgeItem(-1, {
          expirationCondition:
            InformationSharingAgreement.ExpirationConditions.COMPLETION_OF_PURPOSE,
        })

        // Act
        await ExpireDueService.perform()

        // Assert
        await informationSharingAgreement.reload()
        expect(informationSharingAgreement.status).toEqual(
          InformationSharingAgreement.Status.SIGNED
        )
      })
    })
  })
})
