import { describe, test, expect } from "vitest"

import { InformationSharingAgreement, User } from "@/models"
import { informationSharingAgreementFactory, userFactory } from "@/tests/factories"

import DraftStatePolicy from "@/policies/information-sharing-agreements/draft-state-policy"

describe("api/src/policies/information-sharing-agreements/draft-state-policy.ts", () => {
  describe("DraftStatePolicy", () => {
    async function createDraft(creator: User) {
      return informationSharingAgreementFactory.create({
        creatorId: creator.id,
        status: InformationSharingAgreement.Status.DRAFT,
      })
    }

    describe("#update", () => {
      test("when user is the creator, returns true", async () => {
        // Arrange
        const creator = await userFactory.create()
        const draft = await createDraft(creator)

        // Act, Assert
        expect(new DraftStatePolicy(creator, draft).update()).toBe(true)
      })

      test("when user is a system admin, returns true", async () => {
        // Arrange
        const systemAdmin = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const draft = await createDraft(await userFactory.create())

        // Act, Assert
        expect(new DraftStatePolicy(systemAdmin, draft).update()).toBe(true)
      })

      test("when user is another internal user, returns false", async () => {
        // Arrange
        const otherUser = await userFactory.create({ isExternal: false })
        const draft = await createDraft(await userFactory.create())

        // Act, Assert
        expect(new DraftStatePolicy(otherUser, draft).update()).toBe(false)
      })
    })

    // Delete/Inactivate ISA: System Admins only. See TK-24.
    describe("#destroy", () => {
      test("when user is the creator but not a system admin, returns false", async () => {
        // Arrange
        const creator = await userFactory.create()
        const draft = await createDraft(creator)

        // Act, Assert
        expect(new DraftStatePolicy(creator, draft).destroy()).toBe(false)
      })

      test("when user is a system admin, returns true", async () => {
        // Arrange
        const systemAdmin = await userFactory.create({ roles: [User.Roles.SYSTEM_ADMIN] })
        const draft = await createDraft(await userFactory.create())

        // Act, Assert
        expect(new DraftStatePolicy(systemAdmin, draft).destroy()).toBe(true)
      })
    })
  })
})
