import { type MockInstance } from "vitest"

import BaseMailer from "@/mailers/base-mailer"
import { userFactory } from "@/tests/factories"

import CreatedService from "@/services/notifications/users/created-service"

describe("api/src/services/notifications/users/created-service.ts", () => {
  describe("CreatedService", () => {
    describe("#perform", () => {
      let sendMailSpy: MockInstance<BaseMailer["sendMail"]>

      beforeEach(() => {
        sendMailSpy = vi.spyOn(BaseMailer.prototype, "sendMail").mockResolvedValue(undefined)
      })

      test("emails the new user the approved welcome", async () => {
        // Arrange
        const currentUser = await userFactory.create()
        const user = await userFactory.create()

        // Act
        await CreatedService.perform(user, currentUser)

        // Assert
        expect(sendMailSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            to: user.email,
            subject: "Welcome to the Traditional Knowledge Vault",
            text: expect.stringContaining(
              `Hello ${user.firstName},\n\nYour user account has been successfully added and you can now access the Traditional Knowledge (TK) Vault.`
            ),
          })
        )
      })

      test("when the new user has email notifications turned off, does not email them", async () => {
        // Arrange
        const currentUser = await userFactory.create()
        const user = await userFactory.create({ emailNotificationsEnabled: false })

        // Act
        await CreatedService.perform(user, currentUser)

        // Assert
        expect(sendMailSpy).not.toHaveBeenCalledWith(expect.objectContaining({ to: user.email }))
      })
    })
  })
})
