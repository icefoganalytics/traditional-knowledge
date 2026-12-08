import { User } from "@/models"

import { externalOrganizationFactory, userFactory } from "@/tests/factories"
import { mockCurrentUser, request } from "@/tests/support"

vi.mock("@/mailers/users/notify-admins-of-created-user-mailer", () => {
  const NotifyAdminsOfCreatedUserMailerMock = { perform: vi.fn() }
  return {
    NotifyAdminsOfCreatedUserMailer: NotifyAdminsOfCreatedUserMailerMock,
    default: NotifyAdminsOfCreatedUserMailerMock,
  }
})

describe("api/src/controllers/users-controller.ts", () => {
  describe("UsersController", () => {
    describe("#create", () => {
      async function buildInternalActor(roles: string[]) {
        const actor = await userFactory.create({ roles, isExternal: false })
        mockCurrentUser(actor)
        return actor
      }

      function buildInternalUserPayload() {
        return {
          isExternal: false,
          email: "new.internal.user@yukon.ca",
          firstName: "New",
          lastName: "Internal",
        }
      }

      async function buildExternalUserPayload() {
        const externalOrganization = await externalOrganizationFactory.create()
        return {
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
          email: "new.external.user@example.com",
          firstName: "New",
          lastName: "External",
        }
      }

      // System Admin creates both; Admin creates internal only; External Admin
      // creates external only; plain User creates neither. See TK-36.
      const MATRIX = [
        { role: User.Roles.SYSTEM_ADMIN, canCreateInternal: true, canCreateExternal: true },
        { role: User.Roles.ADMIN, canCreateInternal: true, canCreateExternal: false },
        { role: User.Roles.EXTERNAL_ADMIN, canCreateInternal: false, canCreateExternal: true },
        { role: User.Roles.USER, canCreateInternal: false, canCreateExternal: false },
      ]

      describe.each(MATRIX)(
        "when actor has the $role role",
        ({ role, canCreateInternal, canCreateExternal }) => {
          test(`creating an internal user responds ${
            canCreateInternal ? "201" : "403"
          }`, async () => {
            // Arrange
            await buildInternalActor([role])

            // Act
            const response = await request()
              .post("/api/users")
              .send(buildInternalUserPayload())

            // Assert
            if (canCreateInternal) {
              expect(response.status).toBe(201)
              expect(response.body.user).toEqual(
                expect.objectContaining({ isExternal: false })
              )
            } else {
              expect(response.status).toBe(403)
              expect(response.body.message).toEqual(expect.any(String))

              const createdUsers = await User.findAll({
                where: { email: buildInternalUserPayload().email },
              })
              expect(createdUsers).toHaveLength(0)
            }
          })

          test(`creating an external user responds ${
            canCreateExternal ? "201" : "403"
          }`, async () => {
            // Arrange
            await buildInternalActor([role])
            const payload = await buildExternalUserPayload()

            // Act
            const response = await request().post("/api/users").send(payload)

            // Assert
            if (canCreateExternal) {
              expect(response.status).toBe(201)
              expect(response.body.user).toEqual(
                expect.objectContaining({
                  isExternal: true,
                  externalOrganizationId: payload.externalOrganizationId,
                })
              )
            } else {
              expect(response.status).toBe(403)
              expect(response.body.message).toEqual(expect.any(String))

              const createdUsers = await User.findAll({
                where: { email: payload.email },
              })
              expect(createdUsers).toHaveLength(0)
            }
          })
        }
      )

      // QA (TK-36): a First Nation External Admin could not add anyone. They add their
      // own First Nation's people only. See TK-24.
      describe("when actor is a First Nation user with the External Admin role", () => {
        let ownOrganizationId: number

        beforeEach(async () => {
          const ownOrganization = await externalOrganizationFactory.create()
          ownOrganizationId = ownOrganization.id
          const actor = await userFactory.create({
            roles: [User.Roles.EXTERNAL_ADMIN],
            isExternal: true,
            externalOrganizationId: ownOrganizationId,
          })
          mockCurrentUser(actor)
        })

        test("creating an external user in their own First Nation responds 201", async () => {
          // Act
          const response = await request()
            .post("/api/users")
            .send({
              ...(await buildExternalUserPayload()),
              externalOrganizationId: ownOrganizationId,
            })

          // Assert
          expect(response.status).toBe(201)
          expect(response.body.user).toEqual(
            expect.objectContaining({
              isExternal: true,
              externalOrganizationId: ownOrganizationId,
            })
          )
        })

        test("creating an external user in another First Nation responds 403", async () => {
          // Arrange
          const payload = await buildExternalUserPayload()

          // Act
          const response = await request().post("/api/users").send(payload)

          // Assert
          expect(response.status).toBe(403)
          const createdUsers = await User.findAll({ where: { email: payload.email } })
          expect(createdUsers).toHaveLength(0)
        })

        test("creating an internal user responds 403", async () => {
          // Act
          const response = await request().post("/api/users").send(buildInternalUserPayload())

          // Assert
          expect(response.status).toBe(403)
        })
      })

      test("when actor is an admin and attempts to grant system admin, rejects the request", async () => {
        // Arrange
        await buildInternalActor([User.Roles.ADMIN])
        const payload = {
          ...buildInternalUserPayload(),
          roles: [User.Roles.USER, User.Roles.SYSTEM_ADMIN],
        }

        // Act
        const response = await request().post("/api/users").send(payload)

        // Assert
        expect(response.status).toBe(422)

        const createdUsers = await User.findAll({ where: { email: payload.email } })
        expect(createdUsers).toHaveLength(0)
      })

      test("when actor is a system admin and grants system admin, succeeds", async () => {
        // Arrange
        await buildInternalActor([User.Roles.SYSTEM_ADMIN])
        const payload = {
          ...buildInternalUserPayload(),
          roles: [User.Roles.USER, User.Roles.SYSTEM_ADMIN],
        }

        // Act
        const response = await request().post("/api/users").send(payload)

        // Assert
        expect(response.status).toBe(201)
        expect(response.body.user.roles).toContain(User.Roles.SYSTEM_ADMIN)
      })

      test("when a user with the email already exists, responds 422 with an actionable message", async () => {
        // Arrange
        await buildInternalActor([User.Roles.SYSTEM_ADMIN])
        const payload = buildInternalUserPayload()
        await userFactory.create({ email: payload.email, isExternal: false })

        // Act
        const response = await request().post("/api/users").send(payload)

        // Assert
        expect(response.status).toBe(422)
        expect(response.body.message).toContain("already exists")
        expect(response.body.message).not.toContain("deactivated")

        const matching = await User.findAll({ where: { email: payload.email } })
        expect(matching).toHaveLength(1)
      })

      test("when the email belongs to a deactivated user, responds 422 pointing at reactivation", async () => {
        // Arrange
        await buildInternalActor([User.Roles.SYSTEM_ADMIN])
        const payload = buildInternalUserPayload()
        await userFactory.create({
          email: payload.email,
          isExternal: false,
          deactivatedAt: new Date(),
          deactivationReason: "Left the department",
        })

        // Act
        const response = await request().post("/api/users").send(payload)

        // Assert
        expect(response.status).toBe(422)
        expect(response.body.message).toContain("deactivated")

        const matching = await User.findAll({ where: { email: payload.email } })
        expect(matching).toHaveLength(1)
      })
    })

    describe("#show", () => {
      test("when the user was deleted, still responds with the user so references to them render", async () => {
        // Arrange
        const actor = await userFactory.create({ roles: [User.Roles.USER], isExternal: false })
        mockCurrentUser(actor)
        const externalOrganization = await externalOrganizationFactory.create()
        const deletedUser = await userFactory.create({
          isExternal: true,
          externalOrganizationId: externalOrganization.id,
        })
        await deletedUser.destroy()

        // Act
        const response = await request().get(`/api/users/${deletedUser.id}`)

        // Assert
        expect(response.status).toBe(200)
        expect(response.body.user).toEqual(
          expect.objectContaining({
            id: deletedUser.id,
            email: deletedUser.email,
            deletedAt: expect.any(String),
          })
        )
      })
    })
  })
})
