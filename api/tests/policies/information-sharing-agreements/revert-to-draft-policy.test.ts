import { InformationSharingAgreement, InformationSharingAgreementAccessGrant, User } from "@/models"

import {
  externalOrganizationFactory,
  groupFactory,
  informationSharingAgreementAccessGrantFactory,
  knowledgeItemFactory,
  informationSharingAgreementKnowledgeItemFactory,
  informationSharingAgreementFactory,
  userFactory,
} from "@/tests/factories"

import { RevertToDraftPolicy } from "@/policies/information-sharing-agreements"

describe("api/src/policies/information-sharing-agreements/revert-to-draft-policy.ts", () => {
  describe("RevertToDraftPolicy", () => {
    describe("#create", () => {
      test("allows the creator to revert a signed agreement even when knowledge items are linked", async () => {
        const creator = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          creatorId: creator.id,
        })
        const knowledgeItem = await knowledgeItemFactory.create({ userId: creator.id })
        await informationSharingAgreementKnowledgeItemFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          knowledgeItemId: knowledgeItem.id,
          creatorId: creator.id,
        })

        const policy = new RevertToDraftPolicy(creator, informationSharingAgreement)

        expect(policy.create()).toBe(true)
      })

      test("does not allow reverting an agreement that is not signed", async () => {
        const creator = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.DRAFT,
          creatorId: creator.id,
        })

        const policy = new RevertToDraftPolicy(creator, informationSharingAgreement)

        expect(policy.create()).toBe(false)
      })

      test("does not allow an unrelated user to revert", async () => {
        const creator = await userFactory.create()
        const unrelatedUser = await userFactory.create()
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          creatorId: creator.id,
        })
        await informationSharingAgreement.reload({ include: ["accessGrants"] })

        const policy = new RevertToDraftPolicy(unrelatedUser, informationSharingAgreement)

        expect(policy.create()).toBe(false)
      })

      test("allows a system admin to revert", async () => {
        const systemAdmin = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
        })

        const policy = new RevertToDraftPolicy(systemAdmin, informationSharingAgreement)

        expect(policy.create()).toBe(true)
      })

      // External users may not edit agreements, and reverting is how a signed one is
      // edited, so an edit-level access grant is not enough. See TK-24.
      test("does not allow an external user with an access grant to revert", async () => {
        const externalOrganization = await externalOrganizationFactory.create()
        const externalUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        const externalGroup = await groupFactory.create({ isExternal: true })
        const informationSharingAgreement = await informationSharingAgreementFactory.create({
          status: InformationSharingAgreement.Status.SIGNED,
          externalGroupId: externalGroup.id,
        })
        await informationSharingAgreementAccessGrantFactory.create({
          informationSharingAgreementId: informationSharingAgreement.id,
          groupId: externalGroup.id,
          userId: externalUser.id,
          accessLevel: InformationSharingAgreementAccessGrant.AccessLevels.EDIT,
        })
        await informationSharingAgreement.reload({ include: ["accessGrants"] })

        const policy = new RevertToDraftPolicy(externalUser, informationSharingAgreement)

        expect(policy.create()).toBe(false)
      })
    })
  })
})
