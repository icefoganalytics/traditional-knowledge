import { describe, test, expect, type MockInstance } from "vitest"
import { DateTime } from "luxon"

import { InformationSharingAgreement, Notification } from "@/models"
import BaseMailer, { MailPriority } from "@/mailers/base-mailer"
import {
  externalOrganizationFactory,
  informationSharingAgreementFactory,
  userFactory,
} from "@/tests/factories"

import NotifyOfUpcomingExpiryService from "@/services/information-sharing-agreements/notify-of-upcoming-expiry-service"

describe("api/src/services/information-sharing-agreements/notify-of-upcoming-expiry-service.ts", () => {
  describe("NotifyOfUpcomingExpiryService", () => {
    describe("#perform", () => {
      let sendMailSpy: MockInstance<BaseMailer["sendMail"]>

      beforeEach(() => {
        sendMailSpy = vi.spyOn(BaseMailer.prototype, "sendMail").mockResolvedValue(undefined)
      })

      async function buildExpiringAgreement(
        daysFromNow: number,
        attributes: Partial<
          Pick<InformationSharingAgreement, "status" | "expirationCondition">
        > = {}
      ) {
        const creator = await userFactory.create({ isExternal: false })
        const externalOrganization = await externalOrganizationFactory.create({
          name: "Tr'ondëk Hwëch'in",
        })
        const externalGroupContact = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
          emailNotificationsEnabled: true,
        })
        const internalGroupContact = await userFactory.create({
          isExternal: false,
          department: "Highways and Public Works",
          emailNotificationsEnabled: true,
        })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          creatorId: creator.id,
          externalGroupContactId: externalGroupContact.id,
          internalGroupContactId: internalGroupContact.id,
          title: "Highway Maintenance",
          status: InformationSharingAgreement.Status.SIGNED,
          expirationCondition: InformationSharingAgreement.ExpirationConditions.EXPIRATION_DATE,
          endDate: DateTime.utc().startOf("day").plus({ days: daysFromNow }).toJSDate(),
          ...attributes,
        })

        return { informationSharingAgreement, externalGroupContact, internalGroupContact }
      }

      function findReminders(informationSharingAgreement: InformationSharingAgreement) {
        return Notification.findAll({
          where: {
            sourceType: Notification.SourceTypes.INFORMATION_SHARING_AGREEMENT,
            sourceId: informationSharingAgreement.id,
          },
          order: [["userId", "ASC"]],
        })
      }

      test.each([60, 30, 1])(
        "when an agreement expires in %i days, notifies both designated contacts and not the creator",
        async (daysFromNow) => {
          // Arrange
          const { informationSharingAgreement, externalGroupContact, internalGroupContact } =
            await buildExpiringAgreement(daysFromNow)

          // Act
          await NotifyOfUpcomingExpiryService.perform()

          // Assert
          expect(await findReminders(informationSharingAgreement)).toEqual([
            expect.objectContaining({
              userId: externalGroupContact.id,
              sourceKey: `expiry-${daysFromNow}`,
            }),
            expect.objectContaining({
              userId: internalGroupContact.id,
              sourceKey: `expiry-${daysFromNow}`,
            }),
          ])
        }
      )

      test("when an agreement expires in 60 days, emails both contacts the approved high-importance reminder", async () => {
        // Arrange
        const { informationSharingAgreement, externalGroupContact, internalGroupContact } =
          await buildExpiringAgreement(60)
        const { id } = informationSharingAgreement
        const expiresOn = DateTime.utc().startOf("day").plus({ days: 60 }).toFormat("MMMM d, yyyy")

        // Act
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(sendMailSpy).toHaveBeenCalledTimes(1)
        const [{ to, subject, priority, text }] = sendMailSpy.mock.calls[0]
        expect(to).toEqual(`${externalGroupContact.email}, ${internalGroupContact.email}`)
        expect(subject).toEqual(
          `60-Day Reminder: #ISA-${id}: Highway Maintenance - Upcoming Expiry - Review Required`
        )
        expect(priority).toEqual(MailPriority.High)
        expect(text).toContain(
          `This is a reminder that ISA: #ISA-${id}: Highway Maintenance between Tr'ondëk Hwëch'in and Highways and Public Works will expire in 60 days, on ${expiresOn}.`
        )
        expect(text).toContain(
          "Time sensitive action: If Tr'ondëk Hwëch'in is of the view that this TK should remain in the Vault past the expiry date"
        )
      })

      test("when an agreement expires tomorrow, emails both contacts the approved final reminder", async () => {
        // Arrange
        const { externalGroupContact, internalGroupContact } = await buildExpiringAgreement(1)
        const expiresOn = DateTime.utc().startOf("day").plus({ days: 1 }).toFormat("MMMM d, yyyy")

        // Act
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(sendMailSpy).toHaveBeenCalledTimes(1)
        const [{ to, subject, priority, text }] = sendMailSpy.mock.calls[0]
        expect(to).toEqual(`${externalGroupContact.email}, ${internalGroupContact.email}`)
        expect(subject).toEqual("Reminder: Highway Maintenance Expires Tomorrow")
        expect(priority).toBeUndefined()
        expect(text).toContain(
          `This is a reminder that the ISA: Highway Maintenance between Tr'ondëk Hwëch'in and Highways and Public Works will expire on ${expiresOn}.`
        )
        expect(text).toContain(
          "If you have any questions regarding the expiry or wish to discuss future Information Sharing Agreements"
        )
      })

      // Without this the daily job would re-notify everyone every morning. See TK-6.
      test("when run twice, does not send the same reminder again", async () => {
        // Arrange
        const { informationSharingAgreement } = await buildExpiringAgreement(30)

        // Act
        await NotifyOfUpcomingExpiryService.perform()
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(await findReminders(informationSharingAgreement)).toHaveLength(2)
        expect(sendMailSpy).toHaveBeenCalledTimes(1)
      })

      test("when an agreement is still a draft, does not notify", async () => {
        // Arrange
        const { informationSharingAgreement } = await buildExpiringAgreement(30, {
          status: InformationSharingAgreement.Status.DRAFT,
        })

        // Act
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(await findReminders(informationSharingAgreement)).toEqual([])
      })

      // These agreements end on an event, not a date, so there is nothing to count down to.
      test("when the agreement ends on completion of purpose, does not notify", async () => {
        // Arrange
        const { informationSharingAgreement } = await buildExpiringAgreement(30, {
          expirationCondition:
            InformationSharingAgreement.ExpirationConditions.COMPLETION_OF_PURPOSE,
        })

        // Act
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(await findReminders(informationSharingAgreement)).toEqual([])
      })

      test("when the expiry is not on a reminder day, does not notify", async () => {
        // Arrange
        const { informationSharingAgreement } = await buildExpiringAgreement(7)

        // Act
        await NotifyOfUpcomingExpiryService.perform()

        // Assert
        expect(await findReminders(informationSharingAgreement)).toEqual([])
      })
    })
  })
})
