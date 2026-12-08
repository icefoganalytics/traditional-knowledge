import { InformationSharingAgreement } from "@/models"
import {
  externalOrganizationFactory,
  groupFactory,
  informationSharingAgreementFactory,
  userFactory,
} from "@/tests/factories"

import { mockCurrentUser, request } from "@/tests/support"

describe("api/src/controllers/information-sharing-agreements-controller.ts", () => {
  describe("InformationSharingAgreementsController", () => {
    describe("#index", () => {
      // The list carries its groups' names, so readers who may not open the groups
      // themselves still see who the agreement is with. See TK-24.
      test("when an internal user cannot open the external group, still returns its name", async () => {
        const internalUser = await userFactory.create({ isExternal: false })
        const externalGroup = await groupFactory.create({ isExternal: true })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupId: externalGroup.id,
        })
        mockCurrentUser(internalUser)

        const response = await request().get("/api/information-sharing-agreements")

        expect(response.status).toBe(200)
        expect(response.body.informationSharingAgreements).toEqual([
          expect.objectContaining({
            id: informationSharingAgreement.id,
            externalGroup: expect.objectContaining({ name: externalGroup.name }),
            internalGroup: null,
          }),
        ])
      })
    })

    describe("#show", () => {
      // External users used to get a 400 here: the current user's group memberships were
      // never loaded, so the policy threw. See TK-24.
      test("when an external user opens their First Nation's agreement outside its group, returns the agreement", async () => {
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
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupContactId: firstNationContact.id,
        })
        mockCurrentUser(externalUser)

        const response = await request().get(
          `/api/information-sharing-agreements/${informationSharingAgreement.id}`
        )

        expect(response.status).toBe(200)
        expect(response.body.informationSharingAgreement).toMatchObject({
          id: informationSharingAgreement.id,
        })
      })

      test("when an external user opens another First Nation's agreement, returns 403", async () => {
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const otherFirstNationContact = await userFactory.create({
          isExternal: true,
          externalOrganizationId: (await externalOrganizationFactory.create()).id,
        })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupContactId: otherFirstNationContact.id,
        })
        mockCurrentUser(externalUser)

        const response = await request().get(
          `/api/information-sharing-agreements/${informationSharingAgreement.id}`
        )

        expect(response.status).toBe(403)
      })
    })
  })
})
