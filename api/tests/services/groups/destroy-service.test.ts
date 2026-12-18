import { Group, UserGroup } from "@/models"

import { groupFactory, userFactory, userGroupFactory } from "@/tests/factories"

import DestroyService from "@/services/groups/destroy-service"

vi.mock("@/services/notifications/user-groups/removed-service", () => {
  const RemovedServiceMock = { perform: vi.fn() }
  return {
    RemovedService: RemovedServiceMock,
    default: RemovedServiceMock,
  }
})

describe("api/src/services/groups/destroy-service.ts", () => {
  describe("DestroyService", () => {
    describe("#perform", () => {
      test("when group exists, destroys the group", async () => {
        // Arrange
        const currentUser = await userFactory.create()
        const group = await groupFactory.create()

        // Act
        await DestroyService.perform(group, currentUser)

        // Assert
        const groups = await Group.findAll()
        expect(groups).toHaveLength(0)
      })

      test("when group has user group memberships, destroys them as well", async () => {
        // Arrange
        const currentUser = await userFactory.create()
        const group = await groupFactory.create()
        await userGroupFactory.create({
          groupId: group.id,
        })

        // Act
        await DestroyService.perform(group, currentUser)

        // Assert
        const userGroups = await UserGroup.findAll()
        expect(userGroups).toHaveLength(0)
      })
    })
  })
})
